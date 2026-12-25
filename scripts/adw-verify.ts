#!/usr/bin/env bun
/**
 * @file adw-verify.ts
 * @description THE CHECK OF A ROUND of a graded run of the engine (RFC-056; SPEC-885): the command the profile
 *              of the operator names (`adws/operator.json`, `--check-verify`). It is the check of the pilot
 *              (GRADE/056/trial-stop/pilot-check.ts, a tool of the tab until SPEC-885) made a script of the
 *              repository. It runs in the WORKTREE OF THE RUN, with no shell, in the private pair the engine
 *              makes for every request (a private HOME, TMPDIR and TMAX_SOCKET).
 *
 *              What it does, in this order:
 *                1. the tests of the fix: every file under test/ the fix changed or added (read from git), and
 *                   the files given as arguments. Each in a process of its own, three at a time (nine files in
 *                   ONE process took 20 min 44 s on 2026-12-17), thirty minutes in all.
 *                2. the four typechecks of the repository: typecheck:src, typecheck:test, typecheck:tmax-use,
 *                   typecheck:bench. No step of a model can run them (a build has no shell). The worktree of a
 *                   run has no node_modules: the ones of the main checkout are LINKED for the time of the check
 *                   and the link is removed after it, whatever happens.
 *                3. THE RED WITNESS, the standing rule of the repository (docs/learnings.md): a new regression
 *                   test is SEEN to fail on the code before. The tests of the fix are run on the commit the
 *                   worktree started from, in a detached worktree of the private temp folder with what the fix
 *                   changed under test/ copied in. A row red there and green here is the witness. No row red
 *                   there: the fix has no test that tells it from the old code, and the check FAILS.
 *
 * Usage:
 *   bun scripts/adw-verify.ts [a test file of the fix, by path]...
 *     By hand, type a private TMAX_SOCKET, TMPDIR and HOME in front of the command (the standing rule): a
 *     TMAX_SOCKET that is not set, or that names the default socket, is refused before anything runs.
 *     ADW_NODE_MODULES=<folder> says where the dependencies are, when the main checkout has none.
 *
 * What it prints: what each step did. A line that carries `(fail)` is a failure of the check, as the test
 * runner prints its own: the engine reads those lines (it compares the names with the baseline of main and
 * runs a new name alone). The red witness is told in words of its own, never as `(fail)` lines.
 * Exits: 0 the check passed; 1 a test is red, a typecheck failed, the fix has no test or no witness;
 *        124 the thirty minutes were used; 2 refused.
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

import { namesCanonicalSocket } from "../src/core/socket-path.ts";

const MINUTE = 60_000;
/** The whole check: the tests, the typechecks and the witness, in all. */
const LIMIT_MS = 30 * MINUTE;
const TYPECHECKS = ["typecheck:src", "typecheck:test", "typecheck:tmax-use", "typecheck:bench"];
const WITNESS = "adw-verify-witness";

/** A line `(fail) <name> [12ms]`, as the reporters of `bun test` print it: the name without the time. */
export function failNamesOf(text: string): string[] {
  return [...new Set(text.split("\n").filter((l) => l.includes("(fail)")).map((l) => l.replace(/^\(fail\)\s*/, "").replace(/\s*\[[0-9.]+ms\]\s*:?\s*$/, "").trim()))].sort();
}

export type Plan = { changed: string[]; tests: string[]; given: string[]; missing: string[] };

/** The files under test/ the fix changed or added (`status`: what `git status --porcelain --untracked-files=all
 *  -- test` printed), and those given: the tests of the fix. A path that is not there is not run, and is said. */
export function planOf(status: string, given: string[], there: (path: string) => boolean = existsSync): Plan {
  const changed = status.split("\n").map((l) => l.slice(3).trim()).filter((p) => p !== "");
  const tests = changed.filter((p) => /\.test\.ts$/.test(p) && there(p));
  return { changed, tests: [...new Set([...given.filter(there), ...tests])], given, missing: given.filter((p) => !there(p)) };
}

export type Witness = { verdict: "seen" | "none-red" | "not-ended"; red: string[]; green: number };

/** What the run of the tests of the fix on the code before it says: the witness is seen when a row is red. */
export function witnessOf(raw: string, code: number | null): Witness {
  const red = failNamesOf(raw);
  const green = Number(/^\s*(\d+) pass$/m.exec(raw)?.[1] ?? 0);
  // `Ran 1 test across 1 file`: one test is singular.
  if (code === null || code === 137 || !/^Ran \d+ tests? across/m.test(raw)) return { verdict: "not-ended", red, green };
  return red.length === 0 ? { verdict: "none-red", red, green } : { verdict: "seen", red, green };
}

/** Whether a path is a link (a dead link is one too: `existsSync` follows the link and says nothing of it). */
function isLink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

/** The root of the main checkout a worktree belongs to (the directory Git keeps for the repository). */
function mainCheckout(): string | null {
  const r = Bun.spawnSync(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], { stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) return null;
  const common = r.stdout.toString().trim();
  return basename(common) === ".git" ? dirname(common) : null;
}

const now = () => new Date().toTimeString().slice(0, 8);
const say = (line: string) => console.log(`${now()} adw-verify: ${line}`);

type Ran = { code: number | null; text: string; ms: number; ended: boolean; capped: boolean };

/** A duration in minutes and seconds as a person reads it: `15 min 2 s`, `1 min 30 s`, `45 s`. */
function howLong(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

/** What a witness that did not end says (#911): WHAT ended it — the bound of this check when its own timer
 * fired, a kill from elsewhere when it did not —, how long it ran, and how many rows had answered. Until
 * 2026-12-25 it said "did not end (exit 137)" alone: in the first real run through the door the witness was
 * ended at the bound of fifteen minutes of this check, and nothing said so. */
export function notEndedSaid(r: { capped: boolean; ms: number }, w: Pick<Witness, "red" | "green">): string {
  const byWhat = r.capped ? `THIS CHECK ended them at its bound (${howLong(r.ms)})` : `something else ended them by a kill (exit 137), after ${howLong(r.ms)}; this check did not`;
  const answered = w.red.length === 0 && w.green === 0 ? "no row had answered" : `${w.red.length} row(s) were red and ${w.green} green when they stopped`;
  return `the tests of the fix did not end on the code before it: ${byWhat}; ${answered}`;
}

/** A child whose output is kept whole and shown once, when it has ended. `show` false: the caller prints it. */
async function run(cmd: string[], capMs: number, show = true, cwd = process.cwd()): Promise<Ran> {
  const t = Date.now();
  const proc = Bun.spawn(cmd, { cwd, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  let capped = false;
  const timer = setTimeout(() => {
    capped = true;
    proc.kill(9);
  }, capMs);
  const read = async (stream: ReadableStream<Uint8Array>) => {
    let text = "";
    for await (const chunk of stream) {
      const s = Buffer.from(chunk).toString("utf8");
      text += s;
      if (show) process.stdout.write(s);
    }
    return text;
  };
  const [out, err] = await Promise.all([read(proc.stdout), read(proc.stderr)]);
  const code = await proc.exited;
  clearTimeout(timer);
  const ended = code !== null && code !== 137;
  return { code, text: out + err, ms: Date.now() - t, ended, capped };
}

async function main(argv: string[]): Promise<number> {
  const socket = process.env.TMAX_SOCKET ?? "";
  if (socket === "" || namesCanonicalSocket(socket)) {
    process.stderr.write(
      `adw-verify: TMAX_SOCKET is ${socket === "" ? "not set" : "the default socket (" + socket + ")"}: the socket of the user's editor.\nRun this check under the engine (it makes a private pair for every request), or type a private TMAX_SOCKET, TMPDIR and HOME in front of the command. Nothing was run.\n`,
    );
    return 2;
  }
  const started = Date.now();
  const deadline = started + LIMIT_MS;
  const git = (args: string[]) => Bun.spawnSync(["git", ...args], { stdout: "pipe", stderr: "pipe" });
  const base = git(["rev-parse", "HEAD"]).stdout.toString().trim();
  const plan = planOf(git(["status", "--porcelain", "--untracked-files=all", "--", "test"]).stdout.toString(), argv);
  say(`the folder of the run ${process.cwd()}, on the commit ${base.slice(0, 8)}`);
  say(`${plan.changed.length} file(s) under test/ changed or added; ${plan.tests.length} of them are test files${plan.missing.length > 0 ? `; NOT THERE (not run): ${plan.missing.join(" ")}` : ""}`);
  if (plan.tests.length === 0) {
    console.log("(fail) adw-verify: no test file of the fix was found under test/ (none changed or added, none given): the fix has no test");
    return 1;
  }
  say(`${plan.tests.length} file(s) to run: ${plan.tests.join(" ")}`);

  // 1. The tests of the fix, each alone, three at a time.
  const out: string[] = [];
  let bad = 0;
  let next = 0;
  let used = false;
  const worker = async (): Promise<void> => {
    for (;;) {
      const i = next++;
      if (i >= plan.tests.length) return;
      const file = plan.tests[i]!;
      const left = deadline - Date.now();
      if (left <= 0) {
        used = true;
        out.push(`(fail) adw-verify: ${file} was not run: the 30 minutes of the check were used\n`);
        continue;
      }
      const r = await run(["bun", "test", file, "--timeout", "120000"], left, false);
      if (!r.ended) used = true;
      if (r.code !== 0) bad++;
      // What a file printed is written WHOLE when it ends, so that no line of another file cuts a `(fail)` line.
      out.push(`--- ${file}: exit ${r.code}, ${Math.round(r.ms / 1000)} s\n${r.text}${r.ended ? "" : "(fail) adw-verify: " + file + " did not end in time\n"}`);
      say(`${file}: exit ${r.code}, ${Math.round(r.ms / 1000)} s`);
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  // 2. The typechecks, with the dependencies linked for the time of the check.
  const main = mainCheckout();
  const link = [process.env.ADW_NODE_MODULES, main === null ? null : join(main, "node_modules")].find((p) => p !== undefined && p !== null && existsSync(p)) ?? null;
  // A link left by a check that was killed before its end is this check's to take away: no check made a
  // real folder here. (.gitignore names `node_modules` without a slash, so a link left behind is not seen by
  // git: it stays out of the candidate the engine pins.)
  if (isLink("node_modules")) unlinkSync("node_modules");
  let linked = false;
  if (!existsSync("node_modules") && link) {
    symlinkSync(link, "node_modules", "dir");
    linked = true;
    say(`node_modules was not there: linked to ${link} for the time of the check`);
  }
  try {
    for (const script of TYPECHECKS) {
      const left = deadline - Date.now();
      if (left <= 0 || !existsSync("node_modules")) {
        bad++;
        out.push(`(fail) ${script}: not run (${left <= 0 ? "the 30 minutes of the check were used" : "no node_modules: ADW_NODE_MODULES names none, and the main checkout has none"})\n`);
        continue;
      }
      const r = await run(["bun", "run", script], left, false);
      out.push(`--- ${script}: exit ${r.code}, ${Math.round(r.ms / 1000)} s\n${r.text}`);
      say(`${script}: exit ${r.code}, ${Math.round(r.ms / 1000)} s`);
      if (r.code !== 0) {
        bad++;
        const errors = r.text.split("\n").filter((l) => /error TS/.test(l)).slice(0, 20);
        out.push(errors.length > 0 ? errors.map((l) => `(fail) ${script}: ${l.slice(0, 300)}`).join("\n") + "\n" : `(fail) ${script}: exit ${r.code}\n`);
      }
    }
  } finally {
    // The link is REMOVED when the check ends, whatever happened: git lists a link as an untracked file, and
    // every step of the engine reads `git status` and pins the candidate by it.
    if (linked && isLink("node_modules")) {
      unlinkSync("node_modules");
      linked = false;
      say("the link node_modules is removed");
    }
  }

  // 3. The red witness.
  const fromFix = plan.tests.filter((p) => plan.changed.includes(p));
  if (!used && fromFix.length > 0) {
    const scratch = join(realpathSync(tmpdir()), WITNESS);
    const added = git(["worktree", "add", "--detach", scratch, base]);
    if (added.exitCode !== 0) {
      bad++;
      out.push(`(fail) adw-verify: the code before the fix could not be checked out (git worktree add exited ${added.exitCode}): ${added.stderr.toString().slice(0, 300)}\n`);
    } else {
      try {
        for (const file of plan.changed.filter((p) => existsSync(p))) {
          mkdirSync(dirname(join(scratch, file)), { recursive: true });
          writeFileSync(join(scratch, file), readFileSync(file));
        }
        say(`the red witness: ${fromFix.length} test file(s) of the fix on the code before it (${base.slice(0, 8)}), in a detached worktree`);
        // In the detached worktree, not here: here the code is the fix's. The witness has what remains of the
        // half hour of the check: ONE bound, the check's own. (Until 2026-12-25 it had fifteen minutes at the
        // most, apart: on a loaded machine the first real run through the door had its witness killed there,
        // 15 minutes after it began, and the line said only "did not end (exit 137)", #911.)
        const r = await run(["bun", "test", ...fromFix, "--timeout", "120000"], Math.max(MINUTE, deadline - Date.now()), false, scratch);
        const w = witnessOf(r.text, r.ended ? r.code : null);
        out.push(`--- the red witness: the test files of the fix (${fromFix.join(" ")}) on the code BEFORE the fix, ${base.slice(0, 8)}\n`);
        if (w.verdict === "not-ended") {
          bad++;
          out.push(`(fail) adw-verify: ${notEndedSaid(r, w)}: the red witness was not seen\n`);
        } else {
          out.push(`red-witness: on ${base.slice(0, 8)} ${w.red.length} row(s) are RED and ${w.green} are green (exit ${r.code}). A row red there and green here is the witness of the fix.\n`);
          for (const name of w.red.slice(0, 40)) out.push(`  red on the code before the fix: ${name}\n`);
          if (w.verdict === "none-red") {
            bad++;
            out.push(`(fail) adw-verify: no row of the tests of the fix is red on the code before it (${base.slice(0, 8)}): the fix has no test that tells it from the old code\n`);
          }
          say(`the red witness: ${w.red.length} red, ${w.green} green on ${base.slice(0, 8)} (exit ${r.code})`);
        }
      } finally {
        // The detached worktree is removed by Git; what it leaves (a folder Git refuses to take, or a file a
        // test kept open) is removed by its path, after the path is read: the one this check made, under the
        // private temp folder, named as no other folder is.
        const removed = git(["worktree", "remove", "--force", scratch]);
        if (removed.exitCode !== 0 || existsSync(scratch)) {
          if (basename(scratch) === WITNESS && dirname(scratch) === realpathSync(tmpdir())) rmSync(scratch, { recursive: true, force: true });
          if (existsSync(scratch)) out.push(`red-witness: the detached worktree of the code before the fix could not be removed — to remove by its exact path: ${scratch}\n`);
        }
      }
    }
  }

  const text = out.join("\n");
  process.stdout.write(text);
  const names = failNamesOf(text);
  say(`ended: ${plan.tests.length} file(s), ${bad} failure(s) of the check, ${Math.round((Date.now() - started) / 1000)} s in all, ${names.length} distinct failing name(s)`);
  return used ? 124 : bad === 0 ? 0 : 1;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
