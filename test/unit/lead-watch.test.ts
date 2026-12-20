/**
 * @file lead-watch.test.ts
 * @description #533 (RFC-060, piece 2): the watch as a script (`scripts/lead-watch.ts`) and the rule of
 *   the grader in a file (S5, `rules/specs.md`).
 *
 *   The watch makes the checks that need no judgment from ONE model (processes, the lock, refusals,
 *   panes at one moment) and prints one line by finding. The rows give the model; nothing is asked of
 *   the machine but by `--live`, and that with a private folder of the lock.
 *
 *   A TEST NEVER takes the lock of the machine (`~/.heavy-run`), and never loads a job. Every run
 *   of the script in this file goes through ONE door, `watch()`, which gives a private folder of
 *   the lock by the flag and by the environment name; a row reads this file and keeps it so. No
 *   row calls `launchctl`, tmux or herdr.
 */

import { afterAll, describe, expect, test } from "bun:test";
/** A process of the script, started by the door: its output and its error output are pipes. */
type Subprocess = import("bun").Subprocess<"ignore", "pipe", "pipe">;
type WatchModel = import("../../scripts/lead-watch.ts").WatchModel;
type WatchProcess = import("../../scripts/lead-watch.ts").WatchProcess;

import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOLDER, LOCK_DIR_ENV, makeRecordDir, removeRecordDir } from "../../scripts/heavy-run.ts";
import type { LockRecord } from "../../scripts/heavy-run.ts";
import { psOf, startTimeOf } from "../../scripts/run-bounded.ts";
import { FULL_CORE_PERCENT, HUNG_PAST_LIMIT_MS, USAGE, liveModel, readModel, watchLines } from "../../scripts/lead-watch.ts";

const REPO = join(import.meta.dir, "..", "..");
/** The script under test. It is started in ONE place only: `watch()` below. */
const SCRIPT = join(REPO, "scripts", "lead-watch.ts");
/** The template of the job of launchd. */
const TEMPLATE = join(REPO, "scripts", "lead-watch.plist.template");

/** A private folder, and in it the private folder of the lock. */
const DIR = mkdtempSync(join(tmpdir(), "tmax-lw-"));
const LOCK = join(DIR, "lock");
mkdirSync(LOCK, { recursive: true });

/** Every process of the script this file started, and every process it started to be a holder. */
const STARTED: Subprocess[] = [];
const LIVE: import("bun").Subprocess<"ignore", "ignore", "ignore">[] = [];

/** A HOME that is not the home of the account: a private folder of this file (#627). */
const PRIVATE_HOME = join(DIR, "a-home-that-is-not-the-home-of-the-account");
mkdirSync(PRIVATE_HOME);

/** A pid no process can have (the machine gives at most five figures): a record of it is dead without asking ps. */
const DEAD = 999997;

/** A record of the lock for a process of this file that LIVES: its pid and the start time, read now. The process is ended with the file. */
const liveRecord = (label: string): LockRecord => {
  const proc = Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 1000)"], { stdin: "ignore", stdout: "ignore", stderr: "ignore" });
  LIVE.push(proc);
  return { pid: proc.pid!, started: startTimeOf(proc.pid!)!, label, worktree: DIR, since: new Date().toISOString() };
};
/**
 * THE door to the script: the private folder of the lock is given by the flag AND by the environment name.
 *
 * `noFolder` opens it with NO folder, for the row of #627 that reads the refusal: the HOME is
 * then the private one of this file, under which no lock of the machine can be read.
 */
const watch = (args: string[], noFolder = false): Subprocess => {
  const proc = Bun.spawn([process.execPath, SCRIPT, ...args, ...(noFolder ? [] : ["--lock-dir", LOCK])], {
    cwd: DIR,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, [LOCK_DIR_ENV]: noFolder ? undefined : LOCK, ...(noFolder ? { HOME: PRIVATE_HOME } : {}) },
  });
  STARTED.push(proc);
  return proc;
};

/** What a run of the script answered. */
interface Ran {
  exit: number;
  out: string;
  stderr: string;
}

/** Waits for a run of the script and reads it. */
const settled = async (proc: Subprocess): Promise<Ran> => ({
  exit: await proc.exited,
  out: await new Response(proc.stdout).text(),
  stderr: await new Response(proc.stderr).text(),
});

/** Runs the script and waits for it. */
const run = (args: string[]): Promise<Ran> => settled(watch(args));

afterAll(() => {
  for (const proc of [...STARTED, ...LIVE]) if (proc.exitCode === null && proc.signalCode === null) proc.kill();
});

/** A minute, in milliseconds. */
const MINUTE = 60_000;
/** The moment of every model the rows build by hand: 2026-12-19 at 10:00:00, in the zone of the machine. */
const NOW = new Date(2026, 11, 19, 10, 0, 0).getTime();
/** An ISO moment `minutes` before NOW. */
const ago = (minutes: number): string => new Date(NOW - minutes * MINUTE).toISOString();

/** A process of the model, started `minutes` before NOW. */
const proc = (pid: number, ppid: number, cpu: number, minutes: number, command: string): WatchProcess => ({ pid, ppid, cpu, started: ago(minutes), command });

/** The command of the runner around a test, by its kind. */
const runner = (kind: "file" | "suite", command = "bun test test/unit/a.test.ts"): string => `bun scripts/run-bounded.ts --kind ${kind} -- ${command}`;
/** A test of `minutes` under the runner, at the share of a core given, with its leader at 99. */
const testUnder = (kind: "file" | "suite", minutes: number, cpu = 99): WatchProcess[] => [proc(11, 1, 0.1, minutes, runner(kind)), proc(12, 11, cpu, minutes, "bun test test/unit/a.test.ts")];

/** Writes the model in a file and answers its path. */
const modelFile = (name: string, model: WatchModel): string => {
  const path = join(DIR, name);
  writeFileSync(path, JSON.stringify(model));
  return path;
};

/** One finding of each kind, at the moment NOW. */
const EVERY_FINDING: WatchModel = {
  now: new Date(NOW).toISOString(),
  processes: testUnder("file", 20),
  lock: { holder: { label: "first", since: ago(40) }, queue: [{ label: "second", since: ago(31) }] },
  refusals: [{ model: "glm-5.4", at: ago(50), resets: ago(1) }],
  panes: [{ tab: "work-533", idleMs: 31 * MINUTE, running: false }, { tab: "work-473-manuals", idleMs: 0, running: true, branch: "docs-470-p2" }],
};

/** Nothing to say: a test under its limit, a young waiter, a refusal whose reset is to come, a pane at work, and panes named for the piece they are on. */
const NOTHING: WatchModel = {
  now: new Date(NOW).toISOString(),
  processes: testUnder("file", 2, 100),
  lock: { holder: { label: "first", since: ago(40) }, queue: [{ label: "second", since: ago(29) }] },
  refusals: [{ model: "glm-5.4", at: ago(50), resets: ago(-5) }],
  panes: [
    { tab: "work-533", idleMs: 3 * 60 * MINUTE, running: true },
    { tab: "work-496-repl-mode", idleMs: 0, running: true, branch: "issue-496" },
    { tab: "work-manuals", idleMs: 0, running: true, branch: "docs-470-p2" },
    { tab: "work-rfc056-adw-engine", idleMs: 0, running: true, branch: "adw056-check-in-prompt" },
  ],
};

/** The five labels, in the order of the table of the design. */
const LABELS = ["HUNG TEST", "WAIT AT THE LOCK", "REFUSAL PAST ITS RESET", "TAB IDLE", "TAB MISNAMED"];

describe("the watch prints one line by finding", () => {
  test("the watch prints one line by finding from a file: one finding of each kind gives five lines, each starting with its label, in the order of the table", { timeout: 30_000 }, async () => {
    const answer = await run(["--input", modelFile("every.json", EVERY_FINDING)]);
    expect(answer.exit).toBe(0);
    const lines = answer.out.split("\n").filter(Boolean);
    expect(lines.length).toBe(LABELS.length);
    for (const [i, label] of LABELS.entries()) expect(lines[i]!.startsWith(`${label}  `)).toBe(true);
    expect(answer.stderr).toBe("");
  });

  test("the watch prints nothing when there is no finding: an empty model, and one with a test under its limit, a young waiter, a refusal whose reset is to come and a pane at work", { timeout: 30_000 }, async () => {
    for (const [name, model] of [["empty.json", {}], ["nothing.json", NOTHING]] as const) {
      const answer = await run(["--input", modelFile(name, model)]);
      expect(answer.exit, name).toBe(0);
      expect(answer.out, name).toBe("");
      expect(answer.stderr, name).toBe("");
    }
  });

  test("--input and --live together, or neither, or a file that cannot be read, is refused: nothing is watched", { timeout: 30_000 }, async () => {
    const both = await run(["--input", modelFile("every-2.json", EVERY_FINDING), "--live"]);
    expect(both.exit).toBe(2);
    expect(both.stderr).toContain("--input <file> or --live");
    const neither = await run([]);
    expect(neither.exit).toBe(2);
    expect(neither.stderr).toContain("--input <file> or --live");
    const missing = await run(["--input", join(DIR, "no-such-file.json")]);
    expect(missing.exit).toBe(2);
    expect(missing.stderr).toContain("no-such-file.json");
    const brokenFile = join(DIR, "broken.json");
    writeFileSync(brokenFile, "{ not json");
    const broken = await run(["--input", brokenFile]);
    expect(broken.exit).toBe(2);
    expect(broken.stderr).toContain("broken.json");
    expect(broken.stderr).toContain("is not JSON");
    // A part of the model of a wrong shape is refused by name.
    for (const [name, model, said] of [
      ["processes", { processes: [{}] }, "processes[0] does not have the shape of the model"],
      ["lock.holder", { lock: { holder: 5, queue: [] } }, "lock.holder does not have the shape of the model"],
      ["lock", { lock: [] }, "lock is not an object"],
      ["panes", { panes: [{ tab: "x" }] }, "panes[0] does not have the shape of the model"],
      ["refusals", { refusals: "none" }, "refusals is not a list"],
      ["now", { now: "yesterday" }, "now is not a moment"],
    ] as const) {
      const answer = await run(["--input", modelFile(`wrong-${name}.json`, model as unknown as WatchModel)]);
      expect(answer.exit, name).toBe(2);
      expect(answer.stderr, name).toContain(said);
    }
  });
});

describe("a hung test", () => {

  test("a run under heavy-run.ts take: the take is not the test (the chain it holds is in its arguments), so the run is counted from the start of the runner, and it is said once, by the runner", () => {
    const lines = (processes: WatchProcess[]): string[] => watchLines({ now: new Date(NOW).toISOString(), processes });
    /** The take of a run, as `ps` prints it (without the quotes of its label), started `minutes` ago. */
    const take = (minutes: number): WatchProcess => proc(5, 1, 0, minutes, "bun scripts/heavy-run.ts take --label a-suite -- /usr/bin/env HOME=/h TMPDIR=/t TMAX_SOCKET=/s bun scripts/run-bounded.ts --kind suite -- bun scripts/run-unit-tests.ts");
    /** The leader of a suite at a full core. */
    const suiteLeader = (minutes: number): WatchProcess => proc(12, 11, 99, minutes, "bun scripts/run-unit-tests.ts");
    // A take 19 minutes old (it waited at the lock), a runner 1 minute old, a leader at a full core: nothing is said.
    expect(lines([take(19), proc(11, 5, 0.1, 1, "bun scripts/run-bounded.ts --kind suite -- bun scripts/run-unit-tests.ts"), suiteLeader(1)])).toEqual([]);
    // The same suite, 55 minutes under its runner: said once, by the pid of the runner, 15m past its limit.
    const said = lines([take(80), proc(11, 5, 0.1, 55, "bun scripts/run-bounded.ts --kind suite -- bun scripts/run-unit-tests.ts"), suiteLeader(55)]);
    expect(said.length).toBe(1);
    expect(said[0]!.startsWith("HUNG TEST  pid 11: ")).toBe(true);
    expect(said[0]).toContain("(limit 40m)");
    expect(said[0]).toContain("15m past its limit");
    // A file under a take: 19 minutes is 15 past the limit of a file; the line names the runner and that limit.
    const file = lines([take(19), proc(11, 5, 0.1, 19, "bun scripts/run-bounded.ts --kind file -- bun test test/unit/a.test.ts"), proc(12, 11, 99, 19, "bun test test/unit/a.test.ts")]);
    expect(file.length).toBe(1);
    expect(file[0]).toContain("HUNG TEST  pid 11: ");
    expect(file[0]).toContain("(limit 4m)");
    // The wrapper of the suite alone (no runner above it): a test too, with the limit of 40 minutes; said by its own pid.
    expect(lines([proc(21, 1, 99, 55, "bun scripts/run-unit-tests.ts test/unit/a.test.ts")])[0]?.startsWith("HUNG TEST  pid 21: ")).toBe(true);
    expect(lines([proc(21, 1, 99, 55, "bun run-unit-tests test/unit/a.test.ts")])[0]?.startsWith("HUNG TEST  pid 21: ")).toBe(true);
    // A name among the arguments of a command that is not a test makes no test of it.
    expect(lines([proc(7, 1, 100, 90, "/bin/sh -c echo bun scripts/run-bounded.ts bun test a.test.ts")])).toEqual([]);
  });

  test("a run under the runner that is not a bun test is a test too (a sweep, a mutation walk): its tree is looked at, its limit is the one the runner gives, and a run is said once, by its runner", () => {
    const lines = (processes: WatchProcess[]): string[] => watchLines({ now: new Date(NOW).toISOString(), processes });
    const sweep = (minutes: number): WatchProcess[] => [proc(51, 1, 0, minutes, "bun scripts/run-bounded.ts --limit 40m -- bun run test:tmax-use"), proc(52, 51, 99, minutes, "bun run test:tmax-use")];
    expect(lines(sweep(54.99))).toEqual([]);
    const said = lines(sweep(55));
    expect(said.length).toBe(1);
    expect(said[0]!.startsWith("HUNG TEST  pid 51: ")).toBe(true);
    expect(said[0]).toContain("(limit 40m)");
    // A leader of a suite that is itself past forty minutes, under the runner of that suite: the run is said ONCE, by its runner.
    const once = lines(testUnder("suite", 60));
    expect(once.length).toBe(1);
    expect(once[0]!.startsWith("HUNG TEST  pid 11: ")).toBe(true);
  });
  test("a hung test is a process of a test at a full core, 15 minutes past its own limit: the limit is the one of --kind (4 minutes for a file, 40 for a suite)", () => {
    const lines = (processes: WatchProcess[]): string[] => watchLines({ now: new Date(NOW).toISOString(), processes });
    // One file: the limit is 4 minutes; 15 minutes past it is the 19th minute.
    expect(lines(testUnder("file", 18.99))).toEqual([]);
    const file = lines(testUnder("file", 19));
    expect(file.length).toBe(1);
    expect(file[0]!.startsWith("HUNG TEST  ")).toBe(true);
    expect(file[0]).toContain("(limit 4m)");
    expect(file[0]).toMatch(/15m past its limit/);
    // A suite: the limit is 40 minutes; the same test of 20 minutes is not said.
    expect(lines(testUnder("suite", 20))).toEqual([]);
    expect(lines(testUnder("suite", 54.99))).toEqual([]);
    const suite = lines(testUnder("suite", 55));
    expect(suite.length).toBe(1);
    expect(suite[0]).toContain("(limit 40m)");
  });

  test("a hung test is a process of a test at a full core, 15 minutes past its own limit: the limit is the one of --limit when the runner gives one", () => {
    const lines = (processes: WatchProcess[]): string[] => watchLines({ now: new Date(NOW).toISOString(), processes });
    const withLimit = (minutes: number): WatchProcess[] => [proc(21, 1, 0, minutes, "bun GRADE/machine/run-bounded.ts --limit 30s -- bun test test/unit/a.test.ts --timeout 240000"), proc(22, 21, 100, minutes, "bun test test/unit/a.test.ts --timeout 240000")];
    // 30 seconds of limit, 15 minutes past it: 15m30s.
    expect(lines(withLimit(15.49))).toEqual([]);
    const said = lines(withLimit(15.5));
    expect(said.length).toBe(1);
    expect(said[0]).toContain("(limit 30s)");
    expect(said[0]).toContain("15m past its limit");
  });

  test("a hung test is a process of a test at a full core, 15 minutes past its own limit: without the runner the limit is 40 minutes", () => {
    const lines = (processes: WatchProcess[]): string[] => watchLines({ now: new Date(NOW).toISOString(), processes });
    const bare = (minutes: number): WatchProcess[] => [proc(31, 1, 96, minutes, "/Users/someone/.bun/bin/bun test test/unit/a.test.ts")];
    expect(lines(bare(54.99))).toEqual([]);
    const said = lines(bare(55));
    expect(said.length).toBe(1);
    expect(said[0]!.startsWith("HUNG TEST  pid 31: ")).toBe(true);
    expect(said[0]).toContain("with no runner (the limit is 40m)");
    expect(said[0]).toContain("15m past its limit");
    expect(said[0]).toContain("96% of a core");
  });

  test("a test under its limit is not said; nor one below a full core, nor one past its limit by less than 15 minutes, nor a process that is not a test; the share of the TREE of the run is what counts, and the line names the runner", () => {
    const lines = (processes: WatchProcess[]): string[] => watchLines({ now: new Date(NOW).toISOString(), processes });
    expect(lines(testUnder("file", 10, 100))).toEqual([]);
    expect(lines(testUnder("file", 60, FULL_CORE_PERCENT - 0.2))).toEqual([]);
    expect(lines(testUnder("file", 18.99, 100))).toEqual([]);
    // Exactly 90 % is a full core.
    expect(lines(testUnder("file", 20, FULL_CORE_PERCENT)).length).toBe(1);
    expect(HUNG_PAST_LIMIT_MS).toBe(15 * MINUTE);
    expect(FULL_CORE_PERCENT).toBe(90);
    // A process that is not a test, at a full core for three hours.
    expect(lines([proc(41, 1, 100, 180, "/Users/someone/.bun/bin/bun scripts/something-else.ts")])).toEqual([]);
    // The share of the tree: the runner 0.1 %, the leader 40 %, a child of the leader 55 %: 95.1 % together.
    const tree = [proc(11, 1, 0.1, 20, runner("file")), proc(12, 11, 40, 20, "bun test test/unit/a.test.ts"), proc(13, 12, 55, 20, "bun -e anything"), proc(99, 1, 100, 20, "bun -e a process of another run")];
    const said = lines(tree);
    expect(said.length).toBe(1);
    expect(said[0]).toContain("HUNG TEST  pid 11: ");
    expect(said[0]).toContain("3 processes uses 95.1% of a core");
    expect(said[0]).toContain("16m past its limit");
  });
});

describe("a wait at the lock", () => {
  test("a wait at the lock is a waiter 30 minutes old or more; the line says its label, since when and behind whom", () => {
    const lock = { holder: { label: "first", since: ago(40) }, queue: [{ label: "B", since: ago(32) }, { label: "A", since: ago(31) }] };
    const lines = watchLines({ now: new Date(NOW).toISOString(), lock });
    expect(lines.length).toBe(2);
    expect(lines[0]!.startsWith('WAIT AT THE LOCK  "B" waits since ')).toBe(true);
    expect(lines[0]).toMatch(/since \d\d:\d\d:\d\d \(32m\): place 1 of 2 in the queue, behind "first" \(the holder\)$/);
    expect(lines[1]).toMatch(/^WAIT AT THE LOCK  "A" waits since \d\d:\d\d:\d\d \(31m\): place 2 of 2 in the queue, behind "first" \(the holder\), then "B"$/);
    // What is not known is kept (F-14): a holder whose moment is not a moment is the one behind whom; a waiter
    // whose moment is not known may be old: it is said, without an age.
    const unknown = watchLines({ now: new Date(NOW).toISOString(), lock: { holder: { label: "first", since: "not a moment" }, queue: [{ label: "W", since: "later" }, { label: "A", since: ago(31) }] } });
    expect(unknown).toEqual([
      'WAIT AT THE LOCK  "W" waits since an unknown time: place 1 of 2 in the queue, behind "first" (the holder)',
      expect.stringMatching(/^WAIT AT THE LOCK  "A" waits since \d\d:\d\d:\d\d \(31m\): place 2 of 2 in the queue, behind "first" \(the holder\), then "W"$/),
    ]);
    // Exactly 30 minutes is said, behind nobody when the lock is free.
    expect(watchLines({ now: new Date(NOW).toISOString(), lock: { holder: null, queue: [{ label: "A", since: ago(30) }] } })).toEqual([expect.stringMatching(/^WAIT AT THE LOCK  "A" waits since \d\d:\d\d:\d\d \(30m\): place 1 of 1 in the queue, behind nobody: the lock is free$/)]);
  });

  test("a young waiter is not said: one of 29 minutes, behind a holder of any age", () => {
    expect(watchLines({ now: new Date(NOW).toISOString(), lock: { holder: { label: "first", since: ago(200) }, queue: [{ label: "A", since: ago(29.99) }] } })).toEqual([]);
    // A holder of any age is not a finding.
    expect(watchLines({ now: new Date(NOW).toISOString(), lock: { holder: { label: "first", since: ago(200) }, queue: [] } })).toEqual([]);
  });
});

describe("a refusal past its reset", () => {
  test("a refusal past its reset is said with the model, when it refused and when its reset was; one whose reset is still to come is not", () => {
    const refusal = (resets: string) => ({ model: "glm-5.4", at: ago(50), resets });
    const lines = watchLines({ now: new Date(NOW).toISOString(), refusals: [refusal(ago(1)), refusal(ago(-1)), { model: "codex", at: ago(600), resets: ago(0.0001) }] });
    expect(lines.length).toBe(2);
    expect(lines[0]).toMatch(/^REFUSAL PAST ITS RESET  glm-5.4 refused at \d\d:\d\d:\d\d \(50m ago\): its reset was \d\d:\d\d:\d\d \(1m ago\): the model may be asked again$/);
    expect(lines[1]).toMatch(/^REFUSAL PAST ITS RESET  codex refused at \d\d:\d\d:\d\d \(10h ago\): its reset was \d\d:\d\d:\d\d \(6ms ago\): the model may be asked again$/);
    // The reset still to come: nothing; a refusal whose reset cannot be read: nothing.
    expect(watchLines({ now: new Date(NOW).toISOString(), refusals: [refusal(ago(-5))] })).toEqual([]);
    expect(watchLines({ now: new Date(NOW).toISOString(), refusals: [{ model: "glm-5.4", at: ago(50), resets: "later" }] })).toEqual([]);
  });
});

describe("a tab idle", () => {
  test("a tab idle 30 minutes or more with nothing running is said; one with a process of it running is not, nor one idle for less", () => {
    const lines = watchLines({ now: new Date(NOW).toISOString(), panes: [{ tab: "work-533", idleMs: 30 * MINUTE, running: false }, { tab: "work-504", idleMs: 4 * 60 * MINUTE, running: true }, { tab: "work-506", idleMs: 29.99 * MINUTE, running: false }] });
    expect(lines).toEqual(["TAB IDLE  work-533: idle 30m, nothing running"]);
    expect(watchLines({ now: new Date(NOW).toISOString(), panes: [{ tab: "work-504", idleMs: 4 * 60 * MINUTE, running: true }] })).toEqual([]);
  });
});

describe("a tab misnamed (its label names another issue than its branch)", () => {
  const at = (): string => new Date(NOW).toISOString();

  test("THE TWO MISTAKES OF 2026-12-19 are said, each with the name to give: work-473-manuals on the branch of #470, and work-505-guard on the branch of #506", () => {
    const lines = watchLines({ now: at(), panes: [{ tab: "work-473-manuals", idleMs: 0, running: true, branch: "docs-470-p2" }, { tab: "work-505-guard", idleMs: 0, running: true, branch: "issue-506" }] });
    expect(lines).toEqual(["TAB MISNAMED  work-473-manuals: its branch is docs-470-p2: rename it work-470-<what>", "TAB MISNAMED  work-505-guard: its branch is issue-506: rename it work-506-<what>"]);
  });

  test("nothing is said of a tab on its own issue, of a label without a number, of a pane without a branch, nor of a branch that names no issue between its separators", () => {
    const panes = [
      { tab: "work-496-repl-mode", idleMs: 0, running: true, branch: "issue-496" },
      { tab: "work-470-manuals", idleMs: 0, running: true, branch: "docs-470-p3" },
      { tab: "lead", idleMs: 0, running: true, branch: "main" },
      { tab: "tmax-main", idleMs: 0, running: true, branch: "main" },
      { tab: "work-manuals", idleMs: 0, running: true, branch: "docs-470-p2" },
      { tab: "work-504-workspace-write", idleMs: 0, running: true },
      { tab: "work-rfc056-adw-engine", idleMs: 0, running: true, branch: "adw056-check-in-prompt" },
      { tab: "work-533-machine-owner", idleMs: 0, running: true, branch: "adw/2ea7fd08-6a9032d4" },
    ];
    expect(watchLines({ now: at(), panes })).toEqual([]);
  });

  test("a label with the number of an RFC is compared with the number of its branch when that one stands between separators: the same is silent, another is said", () => {
    expect(watchLines({ now: at(), panes: [{ tab: "work-rfc056-adw-engine", idleMs: 0, running: true, branch: "rfc-056-engine" }] })).toEqual([]);
    expect(watchLines({ now: at(), panes: [{ tab: "work-rfc056-adw-engine", idleMs: 0, running: true, branch: "rfc-060-machine" }] })).toEqual(["TAB MISNAMED  work-rfc056-adw-engine: its branch is rfc-060-machine: rename it work-rfc060-<what>"]);
  });

  test("a tab misnamed is said beside its other findings: an idle tab that is misnamed gives two lines", () => {
    const lines = watchLines({ now: at(), panes: [{ tab: "work-473-manuals", idleMs: 31 * MINUTE, running: false, branch: "docs-470-p2" }] });
    expect(lines).toEqual(["TAB IDLE  work-473-manuals: idle 31m, nothing running", "TAB MISNAMED  work-473-manuals: its branch is docs-470-p2: rename it work-470-<what>"]);
  });

  test("the model reads the branch of a pane: given, it is kept; absent, the pane has none; a branch that is not a text does not stand", () => {
    const read = readModel(JSON.stringify({ panes: [{ tab: "work-496-repl-mode", idleMs: 0, running: true, branch: "issue-496" }, { tab: "work-496-repl-mode", idleMs: 0, running: true }] }));
    expect("reason" in read).toBe(false);
    if ("reason" in read) return;
    expect(read.panes).toEqual([{ tab: "work-496-repl-mode", idleMs: 0, running: true, branch: "issue-496" }, { tab: "work-496-repl-mode", idleMs: 0, running: true }]);
    const bad = readModel(JSON.stringify({ panes: [{ tab: "work-496-repl-mode", idleMs: 0, running: true, branch: 496 }] }));
    expect("reason" in bad).toBe(true);
  });

  test("under --live the panes come from the file the lead gives: a misnamed tab in it is said, and the line goes to the output", { timeout: 30_000 }, async () => {
    const panes = join(DIR, "panes-misnamed.json");
    writeFileSync(panes, JSON.stringify([{ tab: "work-473-manuals", idleMs: 0, running: true, branch: "docs-470-p2" }]));
    const answer = await run(["--live", "--panes", panes]);
    expect(answer.exit).toBe(0);
    expect(answer.out.split("\n")).toContain("TAB MISNAMED  work-473-manuals: its branch is docs-470-p2: rename it work-470-<what>");
  });
});

describe("--live makes the model from the machine", () => {

  test("under --live a record whose start time could not be read counts, as the lock holds on an unknown in piece 1: it is the holder, and a waiter of 31 minutes is said behind it", { timeout: 30_000 }, async () => {
    const waiter = liveRecord("a waiter whose start time is unknown");
    mkdirSync(join(LOCK, "queue"), { recursive: true });
    for (const name of readdirSync(join(LOCK, "queue"))) expect(removeRecordDir(join(LOCK, "queue", name))).toBe(true);
    expect(removeRecordDir(join(LOCK, HOLDER))).toBe(true);
    expect(makeRecordDir(join(LOCK, HOLDER), { pid: process.pid, started: "", label: "a holder whose start time is unknown", worktree: DIR, since: new Date(Date.now() - 40 * MINUTE).toISOString() })).toBe(true);
    expect(makeRecordDir(join(LOCK, "queue", `00000005-${waiter.pid}`), { ...waiter, started: "", since: new Date(Date.now() - 31 * MINUTE).toISOString() })).toBe(true);
    const model = liveModel({ lockDir: LOCK });
    expect("reason" in model).toBe(false);
    if (!("reason" in model)) {
      expect(model.lock?.holder?.label).toBe("a holder whose start time is unknown");
      expect(model.lock?.queue.map((one) => one.label)).toEqual(["a waiter whose start time is unknown"]);
    }
    const answer = await run(["--live"]);
    expect(answer.exit).toBe(0);
    expect(answer.out.split("\n").filter((line) => line.startsWith("WAIT AT THE LOCK")).length).toBe(1);
    expect(answer.out).toContain('WAIT AT THE LOCK  "a waiter whose start time is unknown" waits since ');
    expect(answer.out).toContain(': place 1 of 1 in the queue, behind "a holder whose start time is unknown" (the holder)');
    expect(removeRecordDir(join(LOCK, "queue", `00000005-${waiter.pid}`))).toBe(true);
    expect(removeRecordDir(join(LOCK, HOLDER))).toBe(true);
  });

  test("a part of the machine that cannot be read is a reason and never an empty part: a ps that does not answer, a path that is not a folder, a record that cannot be read, a folder of the lock that cannot be read (from the command line: exit 2)", { timeout: 30_000 }, async () => {
    const silent = liveModel({ lockDir: LOCK, ask: () => undefined, refusals: undefined, panes: undefined });
    expect("reason" in silent && silent.reason).toContain("ps did not answer");
    // A folder of the lock that is not there is a lock nobody ever took: free, and no reason.
    const free = liveModel({ lockDir: join(DIR, "no-such-lock") });
    expect("reason" in free).toBe(false);
    if (!("reason" in free)) expect(free.lock).toEqual({ holder: null, queue: [] });
    const notAFolder = join(DIR, "a-file.json");
    writeFileSync(notAFolder, "{}");
    expect(liveModel({ lockDir: notAFolder })).toMatchObject({ reason: expect.stringContaining("is not a folder") });
    // A record whose file cannot be read.
    mkdirSync(join(LOCK, "sealed"), { recursive: true });
    expect(makeRecordDir(join(LOCK, "sealed", HOLDER), { pid: process.pid, started: "Sat Dec 19 09:00:00 2026", label: "sealed", worktree: DIR, since: ago(1) })).toBe(true);
    const pidFile = join(LOCK, "sealed", HOLDER, "pid");
    chmodSync(pidFile, 0o000);
    try {
      expect(liveModel({ lockDir: join(LOCK, "sealed") })).toMatchObject({ reason: expect.stringContaining("could not be read") });
    } finally {
      chmodSync(pidFile, 0o644);
    }
    // The folder of the lock itself cannot be read: from the function, and from the command line (exit 2).
    chmodSync(join(LOCK, "sealed"), 0o000);
    try {
      expect(liveModel({ lockDir: join(LOCK, "sealed") })).toMatchObject({ reason: expect.stringContaining("could not be read") });
      chmodSync(LOCK, 0o000);
      try {
        const answer = await run(["--live"]);
        expect(answer.exit).toBe(2);
        expect(answer.stderr).toContain("could not be read");
        expect(answer.out).toBe("");
      } finally {
        chmodSync(LOCK, 0o700);
      }
    } finally {
      chmodSync(join(LOCK, "sealed"), 0o700);
    }
  });
  /** A table of processes in the text of `ps`, as the watch asks for it. */
  const psText = [
    "   101     1  12.5 Sat Dec 19 09:00:39 2026     /sbin/launchd",
    `   102   101  99.0 Sat Dec 19 09:40:00 2026     /Users/someone/.bun/bin/bun scripts/run-bounded.ts --kind file -- /Users/someone/.bun/bin/bun test --parallel a.test.ts`,
    "",
  ].join("\n");

  test("--live makes the model from the machine: the processes by ps (one question), the lock by the folder of piece 1; it asks nothing else", () => {
    const asked: string[][] = [];
    const model = liveModel({ lockDir: LOCK, ask: (args) => (asked.push(args), psText), refusals: undefined, panes: undefined });
    expect("reason" in model).toBe(false);
    if ("reason" in model) return;
    expect(asked).toEqual([["-axo", "pid=,ppid=,%cpu=,lstart=,args="]]);
    expect(model.processes).toEqual([
      { pid: 101, ppid: 1, cpu: 12.5, started: "Sat Dec 19 09:00:39 2026", command: "/sbin/launchd" },
      { pid: 102, ppid: 101, cpu: 99, started: "Sat Dec 19 09:40:00 2026", command: "/Users/someone/.bun/bin/bun scripts/run-bounded.ts --kind file -- /Users/someone/.bun/bin/bun test --parallel a.test.ts" },
    ]);
    // An empty folder of the lock: no holder, no waiter.
    expect(model.lock).toEqual({ holder: null, queue: [] });
    expect(model.refusals).toEqual([]);
    expect(model.panes).toEqual([]);
    expect(Number.isFinite(Date.parse(model.now!))).toBe(true);
    // A question ps does not answer is a REASON, never a model with no process in it (F-4).
    const silent = liveModel({ lockDir: LOCK, ask: () => undefined, refusals: undefined, panes: undefined });
    expect("reason" in silent).toBe(true);
    if (!("reason" in silent)) return;
    expect(silent.reason).toContain("ps did not answer");
  });

  test("--live reads the lock as the script of piece 1 wrote it: the holder and the queue by their labels and their moments; the refusals and the panes from the files given", () => {
    mkdirSync(LOCK, { recursive: true });
    expect(makeRecordDir(join(LOCK, HOLDER), { ...liveRecord("a holder by hand"), since: ago(40) })).toBe(true);
    mkdirSync(join(LOCK, "queue"), { recursive: true });
    expect(makeRecordDir(join(LOCK, "queue", "00000001-7"), { ...liveRecord("a waiter by hand"), since: ago(31) })).toBe(true);
    expect(makeRecordDir(join(LOCK, "queue", "00000002-999997"), { pid: DEAD, started: "Thu Jan  1 00:00:00 1970", label: "a dead waiter by hand", worktree: DIR, since: ago(31) })).toBe(true);
    // A record whose pid is alive but has ANOTHER start time is the record of a process that is gone.
    expect(makeRecordDir(join(LOCK, "queue", `00000003-${process.pid}`), { pid: process.pid, started: "Sat Dec 19 09:00:00 2026", label: "a waiter whose pid reads as another", worktree: DIR, since: ago(31) })).toBe(true);
    const refusals = join(DIR, "refusals.json");
    const panes = join(DIR, "panes.json");
    writeFileSync(refusals, JSON.stringify([{ model: "glm-5.4", at: ago(50), resets: ago(1) }]));
    writeFileSync(panes, JSON.stringify([{ tab: "work-533", idleMs: 31 * MINUTE, running: false }]));
    const model = liveModel({ lockDir: LOCK, ask: psOf, refusals, panes });
    expect("reason" in model).toBe(false);
    if ("reason" in model) return;
    expect(model.lock).toEqual({ holder: { label: "a holder by hand", since: ago(40) }, queue: [{ label: "a waiter by hand", since: ago(31) }] });
    // A holder whose pid is DEAD, or is alive with ANOTHER start time, is no holder: not in the model (F-5).
    for (const record of [
      { pid: DEAD, started: "Thu Jan  1 00:00:00 1970", label: "a dead holder by hand" },
      { pid: process.pid, started: "Sat Dec 19 09:00:00 2026", label: "a holder whose pid reads as another's" },
    ]) {
      expect(removeRecordDir(join(LOCK, HOLDER))).toBe(true);
      expect(makeRecordDir(join(LOCK, HOLDER), { ...record, worktree: DIR, since: ago(40) })).toBe(true);
      const withDead = liveModel({ lockDir: LOCK, ask: psOf, refusals, panes });
      expect("reason" in withDead).toBe(false);
      if (!("reason" in withDead)) expect(withDead.lock?.holder).toBeNull();
    }
    expect(removeRecordDir(join(LOCK, HOLDER))).toBe(true);
    expect(makeRecordDir(join(LOCK, HOLDER), { ...liveRecord("a holder by hand"), since: ago(40) })).toBe(true);
    expect(model.refusals).toEqual([{ model: "glm-5.4", at: ago(50), resets: ago(1) }]);
    expect(model.panes).toEqual([{ tab: "work-533", idleMs: 31 * MINUTE, running: false }]);
    // The model of the machine is watched as any model is: here a wait, a refusal and a pane are said.
    const lines = watchLines({ ...model, now: new Date(NOW).toISOString() });
    expect(lines.length).toBe(3);
    expect(lines[0]!.startsWith('WAIT AT THE LOCK  "a waiter by hand" waits since ')).toBe(true);
    expect(lines[1]!.startsWith("REFUSAL PAST ITS RESET  glm-5.4 refused at ")).toBe(true);
    expect(lines[2]).toBe("TAB IDLE  work-533: idle 31m, nothing running");
  });

  test("the real ps is read: the process of this test is in the model, with its share of a core and a start time that reads as a moment", () => {
    const model = liveModel({ lockDir: LOCK, ask: psOf, refusals: undefined, panes: undefined });
    expect("reason" in model).toBe(false);
    if ("reason" in model) return;
    const processes = model.processes ?? [];
    const me = processes.find((one) => one.pid === process.pid);
    expect(me).toBeDefined();
    expect(typeof me!.cpu).toBe("number");
    expect(me!.ppid).toBeGreaterThan(0);
    expect(me!.command).toContain("bun");
    expect(Number.isFinite(Date.parse(me!.started))).toBe(true);
    expect(processes.length).toBeGreaterThan(10);
  });

  test("--live from the command line watches the private lock of the test, writes nothing there and sends no signal to the holder", { timeout: 30_000 }, async () => {
    // The snapshot of the folder of the lock: every file and its bytes.
    const snapshot = (): string[] => {
      const walk = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(folder, entry.name)) : [`${join(folder, entry.name).slice(LOCK.length)}:${readFileSync(join(folder, entry.name), "utf8")}`]));
      return walk(LOCK).sort();
    };
    const holder = Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 1000)"], { stdin: "ignore", stdout: "ignore", stderr: "ignore" });
    LIVE.push(holder);
    // The record of the lock names that LIVE process (its pid and its start time, read now).
    expect(removeRecordDir(join(LOCK, HOLDER))).toBe(true);
    expect(makeRecordDir(join(LOCK, HOLDER), { pid: holder.pid!, started: startTimeOf(holder.pid!)!, label: "a live holder", worktree: DIR, since: new Date(Date.now() - 40 * MINUTE).toISOString() })).toBe(true);
    // The pane is idle for 31 minutes whatever the clock: it is said.
    const panes = join(DIR, "panes-live.json");
    // The queue starts empty here: every entry of the rows before is removed. Under the REAL clock (bun test runs at
    // UTC on this machine, whatever its zone) a waiter the rows before wrote as 31 minutes old in THEIR clock grows
    // old enough to be said hours later: from 18:00 local on, this row said a second waiter (seen 2026-12-19 at 18:27,
    // in the whole suite of the landing, and alone at 18:40).
    mkdirSync(join(LOCK, "queue"), { recursive: true });
    for (const name of readdirSync(join(LOCK, "queue"))) expect(removeRecordDir(join(LOCK, "queue", name))).toBe(true);
    expect(makeRecordDir(join(LOCK, "queue", "00000009-9"), { ...liveRecord("a waiter of the command line"), since: new Date(Date.now() - 31 * MINUTE).toISOString() })).toBe(true);
    writeFileSync(panes, JSON.stringify([{ tab: "work-533", idleMs: 31 * MINUTE, running: false }]));
    expect(makeRecordDir(join(LOCK, "queue", "00000010-999997"), { pid: DEAD, started: "Thu Jan  1 00:00:00 1970", label: "a dead waiter of the command line", worktree: DIR, since: new Date(Date.now() - 31 * MINUTE).toISOString() })).toBe(true);
    const before = snapshot();
    const answer = await run(["--live", "--panes", panes]);
    expect(answer.exit).toBe(0);
    expect(answer.stderr).toBe("");
    const lines = answer.out.split("\n").filter(Boolean);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(LABELS.some((label) => line.startsWith(`${label}  `))).toBe(true);
    expect(lines.some((line) => line.startsWith("TAB IDLE  work-533: ") || line.startsWith("REFUSAL PAST ITS RESET  "))).toBe(true);
    // The lines are the message: a row that fails says what the watch said.
    expect(lines.filter((line) => line.startsWith("WAIT AT THE LOCK")).length, lines.join(String.fromCharCode(10))).toBe(1);
    expect(lines.some((line) => line.startsWith('WAIT AT THE LOCK  "a waiter of the command line" waits since '))).toBe(true);
    expect(lines.some((line) => line.includes("a dead waiter"))).toBe(false);
    // Nothing was written in the folder of the lock, and the holder lives.
    expect(snapshot()).toEqual(before);
    expect(holder.exitCode).toBeNull();
    expect(holder.signalCode).toBeNull();
  });
});

describe("the job of launchd", () => {
  test("the job of launchd is a template whose paths are placeholders, and a valid property list once they are replaced; its command of install is in the usage text; the script loads no job", () => {
    expect(existsSync(TEMPLATE)).toBe(true);
    const template = readFileSync(TEMPLATE, "utf8");
    for (const placeholder of ["{{REPO}}", "{{BUN}}", "{{LOG}}"]) expect(template).toContain(placeholder);
    expect(template).toContain("<key>StartInterval</key>");
    // With the placeholders replaced, the file is a property list macOS reads (plutil says so).
    const filled = join(DIR, "lead-watch.plist");
    writeFileSync(filled, template.replaceAll("{{REPO}}", "/Users/someone/typescript/tmax").replaceAll("{{BUN}}", "/Users/someone/.bun/bin/bun").replaceAll("{{LOG}}", "/Users/someone/typescript/tmax-lead-captures/lead-watch.log"));
    const lint = Bun.spawnSync(["plutil", "-lint", filled]);
    expect(lint.exitCode).toBe(0);
    expect(new TextDecoder().decode(lint.stdout)).toContain("OK");
    // No placeholder is left once those three are replaced: the command of install of the usage fills them all.
    expect(readFileSync(filled, "utf8")).not.toContain("{{");
    expect(template).not.toContain("/Users/");
    // The command of install, and the one of unload, are in the usage text, with the name of the template.
    expect(USAGE).toContain("scripts/lead-watch.plist.template");
    expect(USAGE).toContain("launchctl load -w");
    // The command of install, whole: three substitutions and the file it writes.
    expect(USAGE).toContain('sed -e "s|{{REPO}}|$(cd scripts/.. && pwd)|" -e "s|{{BUN}}|$(command -v bun)|" -e "s|{{LOG}}|$(cd scripts/../.. && pwd)/tmax-lead-captures/lead-watch.log|" scripts/lead-watch.plist.template > ~/Library/LaunchAgents/com.tmax.lead-watch.plist');
    expect(USAGE).toContain("launchctl unload -w");
    expect(USAGE).toContain("no job is loaded by this script");
    // The script calls no launchctl: the word is in its text only inside the usage.
    const source = readFileSync(SCRIPT, "utf8");
    expect(source).not.toMatch(/["'`]launchctl/);
    expect(source.match(/launchctl/g)?.length).toBe(USAGE.match(/launchctl/g)?.length);
    // The script starts NO process of its own and writes nothing: `ps` is asked through the door of the
    // runner (`psOf`, scripts/run-bounded.ts), and no file is made, changed or removed, no signal sent.
    expect(source).not.toMatch(/spawnSync\(|Bun\.spawn\(|child_process|writeFileSync|Bun\.write|rmSync|unlinkSync|mkdirSync|renameSync|process\.kill|\.kill\(/);
    expect(source).toContain("psOf");
  });

  test("under a HOME that is not the home of the account, with no folder of the lock named, the watch refuses and says why: it reads no other lock and does not say that the lock is free (#627)", { timeout: 30_000 }, async () => {
    const answer = await settled(watch(["--live"], true));
    expect(answer.exit).toBe(2);
    expect(answer.out).toBe("");
    expect(answer.stderr).toContain(`lead-watch: HOME is ${PRIVATE_HOME}, not the home of the account (`);
    expect(answer.stderr).toContain("Nothing was done.");
    // No folder of a lock was read or made under that HOME.
    expect(existsSync(join(PRIVATE_HOME, ".heavy-run"))).toBe(false);
  });

  test("a test never takes the lock of the machine: the script is started in ONE place, and that door gives a private folder of the lock, or a private HOME when a row opens it with no folder", () => {
    const text = readFileSync(import.meta.path, "utf8");
    expect(text.match(/\[process\.execPath, SCRIPT, /g)?.length).toBe(1);
    const door = text.slice(text.indexOf("const watch = ("), text.indexOf("/** What a run of the script answered. */"));
    expect(door).toContain('"--lock-dir", LOCK');
    // Opened with no folder (the row of #627), the door gives the private HOME of this file.
    expect(door).toContain("[LOCK_DIR_ENV]: noFolder ? undefined : LOCK");
    expect(door).toContain("...(noFolder ? { HOME: PRIVATE_HOME } : {})");
    // launchctl is called by no row: the word is in a string of the script (the usage) and of this file alone as text.
    expect(text.match(/spawnSync\(\[process\.execPath|Bun\.spawn\(\["launchctl/g)).toBeNull();
  });
});

describe("the rule of the grader is in a file (S5, rules/specs.md)", () => {
  test("the rule of the grader is in a file: the section says what is major and what is minor, that an order names the grader and its prompt file, that a dead grader makes a void round, and that a piece keeps its grader", () => {
    const rules = readFileSync(join(REPO, "rules", "specs.md"), "utf8");
    const section = rules.split(/^## /m).find((part) => part.split("\n")[0] === "The grader and the severity");
    expect(section).toBeDefined();
    // The white space of the section is collapsed: a phrase of the rule is never cut by the end of a line.
    const text = (section ?? "").replace(/\s+/g, " ");
    // The severity: major is a criterion not met, or a behaviour by which a person loses work; minor is the text, a name, a built file.
    expect(text).toMatch(/\bMAJOR\b/);
    expect(text).toMatch(/criterion is not met/);
    expect(text).toMatch(/lose work/);
    expect(text).toMatch(/\bMINOR\b/);
    expect(text).toMatch(/the text, a name or a built file/);
    // The grader: the order names it and its prompt file.
    expect(text).toMatch(/order names the grader/);
    expect(text).toMatch(/prompt file/);
    // A dead grader makes a void round, which runs again with the same grader; a piece does not change grader.
    expect(text).toMatch(/grader died is VOID/);
    expect(text).toMatch(/runs again with the same grader/);
    expect(text).toMatch(/does not change grader between its rounds/);
    // One section of the file carries it, and no other section does.
    expect(rules.split(/^## /m).filter((part) => /MAJOR/.test(part)).length).toBe(1);
  });
});

describe("the spec cites rows that are in the tree", () => {
  test("every row the spec cites as evidence is in the tree by its name: each cited title is the start of one row of the file the spec names, and each criterion from C-1 to C-18 cites one", () => {
    const spec = readFileSync(join(REPO, "docs", "specs", "SPEC-533-machine-owner-p2.md"), "utf8");
    const titlesOf = (file: string): string[] => readFileSync(join(REPO, file), "utf8").split("\n").filter((line) => /^\s*test\(/.test(line));
    // A cell of evidence names a file (`test/unit/<file>.test.ts` or `<file>.test.ts`) and, after it, every
    // title it cites in quotes (C-11 cites three rows by one title), each up to its "…".
    const cited = spec
      .split("\n")
      .filter((line) => /^\| C-\d+ \|/.test(line))
      .flatMap((line) => {
        const evidence = line.split("|")[3] ?? "";
        const file = /(?:test\/unit\/)?([a-z0-9-]+\.test\.ts)`/.exec(evidence);
        if (file === null) return [];
        const after = evidence.slice(file.index + file[0].length);
        return [...after.matchAll(/"([^"]+)"/g)].map((m) => ({ file: `test/unit/${file[1]!}`, title: m[1]!.replace(/ ?…$/, "") }));
      });
    expect(cited.length).toBeGreaterThanOrEqual(20);
    const wrong = cited.filter(({ file, title }) => !titlesOf(file).some((line) => line.includes(`test("${title}`)));
    expect(wrong).toEqual([]);
    // Each criterion from C-1 to C-17 names a file of rows (C-18 says "the same row"); C-19 and C-20 are judged from the record.
    expect(new Set(cited.map((one) => one.title)).size).toBe(cited.length);
    for (const id of Array.from({ length: 17 }, (_, i) => `C-${i + 1}`)) expect(spec.split("\n").some((line) => line.startsWith(`| ${id} |`) && line.includes(".test.ts`,")), id).toBe(true);
  });
});