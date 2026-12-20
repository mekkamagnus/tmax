/**
 * @file main-baseline.test.ts
 * @description #533 (RFC-060, piece 2): main measured once by head (`scripts/main-baseline.ts`).
 *   The failures of a head of main are kept in one file beside the repository; a chain compares
 *   its own failures with that file BY NAME (AS ON MAIN, NEW, GONE); a name that is NEW is run
 *   alone once on a tree of main before it is called new.
 *
 *   The rows give the script logs in the shape `bun test` prints through the wrapper of the suite.
 *   The suite itself is never run here: a stand-in prints a log in its place (the hook
 *   MAIN_BASELINE_SUITE_COMMAND), under the real lock and the real runner.
 *
 *   A TEST NEVER writes in the folder of the baselines of the machine, and never takes the lock
 *   of the machine. Every run of the script in this file goes through ONE door, `mb()`, which
 *   gives a private folder of the baselines by the flag and a private folder of the lock by the
 *   environment name; the last row reads this file and keeps it so.
 */

import { afterAll, describe, expect, test } from "bun:test";
/** A process of the script, started by the door: its output and its error output are pipes. */
type Subprocess = import("bun").Subprocess<"ignore", "pipe", "pipe">;

import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { HOLDER, LOCK_DIR_ENV, makeRecordDir, removeRecordDir } from "../../scripts/heavy-run.ts";
import { isAlive, readProcessTable, startTimeOf } from "../../scripts/run-bounded.ts";
import { TMP_MAX_BYTES, USAGE, baselinesFolderOf, lockFolderForTheSuite, patternsFor, whySuiteDidNotEnd, escapeRegex, isInsideRepository, makePrivateTrio, readSuiteLog } from "../../scripts/main-baseline.ts";

const REPO = join(import.meta.dir, "..", "..");
/** The script under test. It is started in ONE place only: `mb()` below. */
const SCRIPT = join(REPO, "scripts", "main-baseline.ts");

/** A private folder; in it the folder of the baselines, the folder of the lock, a home for git, a temp folder too long for a trio. */
const DIR = mkdtempSync(join(tmpdir(), "tmax-mb-"));
const BASE = join(DIR, "baselines");
const LOCK = join(DIR, "lock");
const HOME = join(DIR, "home");
/** A private temp folder too long for a trio of the script (at most 60 bytes): the rows give it by TMPDIR. */
const LONG_TMP = join(DIR, "a-private-temp-folder-that-is-too-long");
for (const folder of [BASE, LOCK, HOME, LONG_TMP]) mkdirSync(folder, { recursive: true });

/** The lock of this test holds no holder and no waiter (the folder of the queue stays, empty, once a waiter has registered). */
const lockFree = (): boolean => readdirSync(LOCK).every((name) => name === "queue") && (!existsSync(join(LOCK, "queue")) || readdirSync(join(LOCK, "queue")).length === 0);

/** Every process of the script this file started. */
const STARTED: Subprocess[] = [];

/** THE door to the script: a private folder of the baselines by the flag (BASE, or a folder a row names to prove a refusal), a private folder of the lock by the environment name. */
const mb = (args: string[], env: Record<string, string | undefined> = {}, cwd: string = DIR, baselines: string = BASE): Subprocess => {
  const proc = Bun.spawn([process.execPath, SCRIPT, ...args, "--baselines", baselines], {
    cwd,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, [LOCK_DIR_ENV]: LOCK, ...env },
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
const run = (args: string[], env: Record<string, string | undefined> = {}, cwd: string = DIR): Promise<Ran> => settled(mb(args, env, cwd));

/** The lines of the output that say a verdict (and nothing else). */
const verdictsOf = (out: string): string[] => out.split("\n").filter((line) => /^(AS ON MAIN|NEW|AS ON MAIN, ALONE|GONE)\s/.test(line));

/** A log in the shape `bun test` prints through the wrapper: a header by file, the line of each failing name, the summary. */
const suiteLog = (opts: { head?: string; fails: { file: string; name: string; ms?: number }[]; pass: number; skip?: number; todo?: number; seconds: number }): string => {
  const skip = opts.skip ?? 0;
  const todo = opts.todo ?? 0;
  const files = new Set(opts.fails.map((one) => one.file)).size + 3;
  const ran = opts.pass + opts.fails.length + skip + todo;
  return [
    ...(opts.head ? [`head ${opts.head} on Sat Dec 19 08:00:00 CST 2026`] : ["$ bun scripts/run-unit-tests.ts"]),
    "run-unit-tests: batch 1/1",
    "bun test v1.4.5 (a7733435c) 8x PARALLEL",
    ...opts.fails.flatMap((one) => [`test/unit/${one.file}:`, "error: expect(received).toBe(expected)", `(fail) ${one.name} [${one.ms ?? 12.5}ms]`]),
    ".".repeat(Math.max(1, opts.pass)),
    ` ${opts.pass} pass`,
    ...(skip ? [` ${skip} skip`] : []),
    ` ${todo} todo`,
    ` ${opts.fails.length} fail`,
    ` ${ran * 34} expect() calls`,
    `Ran ${ran} tests across ${files} files. [${opts.seconds}s]`,
    "",
  ].join("\n");
};

/** Writes a file and answers its path. */
const fileWith = (name: string, text: string): string => {
  const path = join(DIR, name);
  writeFileSync(path, text);
  return path;
};

/** The baseline written for a sha, parsed; `undefined` when no file is there. */
const baselineOf = (sha: string): Record<string, unknown> | undefined => {
  const path = join(BASE, `${sha}.json`);
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>) : undefined;
};

/** Removes the baseline of a sha, so that a row makes it itself. */
const forget = (sha: string): void => rmSync(join(BASE, `${sha}.json`), { force: true });

/** git in a folder, under a private home; fails the row when it does not answer. */
const git = (cwd: string, ...args: string[]): string => {
  const out = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe", env: { ...process.env, HOME, GIT_AUTHOR_NAME: "row", GIT_AUTHOR_EMAIL: "row@example.invalid", GIT_COMMITTER_NAME: "row", GIT_COMMITTER_EMAIL: "row@example.invalid" } });
  if (out.exitCode !== 0) throw new Error(`git ${args.join(" ")} in ${cwd}: exit ${out.exitCode}: ${new TextDecoder().decode(out.stderr)}`);
  return new TextDecoder().decode(out.stdout).trim();
};

/** A private repository on main with the files given. Answers its head. */
const repoAt = (path: string, files: Record<string, string>): string => {
  mkdirSync(path, { recursive: true });
  git(path, "init", "-q", "-b", "main");
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(path, name)), { recursive: true });
    writeFileSync(join(path, name), text);
  }
  // The folder is written in the repository too: two of them made in the same second have different shas.
  writeFileSync(join(path, ".row"), path);
  git(path, "add", "-A");
  git(path, "commit", "-q", "-m", "init");
  return git(path, "rev-parse", "HEAD");
};

/** A sha that is a commit in no repository: for the rows that need the name of a head and nothing else. */
const A = "a".repeat(40);
const B = "b".repeat(40);
/** The suite the stand-ins print, in a FILE (a stand-in takes the path, never the text: the receipt of the runner prints the whole command line into the log), without its first line (make writes that one): three red names in two files. */
const SUITE = join(DIR, "suite.log");
writeFileSync(SUITE, suiteLog({ fails: [{ file: "one.test.ts", name: "red one" }, { file: "two.test.ts", name: "red two" }, { file: "one.test.ts", name: "red three" }], pass: 41, skip: 2, todo: 1, seconds: 1412.93 }));
/** A stand-in for the suite that only prints a log: the file is `$0`, the first word after -c. */
const standInOf = (log: string): string => JSON.stringify(["/bin/sh", "-c", 'cat "$0"', log]);
/** How the trio of a folder too long is refused. */
const TOO_LONG = (folder: string, made: boolean): string => `the private temp folder ${made ? "would be" : "is"} ${Buffer.byteLength(folder) + (made ? 10 : 0)} bytes${made ? ` under ${folder}` : ""}; at most ${TMP_MAX_BYTES}: give a shorter folder (--tmp <folder>)`;

/** The base of the temp files of the user, as the system names it (49 bytes on the machine of the measurements): a trio fits under it, not under the temp folder of a test. */
const realTempBase = (): string => Bun.spawnSync(["getconf", "DARWIN_USER_TEMP_DIR"]).stdout.toString().trim().replace(/\/$/, "");
/** The short folders the rows made, each removed at the end of the file. */
const SHORT_MADE: { folder: string; base: string }[] = [];
/** A SHORT private folder under the real base of the temp files. Its length is asserted before it is used. */
const shortPrivateFolder = (): string => {
  const base = realTempBase();
  const folder = mkdtempSync(join(base, "mb-"));
  SHORT_MADE.push({ folder, base });
  expect(Buffer.byteLength(folder)).toBeLessThanOrEqual(TMP_MAX_BYTES);
  return folder;
};
/** The private bases of the temp files the rows made, each removed at the end of the file. */
const BASES_MADE: string[] = [];
/**
 * A SHORT private BASE for the temp files of a make of ONE row (34 bytes for a trio under it). A row that counts
 * the folders of its base counts only what ITS OWN make made: the real base of the machine is shared by every make
 * of every tab, and one that started or ended in the seconds of a row made these rows red (#654).
 */
const privateBase = (): string => {
  const base = mkdtempSync("/tmp/tmax-mb-base-XXXXXX");
  BASES_MADE.push(base);
  return base;
};

afterAll(() => {
  for (const proc of STARTED) if (proc.exitCode === null && proc.signalCode === null) proc.kill();
  for (const proc of LIVE) if (proc.exitCode === null && proc.signalCode === null) proc.kill();
  // The operand of each removal is validated: the folder is under the base read from the system, and its name is ours.
  for (const { folder, base } of SHORT_MADE) {
    if (dirname(folder) !== base || !basename(folder).startsWith("mb-")) throw new Error(`not removed: ${folder}`);
    rmSync(folder, { recursive: true, force: true });
  }
  // The operand of each removal is validated: the folder is under /tmp, and its name is ours.
  for (const base of BASES_MADE) {
    if (dirname(base) !== "/tmp" || !basename(base).startsWith("tmax-mb-base-")) throw new Error(`not removed: ${base}`);
    rmSync(base, { recursive: true, force: true });
  }
});

describe("make writes one file by head", () => {
  test("make writes one file by head: the sha, the moment, the duration of the suite, how many rows ran, passed, failed and were skipped, and every failing name with its file", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c1");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    const answer = await run(["make"], { MAIN_BASELINE_SUITE_COMMAND: standInOf(SUITE), TMPDIR: realTempBase() }, repo);
    expect(answer.exit).toBe(0);
    expect(answer.out).toContain(`${sha}.json`);
    const baseline = baselineOf(sha);
    expect(baseline?.sha).toBe(sha);
    expect(typeof baseline?.at).toBe("string");
    expect(Number.isFinite(Date.parse(baseline?.at as string))).toBe(true);
    expect(baseline?.from).toBe("suite");
    expect(baseline?.durationMs).toBe(1_412_930);
    expect(baseline?.ran).toBe(47);
    expect(baseline?.files).toBe(5);
    expect(baseline?.pass).toBe(41);
    expect(baseline?.fail).toBe(3);
    expect(baseline?.skip).toBe(2);
    expect(baseline?.todo).toBe(1);
    expect(baseline?.failures).toEqual([
      { name: "red one", file: "test/unit/one.test.ts" },
      { name: "red three", file: "test/unit/one.test.ts" },
      { name: "red two", file: "test/unit/two.test.ts" },
    ]);
    // The log of that suite is kept beside the file, and its first line names the head.
    const log = readFileSync(join(BASE, `${sha}.log`), "utf8");
    expect(log.split("\n")[0]).toMatch(new RegExp(`^head ${sha} `));
    expect(log).toContain("Ran 47 tests across 5 files.");
    expect(answer.stderr).not.toContain("WARNING");
  });
});

/** A process of this file that lives, to hold the private lock by hand; ended with the file. Answers its pid. */
const LIVE: import("bun").Subprocess<"ignore", "ignore", "ignore">[] = [];
const liveProcess = (): number => {
  const proc = Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 1000)"], { stdin: "ignore", stdout: "ignore", stderr: "ignore" });
  LIVE.push(proc);
  return proc.pid!;
};

describe("a head is measured once", () => {

  test("two make on one head started at once run ONE suite: the second waits at the lock, finds the file of the baseline and runs nothing; the log holds one suite", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c2b");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    const count = join(DIR, "count-c2b.txt");
    // The stand-in says when it starts, works a moment, says when it ends: the second make starts while the first suite runs.
    const standIn = JSON.stringify(["/bin/sh", "-c", 'echo start >> "$0"; sleep 1.5; echo end >> "$0"; cat "$1"', count, SUITE]);
    // A `git` on the PATH of the two makes that answers `rev-parse HEAD` two seconds late (F-15): the look of the
    // second `take` for the lock (one a second) then falls for sure in the time between the end of the first chain
    // and what the first `make` does after it. The file is written UNDER the lock, before it is given back.
    const slowGit = join(DIR, "slow-git");
    mkdirSync(slowGit, { recursive: true });
    writeFileSync(join(slowGit, "git"), '#!/bin/sh\n[ "$1" = "rev-parse" ] && [ "$2" = "HEAD" ] && sleep 2\nexec /usr/bin/git "$@"\n');
    chmodSync(join(slowGit, "git"), 0o755);
    const slow = { MAIN_BASELINE_SUITE_COMMAND: standIn, TMPDIR: realTempBase(), PATH: `${slowGit}:/usr/bin:/bin` };
    const first = mb(["make"], slow, repo);
    // Waits until the first suite runs (its count says so), looking ten times a second.
    const end = Date.now() + 20_000;
    while (!existsSync(count) && Date.now() < end) await Bun.sleep(100);
    expect(readFileSync(count, "utf8")).toBe("start\n");
    const second = mb(["make"], slow, repo);
    const [one, two] = await Promise.all([settled(first), settled(second)]);
    expect([one.exit, two.exit]).toEqual([0, 0]);
    expect(one.stderr).toContain("the lock is taken");
    expect(two.stderr).toContain("waiting");
    expect(two.out).toContain("was written while this make waited");
    expect(readFileSync(count, "utf8")).toBe("start\nend\n");
    // The log was opened by ONE process: it holds one suite, and its first line names the head.
    const log = readFileSync(join(BASE, `${sha}.log`), "utf8");
    expect(log.split("\n").filter((line) => line.startsWith("head ")).length).toBe(1);
    expect(log.split("\n").filter((line) => line.startsWith("Ran ")).length).toBe(1);
    expect(baselineOf(sha)?.from).toBe("suite");
    // The lock is free again and the queue is empty.
    expect(lockFree()).toBe(true);
    expect(lockFree()).toBe(true);
  });

  test("a tree that moves while make waits at the lock measures nothing: make says it and exits 2, no suite runs, nothing is written", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c2c");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    const count = join(DIR, "count-c2c.txt");
    // A LIVE holder of the private lock, by hand: make waits behind it.
    const holder = liveProcess();
    mkdirSync(LOCK, { recursive: true });
    expect(makeRecordDir(join(LOCK, HOLDER), { pid: holder, started: startTimeOf(holder)!, label: "a live holder by hand", worktree: DIR, since: new Date().toISOString() })).toBe(true);
    const waiting = mb(["make", "--tmp", shortPrivateFolder()], { MAIN_BASELINE_SUITE_COMMAND: JSON.stringify(["/bin/sh", "-c", 'echo run >> "$0"; cat "$1"', count, SUITE]), TMPDIR: LONG_TMP }, repo);
    // Waits until make is in the queue of the lock, looking ten times a second.
    const end = Date.now() + 20_000;
    while ((!existsSync(join(LOCK, "queue")) || readdirSync(join(LOCK, "queue")).length === 0) && Date.now() < end) await Bun.sleep(200);
    expect(readdirSync(join(LOCK, "queue")).length).toBeGreaterThan(0);
    // The tree moves; the holder goes away.
    git(repo, "commit", "-q", "--allow-empty", "-m", "the tree moved");
    const moved = git(repo, "rev-parse", "HEAD");
    expect(moved).not.toBe(sha);
    expect(removeRecordDir(join(LOCK, HOLDER))).toBe(true);
    const answer = await settled(waiting);
    expect(answer.exit).toBe(2);
    expect(answer.stderr).toContain(`the tree ${realpathSync(repo)} moved while this make waited at the lock: it is at ${moved} now`);
    expect(existsSync(count)).toBe(false);
    expect(baselineOf(sha)).toBeUndefined();
    expect(existsSync(join(BASE, `${sha}.log`))).toBe(false);
    expect(lockFree()).toBe(true);
  });
  test("a head is measured once: when the file of its sha is there, make runs nothing and says so", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c2");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    const count = join(DIR, "count-c2.txt");
    // The stand-in counts its runs: the suite is stood in for once, and once only.
    const standIn = JSON.stringify(["/bin/sh", "-c", 'echo run >> "$0"; cat "$1"', count, SUITE]);
    const first = await run(["make"], { MAIN_BASELINE_SUITE_COMMAND: standIn, TMPDIR: realTempBase() }, repo);
    expect(first.exit).toBe(0);
    const written = readFileSync(join(BASE, `${sha}.json`), "utf8");
    const again = await run(["make"], { MAIN_BASELINE_SUITE_COMMAND: standIn, TMPDIR: realTempBase() }, repo);
    expect(again.exit).toBe(0);
    expect(again.out).toContain("is there already");
    expect(again.out).toContain("nothing runs");
    expect(readFileSync(count, "utf8")).toBe("run\n");
    expect(readFileSync(join(BASE, `${sha}.json`), "utf8")).toBe(written);
    // A baseline read from a log does not write over the file either.
    const fromLog = await run(["make", "--from-log", fileWith("c2.log", `head ${sha} on Sat Dec 19 08:00:00 CST 2026\n${readFileSync(SUITE, "utf8")}`), "--sha", sha], {}, repo);
    expect(fromLog.exit).toBe(0);
    expect(fromLog.out).toContain("is there already");
    expect(readFileSync(join(BASE, `${sha}.json`), "utf8")).toBe(written);
  });
});

describe("a baseline is read from a log", () => {
  test("a baseline is read from a log that is there already: make --from-log writes the file of the sha the log names on its first line, and nothing is run", { timeout: 60_000 }, async () => {
    forget(A);
    const log = fileWith("c3.log", suiteLog({ head: A, fails: [{ file: "one.test.ts", name: "red one" }], pass: 9, seconds: 100.5 }));
    const answer = await run(["make", "--from-log", log, "--sha", A]);
    expect(answer.exit).toBe(0);
    expect(answer.out).toContain("nothing was run");
    const baseline = baselineOf(A);
    expect(baseline?.sha).toBe(A);
    expect(baseline?.from).toBe("log");
    expect(baseline?.durationMs).toBe(100_500);
    expect(baseline?.ran).toBe(10);
    expect(baseline?.pass).toBe(9);
    expect(baseline?.fail).toBe(1);
    expect(baseline?.skip).toBe(0);
    expect(baseline?.todo).toBe(0);
    expect(baseline?.failures).toEqual([{ name: "red one", file: "test/unit/one.test.ts" }]);
    // Nothing took the lock.
    expect(lockFree()).toBe(true);
  });

  test("a log that names another sha on its first line, or none, or that holds no summary, or two, or a summary that does not count its fail lines, writes nothing", { timeout: 60_000 }, async () => {
    const good = suiteLog({ pass: 9, fails: [], seconds: 100 });
    const cases: { name: string; log: string; said: string }[] = [
      { name: "another sha", log: suiteLog({ head: B, pass: 9, fails: [], seconds: 100 }), said: `names ${B} on its first line, not ${A}` },
      { name: "no sha on its first line", log: good, said: "names no sha on its first line" },
      { name: "a sha on a later line, not the first", log: `$ bun scripts/run-unit-tests.ts\nhead ${A} on Sat Dec 19 08:00:00 CST 2026\n 9 pass\n 1 todo\n 0 fail\n 10 expect() calls\nRan 10 tests across 4 files. [100.00s]\n`, said: "names no sha on its first line" },
      { name: "no summary", log: `head ${A} on Sat Dec 19 08:00:00 CST 2026\nbun test v1.4.5\n....`, said: "holds no summary" },
      { name: "two summaries", log: `${good}\n${good}\n`, said: "holds 2 summaries" },
      {
        name: "a summary that does not add up",
        log: `head ${A} on Sat Dec 19 08:00:00 CST 2026\n 9 pass\n 1 todo\n 0 fail\n 10 expect() calls\nRan 12 tests across 4 files. [100.00s]\n`,
        said: "does not add up: 12 ran, 9 pass, 0 fail, 0 skip, 1 todo",
      },
      {
        name: "a summary that does not count its fail lines",
        log: `head ${A} on Sat Dec 19 08:00:00 CST 2026\ntest/unit/one.test.ts:\n(fail) red one [12.50ms]\n 9 pass\n 1 todo\n 0 fail\n 10 expect() calls\nRan 10 tests across 4 files. [100.00s]\n`,
        said: "the summary says 0 fail, the log holds 1 fail line",
      },
    ];
    for (const one of cases) {
      forget(A);
      const answer = await run(["make", "--from-log", fileWith(`c4-${one.name}.log`, one.log), "--sha", A]);
      expect(answer.exit, one.name).toBe(2);
      expect(answer.stderr, one.name).toContain("nothing is written");
      expect(answer.stderr, one.name).toContain(one.said);
      expect(baselineOf(A), one.name).toBeUndefined();
    }
    // --from-log without --sha is a usage that does not stand.
    const noSha = await run(["make", "--from-log", fileWith("c4-good.log", `head ${A} on Sat Dec 19 08:00:00 CST 2026\n${good}`)]);
    expect(noSha.exit).toBe(2);
    expect(noSha.stderr).toContain("names the sha of the log: --sha <sha>");
    expect(baselineOf(A)).toBeUndefined();
  });

  test("a log is read by its fail lines, its summary and the header of a file before them: an absolute header, a name with parentheses, and no time on a line", () => {
    const text = [
      `head ${A} on Sat Dec 19 08:00:00 CST 2026`,
      "/Users/someone/tmax.wt-504-red/test/unit/one.test.ts:",
      "error: expect(received).toBe(expected)",
      "(fail) Editor.saveFile(<file>.md) re-detects markdown-mode — the `:w <file>` path (BUG-77) [16093.12ms]",
      "test/unit/syntax/two.test.ts:",
      "(fail) a name without a time",
      "...",
      " 8987 pass",
      " 10 skip",
      " 1 todo",
      " 2 fail",
      " 309996 expect() calls",
      "Ran 9000 tests across 460 files. [1812.99s]",
      "",
    ].join("\n");
    expect(readSuiteLog(text)).toEqual({
      head: A,
      ran: 9000,
      files: 460,
      pass: 8987,
      fail: 2,
      skip: 10,
      todo: 1,
      durationMs: 1_812_990,
      failures: [
        { name: "Editor.saveFile(<file>.md) re-detects markdown-mode — the `:w <file>` path (BUG-77)", file: "test/unit/one.test.ts" },
        { name: "a name without a time", file: "test/unit/syntax/two.test.ts" },
      ],
    });
    // A pattern that names one row and only it: every character that is a regular expression is escaped.
    expect(escapeRegex("Editor.saveFile(<file>.md) (BUG-77) [x] a|b ^c$ d{2} e+f? *g \\ h")).toBe("Editor\\.saveFile\\(<file>\\.md\\) \\(BUG-77\\) \\[x\\] a\\|b \\^c\\$ d\\{2\\} e\\+f\\? \\*g \\\\ h");
  });
});

describe("compare says of each failure", () => {
  test("compare says of each failure AS ON MAIN or NEW, and GONE of each name of the baseline that is not red; its exit is 0 with no NEW and 1 with one", { timeout: 60_000 }, async () => {
    forget(A);
    const made = await run(["make", "--from-log", fileWith("c5-main.log", suiteLog({ head: A, fails: [{ file: "one.test.ts", name: "red one" }, { file: "two.test.ts", name: "red two" }], pass: 9, seconds: 100 })), "--sha", A]);
    expect(made.exit).toBe(0);
    const withNew = await run(["compare", fileWith("c5-branch.log", suiteLog({ head: B, fails: [{ file: "one.test.ts", name: "red one" }, { file: "three.test.ts", name: "red three" }], pass: 9, seconds: 90 })), "--sha", A]);
    expect(withNew.exit).toBe(1);
    expect(verdictsOf(withNew.out)).toEqual(["AS ON MAIN  red one", "NEW         red three (the run alone was not made: no tree was given (--tree <folder>))", "GONE        red two (on main, not on the branch)"]);
    expect(withNew.out).toContain(`baseline ${A}`);
    expect(withNew.out).toContain("1 as on main, 1 new, 1 gone");
    // No NEW: the exit is 0.
    const noNew = await run(["compare", fileWith("c5-branch-2.log", suiteLog({ fails: [{ file: "two.test.ts", name: "red two" }, { file: "one.test.ts", name: "red one" }], pass: 9, seconds: 90 })), "--sha", A]);
    expect(noNew.exit).toBe(0);
    expect(verdictsOf(noNew.out)).toEqual(["AS ON MAIN  red one", "AS ON MAIN  red two"]);
    expect(noNew.out).toContain("2 as on main, 0 new, 0 gone");
    // A branch whose suite is green: every name of the baseline is GONE.
    const green = await run(["compare", fileWith("c5-branch-3.log", suiteLog({ fails: [], pass: 11, seconds: 90 })), "--sha", A]);
    expect(green.exit).toBe(0);
    expect(verdictsOf(green.out)).toEqual(["GONE        red one (on main, not on the branch)", "GONE        red two (on main, not on the branch)"]);
  });

  test("compare reads the baseline of the merge base of the branch and of origin/main, unless --sha names another head; a sha without a baseline, or a log that cannot be read, is said and nothing is compared", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c6");
    const base = repoAt(repo, { "a.txt": "one\n" });
    git(repo, "checkout", "-q", "-b", "branch");
    writeFileSync(join(repo, "a.txt"), "two\n");
    git(repo, "commit", "-qam", "on the branch");
    const branchHead = git(repo, "rev-parse", "HEAD");
    // origin/main is ANOTHER commit of main, after the one the branch starts from.
    git(repo, "checkout", "-q", "main");
    writeFileSync(join(repo, "a.txt"), "three\n");
    git(repo, "commit", "-qam", "on main after");
    const after = git(repo, "rev-parse", "HEAD");
    git(repo, "update-ref", "refs/remotes/origin/main", after);
    git(repo, "checkout", "-q", "branch");
    expect(git(repo, "merge-base", "HEAD", "origin/main")).toBe(base);
    for (const [sha, name] of [
      [base, "red on the base"],
      [after, "red after"],
    ] as const) {
      forget(sha);
      const made = await run(["make", "--from-log", fileWith(`c6-${sha.slice(0, 7)}.log`, suiteLog({ head: sha, fails: [{ file: "one.test.ts", name }], pass: 9, seconds: 100 })), "--sha", sha], {}, repo);
      expect(made.exit, name).toBe(0);
    }
    const log = fileWith("c6-branch.log", suiteLog({ fails: [{ file: "one.test.ts", name: "red on the base" }, { file: "one.test.ts", name: "of the branch" }], pass: 9, seconds: 90 }));
    const byMergeBase = await run(["compare", log], {}, repo);
    expect(byMergeBase.exit).toBe(1);
    expect(byMergeBase.out).toContain(`baseline ${base}`);
    expect(byMergeBase.out).toContain("AS ON MAIN  red on the base");
    expect(byMergeBase.out).toContain("NEW         of the branch");
    // Read against the baseline of the merge base: it names "red on the base" alone, so nothing is GONE.
    expect(byMergeBase.out).toContain("1 as on main, 1 new, 0 gone");
    const named = await run(["compare", log, "--sha", after], {}, repo);
    expect(named.exit).toBe(1);
    expect(named.out).toContain(`baseline ${after}`);
    expect(named.out).toContain("NEW         red on the base");
    expect(named.out).toContain("GONE        red after (on main, not on the branch)");
    // Where the head comes from is said in the last line (F-3).
    expect(byMergeBase.out).toContain(`baseline ${base} (the merge base of HEAD and origin/main as the copy on this machine stands: nothing is fetched`);
    expect(named.out).toContain(`baseline ${after} (named by --sha)`);
    // The merge base is that of the head THE LOG NAMES: the same log, read from another checkout, gives the same
    // baseline (F-13); the last line says which head it named.
    const other = join(DIR, "repo-c6-other");
    git(DIR, "clone", "-q", repo, other);
    git(other, "checkout", "-q", "--detach", after);
    expect(git(other, "rev-parse", "HEAD")).toBe(after);
    const elsewhere = await run(["compare", fileWith("c6-branch-head.log", suiteLog({ head: branchHead, fails: [{ file: "one.test.ts", name: "red on the base" }, { file: "one.test.ts", name: "of the branch" }], pass: 9, seconds: 90 }))], {}, other);
    expect(elsewhere.exit).toBe(1);
    expect(elsewhere.out).toContain(`baseline ${base} (the merge base of the head the log names (${branchHead.slice(0, 7)}) and origin/main as the copy on this machine stands: nothing is fetched`);
    expect(elsewhere.out).toContain("AS ON MAIN  red on the base");
    // A log that names a head this repository does not know, and no --sha: said, and nothing is compared.
    const unknownHead = await run(["compare", fileWith("c6-branch-unknown.log", suiteLog({ head: B, fails: [], pass: 9, seconds: 90 }))], {}, other);
    expect(unknownHead.exit).toBe(2);
    expect(unknownHead.stderr).toContain("the merge base of the head the log names (bbbbbbb) and origin/main could not be read");
    // Read against the baseline named: two names NEW, one GONE, none as on main.
    expect(named.out).toContain("0 as on main, 2 new, 1 gone");
    expect(named.out.split("\n").filter((line) => /^NEW\s/.test(line)).length).toBe(2);
    expect(named.out.split("\n").filter((line) => /^GONE\s/.test(line)).length).toBe(1);
    // A sha whose baseline was never made: said, and nothing is compared (the exit is 2, not 0 or 1).
    forget(base);
    const none = await run(["compare", log], {}, repo);
    expect(none.exit).toBe(2);
    expect(none.stderr).toContain(`no baseline for ${base}`);
    expect(none.stderr).toContain("make");
    const unreadable = await run(["compare", fileWith("c6-nothing.log", "not a log\n")], {}, repo);
    expect(unreadable.exit).toBe(2);
    expect(unreadable.stderr).toContain("holds no summary");
  });

  test("a comparison does not depend on the order of the lines nor on the times printed: two logs of the same names compare the same", { timeout: 60_000 }, async () => {
    forget(A);
    const made = await run(["make", "--from-log", fileWith("c7-main.log", suiteLog({ head: A, fails: [{ file: "one.test.ts", name: "red one" }], pass: 9, seconds: 100 })), "--sha", A]);
    expect(made.exit).toBe(0);
    const names = [{ file: "one.test.ts", name: "red one", ms: 13.8 }, { file: "two.test.ts", name: "red two", ms: 1.25 }];
    const first = await run(["compare", fileWith("c7-a.log", suiteLog({ head: B, fails: names, pass: 41, seconds: 1412.93 })), "--sha", A]);
    const second = await run(["compare", fileWith("c7-b.log", suiteLog({ fails: [...names].reverse().map((one) => ({ ...one, ms: 999.5 })), pass: 7, skip: 3, seconds: 0.5 })), "--sha", A]);
    expect(first.exit).toBe(1);
    expect(second.exit).toBe(1);
    expect(second.out).toBe(first.out);
  });
});

describe("a name that is not in the baseline is run alone once on the tree of main", () => {

  test("an alone ended by a signal removes the trio it made and ends the run alone it started: SIGTERM to it alone, and no folder and no process of it stays", { timeout: 60_000 }, async () => {
    const count = join(DIR, "count-c16-alone.txt");
    const tree = repoAt(join(DIR, "tree-c16"), {
      "test/unit/slow.test.ts": [
        'import { appendFileSync } from "node:fs";',
        'import { test, expect } from "bun:test";',
        'test("slow, and new on the branch", async (): Promise<void> => {',
        "  await Bun.sleep(30_000);",
        `  appendFileSync(${JSON.stringify(count)}, "ran\\n");`,
        "  expect(1).toBe(1);",
        "});",
        "",
      ].join("\n"),
    });
    forget(tree);
    const made = await run(["make", "--from-log", fileWith("c16-main.log", suiteLog({ head: tree, fails: [], pass: 9, seconds: 100 })), "--sha", tree]);
    expect(made.exit).toBe(0);
    const base = privateBase();
    const trios = (): string[] => readdirSync(base).filter((name) => name.startsWith("mb-")).sort();
    const before = trios();
    // No --tmp: alone makes its trio under the temp folder of the process (the private base of this row).
    const alone = mb(["alone", fileWith("c16-branch.log", suiteLog({ head: B, fails: [{ file: "slow.test.ts", name: "slow, and new on the branch" }], pass: 9, seconds: 90 })), "--sha", tree, "--tree", join(DIR, "tree-c16")], { TMPDIR: base });
    const end = Date.now() + 20_000;
    while (trios().length === before.length && Date.now() < end) await Bun.sleep(100);
    expect(trios().filter((name) => !before.includes(name)).length).toBe(1);
    await Bun.sleep(1500);
    alone.kill();
    expect((await settled(alone)).exit).toBe(143);
    expect(trios()).toEqual(before);
    // The row of the tree never ended, and nothing of the tree runs.
    expect(existsSync(count)).toBe(false);
    const table = readProcessTable() ?? [];
    expect(table.some((row) => row.command.includes(join(DIR, "tree-c16")))).toBe(false);
  });

  test("a name that fails twice in one log is ONE name: read once with the file of its first line, said once, run alone once", { timeout: 120_000 }, async () => {
    const twice = suiteLog({ head: B, fails: [{ file: "alone.test.ts", name: "red on main too" }, { file: "other.test.ts", name: "red on main too" }], pass: 9, seconds: 90 });
    const read = readSuiteLog(twice);
    expect("reason" in read).toBe(false);
    if ("reason" in read) return;
    expect(read.fail).toBe(2);
    // The name is kept with the file of its FIRST line.
    expect(read.failures).toEqual([{ name: "red on main too", file: "test/unit/alone.test.ts" }]);
    const count = join(DIR, "count-c8-twice.txt");
    const tree = treeOf(count, "c8-twice");
    forget(tree.sha);
    const made = await run(["make", "--from-log", fileWith("c8-twice-main.log", suiteLog({ head: tree.sha, fails: [], pass: 9, seconds: 100 })), "--sha", tree.sha]);
    expect(made.exit).toBe(0);
    const answer = await run(["alone", fileWith("c8-twice-branch.log", twice), "--sha", tree.sha, "--tree", tree.path, "--tmp", shortPrivateFolder()], { TMPDIR: LONG_TMP });
    expect(answer.exit).toBe(0);
    expect(verdictsOf(answer.out)).toEqual(["AS ON MAIN, ALONE  red on main too"]);
    expect(answer.out).toContain("1 as on main, 0 new, 0 gone; 1 ran alone, 1 of them red");
    expect(linesOf(count)).toEqual(["red on main too"]);
  });

  test("a row that the log prints with its suite above it is run alone: its name is tried as printed, then with the separator made wide (bun prints `suite > row` and matches its pattern with another separator there), and the summary says how many needed it", { timeout: 120_000 }, async () => {
    const count = join(DIR, "count-c9-suite.txt");
    const path = join(DIR, "tree-c9-suite");
    const sha = repoAt(path, {
      "test/unit/alone.test.ts": [
        'import { appendFileSync } from "node:fs";',
        'import { describe, expect, test } from "bun:test";',
        `const ran = (name: string): void => appendFileSync(${JSON.stringify(count)}, name + "\\n");`,
        'describe("#900 — a suite: with (parens) and [brackets]", () => {',
        '  test("the row in it: red on main too (a name with a dot.test.ts)", (): void => {',
        '    ran("the row in it");',
        '    throw new Error("red on the tree of main");',
        "  });",
        '  test("a neighbour of it", (): void => {',
        '    ran("a neighbour of it");',
        "    expect(1).toBe(1);",
        "  });",
        "});",
        'test("new on the branch: no suite above it", (): void => {',
        '  ran("new on the branch");',
        "  expect(1).toBe(1);",
        "});",
        "",
      ].join("\n"),
    });
    forget(sha);
    const made = await run(["make", "--from-log", fileWith("c9-suite-main.log", suiteLog({ head: sha, fails: [], pass: 9, seconds: 100 })), "--sha", sha]);
    expect(made.exit).toBe(0);
    // The name as a log prints it: the suite, the separator of the log, the row.
    const name = "#900 — a suite: with (parens) and [brackets] > the row in it: red on main too (a name with a dot.test.ts)";
    expect(patternsFor(name)).toEqual([escapeRegex(name), "#900 — a suite: with \\(parens\\) and \\[brackets\\].*the row in it: red on main too \\(a name with a dot\\.test\\.ts\\)"]);
    expect(patternsFor("new on the branch: no suite above it")).toEqual([escapeRegex("new on the branch: no suite above it")]);
    const log = fileWith("c9-suite-branch.log", suiteLog({ head: B, fails: [{ file: "alone.test.ts", name }, { file: "alone.test.ts", name: "new on the branch: no suite above it" }], pass: 9, seconds: 90 }));
    const answer = await run(["alone", log, "--sha", sha, "--tree", path, "--tmp", shortPrivateFolder()], { TMPDIR: LONG_TMP });
    expect(answer.exit).toBe(1);
    expect(verdictsOf(answer.out)).toEqual([`AS ON MAIN, ALONE  ${name}`, `NEW         new on the branch: no suite above it (green alone on ${sha.slice(0, 7)}: red only with its file)`]);
    expect(answer.out).toContain("2 ran alone, 1 of them red, 1 named with the separator of the log made wide");
    // Each row ran ONCE, and the neighbour of the row in the suite never ran.
    expect(linesOf(count).sort()).toEqual(["new on the branch", "the row in it"]);
  });

  test("a name whose pattern names two rows on the tree is believed of neither: the run alone is not made for the comparison, the line says that the name names 2 rows, and what that run printed is not used", { timeout: 120_000 }, async () => {
    const count = join(DIR, "count-c9-tworows.txt");
    const path = join(DIR, "tree-c9-tworows");
    const file = [
      'import { appendFileSync } from "node:fs";',
      'import { describe, test, expect } from "bun:test";',
      `const ran = (name: string): void => appendFileSync(${JSON.stringify(count)}, name + "\\n");`,
      'describe("a", () => {',
      '  test("same row", (): void => {',
      '    ran("first");',
      "    expect(1).toBe(1);",
      "  });",
      "});",
      'describe("a b", () => {',
      '  test("same row", (): void => {',
      '    ran("second");',
      "    expect(1).toBe(1);",
      "  });",
      "});",
      "",
    ].join("\n");
    const sha = repoAt(path, { "test/unit/alone.test.ts": file });
    forget(sha);
    const made = await run(["make", "--from-log", fileWith("c9-tworows-main.log", suiteLog({ head: sha, fails: [], pass: 9, seconds: 100 })), "--sha", sha]);
    expect(made.exit).toBe(0);
    // As printed the name is exact and names nothing; with the separator made wide it names both rows.
    const answer = await run(["alone", fileWith("c9-tworows-branch.log", suiteLog({ head: B, fails: [{ file: "alone.test.ts", name: "a > same row" }], pass: 9, seconds: 90 })), "--sha", sha, "--tree", path, "--tmp", shortPrivateFolder()], { TMPDIR: LONG_TMP });
    expect(answer.exit).toBe(1);
    expect(verdictsOf(answer.out)).toEqual(["NEW         a > same row (the run alone was not made: the name names 2 rows on the tree: not one)"]);
    // bun has no way to count the rows a pattern names without running them: it ran both, once each. Their answer
    // is used for nothing: neither is said AS ON MAIN, ALONE, and neither is said green.
    expect(linesOf(count).sort()).toEqual(["first", "second"]);
  });

  test("a tree that moves while the runs alone are made: the answer of the run that moved the tree is not believed, and the name after the move is not run alone; both stay NEW and the line says that the tree moved", { timeout: 120_000 }, async () => {
    const count = join(DIR, "count-c8-moved.txt");
    const path = join(DIR, "tree-c8-moved");
    const sha = repoAt(path, {
      "test/unit/alone.test.ts": [
        'import { appendFileSync } from "node:fs";',
        'import { spawnSync } from "node:child_process";',
        'import { expect, test } from "bun:test";',
        `const ran = (name: string): void => appendFileSync(${JSON.stringify(count)}, name + "\\n");`,
        'test("the first, red on main too", (): void => {',
        '  ran("the first");',
        // The first run moves the tree (an empty commit) before it fails.
        `  spawnSync("git", ["commit", "-q", "--allow-empty", "-m", "moved during the runs alone"], { cwd: ${JSON.stringify(path)} });`,
        '  throw new Error("red on the tree of main");',
        "});",
        'test("the second, new on the branch", (): void => {',
        '  ran("the second");',
        "  expect(1).toBe(1);",
        "});",
        "",
      ].join("\n"),
    });
    forget(sha);
    const made = await run(["make", "--from-log", fileWith("c8-moved-main.log", suiteLog({ head: sha, fails: [], pass: 9, seconds: 100 })), "--sha", sha]);
    expect(made.exit).toBe(0);
    const log = fileWith("c8-moved-branch.log", suiteLog({ head: B, fails: [{ file: "alone.test.ts", name: "the first, red on main too" }, { file: "alone.test.ts", name: "the second, new on the branch" }], pass: 9, seconds: 90 }));
    const answer = await run(["alone", log, "--sha", sha, "--tree", path, "--tmp", shortPrivateFolder()], { TMPDIR: LONG_TMP });
    expect(answer.exit).toBe(1);
    expect(verdictsOf(answer.out)).toEqual([
      "NEW         the first, red on main too (the run alone was not made: the tree moved while the run alone was made)",
      "NEW         the second, new on the branch (the run alone was not made: the tree moved while the runs alone were made)",
    ]);
    expect(linesOf(count)).toEqual(["the first"]);
  });
  /** A tree of main whose one test file holds a row that is red and a row that is green; each writes its name when it runs. */
  const treeOf = (count: string, label: string): { path: string; sha: string } => {
    const path = join(DIR, `tree-${label}`);
    const sha = repoAt(path, {
      "test/unit/alone.test.ts": [
        'import { appendFileSync } from "node:fs";',
        'import { expect, test } from "bun:test";',
        `const ran = (name: string): void => appendFileSync(${JSON.stringify(count)}, name + "\\n");`,
        'test("red on main too", (): void => {',
        '  ran("red on main too");',
        '  throw new Error("red on the tree of main");',
        "});",
        'test("new on the branch", (): void => {',
        '  ran("new on the branch");',
        "  expect(1).toBe(1);",
        "});",
        "",
      ].join("\n"),
    });
    return { path, sha };
  };
  /** The lines of the file the rows of a tree append to; nothing before the first run. */
  const linesOf = (path: string): string[] => {
    try {
      return readFileSync(path, "utf8").split("\n").filter(Boolean);
    } catch {
      return [];
    }
  };
  /** A log of a branch whose two failures are the two rows of the tree. */
  const branchLog = (second = "new on the branch"): string => suiteLog({ head: B, fails: [{ file: "alone.test.ts", name: "red on main too" }, { file: "alone.test.ts", name: second }], pass: 9, seconds: 90 });

  test("a name that is not in the baseline is run alone once on the tree of main before it is called NEW: one that fails there too is AS ON MAIN, ALONE and is not NEW", { timeout: 120_000 }, async () => {
    const count = join(DIR, "count-c8.txt");
    const tree = treeOf(count, "c8");
    forget(tree.sha);
    const made = await run(["make", "--from-log", fileWith("c8-main.log", suiteLog({ head: tree.sha, fails: [{ file: "other.test.ts", name: "red on main, gone on the branch" }], pass: 9, seconds: 100 })), "--sha", tree.sha]);
    expect(made.exit).toBe(0);
    const log = fileWith("c8-branch.log", branchLog());
    const answer = await run(["alone", log, "--sha", tree.sha, "--tree", tree.path, "--tmp", shortPrivateFolder()], { TMPDIR: LONG_TMP });
    expect(answer.exit).toBe(1);
    expect(verdictsOf(answer.out)).toEqual([
      "AS ON MAIN, ALONE  red on main too",
      `NEW         new on the branch (green alone on ${tree.sha.slice(0, 7)}: red only with its file)`,
      "GONE        red on main, gone on the branch (on main, not on the branch)",
    ]);
    expect(answer.out).toContain("1 as on main, 1 new, 1 gone");
    // Once BY NAME, through the runner: each row of the tree ran ONE time, and it printed its line of the runner.
    expect(linesOf(count).sort()).toEqual(["new on the branch", "red on main too"]);
    expect(answer.stderr).toContain("run-bounded: receipt: limit 4m (one file)");
    expect(answer.stderr).not.toContain("WARNING");
    // compare says the same with --tree; without a tree both stay NEW.
    const compared = await run(["compare", log, "--sha", tree.sha, "--tree", tree.path, "--tmp", shortPrivateFolder()], { TMPDIR: LONG_TMP });
    expect(compared.exit).toBe(1);
    expect(verdictsOf(compared.out)).toEqual(verdictsOf(answer.out));
    expect(linesOf(count).length).toBe(4);
    const bare = await run(["compare", log, "--sha", tree.sha], { TMPDIR: LONG_TMP });
    expect(bare.exit).toBe(1);
    expect(verdictsOf(bare.out).filter((line) => line.startsWith("NEW")).length).toBe(2);
    expect(linesOf(count).length).toBe(4);
  });

  test("without a tree, or with a folder at another sha, or a log that names no file, or a row that is not on the tree, or a temp folder too long, the name stays NEW and the output says that the run alone was not made", { timeout: 120_000 }, async () => {
    const count = join(DIR, "count-c9.txt");
    const tree = treeOf(count, "c9");
    // Another tree, at another sha.
    const otherPath = join(DIR, "tree-c9-other");
    const other = repoAt(otherPath, { "a.txt": "another\n" });
    expect(other).not.toBe(tree.sha);
    forget(tree.sha);
    const made = await run(["make", "--from-log", fileWith("c9-main.log", suiteLog({ head: tree.sha, fails: [], pass: 9, seconds: 100 })), "--sha", tree.sha]);
    expect(made.exit).toBe(0);
    /** A log of a branch whose one failure is the name given, in the file of the tree. */
    const only = (name: string): string => suiteLog({ head: B, fails: [{ file: "alone.test.ts", name }], pass: 9, seconds: 90 });
    const both = ["new on the branch", "red on main too"];
    const atTheTree = ["--tree", tree.path, "--tmp", shortPrivateFolder()];
    const cases: { name: string; args: string[]; log: string; names: string[]; why: string }[] = [
      { name: "no tree", args: [], log: branchLog(), names: both, why: "no tree was given (--tree <folder>)" },
      { name: "a tree at another sha", args: ["--tree", otherPath, "--tmp", shortPrivateFolder()], log: branchLog(), names: both, why: `the tree ${otherPath} is at ${other}, not at the sha of the baseline ${tree.sha}` },
      {
        name: "a log that names no file",
        args: atTheTree,
        log: `head ${B} on Sat Dec 19 08:00:00 CST 2026\n(fail) a name without a file [12.50ms]\n 9 pass\n 1 todo\n 1 fail\n 11 expect() calls\nRan 11 tests across 4 files. [90.00s]\n`,
        names: ["a name without a file"],
        why: "the log names no file for it",
      },
      { name: "a row that is not on the tree", args: atTheTree, log: only("a name that is on no tree"), names: ["a name that is on no tree"], why: "the row is not on the tree: the pattern matched 0 tests" },
      { name: "a temp folder too long", args: ["--tree", tree.path], log: branchLog(), names: both, why: TOO_LONG(LONG_TMP, true) },
    ];
    for (const one of cases) {
      const answer = await run(["alone", fileWith(`c9-${one.name}.log`, one.log), "--sha", tree.sha, ...one.args], { TMPDIR: LONG_TMP });
      expect(answer.exit, one.name).toBe(1);
      const news = verdictsOf(answer.out).filter((line) => !line.startsWith("GONE"));
      expect(news, one.name).toEqual(one.names.map((name) => `NEW         ${name} (the run alone was not made: ${one.why})`));
    }
    // In none of these did a row of the tree run.
    expect(linesOf(count)).toEqual([]);
    // A folder too long GIVEN by --tmp, with the tree at the sha of the baseline: said by its own length.
    const given = await run(["alone", fileWith("c9-given.log", branchLog()), "--sha", tree.sha, "--tree", tree.path, "--tmp", LONG_TMP], { TMPDIR: LONG_TMP });
    expect(given.exit).toBe(1);
    expect(verdictsOf(given.out).filter((line) => !line.startsWith("GONE"))).toEqual(both.map((name) => `NEW         ${name} (the run alone was not made: ${TOO_LONG(LONG_TMP, false)})`));
    expect(linesOf(count)).toEqual([]);
  });
});

describe("the suite of make", () => {

  test("a make ended by a signal removes the trio it made and ends what it started: SIGTERM to make alone ends the chain under the lock, and no folder and no process of it stays", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c16");
    repoAt(repo, { "a.txt": "one\n" });
    const base = privateBase();
    /** The trio folders under the base of the machine, by name. */
    const trios = (): string[] => readdirSync(base).filter((name) => name.startsWith("mb-")).sort();
    const before = trios();
    // A stand-in that says when it runs (the pid of its leader) and works long enough to be interrupted.
    const marker = join(DIR, "c16-marker");
    const standIn = JSON.stringify(["/bin/sh", "-c", 'echo "$$" > "$0"; sleep 40', marker]);
    const make = mb(["make"], { MAIN_BASELINE_SUITE_COMMAND: standIn, TMPDIR: base }, repo);
    // Waits until the suite runs (its marker is there) and make has made its trio under the base.
    const end = Date.now() + 20_000;
    while ((!existsSync(marker) || trios().length === before.length) && Date.now() < end) await Bun.sleep(100);
    expect(existsSync(marker)).toBe(true);
    expect(trios().filter((name) => !before.includes(name)).length).toBe(1);
    make.kill();
    expect((await settled(make)).exit).toBe(143);
    expect(trios()).toEqual(before);
    // The leader of the suite is gone, and the lock is free.
    expect(isAlive(Number(readFileSync(marker, "utf8").trim()))).toBe(false);
    expect(lockFree()).toBe(true);
  });
  /** A stand-in for the suite that writes what it sees: its settings, its parent and the parent of its parent, the lock. */
  const WATCHER = join(DIR, "watcher.sh");
  writeFileSync(
    WATCHER,
    [
      "#!/bin/sh",
      "# Usage: watcher.sh <what it saw> <the log it prints>",
      "P=$(ps -o ppid= -p $$ | tr -d ' ')",
      "G=$(ps -o ppid= -p $P | tr -d ' ')",
      "{",
      '  echo "tmp=$TMPDIR"',
      '  echo "home=$HOME"',
      '  echo "socket=$TMAX_SOCKET"',
      '  echo "parent=$P $(ps -o command= -p $P)"',
      '  echo "grand=$G $(ps -o command= -p $G)"',
      // The parent of the grand: the take that holds the lock (the suite, the runner, the step under the lock, the take).
      "  echo \"great=$(ps -o ppid= -p $G | tr -d ' ') $(ps -o command= -p $(ps -o ppid= -p $G | tr -d ' '))\"",
      '  echo "holder_pid=$(cat "$TMAX_HEAVY_LOCK_DIR/holder/pid" 2>/dev/null)"',
      '  echo "holder_label=$(cat "$TMAX_HEAVY_LOCK_DIR/holder/label" 2>/dev/null)"',
      // How many waiters the queue holds (the folder of the queue stays, empty, once it is made).
      "  echo \"queue=$(ls \"$TMAX_HEAVY_LOCK_DIR/queue\" 2>/dev/null | wc -l | tr -d ' ')\"",
      '  echo "lock_dir=${TMAX_HEAVY_LOCK_DIR:-none}"',
      '  echo "home_lock=$([ -d "$HOME/.heavy-run" ] && echo there || echo none)"',
      '} > "$1"',
      'echo "run-unit-tests: batch 1/1"',
      'cat "$2"',
      "",
    ].join("\n"),
  );
  /** What the watcher saw, by name. */
  const seenIn = (path: string): Record<string, string> =>
    Object.fromEntries(
      readFileSync(path, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
    );

  test("the suite of make takes the lock of the machine and goes through the runner, with a private temp folder, home and socket under a folder of at most 60 bytes", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c10");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    const seen = join(DIR, "seen-c10.txt");
    const trio = shortPrivateFolder();
    const answer = await run(["make", "--tmp", trio], { MAIN_BASELINE_SUITE_COMMAND: JSON.stringify(["/bin/sh", WATCHER, seen, SUITE]) }, repo);
    expect(answer.exit).toBe(0);
    const log = readFileSync(join(BASE, `${sha}.log`), "utf8");
    expect(log.split("\n")[0]).toMatch(new RegExp(`^head ${sha} `));
    // The lock says that it is taken on the error output of make (the chain has the streams of make): not in the log.
    expect(answer.stderr).toContain(`the lock is taken for "main-baseline ${sha}"`);
    expect(log).toContain("run-bounded: receipt: limit 40m (a suite)");
    const saw = seenIn(seen);
    expect(saw.tmp).toBe(trio);
    expect(saw.home).toBe(join(trio, "h"));
    expect(saw.socket).toBe(join(trio, "s"));
    expect(saw.parent).toMatch(/run-bounded\.ts --kind suite -- /);
    // The suite runs under the runner, under THE STEP UNDER THE LOCK (this script, which writes the file before
    // the lock is given back), under the take. `ps` prints the words of a command without their quotes.
    expect(saw.grand).toMatch(/main-baseline\.ts under-the-lock /);
    expect(saw.great).toMatch(new RegExp(`heavy-run\\.ts take --label main-baseline ${sha} -- `));
    // While the suite ran, the lock was held by the take, and the suite was alone: no waiter.
    expect(saw.holder_pid).toBe(saw.great!.split(" ")[0]);
    expect(saw.holder_label).toBe(`main-baseline ${sha}`);
    expect(saw.queue).toBe("0");
    // The lock was the one named to make (the folder of this test), and no lock was made under the home of the trio.
    expect(saw.lock_dir).toBe(LOCK);
    expect(saw.home_lock).toBe("none");
    // The lock is free again; the folder given by --tmp is the caller's and stays.
    expect(lockFree()).toBe(true);
    expect(existsSync(trio)).toBe(true);
    expect((baselineOf(sha)?.failures as unknown[]).length).toBe(3);
  });

  test("a trio the script makes itself is under the base of the temp files, at most 60 bytes, and is gone when make ends; a folder given by --tmp is left to the caller", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c10b");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    const seen = join(DIR, "seen-c10b.txt");
    const base = privateBase();
    const before = readdirSync(base).filter((name) => name.startsWith("mb-")).length;
    // No --tmp: the script makes its trio under the temp folder it finds (here: the private base of this row).
    const answer = await run(["make"], { MAIN_BASELINE_SUITE_COMMAND: JSON.stringify(["/bin/sh", WATCHER, seen, SUITE]), TMPDIR: base }, repo);
    expect(answer.exit).toBe(0);
    const saw = seenIn(seen);
    expect(saw.tmp?.startsWith(`${base}/mb-`)).toBe(true);
    expect(Buffer.byteLength(saw.tmp!)).toBeLessThanOrEqual(60);
    expect(saw.home).toBe(join(saw.tmp!, "h"));
    expect(saw.socket).toBe(join(saw.tmp!, "s"));
    expect(existsSync(saw.tmp!)).toBe(false);
    expect(readdirSync(base).filter((name) => name.startsWith("mb-")).length).toBe(before);
    expect(baselineOf(sha)?.sha).toBe(sha);
  });

  test("the lock the suite of make takes is named by make to the suite from ITS OWN environment: a make under a home that is not the home of the account, with no folder named, refuses before it makes anything; one that names a folder takes THAT folder", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c10c");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    const seen = join(DIR, "seen-c10c.txt");
    // No folder of the lock is named to make, and its HOME is a private home of this row: the suite would take the lock
    // under THAT home alone, beside every heavy run of the machine (#627). So make refuses, and before it makes anything.
    const home = join(DIR, "home-for-make");
    mkdirSync(home, { recursive: true });
    const base = privateBase();
    const before = readdirSync(base).filter((name) => name.startsWith("mb-")).length;
    const command = { MAIN_BASELINE_SUITE_COMMAND: JSON.stringify(["/bin/sh", WATCHER, seen, SUITE]) };
    const refused = await run(["make"], { ...command, [LOCK_DIR_ENV]: undefined, HOME: home, TMPDIR: base }, repo);
    expect(refused.exit).toBe(2);
    expect(refused.stderr).toContain(`HOME is ${home}, not the home of the account (`);
    expect(refused.stderr).toContain("nothing runs");
    // Nothing ran and nothing stayed: no suite was seen, no baseline and no log were written, no trio was left, and no folder of a lock is under that home.
    expect(existsSync(seen)).toBe(false);
    expect(existsSync(join(BASE, `${sha}.json`))).toBe(false);
    expect(existsSync(join(BASE, `${sha}.log`))).toBe(false);
    expect(readdirSync(base).filter((name) => name.startsWith("mb-")).length).toBe(before);
    expect(existsSync(join(home, ".heavy-run"))).toBe(false);
    // The same make under that home, with a folder named: the suite takes THAT folder, and none under the home.
    const answer = await run(["make", "--tmp", shortPrivateFolder()], { ...command, [LOCK_DIR_ENV]: LOCK, HOME: home }, repo);
    expect(answer.exit).toBe(0);
    expect(answer.stderr).toContain(`the lock the suite takes is ${LOCK}`);
    const saw = seenIn(seen);
    expect(saw.lock_dir).toBe(LOCK);
    expect(saw.home_lock).toBe("none");
    expect(saw.holder_pid).toBe(saw.great!.split(" ")[0]);
    expect(saw.holder_label).toBe(`main-baseline ${sha}`);
    expect(lockFree()).toBe(true);
    expect(existsSync(join(home, ".heavy-run"))).toBe(false);
    // The folder of the lock, read from an environment: the one named, else the one of the home of the process; under a private HOME, the reason.
    const folderOf = (env: Record<string, string | undefined>): string => {
      const read = lockFolderForTheSuite(env);
      if (!("folder" in read)) throw new Error(`refused: ${read.reason}`);
      return read.folder;
    };
    expect(folderOf({ [LOCK_DIR_ENV]: "/a/private/lock" })).toBe("/a/private/lock");
    expect(folderOf({ [LOCK_DIR_ENV]: undefined })).toBe(join(homedir(), ".heavy-run"));
    const why = lockFolderForTheSuite({ HOME: home });
    expect("reason" in why && why.reason.startsWith(`HOME is ${home}, not the home of the account (`), JSON.stringify(why)).toBe(true);
  });


  test("a tree that moves while the suite runs measures nothing: make exits 1, says it, writes no file and keeps the log", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c2d");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    // The stand-in commits in the tree (an empty commit) before it prints the log of a suite.
    const standIn = JSON.stringify(["/bin/sh", "-c", 'git -c user.name=p -c user.email=p@x -C "$0" commit -q --allow-empty -m "moved during the suite" >/dev/null 2>&1; cat "$1"', repo, SUITE]);
    const answer = await run(["make"], { MAIN_BASELINE_SUITE_COMMAND: standIn, TMPDIR: realTempBase() }, repo);
    expect(answer.exit).toBe(1);
    expect(answer.stderr).toContain(`the tree ${realpathSync(repo)} moved while the suite ran: it is at ${git(repo, "rev-parse", "HEAD")} now, not at ${sha}: nothing is written`);
    expect(answer.stderr).toContain("the measure of two heads");
    expect(baselineOf(sha)).toBeUndefined();
    expect(existsSync(join(BASE, `${sha}.log`))).toBe(true);
    expect(lockFree()).toBe(true);
  });
  test("a suite the runner could not start is no measure: make exits 1, says why, writes no file and keeps the log; the exits of the runner that mean a run did not end by itself are six, and 0 and 1 are not among them", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c11b");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    // A file that is there and is not a program: the runner answers 127 (the lock says "the command could not be started").
    const notAProgram = fileWith("not-a-program", "a file that is not a program\n");
    const answer = await run(["make", "--tmp", shortPrivateFolder()], { MAIN_BASELINE_SUITE_COMMAND: JSON.stringify([notAProgram]) }, repo);
    expect(answer.exit).toBe(1);
    expect(answer.stderr).toContain("the suite could not be started (exit 127): nothing is written");
    expect(answer.stderr).toContain("The log is kept");
    expect(baselineOf(sha)).toBeUndefined();
    expect(existsSync(join(BASE, `${sha}.log`))).toBe(true);
    expect(lockFree()).toBe(true);
    for (const [exit, why] of [[124, "limit"], [127, "started"], [129, "SIGHUP"], [130, "SIGINT"], [143, "SIGTERM"], [70, "failure of the runner"]] as const) expect(whySuiteDidNotEnd(exit)).toContain(why);
    for (const exit of [0, 1, 2, 128]) expect(whySuiteDidNotEnd(exit)).toBeUndefined();
  });

  test("a private temp folder of exactly 60 bytes is taken and one of 61 is refused by its length; a trio that would be 61 bytes is not made; a folder given by a relative --tmp is measured where it leads", { timeout: 90_000 }, async () => {
    const trio = shortPrivateFolder();
    const sixty = join(trio, "h");
    const sixtyOne = join(trio, "hh");
    mkdirSync(sixty);
    mkdirSync(sixtyOne);
    expect([trio, sixty, sixtyOne].map((folder) => Buffer.byteLength(folder))).toEqual([58, 60, 61]);
    const env = (seen: string) => ({ MAIN_BASELINE_SUITE_COMMAND: JSON.stringify(["/bin/sh", WATCHER, seen, SUITE]), TMPDIR: LONG_TMP });
    // 60 bytes: taken.
    const seen60 = join(DIR, "seen-60.txt");
    const repo60 = join(DIR, "repo-c60");
    repoAt(repo60, { "a.txt": "one\n" });
    const taken = await run(["make", "--tmp", sixty], env(seen60), repo60);
    expect(taken.exit).toBe(0);
    expect(seenIn(seen60).tmp).toBe(sixty);
    // 61 bytes: refused by its length before anything starts.
    const seen61 = join(DIR, "seen-61.txt");
    const repo61 = join(DIR, "repo-c61");
    repoAt(repo61, { "a.txt": "one\n" });
    const refused = await run(["make", "--tmp", sixtyOne], env(seen61), repo61);
    expect(refused.exit).toBe(2);
    expect(refused.stderr).toContain("the private temp folder is 61 bytes; at most 60");
    expect(existsSync(seen61)).toBe(false);
    // A relative --tmp is one letter, and a folder: it is measured where it leads — the working folder of
    // make, by its physical path (eight bytes longer here than by the way it is spelled). Before the fix it
    // counted one byte and was taken.
    const relative = await run(["make", "--tree", repo61, "--tmp", "."], env(seen61), sixtyOne);
    expect(relative.exit).toBe(2);
    expect(relative.stderr).toContain(`the private temp folder is ${Buffer.byteLength(realpathSync(sixtyOne))} bytes; at most 60`);
    expect(existsSync(seen61)).toBe(false);
    // A trio that would be 61 bytes under a base of 51 (the base of the machine is 48): refused, and nothing is made (the base need not be there).
    const base = join(realTempBase(), "ab");
    expect(Buffer.byteLength(base)).toBe(51);
    expect(makePrivateTrio(base)).toEqual({ reason: TOO_LONG(base, true) });
    expect(existsSync(base)).toBe(false);
  });

  test("a tree at another sha than the one make is to measure, or a private temp folder of more than 60 bytes, is refused before anything starts", { timeout: 60_000 }, async () => {
    const repo = join(DIR, "repo-c11");
    const sha = repoAt(repo, { "a.txt": "one\n" });
    const seen = join(DIR, "seen-c11.txt");
    const env = { MAIN_BASELINE_SUITE_COMMAND: JSON.stringify(["/bin/sh", WATCHER, seen, SUITE]) };
    const other = await run(["make", "--sha", B], env, repo);
    expect(other.exit).toBe(2);
    expect(other.stderr).toContain(`the tree ${realpathSync(repo)} is at ${sha}, not at ${B}`);
    expect(existsSync(seen)).toBe(false);
    const tooLong = await run(["make", "--tmp", LONG_TMP], env, repo);
    expect(tooLong.exit).toBe(2);
    expect(tooLong.stderr).toContain(TOO_LONG(LONG_TMP, false));
    expect(existsSync(seen)).toBe(false);
    // Nothing took the lock, and nothing was written.
    expect(lockFree()).toBe(true);
    expect(readdirSync(BASE).filter((name) => name.startsWith(sha) || name.startsWith(B))).toEqual([]);
  });

  test("the usage text gives the whole command: the lock, the runner, the suite, and the limit of 60 bytes", () => {
    expect(USAGE).toContain('bun scripts/heavy-run.ts take --label "main-baseline <sha>" -- bun scripts/run-bounded.ts --kind suite -- bun scripts/run-unit-tests.ts');
    expect(USAGE).toContain("60 bytes");
    expect(USAGE).toContain("TMAX_HEAVY_LOCK_DIR");
    expect(USAGE).toContain("make [--sha <sha>] [--tree <folder>] [--baselines <folder>] [--tmp <folder>]");
    expect(USAGE).toContain("compare <log> [--sha <sha>] [--tree <folder>] [--tmp <folder>]");
    expect(USAGE).toContain("--baselines <folder>");
  });

  test("a private temp folder is made under the base given, ten bytes longer than the base, with its home beside its socket; one that would be over 60 bytes is refused and not made", () => {
    const base = realTempBase();
    const trio = makePrivateTrio(base);
    expect(TMP_MAX_BYTES).toBe(60);
    expect("reason" in trio).toBe(false);
    if ("reason" in trio) return;
    SHORT_MADE.push({ folder: trio.tmp, base });
    expect(trio.tmp.startsWith(`${base}/mb-`)).toBe(true);
    expect(basename(trio.tmp).length).toBe("mb-".length + 6);
    expect(Buffer.byteLength(trio.tmp)).toBeLessThanOrEqual(TMP_MAX_BYTES);
    expect(existsSync(trio.home)).toBe(true);
    expect(trio.home).toBe(join(trio.tmp, "h"));
    expect(trio.socket).toBe(join(trio.tmp, "s"));
    const refused = makePrivateTrio(LONG_TMP);
    expect(refused).toEqual({ reason: TOO_LONG(LONG_TMP, true) });
    expect(readdirSync(LONG_TMP)).toEqual([]);
  });
});

describe("the folder of the baselines", () => {

  test("a folder of the baselines inside the repository is refused at the door (exit 2): a make with such a folder runs nothing", { timeout: 30_000 }, async () => {
    const repo = join(DIR, "repo-c18");
    repoAt(repo, { "a.txt": "one\n" });
    const inside = join(repo, "baselines");
    const count = join(DIR, "count-c18.txt");
    const answer = await settled(mb(["make"], { MAIN_BASELINE_SUITE_COMMAND: JSON.stringify(["/bin/sh", "-c", 'echo run >> "$0"', count]) }, repo, inside));
    expect(answer.exit).toBe(2);
    expect(answer.stderr).toContain("the baselines live outside the repository");
    expect(answer.stderr).toContain(inside);
    expect(existsSync(count)).toBe(false);
    expect(existsSync(inside)).toBe(false);
    expect(readdirSync(LOCK).filter((name) => name !== "queue")).toEqual([]);
  });

  test("--help prints the usage and exits 0; an option that is not one of the script, or one without a value, is refused (exit 2)", { timeout: 30_000 }, async () => {
    const help = await run(["--help"]);
    expect(help.exit).toBe(0);
    expect(help.out).toContain("Usage:");
    expect(help.out).toContain("--baselines <folder>");
    expect(help.stderr).toBe("");
    const unknown = await run(["make", "--no-such-option"]);
    expect(unknown.exit).toBe(2);
    expect(unknown.stderr).toContain("not an option of main-baseline: --no-such-option");
    const noValue = await run(["make", "--sha"]);
    expect(noValue.exit).toBe(2);
    expect(noValue.stderr).toContain("--sha gives a value");
  });
  test("the folder of the baselines is the sibling of the repository by default (tmax-lead-captures/baselines beside it), outside the repository, and one inside the repository is told apart", () => {
    expect(baselinesFolderOf("/Users/someone/typescript/tmax.wt-533")).toBe("/Users/someone/typescript/tmax-lead-captures/baselines");
    const here = baselinesFolderOf(REPO);
    expect(here).toBe(join(dirname(realpathSync(REPO)), "tmax-lead-captures", "baselines"));
    expect(isInsideRepository(here, REPO)).toBe(false);
    expect(isInsideRepository(join(REPO, "baselines"), REPO)).toBe(true);
    expect(isInsideRepository(REPO, REPO)).toBe(true);
    expect(isInsideRepository(join(DIR, "baselines"), REPO)).toBe(false);
    // Two spellings of one folder compare equal: on this machine `/var` is a link to `/private/var`, and git
    // names the real one. A folder that is not there yet is placed by the nearest one that is.
    expect(realpathSync(DIR)).not.toBe(DIR);
    expect(isInsideRepository(DIR, realpathSync(DIR))).toBe(true);
    expect(isInsideRepository(join(DIR, "not-there-yet", "baselines"), realpathSync(DIR))).toBe(true);
  });

  test("a test never writes in the folder of the machine, and never takes the lock of the machine: the script is started in ONE place, and that door gives a private folder of each", () => {
    const text = readFileSync(import.meta.path, "utf8");
    expect(text.match(/\[process\.execPath, SCRIPT, /g)?.length).toBe(1);
    const door = text.slice(text.indexOf("const mb = ("), text.indexOf("/** What a run of the script answered. */"));
    expect(door).toContain('"--baselines", baselines');
    // The folder is BASE unless a row names another.
    expect(door).toContain("baselines: string = BASE");
    expect(door).toContain("[LOCK_DIR_ENV]: LOCK");
  });
});
