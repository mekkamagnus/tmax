#!/usr/bin/env bun
/**
 * @file main-baseline.ts
 * @description MAIN MEASURED ONCE BY HEAD (RFC-060, S3). The failures of a head of main are
 *              measured once, under the lock, and kept in a file beside the repository; a chain
 *              compares its own failures with that file BY NAME and says of each AS ON MAIN, NEW
 *              or GONE; a name that is NEW is run alone once on a tree of main before it is
 *              called new.
 *
 *              Why: a suite of main is not green (28 red of 9,026 on 2026-12-19, and 21 with a
 *              short private temp folder), and every branch that lands ran a suite of main to
 *              learn the same names. Two landings on the same head run ONE suite of main.
 *
 * Usage:
 *   bun scripts/main-baseline.ts make [--sha <sha>] [--tree <folder>] [--baselines <folder>] [--tmp <folder>]
 *   bun scripts/main-baseline.ts make --from-log <log> --sha <sha> [--baselines <folder>]
 *   bun scripts/main-baseline.ts compare <log> [--sha <sha>] [--tree <folder>] [--tmp <folder>] [--baselines <folder>]
 *   bun scripts/main-baseline.ts alone   <log> [--sha <sha>] [--tree <folder>] [--tmp <folder>] [--baselines <folder>]
 *
 *   make            measures the failures of a head of main ONCE and writes <baselines>/<sha>.json:
 *                   the sha, the moment, how long the suite ran, how many rows ran, passed, failed
 *                   and were skipped, and every failing name with its file. The log of that suite is
 *                   kept beside it (<sha>.log). When the file of that sha is there already, nothing
 *                   runs. Without --sha, the head of the tree is measured; without --tree, the
 *                   working folder. A tree at another sha is refused.
 *                   The suite takes the lock of the machine and goes through the runner:
 *                     bun scripts/heavy-run.ts take --label "main-baseline <sha>" -- \
 *                       bun scripts/run-bounded.ts --kind suite -- bun scripts/run-unit-tests.ts
 *                   with a private HOME, TMPDIR and TMAX_SOCKET under a folder of at most 60 bytes
 *                   (the rows of #504 refuse a socket path over 100 bytes, and the wrapper of the
 *                   suite adds 23 to TMPDIR). make makes that folder itself; --tmp gives one.
 *   make --from-log measures nothing: the baseline is read from a log of the suite that is there
 *                   already. The log must name the sha given on its FIRST line (`head <sha> ...`),
 *                   or nothing is written.
 *   compare <log>   reads the failures of the suite of a branch BY NAME and the baseline of the
 *                   merge base of the head the log names on its first line (else of the HEAD of
 *                   the working folder) and origin/main (--sha names another head; that copy
 *                   of origin/main is the one on THIS machine: nothing is fetched — git fetch
 *                   origin first, or name the head; the last line says where the head comes from). Of each
 *                   failure it says AS ON MAIN or NEW, and GONE of each name of the baseline that
 *                   is not red on the branch. Exit 0 when no name is NEW, 1 when one is.
 *   alone <log>     the same comparison, where every NEW name is run ALONE once on the tree given
 *                   by --tree, a checkout of main at the sha of the baseline: the row by its name,
 *                   through the runner, with a private temp folder of at most 60 bytes. A name that
 *                   fails there too is AS ON MAIN, ALONE and is not NEW. compare --tree does the
 *                   same. Without a tree, or with a folder at another sha, the name stays NEW and
 *                   the line says that the run alone was not made, and why.
 *
 *   --baselines <folder>   where the baselines live: tmax-lead-captures/baselines BESIDE the
 *                          repository by default (the measure of THIS machine, not a file of the
 *                          project). A folder inside the repository is refused.
 *
 * The exit is 2 when nothing could be done (a usage that does not stand, a log that cannot be
 * read, a sha without a baseline): 0 and 1 say what the comparison found. A baseline is a
 * measure, not a gate: make exits 0 with a suite that has failures.
 *
 * A TEST never writes in the folder of the baselines of the machine and never takes the lock of
 * the machine: it gives --baselines <folder>, and TMAX_HEAVY_LOCK_DIR names a folder of the lock
 * (rules/machine.md).
 */

import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { LOCK_DIR_ENV, lockDirOf } from "./heavy-run.ts";
import type { LockFolder } from "./heavy-run.ts";
import { EXIT_ENDED_BY_LIMIT, LIMIT_MS, codeOfSignal, formatDuration } from "./run-bounded.ts";

/** At most this many bytes for the private temp folder of a suite or of a run alone (SPEC-533 p2, C-8). */
export const TMP_MAX_BYTES = 60;

/** The folder of the captures of the lead, beside the folder of the repository. */
export const CAPTURES_FOLDER = "tmax-lead-captures";

/** A hook of the tests: the command that stands in for the suite (a JSON array of words). Nothing is stood in for when it is not set. */
const SUITE_COMMAND_HOOK = "MAIN_BASELINE_SUITE_COMMAND";

/** The runner, the lock and the wrapper of the suite, of THIS repository (a tree of main may be older than they are). */
const RUNNER = join(import.meta.dir, "run-bounded.ts");
const HEAVY_RUN = join(import.meta.dir, "heavy-run.ts");
const SUITE_COMMAND = join(import.meta.dir, "run-unit-tests.ts");
/** This script itself: under the lock, `take` runs it as THE STEP UNDER THE LOCK (see UNDER_THE_LOCK). */
const SELF = join(import.meta.dir, "main-baseline.ts");

/** The shape of the summary line of `bun test`, as the log of a suite that ended holds it once. */
const SUMMARY = "Ran <n> tests across <m> files. [<s>s]";

/** A failing row of a suite: its name, and the file the log names for it ("" when the log names none). */
export interface Failure {
  name: string;
  file: string;
}

/** What the summary of a suite says. */
export interface SuiteCount {
  ran: number;
  files: number;
  pass: number;
  fail: number;
  skip: number;
  todo: number;
  /** How long the suite ran, in milliseconds. */
  durationMs: number;
}

/** A log of the suite of a branch, as it is read. */
export interface SuiteLog extends SuiteCount {
  /** The sha the first line of the log names (`head <sha> ...`); `undefined` when it names none. */
  head: string | undefined;
  failures: Failure[];
}

/** A baseline: the failures of one head of main, in a file. */
export interface Baseline extends SuiteCount {
  sha: string;
  /** The moment of the measure (ISO): the start of the suite, read under the lock; for a baseline read from a log, the moment it was read. */
  at: string;
  /** `suite`: a suite ran for it. `log`: it was read from a log that was there already. */
  from: "suite" | "log";
  /** Every failing name, by name. */
  failures: Failure[];
}

/** A private trio for a run: the temp folder, the home and the socket. `made`: the folder was made here, and is removed at the end. */
export interface Trio {
  tmp: string;
  home: string;
  socket: string;
  made: boolean;
}

/** The text without the colours of a terminal and without the ends of line of Windows. */
const plain = (text: string): string => text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").replace(/\r/g, "");

/** The order of the code points of two texts: the same on every machine (the order of a locale is not). */
const byCode = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** A line of a log that says a failure: `(fail) <name> [N ms]`. The name is taken without its time. */
const failureIn = (line: string): string | undefined => /^\(fail\) (.+?)(?: \[[\d.]+ms\])?$/.exec(line)?.[1];

/** The first line of a log, `head <sha> ...`, names a sha; `undefined` when it names none. */
export const headOfLog = (text: string): string | undefined => /^head ([0-9a-f]{7,40})\b/.exec(plain(text).split("\n")[0] ?? "")?.[1];

/**
 * Reads the log of a suite: the failures by their `(fail) <name> [N ms]` lines, the file by the
 * last line `test/unit/<file>.test.ts:` before each, and the counts by the summary. A log that
 * is not ONE suite that ended is refused with its reason.
 *
 * What is not seen: a header of ANOTHER file printed by the suite between the error of a failure
 * and its `(fail)` line names that other file for it. `bun test` prints the block of a failure
 * at once; the two kept logs of 2026-12-19 (49 failures) name the right file for each.
 */
export const readSuiteLog = (text: string): { reason: string } | SuiteLog => {
  const lines = plain(text).split("\n");
  const summaries = lines.flatMap((line, at) => {
    // What follows the summary on its line is not read: the receipt of the runner is printed right after the suite.
    const m = /^Ran (\d+) tests across (\d+) files\. \[([\d.]+)s\]/.exec(line);
    return m ? [{ at, ran: Number(m[1]), files: Number(m[2]), seconds: Number(m[3]) }] : [];
  });
  if (summaries.length !== 1) {
    return { reason: `the log holds ${summaries.length === 0 ? "no summary" : `${summaries.length} summaries`} of a suite ("${SUMMARY}"): ${summaries.length === 0 ? "the suite did not end" : "it is not one suite"}` };
  }
  const at = summaries[0]!.at;
  /** A count of the summary, in the lines just before it (`<n> pass`); 0 when the line is not there. */
  const count = (word: string): number => {
    for (let i = at - 1; i >= Math.max(0, at - 10); i--) {
      const m = new RegExp(`^\\s*(\\d+) ${word}$`).exec(lines[i]!);
      if (m) return Number(m[1]);
    }
    return 0;
  };
  const pass = count("pass");
  const fail = count("fail");
  const skip = count("skip");
  const todo = count("todo");
  const { ran, files, seconds } = summaries[0]!;
  if (ran !== pass + fail + skip + todo) return { reason: `the summary does not add up: ${ran} ran, ${pass} pass, ${fail} fail, ${skip} skip, ${todo} todo` };
  const failures: Failure[] = [];
  let file = "";
  for (const line of lines) {
    const header = /^(?:.*\/)?(test\/unit\/\S+\.test\.ts):$/.exec(line);
    if (header) {
      file = header[1]!;
      continue;
    }
    const name = failureIn(line);
    if (name !== undefined) failures.push({ name, file });
  }
  if (fail !== failures.length) return { reason: `the summary says ${fail} fail, the log holds ${failures.length} fail ${failures.length === 1 ? "line" : "lines"}` };
  // Every failing NAME once, by name (two rows of one name are one name to a comparison).
  const byName = new Map<string, Failure>();
  for (const failure of failures) if (!byName.has(failure.name)) byName.set(failure.name, failure);
  const names = [...byName.values()].sort((a, b) => byCode(a.name, b.name) || byCode(a.file, b.file));
  return { head: headOfLog(text), ran, files, pass, fail, skip, todo, durationMs: Math.round(seconds * 1000), failures: names };
};

/** A name as a pattern that names that row and only it: every character of a regular expression is escaped. */
export const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The folder of the baselines by default: beside the folder of the repository, in the captures of the lead. */
export const baselinesFolderOf = (repo: string): string => join(dirname(repo), CAPTURES_FOLDER, "baselines");

/**
 * A path as the file system names it: the real path of the nearest folder that is there, then the
 * rest as it is spelled. Two spellings of one folder must compare equal (on macOS `/var` is a link
 * to `/private/var`: git names the one, a person may type the other).
 */
export const physicalOf = (path: string): string => {
  let head = resolve(path);
  const tail: string[] = [];
  for (;;) {
    try {
      return join(realpathSync(head), ...tail);
    } catch {
      const parent = dirname(head);
      if (parent === head) return join(head, ...tail);
      tail.unshift(basename(head));
      head = parent;
    }
  }
};

/** Is a folder the repository itself, or inside it? Compared as the file system names them. */
export const isInsideRepository = (folder: string, repo: string): boolean => {
  const here = physicalOf(folder);
  const root = physicalOf(repo);
  return here === root || here.startsWith(`${root}/`);
};

/**
 * Makes a private trio under a base: a folder of six random letters, its home, its socket. The
 * folder is at most `TMP_MAX_BYTES`, or nothing is made and the reason says how long it would be.
 */
export const makePrivateTrio = (base: string): { tmp: string; home: string; socket: string; made: true } | { reason: string } => {
  const would = Buffer.byteLength(join(base, "mb-XXXXXX"));
  if (would > TMP_MAX_BYTES) return { reason: `the private temp folder would be ${would} bytes under ${base}; at most ${TMP_MAX_BYTES}: give a shorter folder (--tmp <folder>)` };
  const tmp = mkdtempSync(join(base, "mb-"));
  const home = join(tmp, "h");
  mkdirSync(home);
  return { tmp, home, socket: join(tmp, "s"), made: true };
};

/** The trio for a run: the folder given by --tmp (the caller's: it stays), or one made under the temp folder of the process. */
const trioFor = (given: string | undefined): Trio | { reason: string } => {
  if (given === undefined) return makePrivateTrio(tmpdir());
  // Measured where it leads, not as it is spelled: `--tmp x` is one letter and a folder of sixty bytes (F-8).
  const folder = resolve(given);
  const bytes = Buffer.byteLength(folder);
  if (bytes > TMP_MAX_BYTES) return { reason: `the private temp folder is ${bytes} bytes; at most ${TMP_MAX_BYTES}: give a shorter folder (--tmp <folder>)` };
  let there = false;
  try {
    there = statSync(folder).isDirectory();
  } catch {
    // not there: said below
  }
  if (!there) return { reason: `--tmp gives a folder that is not there: ${given}` };
  const home = join(folder, "h");
  mkdirSync(home, { recursive: true });
  return { tmp: folder, home, socket: join(folder, "s"), made: false };
};

/** Removes a trio this script made, and only one it made: its folder is a `mb-` folder under a base, never a folder a caller gave. */
const removeTrio = (trio: Trio | undefined): void => {
  if (trio?.made && basename(trio.tmp).startsWith("mb-")) rmSync(trio.tmp, { recursive: true, force: true });
};

/** The environment of the process with the private trio on it. */
const envWith = (trio: Trio): Record<string, string | undefined> => ({ ...process.env, HOME: trio.home, TMPDIR: trio.tmp, TMAX_SOCKET: trio.socket });

/** git asked in a folder; `undefined` when it does not answer what was asked. */
const git = (cwd: string, ...args: string[]): string | undefined => {
  try {
    const out = Bun.spawnSync(["git", ...args], { cwd, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    return out.exitCode === 0 ? new TextDecoder().decode(out.stdout).trim() : undefined;
  } catch {
    return undefined;
  }
};

/** The repository of a working folder, as git names it; `undefined` when it is in none. */
const repositoryOf = (cwd: string): string | undefined => git(cwd, "rev-parse", "--show-toplevel");

/** The head of a tree. A reason when git does not answer. */
const headOf = (tree: string): string | { reason: string } => git(tree, "rev-parse", "HEAD") ?? { reason: `the head of the tree ${tree} could not be read: it is not a repository, or git does not answer` };

/** A full sha: a sha of 40 letters as it is, any other name of a commit as git resolves it in a folder. */
const fullSha = (text: string, cwd: string): string | { reason: string } =>
  /^[0-9a-f]{40}$/.test(text) ? text : (git(cwd, "rev-parse", "--verify", "--quiet", `${text}^{commit}`) ?? { reason: `${text} is not a commit in ${cwd}` });

/** The text of a file; a reason when it is not there or cannot be read. */
const textOf = (path: string): string | { reason: string } => {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    return { reason: `the log ${path} could not be read (${(error as NodeJS.ErrnoException).code ?? String(error)})` };
  }
};

/** Writes a baseline in its file, whole: written beside, then renamed onto its name. Answers the path. */
const writeBaseline = (baselines: string, baseline: Baseline): string => {
  mkdirSync(baselines, { recursive: true });
  const path = join(baselines, `${baseline.sha}.json`);
  const beside = `${path}.${process.pid}.beside`;
  writeFileSync(beside, `${JSON.stringify(baseline, null, 2)}\n`);
  renameSync(beside, path);
  return path;
};

/** The baseline of a file, parsed; a reason when no file is there or it cannot be read. */
const readBaseline = (path: string): Baseline | { reason: string } => {
  const text = textOf(path);
  if (typeof text !== "string") return { reason: `no baseline for ${basename(path, ".json")}: make it first (bun scripts/main-baseline.ts make [--sha <sha>], or make --from-log <log> --sha <sha>)` };
  try {
    const one = JSON.parse(text) as Baseline;
    if (typeof one !== "object" || one === null || typeof one.sha !== "string" || !Array.isArray(one.failures)) throw new Error("a shape that is not ours");
    return one;
  } catch (error) {
    return { reason: `the baseline ${path} cannot be read: ${(error as Error).message}` };
  }
};

/** The counts of a suite, as the baseline keeps them. */
const countsOf = ({ ran, files, pass, fail, skip, todo, durationMs }: SuiteCount): SuiteCount => ({ ran, files, pass, fail, skip, todo, durationMs });

/** A verdict in one line: the label, the name, and a note. */
const said = (label: string, name: string, note?: string): string => `${label.padEnd(Math.max(10, label.length))}  ${name}${note ? ` (${note})` : ""}`;

/** Says lines on stderr and answers an exit. */
const refuse = (exit: number, ...lines: string[]): number => {
  for (const line of lines) process.stderr.write(`main-baseline: ${line}\n`);
  return exit;
};

/** What the command line asks. */
export interface Command {
  verb: "make" | "compare" | "alone";
  /** The log of the suite of a branch (compare, alone). */
  log?: string;
  /** A log of a suite of main that is there already (make). */
  fromLog?: string;
  sha?: string;
  tree?: string;
  baselines?: string;
  tmp?: string;
}

/** The text of the usage. */
export const USAGE = `Usage:
  bun scripts/main-baseline.ts make [--sha <sha>] [--tree <folder>] [--baselines <folder>] [--tmp <folder>]
  bun scripts/main-baseline.ts make --from-log <log> --sha <sha> [--baselines <folder>]
  bun scripts/main-baseline.ts compare <log> [--sha <sha>] [--tree <folder>] [--tmp <folder>] [--baselines <folder>]
  bun scripts/main-baseline.ts alone <log> [--sha <sha>] [--tree <folder>] [--tmp <folder>] [--baselines <folder>]

  make            measures the failures of a head of main ONCE and writes <baselines>/<sha>.json.
                  When the file of that sha is there, nothing runs. Without --sha the head of the
                  tree is measured; without --tree, the working folder.
                  The suite takes the lock of the machine and goes through the runner, with a
                  private HOME, TMPDIR and TMAX_SOCKET under a temp folder of at most 60 bytes:
                    bun scripts/heavy-run.ts take --label "main-baseline <sha>" -- bun scripts/run-bounded.ts --kind suite -- bun scripts/run-unit-tests.ts
  make --from-log reads the baseline from a log that is there already; its FIRST line must name
                  the sha given (head <sha> ...), or nothing is written. The caller knows that
                  the tree stood at that sha to the end of the suite: nothing here can tell.
  compare <log>   says of each failure of the log AS ON MAIN or NEW, and GONE of each name of the
                  baseline that is not red. Exit 0 with no NEW, 1 with one. The baseline is that
                  of the merge base of the head the log names on its first line (else of HEAD
                  of the working folder) and origin/main, unless --sha names another head. That
                  copy of origin/main is the one on THIS machine: nothing is fetched (git fetch
                  origin first, or name the head with --sha). The last line says where it comes from.
  alone <log>     the same, where every NEW name is run alone once on --tree, a checkout of main
                  at the sha of the baseline. A name red there too is AS ON MAIN, ALONE.
  compare --tree  does the same.

  --sha <sha>          the head whose baseline is read or made
  --tree <folder>      a checkout of main at that sha (make measures it; alone runs a row in it)
  --tmp <folder>       the private temp folder of the run (at most 60 bytes); make and alone make
                       one when it is not given
  --baselines <folder> where the baselines live: tmax-lead-captures/baselines beside the
                       repository by default. A test gives a folder of its own: it never writes in
                       the folder of the machine. A folder inside the repository is refused.

The exit is 2 when nothing could be done (a usage that does not stand, a log that cannot be read,
a sha without a baseline): 0 and 1 say what a comparison found.

One heavy run at a time (rules/machine.md): the suite of make takes the lock of the machine
(scripts/heavy-run.ts take): the folder TMAX_HEAVY_LOCK_DIR names, else the one of the home of the
machine. make reads that folder from ITS OWN environment and names it to the suite, which runs
under a private home: run make under the home of the machine. Under a home that is not the home of
the account, with no folder named, make REFUSES (exit 2): the suite would take another lock (#627).
A test names a folder of its own by TMAX_HEAVY_LOCK_DIR. A row that runs alone goes through
scripts/run-bounded.ts.`;

/** The options that take a value. */
const OPTIONS = ["--sha", "--tree", "--baselines", "--tmp", "--from-log"] as const;

/** Reads the command line. `reason` says what does not stand; `help` asks for the usage. */
export const readCommand = (argv: string[]): Command | { reason: string } | { help: true } => {
  const fail = (reason: string): { reason: string } => ({ reason });
  if (argv.includes("--help") || argv.includes("-h")) return { help: true };
  const first = argv[0];
  if (first === undefined) return fail("the first word says what to do: make, compare or alone (the options come after it)");
  if (first !== "make" && first !== "compare" && first !== "alone") return fail(`the first word says what to do: make, compare or alone, not ${first}`);
  const out: Command = { verb: first };
  /** The words that are not options. */
  const words: string[] = [];
  const rest = argv.slice(1);
  while (rest.length > 0) {
    const option = rest[0]!;
    if (!option.startsWith("-")) {
      words.push(option);
      rest.shift();
      continue;
    }
    const value = rest[1];
    if (!(OPTIONS as readonly string[]).includes(option)) return fail(`not an option of main-baseline: ${option}`);
    if (value === undefined || value.startsWith("-")) return fail(`${option} gives a value`);
    if (option === "--sha") out.sha = value;
    else if (option === "--tree") out.tree = value;
    else if (option === "--baselines") out.baselines = value;
    else if (option === "--tmp") out.tmp = value;
    else out.fromLog = value;
    rest.splice(0, 2);
  }
  if (out.fromLog !== undefined && out.verb !== "make") return fail(`--from-log is for make, not ${out.verb}`);
  if (out.verb === "make") {
    if (words.length > 0) return fail(`make takes no log by its name (${words.join(" ")}): --from-log <log> names one`);
    if (out.fromLog !== undefined && out.sha === undefined) return fail("make --from-log names the sha of the log: --sha <sha>");
    return out;
  }
  if (words.length !== 1) return fail(`${out.verb} names ONE log, the log of the suite: ${out.verb} <log>`);
  return { ...out, log: words[0] };
};

/** The command the suite is: the wrapper of this repository, or what the hook of the tests puts in its place. */
const suiteCommand = (): { command: string[] } | { reason: string } => {
  const hook = process.env[SUITE_COMMAND_HOOK];
  if (hook === undefined) return { command: [process.execPath, SUITE_COMMAND] };
  try {
    const words: unknown = JSON.parse(hook);
    if (!Array.isArray(words) || words.length === 0 || !words.every((word) => typeof word === "string")) throw new Error("not an array of words");
    return { command: words as string[] };
  } catch {
    return { reason: `${SUITE_COMMAND_HOOK} is a JSON array of words, the command that stands in for the suite` };
  }
};

/** `make --from-log`: the baseline read from a log that is there already. Nothing is run. */
const makeFromLog = (command: Command, baselines: string, cwd: string): number => {
  const text = textOf(command.fromLog!);
  if (typeof text !== "string") return refuse(2, `${text.reason}: nothing is written.`);
  const log = readSuiteLog(text);
  if ("reason" in log) return refuse(2, `the log cannot be read: ${log.reason}: nothing is written.`);
  const sha = fullSha(command.sha!, cwd);
  if (typeof sha !== "string") return refuse(2, `--sha: ${sha.reason}: nothing is written.`);
  // The log must name the sha given on its FIRST line.
  const named = log.head === undefined ? undefined : fullSha(log.head, cwd);
  if (typeof named !== "string" || named !== sha) return refuse(2, `the log names ${log.head === undefined ? "no sha" : log.head} on its first line, not ${sha}: nothing is written.`);
  const path = join(baselines, `${sha}.json`);
  if (existsSync(path)) {
    process.stdout.write(`main-baseline: the baseline of ${sha} is there already: ${path}: nothing runs.\n`);
    return 0;
  }
  const baseline: Baseline = { sha, at: new Date().toISOString(), from: "log", ...countsOf(log), failures: log.failures };
  const written = writeBaseline(baselines, baseline);
  process.stdout.write(`main-baseline: the baseline of ${sha} is written from ${command.fromLog}: ${written} (${log.fail} fail of ${log.ran} rows, in ${formatDuration(log.durationMs)}): nothing was run.\n`);
  return 0;
};

/** The exits of the runner by which the command did not end by itself (scripts/run-bounded.ts), and why. */
export const SUITE_DID_NOT_END: Readonly<Record<number, string>> = {
  [EXIT_ENDED_BY_LIMIT]: "was ended by the limit of the runner",
  127: "could not be started",
  129: "was ended by a signal to the runner (SIGHUP)",
  130: "was ended by a signal to the runner (SIGINT)",
  143: "was ended by a signal to the runner (SIGTERM)",
  70: "was ended by a failure of the runner itself",
};

/** Why a suite did not end by itself, by the exit of its runner; `undefined` when it ended by itself (0, 1, or any other exit of the suite). */
export const whySuiteDidNotEnd = (exit: number): string | undefined => SUITE_DID_NOT_END[exit];

/**
 * The folder of the lock the suite of `make` takes, read from the environment of `make` itself (a folder
 * named by TMAX_HEAVY_LOCK_DIR; else the one of the home of the machine). A test names a folder of its own.
 * Under a HOME that is not the home of the account, with no folder named: the reason, and `make` runs nothing (#627).
 */
export const lockFolderForTheSuite = (env: Record<string, string | undefined> = process.env): LockFolder => lockDirOf(undefined, env);

/**
 * The exits of THE STEP UNDER THE LOCK, which `make` reads: another `make` wrote the baseline; the tree
 * moved while this one waited; the tree moved while the suite ran.
 */
export const EXIT_ALREADY_THERE = 75;
export const EXIT_TREE_MOVED = 76;
export const EXIT_TREE_MOVED_DURING_SUITE = 77;

/** The word that tells this script it is THE STEP UNDER THE LOCK (what `take` runs for `make`): not a verb for a person. */
export const UNDER_THE_LOCK = "under-the-lock";

/**
 * THE STEP UNDER THE LOCK (F-2, F-15): a fact looked at before a wait is not trusted after it, and two
 * steps that must be one under the lock ARE one. The process that holds the lock looks again at what
 * `make` saw before it waited — the file of the baseline (another `make` may have written it meanwhile)
 * and the head of the tree —, opens the log ITSELF ALONE (a second `make` never opens the log of the
 * first), starts the runner and the suite, looks at the head of the tree again, reads the log and WRITES
 * THE FILE OF THE BASELINE before it ends. The lock is given back only once the file is there: the next
 * `make` finds it and runs nothing.
 * The words: the file of the baseline, the sha, the tree, the log, `--`, then the runner and the suite.
 */
const suiteUnderTheLock = async (words: string[]): Promise<never> => {
  const [path, sha, tree, log, dash, ...command] = words;
  if (!path || !sha || !tree || !log || dash !== "--" || command.length === 0) {
    process.stderr.write(`main-baseline: ${UNDER_THE_LOCK} is the step scripts/heavy-run.ts take runs for make: it is not for a person.\n`);
    process.exit(2);
  }
  if (existsSync(path)) process.exit(EXIT_ALREADY_THERE);
  if (headOf(tree) !== sha) process.exit(EXIT_TREE_MOVED);
  const suiteWords = command.slice(command.indexOf("--") + 1);
  // The first line names the head (a baseline can be read from this log later). The arguments of the suite are not in it.
  writeFileSync(log, `head ${sha} on ${new Date().toISOString()}; through scripts/heavy-run.ts take -- scripts/run-bounded.ts --kind suite -- ${suiteWords.slice(0, 2).join(" ")}; the tree: ${tree}\n`);
  const startedAt = Date.now();
  const fd = openSync(log, "a");
  const suite = Bun.spawn(command, { cwd: tree, stdin: "ignore", stdout: fd, stderr: fd });
  const exit = await suite.exited;
  closeSync(fd);
  // A suite that did not end BY ITSELF is no measure, whatever its log holds: its exit is given on, and make says why.
  if (whySuiteDidNotEnd(exit) !== undefined) process.exit(exit);
  // The tree is looked at again when the suite has ended (F-11): a suite runs up to forty minutes, and a
  // commit made in the tree meanwhile makes its log the measure of two heads.
  if (headOf(tree) !== sha) process.exit(EXIT_TREE_MOVED_DURING_SUITE);
  const read = textOf(log);
  const measured = typeof read === "string" ? readSuiteLog(read) : read;
  if ("reason" in measured) {
    process.stderr.write(`main-baseline: the suite ended with exit ${exit} and its log cannot be read: ${measured.reason}.\n`);
    process.exit(1);
  }
  // The file is written HERE, under the lock. The moment of the suite is its start, read here.
  writeBaseline(dirname(log), { sha, at: new Date(startedAt).toISOString(), from: "suite", ...countsOf(measured), failures: measured.failures });
  process.exit(exit);
};

/** What this script started and waits for (the chain of `make`, a run alone): a signal to this script is given to it. */
interface Started {
  exitCode: number | null;
  signalCode: number | NodeJS.Signals | null;
  kill(signal: NodeJS.Signals): void;
  exited: Promise<number>;
}

/** What this script started and waits for, and the trio it MADE (nothing when the folder was given by --tmp). */
let started: Started | undefined;
let trioMade: Trio | undefined;
let signalled: NodeJS.Signals | undefined;
const SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"] as const;

/**
 * A signal to this script (F-16): what it started gets the same signal — the runner and the lock end the
 * tree of the suite —, the trio the script MADE is removed, and the script ends with the code of the
 * signal, as the runner does. A SIGKILL cannot be caught: the trio of that run stays in the temp folder
 * (`mb-` by name).
 */
const onSignal = (signal: NodeJS.Signals): void => {
  if (signalled !== undefined) return;
  signalled = signal;
  const child = started;
  const end = async (): Promise<never> => {
    if (child && child.exitCode === null && child.signalCode === null) {
      try {
        child.kill(signal);
        await child.exited;
      } catch {
        // gone between the look and the signal
      }
    }
    removeTrio(trioMade);
    process.stderr.write(`main-baseline: ${signal} ended this script${child ? "; what it had started was ended with it" : ""}; the trio it made is removed.\n`);
    process.exit(codeOfSignal(signal));
  };
  void end();
};

/** `make`: the failures of a head measured by a suite that runs ONCE, under the lock and the runner. */
const makeBySuite = async (command: Command, baselines: string, cwd: string): Promise<number> => {
  const tree = resolve(command.tree ?? cwd);
  const head = headOf(tree);
  if (typeof head !== "string") return refuse(2, `${head.reason}: nothing runs.`);
  const sha = command.sha === undefined ? head : fullSha(command.sha, cwd);
  if (typeof sha !== "string") return refuse(2, `--sha: ${sha.reason}: nothing runs.`);
  if (head !== sha) return refuse(2, `the tree ${tree} is at ${head}, not at ${sha}: nothing runs.`);
  const path = join(baselines, `${sha}.json`);
  if (existsSync(path)) {
    process.stdout.write(`main-baseline: the baseline of ${sha} is there already: ${path}: nothing runs.\n`);
    return 0;
  }
  // The folder of the lock is read from the environment of MAKE and NAMED to the chain: the lock of piece 1
  // lives under the home, so with the private home of the trio it would be a lock of that home alone, and the
  // suite would run beside every other heavy run of the machine (seen on 2026-12-19 at 09:32). It is read
  // BEFORE anything is made: under a HOME that is not the home of the account, with no folder named, make
  // refuses and leaves nothing behind (#627).
  const lock = lockFolderForTheSuite(process.env);
  if ("reason" in lock) return refuse(2, lock.reason, "make reads the folder of the lock from ITS OWN environment: run it under the home of the account, or name a folder by TMAX_HEAVY_LOCK_DIR: nothing runs.");
  const suite = suiteCommand();
  if ("reason" in suite) return refuse(2, `${suite.reason}: nothing runs.`);
  const trio = trioFor(command.tmp);
  if ("reason" in trio) return refuse(2, `${trio.reason}: nothing runs.`);
  mkdirSync(baselines, { recursive: true });
  const log = join(baselines, `${sha}.log`);
  // The chain: the lock, then THE STEP UNDER IT (this script), then the runner and the suite.
  const chain = [HEAVY_RUN, "take", "--label", `main-baseline ${sha}`, "--", process.execPath, SELF, UNDER_THE_LOCK, path, sha, tree, log, "--", process.execPath, RUNNER, "--kind", "suite", "--", ...suite.command];
  process.stderr.write(`main-baseline: the suite of ${sha} will run in ${tree}, under the lock and the runner (a limit of ${formatDuration(LIMIT_MS.suite)}): its log will be ${log}\n`);
  process.stderr.write(`main-baseline: the lock the suite takes is ${lock.folder}.\n`);
  // The two streams of the chain are those of make: the log is opened by the step under the lock alone.
  const proc = Bun.spawn([process.execPath, ...chain], { cwd: tree, env: { ...envWith(trio), [LOCK_DIR_ENV]: lock.folder }, stdin: "ignore", stdout: "inherit", stderr: "inherit" });
  started = proc;
  trioMade = trio;
  const exit = await proc.exited;
  started = undefined;
  if (signalled !== undefined) return codeOfSignal(signalled);
  removeTrio(trio);
  if (exit === EXIT_ALREADY_THERE) {
    process.stdout.write(`main-baseline: the baseline of ${sha} was written while this make waited at the lock: ${path}: nothing runs.\n`);
    return 0;
  }
  if (exit === EXIT_TREE_MOVED) {
    const now = headOf(tree);
    return refuse(2, `the tree ${tree} moved while this make waited at the lock: it is at ${now} now, not at ${sha}: nothing runs.`);
  }
  // A suite that did not end BY ITSELF is no measure, whatever its log holds (the receipt of the runner
  // prints the whole command line of the suite into the log).
  const notEnded = whySuiteDidNotEnd(exit);
  if (notEnded !== undefined) return refuse(1, `the suite ${notEnded} (exit ${exit}): nothing is written.`, `The log is kept: ${log}`);
  if (exit === EXIT_TREE_MOVED_DURING_SUITE) {
    const now = headOf(tree);
    return refuse(1, `the tree ${tree} moved while the suite ran: it is at ${now} now, not at ${sha}: nothing is written.`, "The log is kept: it is the measure of two heads, of neither alone.");
  }
  // The file was written under the lock, or the step under the lock said why it could not read the log.
  const written = existsSync(path) ? readBaseline(path) : ({ reason: `no baseline was written (exit ${exit})` } as const);
  if ("reason" in written) {
    const read = textOf(log);
    const measured = typeof read === "string" ? readSuiteLog(read) : read;
    return refuse(1, `the suite ended with exit ${exit} and ${written.reason}${"reason" in measured ? `; its log cannot be read: ${measured.reason}` : ""}.`, `Nothing is written: a baseline is a whole suite that ended. The log is kept: ${log}`);
  }
  process.stdout.write(`main-baseline: the baseline of ${sha} is written under the lock: ${path} (${written.fail} fail of ${written.ran} rows, in ${formatDuration(written.durationMs)}; the suite ended with exit ${exit}; its log: ${log})\n`);
  return 0;
};

/** What a run alone of one name said. */
type Alone = { outcome: "red" | "green"; reason?: undefined } | { outcome: "not made"; reason: string };

/**
 * The patterns that may name ONE row of a tree for `bun test --test-name-pattern`, the most
 * exact first. A log prints the name of a row with ` > ` between its suite and it; bun matches
 * its pattern against the name with ANOTHER separator there (measured 2026-12-19 under Bun
 * 1.4.5 and 1.3.9: `a > b` matches nothing, `a b` finds the row). So a name printed with a
 * suite above it is tried as printed, then with the separator made wide.
 */
export const patternsFor = (name: string): string[] => {
  const parts = name.split(" > ");
  return parts.length === 1 ? [escapeRegex(name)] : [escapeRegex(name), parts.map(escapeRegex).join(".*")];
};

/**
 * Runs ONE row of a tree by its name, through the runner, with a private trio. The receipt of
 * each runner is passed on. A pattern must name ONE row: when it names none, the next is tried; when it
 * names two or more, the ANSWER of that run is used for nothing (bun cannot count the rows of a pattern
 * without running them) and the name is not made for the comparison.
 */
const runAlone = async (tree: string, failure: Failure, trio: Trio): Promise<Alone & { wide?: boolean }> => {
  const file = join(tree, failure.file);
  for (const [place, pattern] of patternsFor(failure.name).entries()) {
    const command = [process.execPath, "test", file, `--test-name-pattern=${pattern}`];
    const proc = Bun.spawn([process.execPath, RUNNER, "--", ...command], { cwd: tree, env: envWith(trio), stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    started = proc;
    const [exit, out, receipt] = await Promise.all([proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
    started = undefined;
    process.stderr.write(receipt);
    // BOTH streams are read: when they are two pipes, `bun test` prints its `(fail)` lines and its
    // counts on the ERROR output, and only its first line on the other (measured 2026-12-19).
    const text = plain(`${out}\n${receipt}`);
    const ran = Number(/Ran (\d+) tests? across/.exec(text)?.[1] ?? 0);
    if (ran === 0) continue;
    if (ran > 1) return { outcome: "not made", reason: `the name names ${ran} rows on the tree: not one` };
    // Red only on the line of THAT row: the exit alone says nothing.
    const red = text.split("\n").some((line) => failureIn(line) === failure.name);
    if (red) return { outcome: "red", wide: place > 0 };
    if (exit === 0) return { outcome: "green", wide: place > 0 };
    return {
      outcome: "not made",
      wide: place > 0,
      reason: exit === EXIT_ENDED_BY_LIMIT ? `the run alone was ended by the limit of the runner (${formatDuration(LIMIT_MS.file)})` : `the run alone ended with exit ${exit} and no line of the row`,
    };
  }
  return { outcome: "not made", reason: "the row is not on the tree: the pattern matched 0 tests" };
};

/** `compare` and `alone`: the failures of the suite of a branch by name against the baseline of its merge base. */
const compareOrAlone = async (command: Command, baselines: string, cwd: string): Promise<number> => {
  const text = textOf(command.log!);
  if (typeof text !== "string") return refuse(2, `${text.reason}: nothing is compared.`);
  const log = readSuiteLog(text);
  if ("reason" in log) return refuse(2, `the log cannot be read: ${log.reason}: nothing is compared.`);
  // The merge base is that of the HEAD THE LOG NAMES on its first line (else of HEAD here): the log is what is
  // compared, so the same log gives the same baseline from any folder (F-13).
  const branch = log.head ?? "HEAD";
  const saidBranch = log.head === undefined ? "HEAD" : `the head the log names (${log.head.slice(0, 7)})`;
  const named = command.sha === undefined ? git(cwd, "merge-base", branch, "origin/main") : fullSha(command.sha, cwd);
  if (typeof named !== "string") {
    return refuse(2, `no sha: ${named === undefined ? `the merge base of ${saidBranch} and origin/main could not be read in ${cwd} (git fetch origin; is that head in this repository?)` : named.reason}. Give the head: --sha <sha>`, "Nothing is compared.");
  }
  const sha = named;
  const baseline = readBaseline(join(baselines, `${sha}.json`));
  if ("reason" in baseline) return refuse(2, `${baseline.reason}: nothing is compared.`);
  const onMain = new Set(baseline.failures.map((failure) => failure.name));
  const onBranch = new Set(log.failures.map((failure) => failure.name));
  // The run alone: made for every name that is not in the baseline, or for none of them.
  let note: string | undefined;
  let tree: string | undefined;
  let trio: Trio | undefined;
  if (log.failures.some((failure) => !onMain.has(failure.name))) {
    if (command.tree === undefined) note = "no tree was given (--tree <folder>)";
    else {
      tree = resolve(command.tree);
      const at = headOf(tree);
      if (typeof at !== "string") note = at.reason;
      else if (at !== sha) note = `the tree ${tree} is at ${at}, not at the sha of the baseline ${sha}`;
      else {
        const made = trioFor(command.tmp);
        if ("reason" in made) note = made.reason;
        else trio = made;
        trioMade = trio;
      }
    }
  }
  // The lines come in three groups, each by name: those that are as on main, those that are NEW, those that are GONE.
  const asOnMain: string[] = [];
  const newOnes: string[] = [];
  let ran = 0;
  let redAlone = 0;
  /** How many rows were named with the separator of the log made wide (patternsFor). */
  let wide = 0;
  for (const failure of log.failures) {
    if (onMain.has(failure.name)) asOnMain.push(said("AS ON MAIN", failure.name));
    else if (note !== undefined) newOnes.push(said("NEW", failure.name, `the run alone was not made: ${note}`));
    else if (failure.file === "") newOnes.push(said("NEW", failure.name, "the run alone was not made: the log names no file for it"));
    else {
      const alone = await runAlone(tree!, failure, trio!);
      // The head is looked at again AFTER the run (F-15): a run alone takes up to four minutes, and its answer is
      // worth something for the sha it started on only.
      if (headOf(tree!) !== sha) {
        newOnes.push(said("NEW", failure.name, "the run alone was not made: the tree moved while the run alone was made"));
        // The names after it are not run at all: the tree is no longer the one of the baseline.
        note = "the tree moved while the runs alone were made";
        continue;
      }
      ran++;
      if (alone.wide) wide++;
      if (alone.outcome === "red") {
        asOnMain.push(said("AS ON MAIN, ALONE", failure.name));
        redAlone++;
      } else if (alone.outcome === "green") newOnes.push(said("NEW", failure.name, `green alone on ${sha.slice(0, 7)}: red only with its file`));
      else newOnes.push(said("NEW", failure.name, `the run alone was not made: ${alone.reason}`));
    }
  }
  removeTrio(trio);
  const gone = baseline.failures.filter((failure) => !onBranch.has(failure.name));
  const same = asOnMain.length;
  const fresh = newOnes.length;
  const lines = [...asOnMain, ...newOnes, ...gone.map((failure) => said("GONE", failure.name, "on main, not on the branch"))];
  const exit = fresh > 0 ? 1 : 0;
  // Where the head comes from is said (F-3): the merge base is read from the copy of origin/main on THIS machine, and nothing is fetched.
  const from = command.sha === undefined ? `the merge base of ${saidBranch} and origin/main as the copy on this machine stands: nothing is fetched (git fetch origin first, or --sha <sha>)` : "named by --sha";
  lines.push(`main-baseline: ${same} as on main, ${fresh} new, ${gone.length} gone${ran > 0 ? `; ${ran} ran alone, ${redAlone} of them red${wide > 0 ? `, ${wide} named with the separator of the log made wide` : ""}` : ""}; baseline ${sha} (${from}); exit ${exit}`);
  process.stdout.write(`${lines.join("\n")}\n`);
  return exit;
};

/** The command line of the script. */
const main = async (): Promise<never> => {
  // The step under the lock is what `take` runs for make (not a verb for a person).
  if (process.argv[2] === UNDER_THE_LOCK) await suiteUnderTheLock(process.argv.slice(3));
  // A signal to this script ends what it starts and removes the trio it makes (F-16).
  for (const signal of SIGNALS) process.on(signal, onSignal);
  const parsed = readCommand(process.argv.slice(2));
  if ("help" in parsed) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  }
  if ("reason" in parsed) {
    process.stderr.write(`main-baseline: ${parsed.reason}\n${USAGE}\n`);
    process.exit(2);
  }
  const cwd = process.cwd();
  // The baselines live OUTSIDE the repository: they are the measure of a machine, not a file of the project.
  const repository = repositoryOf(cwd);
  const baselines = resolve(parsed.baselines ?? baselinesFolderOf(repository ?? cwd));
  if (repository !== undefined && isInsideRepository(baselines, repository)) {
    process.stderr.write(`main-baseline: the baselines live outside the repository: ${baselines} is inside ${repository}. Give another folder: --baselines <folder>.\n`);
    process.exit(2);
  }
  const exit = parsed.verb === "make" ? (parsed.fromLog !== undefined ? makeFromLog(parsed, baselines, cwd) : await makeBySuite(parsed, baselines, cwd)) : await compareOrAlone(parsed, baselines, cwd);
  process.exit(exit);
};

if (import.meta.main) main();
