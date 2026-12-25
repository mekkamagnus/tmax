// adw-flow.test.ts — the workflows of typed steps (RFC-056, checkpoint 6), through the
// real commands:
//   bun adws/engine/bundle/adw-gate.js flow recipes|preview|start|resume|status …
// A run works in a worktree of its own, made from a commit of a source checkout. The
// provider is a stand-in (adws/engine/fixtures/flow/fake-model): a build changes one file
// of its checkout, a review changes nothing. No model is called.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { validateLedgerLine } from "../../scripts/ledger-schema.ts";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
/** The folder of the lock of the machine for this file: a PRIVATE one. The final checks of the
 *  engine take the lock of the machine through scripts/heavy-run.ts (RFC-060, S2), and a test
 *  never takes the lock of the machine (`~/.heavy-run`): so this file names a folder of its own
 *  in its environment once, and every command of the bundle it starts inherits it. */
const HEAVY_LOCK_DIR = mkdtempSync(join(tmpdir(), "adw-heavy-"));
process.env.TMAX_HEAVY_LOCK_DIR = HEAVY_LOCK_DIR;
const FAKE = join(ROOT, "adws", "engine", "fixtures", "flow", "fake-model");
// A Monday, 13:59 in Shanghai: the automatic route of GLM takes glm-5.4 there.
const MON_1359 = 1797094740000;

const privateFolders: string[] = [];

/** Every name under a folder, as one sorted list ("" when the folder is not there). */
function namesUnder(folder: string): string {
  if (!existsSync(folder)) return "";
  return readdirSync(folder, { recursive: true }).map(String).sort().join("\n");
}

// The tripwire of these tests: every command names its own private `--agents-dir`. If one
// forgot it, the default would be `agents/` of THIS checkout (on 2026-12-13 a script of
// the worker did forget it there). What is under that folder before the tests must be
// what is under it after.
const defaultAgentsBefore = namesUnder(join(ROOT, "agents"));

// Two minutes: the end removes every private folder of the file (its worktrees), and under a load of 80 it took
// more than the five seconds of a hook (2026-12-26), which failed the file with "(unnamed)".
afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  const now = namesUnder(join(ROOT, "agents"));
  if (now !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}, the DEFAULT folder of the agents of this checkout:\n${now.replace(defaultAgentsBefore, "")}`);
}, 120_000);

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; src: string; agents: string; echo: string; answers: string; ws: string; run: string; wt: string; base: string };

/** One command of the bundle. `ids` are the ids it hands out, in order (the hook of a test). */
function cmd(args: string[], env: Record<string, string> = {}, ids: string[] = []): Run {
  const result = Bun.spawnSync(["bun", BUNDLE, ...args], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...GIT, ...(ids.length > 0 ? { ADW_TEST_HOOKS: "1", ADW_TEST_IDS: ids.join(",") } : {}), ...env },
  });
  const out = result.stdout.toString();
  const err = result.stderr.toString();
  return { code: result.exitCode, out, err, all: out + err };
}

const GIT = {
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@t",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@t",
  GIT_CONFIG_NOSYSTEM: "1",
};

const git = (cwd: string, args: string[]): string => {
  const r = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", env: { ...process.env, ...GIT } });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work in ${cwd}: ${r.stderr}`);
  return r.stdout.trim();
};

/** A source repository with one commit, and the folder of the agents beside it. Nothing is started. */
function source(): Omit<Box, "ws" | "run" | "wt"> {
  const folder = mkdtempSync(join(tmpdir(), "adw-flow-test."));
  privateFolders.push(folder);
  const src = join(folder, "src");
  mkdirSync(src);
  git(src, ["init", "-q", "-b", "main", "."]);
  writeFileSync(join(src, "count.c"), "int n = 0;\n");
  writeFileSync(join(src, "untracked-and-private.txt"), "not committed: the worktree never holds it\n");
  git(src, ["add", "count.c"]);
  git(src, ["commit", "-q", "-m", "first"]);
  return { folder, src, agents: join(folder, "agents"), echo: join(folder, "echo.jsonl"), answers: join(folder, "answers.json"), base: git(src, ["rev-parse", "HEAD"]) };
}

/** The flags every flow of these tests is started with: the automatic route of GLM and its stand-in. */
const started = (b: Omit<Box, "ws" | "run" | "wt">, more: string[]) =>
  ["flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--route", "glm-auto", "--glm", FAKE, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...more];
const FAKE_ENV = { FAKE_MODEL_REPORTS: "glm-5.4" };
const ids = (ws: string, run: string) => [ws, run];
const withRun = (b: Box, more: string[]) => ["--id", b.ws, "--run", b.run, "--agents-dir", b.agents, ...more];

/** A source, and a flow started in it under the ids 0f0e0d0c / aaaaaaaa. What the command printed is returned with the box. `hook` is what the test hook hands out: the run's id alone when the workspace is given. */
function startWith(b: Omit<Box, "ws" | "run" | "wt">, more: string[], env: Record<string, string> = {}, ws = "0f0e0d0c", run = "aaaaaaaa", hook: string[] = ids(ws, run)): { box: Box; r: Run } {
  const r = cmd(started(b, more), { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo, FAKE_MODEL_ANSWERS: b.answers, ...env }, hook);
  return { box: { ...b, ws, run, wt: `${b.src}.adw-${run}` }, r };
}

const text = (path: string): string => (existsSync(path) ? readFileSync(path, "utf8") : "");
const lines = (path: string): string[] => text(path).split("\n").filter((l) => l !== "");
const asked = (b: Box): Record<string, any>[] => lines(b.echo).map((l) => JSON.parse(l));
const ledgerOf = (b: Box) => join(b.agents, b.ws, "runs", b.run, "p2-task", "ledger");
const runDir = (b: Box) => join(b.agents, b.ws, "runs", b.run);
const committed = (b: Box) => join(b.agents, "ledger", `adw-${b.ws}-${b.run}.jsonl`);
/** The reservation of a request in the ledger of the run (the record of kind `reserved` that names it). */
const reservationOf = (b: Box, request: string): Record<string, any> | undefined =>
  readdirSync(ledgerOf(b)).sort().flatMap((f) => { const e = JSON.parse(text(join(ledgerOf(b), f))); return e.kind === "reserved" && e.request === request ? [e] : []; })[0];
/** A start that BLOCKS at its check with a try left: the check (`false`) names no failing row and the run has a
 * baseline of main, so its failure is one main has not and the engine does not ask it again (SPEC-886). The shape
 * the rows that need "a run standing at its check" had before: `verify.1` blocks, `--retry` runs `verify.2`. */
const atCheck = (b: Pick<Box, "folder">, more: string[]): string[] => {
  const file = join(b.folder, "baseline.txt");
  writeFileSync(file, BASELINE);
  return [...more, "--baseline", file];
};
const statusJson = (b: Box, more: string[] = []): Record<string, any> => JSON.parse(cmd(["flow", "status", ...withRun(b, ["--json", ...more])], FAKE_ENV).out);

/** Every line of a file must stand the canonical validator of the convention. */
function canonical(path: string): void {
  lines(path).forEach((line, i) => {
    const v = validateLedgerLine(line);
    expect([path.split("/").pop(), i + 1, v.ok, v.ok ? "" : v.errors]).toEqual([path.split("/").pop(), i + 1, true, ""]);
  });
}

/** Nothing private is in the committed ledger of agents: no prompt, no answer, no path of a machine. */
function committedIsPublic(b: Box): void {
  const t = text(committed(b));
  for (const secret of [b.folder, "/var/folders", "/private/var", "BUILD-MARKER", "REVIEW-MARKER", "the count is one short"]) {
    expect([secret, t.includes(secret)]).toEqual([secret, false]);
  }
}

const INPUT = ["--recipe", "bugfix", "--input", "the count is one short", "--issue", "402", "--calls", "12", "--time-ms", "3600000", "--tokens", "900000", "--check-verify", "true"];

describe("adw flow: workflows of typed steps in a worktree of their own", () => {
  test("the recipes are listed; a preview writes nothing and says what a check lacks", () => {
    const listed = cmd(["flow", "recipes"]);
    expect(listed.code).toBe(0);
    for (const name of ["research", "rfc", "planning", "implement", "bugfix", "patch", "docs", "delivery"]) expect(listed.out).toContain("`" + name + "`");
    expect(cmd(["flow", "preview", "--recipe", "bugfix", "--input", "x"]).all).toEqual(expect.stringContaining("NO COMMAND GIVEN: --check-verify"));
    expect(cmd(["flow", "preview", "--recipe", "bugfix", "--input", "x"]).code).toBe(1);
    const whole = cmd(["flow", "preview", "--recipe", "bugfix", "--input", "x", "--check-verify", "bun test a.test.ts"]);
    expect([whole.code, whole.out]).toEqual([0, expect.stringContaining("`bun test a.test.ts`")]);
    // A command for a check the recipe has not, an issue that is not a number, a recipe
    // nobody knows, no request: refused by the preview as a start would be.
    const other = cmd(["flow", "preview", "--recipe", "bugfix", "--input", "x", "--check-verify", "true", "--check-docs-check", "true"]);
    expect([other.code, other.err]).toEqual([2, expect.stringContaining("has no such check")]);
    expect(cmd(["flow", "preview", "--recipe", "nope"]).code).toBe(2);
    expect(cmd(["flow", "preview", "--recipe", "bugfix", "--input", "x", "--check-verify", "true", "--issue", "not a number"]).code).toBe(2);
    expect(cmd(["flow", "preview", "--recipe", "bugfix", "--check-verify", "true"]).err).toContain("no --input");
  });

  // Two whole runs, six jobs of a model: each writes the lines of its stream 60 ms apart, and under a load
  // the five seconds of Bun are not enough (2026-12-14: 5009 ms once, under a load of 25).
  test("a run goes from its start to its end in a worktree of its own; the source is as it was; every step is a reservation with a receipt", 120000, () => {
    const s = source();
    const before = { head: git(s.src, ["rev-parse", "HEAD"]), status: git(s.src, ["status", "--porcelain"]), commits: git(s.src, ["rev-list", "--all"]) };
    const { box: b, r } = startWith(s, INPUT);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is DONE: 4 of 4 steps")]);
    expect(r.all).toContain("the recipe ends at: fixed, checked and reviewed: not graded, and not landed");
    // The worktree: a sibling of the source, on a branch of the run, at the base, registered in the source.
    expect(existsSync(join(b.wt, ".git"))).toBe(true);
    expect(git(b.wt, ["rev-parse", "--abbrev-ref", "HEAD"])).toBe("adw/0f0e0d0c-aaaaaaaa");
    expect(git(b.wt, ["rev-parse", "HEAD"])).toBe(b.base);
    const registered = git(s.src, ["worktree", "list", "--porcelain"]);
    expect([registered.includes(`worktree ${b.wt.replace("/var/", "/private/var/")}`), registered.includes("branch refs/heads/adw/0f0e0d0c-aaaaaaaa")]).toEqual([true, true]);
    expect(existsSync(join(b.wt, "untracked-and-private.txt"))).toBe(false); // what the source did not commit is not shared
    expect(git(b.wt, ["status", "--porcelain"])).toContain("?? made-by-the-model.txt"); // the build changed its checkout, and committed nothing
    // The source: the same commit, the same status, the same history, still on its branch. Nothing of
    // the run is in its folder. What it does hold is the reference of the run: a worktree shares the
    // references of its source, said as it is.
    expect({ head: git(s.src, ["rev-parse", "HEAD"]), status: git(s.src, ["status", "--porcelain"]), commits: git(s.src, ["rev-list", "--all"]) }).toEqual(before);
    expect([git(s.src, ["rev-parse", "--abbrev-ref", "HEAD"]), git(s.src, ["branch", "--list"])]).toEqual(["main", "+ adw/0f0e0d0c-aaaaaaaa\n* main"]); // `+`: the branch is checked out in the worktree of the run
    expect(existsSync(join(s.src, "made-by-the-model.txt"))).toBe(false);
    // Four requests, each reserved and settled from a receipt; the committed ledger holds them, and it is valid.
    const recordKinds = readdirSync(ledgerOf(b)).sort().map((f) => JSON.parse(text(join(ledgerOf(b), f))).kind);
    expect(recordKinds).toEqual(["task-opened", "reserved", "settled", "reserved", "settled", "reserved", "settled", "reserved", "settled"]);
    expect(kinds(committed(b))).toEqual(["run-start", "unit-start", "telemetry", "unit-start", "telemetry", "unit-start", "telemetry", "unit-start", "telemetry"]);
    canonical(committed(b));
    committedIsPublic(b);
    // What the model was asked: in the worktree, never elsewhere; a review is refused Edit and Write and Bash; a build gets what came before.
    const q = asked(b) as [Record<string, any>, Record<string, any>, Record<string, any>];
    expect(q.map((x) => x.review)).toEqual([true, false, true]); // the research, the fix, the review: a check asks no model
    for (const x of q) expect(x.cwd).toBe(b.wt.replace("/var/", "/private/var/"));
    const disallowed = (x: Record<string, any>) => x.argv.slice(x.argv.indexOf("--disallowedTools") + 1).filter((a: string) => !a.startsWith("--"));
    expect([disallowed(q[0]).includes("Edit"), disallowed(q[1]).includes("Edit"), disallowed(q[0]).includes("Bash"), disallowed(q[1]).includes("Write")]).toEqual([true, false, true, true]);
    expect(q[0].stdin).toContain("Nothing: this is the first step.");
    expect(q[1].stdin).toContain("### The answer of `research`\n\nREVIEW-MARKER: 2 findings, both minor"); // the TEXT of the answer is in the prompt: a job may read nothing outside its worktree
    expect(q[2].stdin).toContain("### The answer of `fix`\n\nBUILD-MARKER: changed made-by-the-model.txt");
    expect([q[1].stdin.includes("/agents/"), q[1].stdin.includes("/stages/"), q[1].stdin.includes("answer.md")]).toEqual([false, false, false]); // no file of the run is asked of a job: only its worktree
    expect(q[1].stdin).toContain("Change the checkout and commit nothing");
    expect(q[1].stdin).not.toContain("Commit the work."); // what a build with no shell cannot do is not asked of it
    expect(q[1].stdin).toContain("The issue: 402.");
    expect(q[2].stdin).toContain("`fix` (attempt 1) ended well");
    // The answer of the review of the stand-in is kept where a job of Codex keeps its answer.
    const research = JSON.parse(text(join(runDir(b), "worktree.json")));
    expect(research).toMatchObject({ base: b.base, branch: "adw/0f0e0d0c-aaaaaaaa" });
    const answers = readdirSync(join(runDir(b), "stages"), { recursive: true }).map((p) => join(runDir(b), "stages", String(p))).filter((p) => p.endsWith("/answer.md")).sort() as [string, string, string];
    expect(answers.map((p) => p.split("/").at(-4))).toEqual(["fix", "research", "review"]); // the answer of each of the three jobs, with its attempt
    expect([text(answers[1]), text(answers[0])]).toEqual([expect.stringContaining("REVIEW-MARKER: 2 findings"), expect.stringContaining("BUILD-MARKER: changed made-by-the-model.txt")]); // kept where a job of Codex keeps its answer
    // The records of the run are private from their creation.
    for (const f of ["flow.json", "worktree.json"]) expect(statMode(join(runDir(b), f))).toBe("0600");
    expect(statMode(join(runDir(b), "flow", "fix.1.prompt.md"))).toBe("0600");
    // The status, and a resume of a done run: nothing is dispatched again.
    const st = statusJson(b);
    expect(st).toMatchObject({ v: 1, workspace: b.ws, run: b.run, recipe: "bugfix", state: "done", current: null, base: b.base, worktree: { path: b.wt.replace("/var/", "/private/var/"), branch: "adw/0f0e0d0c-aaaaaaaa" } });
    expect(st.steps.map((x: Record<string, any>) => [x.name, x.kind, x.role, x.state, x.attempts, x.request, x.exitCode, x.outcome])).toEqual([
      ["research", "model", "review", "ok", 1, "research.1", 0, null],
      ["fix", "model", "build", "ok", 1, "fix.1", 0, null],
      ["verify", "check", "", "ok", 1, "verify.1", 0, null],
      ["review", "model", "review", "ok", 1, "review.1", 0, null],
    ]);
    expect([st.steps[0].tokens, st.steps[2].tokens, st.steps[0].credits]).toEqual([650, null, null]); // a check reports no tokens: unknown, not the estimate
    const shown = cmd(["flow", "status", ...withRun(b, [])], FAKE_ENV);
    expect([shown.code, shown.out]).toEqual([0, expect.stringContaining("outcome not recorded")]);
    const again = cmd(["flow", "resume", ...withRun(b, [])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([again.code, asked(b).length, readdirSync(ledgerOf(b)).length]).toEqual([0, 3, 9]); // three jobs were asked in all: a resume of a done run asks none
    // To start again in that run is refused: it has its flow. The new run of the workspace is another worktree.
    const twice = cmd(started(s, ["--id", b.ws, "--run", b.run, ...INPUT]), FAKE_ENV);
    expect(twice.all).toContain("was given a flow already");
    const { box: second, r: r2 } = startWith(s, ["--id", b.ws, ...INPUT], {}, b.ws, "bbbbbbbb", ["bbbbbbbb"]);
    expect([r2.code, second.wt]).toEqual([0, `${s.src}.adw-bbbbbbbb`]);
    expect(git(second.wt, ["rev-parse", "--abbrev-ref", "HEAD"])).toBe(`adw/${b.ws}-bbbbbbbb`);
    expect(git(s.src, ["rev-parse", "HEAD"])).toBe(b.base);
  });

  test("a refused start makes nothing: no workspace, no run, no worktree", () => {
    const s = source();
    const noAllowances = cmd(started(s, ["--recipe", "bugfix", "--input", "the count is one short", "--check-verify", "true"]), FAKE_ENV, ["0f0e0d0c", "aaaaaaaa"]);
    expect([noAllowances.code, noAllowances.err]).toEqual([2, expect.stringContaining("--calls <n> --time-ms <n>")]);
    expect(existsSync(s.agents)).toBe(false);
    expect(existsSync(`${s.src}.adw-aaaaaaaa`)).toBe(false);
    const noBase = cmd(started(s, ["--base", "no-such-commit", ...INPUT]), FAKE_ENV, ["0f0e0d0c", "aaaaaaaa"]);
    expect([noBase.code, noBase.err]).toEqual([2, expect.stringContaining("`no-such-commit` is not a commit")]);
    expect(existsSync(s.agents)).toBe(false);
    // An executable given by a relative path is refused: a job runs in the worktree, where it would not be found.
    const relative = cmd(started(s, ["--recipe", "patch", "--input", "x", "--calls", "6", "--time-ms", "3600000", "--check-verify", "true", "--glm", "fixtures/flow/fake-model"]), FAKE_ENV, ["0f0e0d0c", "aaaaaaaa"]);
    expect([relative.code, relative.err, existsSync(s.agents)]).toEqual([2, expect.stringContaining("--glm is a name of the PATH, or an absolute path"), false]);
    const noRepo = cmd(["flow", "start", "--repo", join(s.folder, "elsewhere"), "--agents-dir", s.agents, "--recipe", "research", "--input", "x", "--route", "glm-auto", "--calls", "3", "--time-ms", "60000"], {}, ["0f0e0d0c", "aaaaaaaa"]);
    expect([noRepo.code, noRepo.err]).toEqual([2, expect.stringContaining("is not there")]);
  });

  test("a check that fails where nothing tells a row of load from a row of logic is asked again BY THE ENGINE twice, then blocks at its third try; at the cap nothing is tried again, not under --retry (SPEC-886, #911)", 300_000, () => {
    const s = source();
    // No baseline of main is given: the run cannot tell. (Until SPEC-886 the run blocked at the first try.)
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "false"]);
    expect([r.code, r.out]).toEqual([1, expect.stringContaining("is BLOCKED at step 2 of 3: `verify` failed (exit code 1) (verify.3, attempt 3 of 3)")]);
    expect(r.out).toContain("what the check printed is in");
    expect(r.out).toContain("The run has no baseline of main: nothing tells a row of load from a row of logic.");
    expect(r.out.split("is asked again BY THE ENGINE").length).toBe(3); // twice: the second and the third try
    expect(r.out).toContain("asked again by the engine in this run: 2: `verify.2` (the check before it failed, and the run could not tell a row of load from a row of logic); `verify.3`");
    expect(statusJson(b)).toMatchObject({ state: "blocked", current: "verify", steps: [{ state: "ok" }, { state: "failed", attempts: 3, request: "verify.3", exitCode: 1 }, { state: "pending" }] });
    expect(statusJson(b).again).toEqual(["`verify.2` (the check before it failed, and the run could not tell a row of load from a row of logic)", "`verify.3` (the check before it failed, and the run could not tell a row of load from a row of logic)"]);
    expect(cmd(["flow", "status", ...withRun(b, [])], FAKE_ENV).out).toContain("asked again by the engine in this run: 2: `verify.2`");
    const askedBefore = asked(b).length;
    const noRetry = cmd(["flow", "resume", ...withRun(b, [])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([noRetry.code, asked(b).length]).toEqual([1, askedBefore]); // the run stands: nothing is launched
    const fourth = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([fourth.code, fourth.all]).toEqual([1, expect.stringContaining("it was tried 3 times in this run: another try is a new run")]);
    expect(asked(b).length).toBe(askedBefore); // a check is no job of a model: none was asked
    expect(readdirSync(ledgerOf(b)).length).toBe(9); // the opening, the job, and three tries of the check: each one reservation and one settlement
    // With a check that passes now, a new run goes through: the tries of one run are not its.
    const { r: fresh } = startWith(s, ["--id", b.ws, "--fresh", "--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "true"], {}, b.ws, "bbbbbbbb", ["bbbbbbbb"]);
    expect(fresh.code).toBe(0);
  });

  test("a job that fails at each try is asked again BY THE ENGINE twice, each try told how the one before ended, and the run blocks at the third (SPEC-886); a class that stays at its first try is tried once more under --retry", 300_000, () => {
    const s = source();
    const words = ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "true"];
    // It fails every time: three tries in one command, nobody at the keyboard.
    const { box: b, r } = startWith(s, words, { FAKE_MODEL_FAIL: "1" });
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED at step 1 of 3: `patch` failed (exit code 1) (patch.3, attempt 3 of 3)")]);
    expect(r.all).toContain("asked again by the engine in this run: 2: `patch.2` (the try before it failed; its job had a deadline of 20 min); `patch.3` (the try before it failed; its job had a deadline of 20 min)");
    expect(statusJson(b).steps[0]).toMatchObject({ name: "patch", state: "failed", attempts: 3, request: "patch.3" });
    expect(asked(b).map((x) => x.stdin.match(/attempt (\d) of 3/)?.[1])).toEqual(["1", "2", "3"]);
    expect(String(asked(b)[1]?.stdin)).toContain("## Why you are asked again\n\nYour try before, `patch.1`, did not finish the step: it failed: the CLI said the job did not succeed (exit code 1).");
    expect(String(asked(b)[2]?.stdin)).toContain("Your try before, `patch.2`, did not finish the step");
    expect(String(asked(b)[1]?.stdin)).toMatch(/This try ends at its deadline, 20 min after it began/);
    expect(reservationOf(b, "patch.2")).toMatchObject({ why: "asked-again-failed", deadlineMs: 1200000, timeMs: 1200000 });
    expect(git(b.wt, ["status", "--porcelain"])).toBe(""); // the jobs that failed changed nothing
    // Its first line: what ended the tries, and the way (a class that nobody bounds: the tries are spent).
    expect(r.out).toContain("did not end well at each of its tries");
  });

  test("a job that fails in a class that STAYS blocks the run at its first try; --retry tries the step once more, under the next attempt (SPEC-886)", 300_000, () => {
    const s = source();
    // Another model answered (exit code 3): nobody bounds it, and asking again would find it again.
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "true"], { FAKE_MODEL_FAIL: "1", FAKE_MODEL_EXIT: "3" });
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED at step 1 of 3: `patch` failed (exit code 3) (patch.1, attempt 1 of 3)")]);
    expect(r.all).toContain("asked again by the engine in this run: none");
    expect(reservationOf(b, "patch.1")).toMatchObject({ why: "", deadlineMs: 1200000 });
    expect(statusJson(b).steps[0]).toMatchObject({ name: "patch", state: "failed", attempts: 1, request: "patch.1" });
    expect(git(b.wt, ["status", "--porcelain"])).toBe(""); // the job that failed changed nothing
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is DONE: 3 of 3 steps")]);
    expect(statusJson(b).steps[0]).toMatchObject({ name: "patch", state: "ok", attempts: 2, request: "patch.2" });
    expect(asked(b).map((x) => x.stdin.match(/attempt (\d) of 3/)?.[1])).toEqual(["1", "2", "1"]); // the job twice, the review once: a check asks no model
    expect(String(asked(b)[1]?.stdin)).toContain("What came before\n\nNothing: this is the first step."); // a failed step passes no answer on
  });

  // Two minutes: the row starts two commands of the engine and reads the run three times (a bound of five seconds ended it on 2026-12-25).
  test("the run is held when the allowance runs out, and the flow says so: nothing is launched past a hold, and a recorded extension lets it go on", 120_000, () => {
    const s = source();
    // Two calls: the job and its check take them; the review is the request that finds none.
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--calls", "2", "--time-ms", "3600000", "--check-verify", "true"]);
    expect([r.code, r.out]).toEqual([6, expect.stringContaining("is HELD (limit-calls)")]);
    expect(statusJson(b).state).toBe("held");
    const held = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([held.code, asked(b).length]).toEqual([6, 1]);
    const extended = cmd(["task", "extend", ...withRun(b, ["--by", "coordinator", "--calls", "2", "--reason", "the run needs its three steps"]), "--no-ledger"]);
    expect(extended.code).toBe(0);
    // The resume names no executable: it uses the one the run was started with, kept in its record.
    const going = cmd(["flow", "resume", ...withRun(b, [])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([going.code, asked(b).length, JSON.parse(text(join(runDir(b), "flow.json"))).glm]).toEqual([0, 2, FAKE]);
  });

  test("on resume the worktree is read again: missing, replaced, a link in its place, on another branch, off its base, or its source gone, each refuses the run", 60000, () => {
    const scenarios: [string, (b: Box) => void, string][] = [
      ["removed", (b) => { rmSync(b.wt, { recursive: true, force: true }); git(b.src, ["worktree", "prune"]); }, "the worktree of this run is not there"],
      ["a plain folder in its place", (b) => { rmSync(b.wt, { recursive: true, force: true }); git(b.src, ["worktree", "prune"]); mkdirSync(b.wt); }, "is not a checkout Git reads"],
      ["another worktree on another branch", (b) => { rmSync(b.wt, { recursive: true, force: true }); git(b.src, ["worktree", "prune"]); git(b.src, ["worktree", "add", "-q", "-b", "someone-elses", b.wt, b.base]); }, "not registered in"],
      ["a link in its place", (b) => { renameSync(b.wt, `${b.wt}.moved`); symlinkSync(`${b.wt}.moved`, b.wt); }, "A link took its place, or it was moved."],
      ["detached", (b) => git(b.wt, ["checkout", "-q", "--detach"]), "is not registered in"], // a detached worktree is not listed on the branch of the run
      ["reset off its base", (b) => { const orphan = git(b.src, ["commit-tree", "4b825dc642cb6eb9a060e54bf8d69288fbee4904", "-m", "an orphan"]); git(b.wt, ["reset", "-q", "--hard", orphan]); }, "is not on the commit it started from"], // the empty tree: a commit with no parent and nothing of the base
      ["the source gone", (b) => renameSync(b.src, `${b.src}.moved`), "is not there any more"],
    ];
    for (const [name, breakIt, said] of scenarios) {
      const s = source();
      const { box: b } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "false"]); // blocked at its check
      const records = readdirSync(ledgerOf(b)).length;
      const askedBefore = asked(b).length;
      breakIt(b);
      const r = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
      expect([name, r.code, r.err, asked(b).length, readdirSync(ledgerOf(b)).length]).toEqual([name, 2, expect.stringContaining(said), askedBefore, records]);
      expect(r.err).toContain("the worktree of the run does not stand as it was recorded");
    }
  });

  // Two minutes: the row starts two commands of the engine and reads the run three times (a bound of five seconds ended it on 2026-12-25).
  test("a source that is itself a worktree (a branch checked out beside its repository): the run's worktree belongs to that repository, and a resume verifies it there", 120_000, () => {
    const s = source();
    // The source of the run is a linked worktree of the repository, as a branch of development is.
    const linked = join(s.folder, "linked");
    const before = git(s.src, ["status", "--porcelain"]);
    git(s.src, ["worktree", "add", "-q", "-b", "topic", linked, s.base]);
    expect(existsSync(join(linked, ".git")) && !statSync(join(linked, ".git")).isDirectory()).toBe(true); // a file: the objects are not under it
    const { box: b, r } = startWith({ ...s, src: linked }, atCheck(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "false"]));
    expect(r.code).toBe(1); // blocked at its check: the run stands in the middle, where a resume has work
    expect(b.wt).toBe(`${linked}.adw-aaaaaaaa`);
    expect(git(b.wt, ["rev-parse", "--abbrev-ref", "HEAD"])).toBe("adw/0f0e0d0c-aaaaaaaa");
    // Registered in the REPOSITORY (the source and the run's worktree are both its worktrees), on the branch of the run.
    const listed = git(s.src, ["worktree", "list", "--porcelain"]);
    expect([listed.split("\n\n").length, listed.includes(`worktree ${b.wt.replace("/var/", "/private/var/")}`), listed.includes("branch refs/heads/adw/0f0e0d0c-aaaaaaaa")]).toEqual([3, true, true]);
    expect(git(s.src, ["branch", "--list"]).includes("adw/0f0e0d0c-aaaaaaaa")).toBe(true);
    expect(git(s.src, ["status", "--porcelain"])).toBe(before); // the repository's own checkout: as it was
    expect(git(s.src, ["rev-parse", "HEAD"])).toBe(s.base);
    // The resume reads the worktree again and goes on: the check is tried once more, and no word says the worktree failed.
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([again.code, again.all]).toEqual([1, expect.stringContaining("is BLOCKED at step 2 of 3: `verify` failed (exit code 1) (verify.2, attempt 2 of 3)")]);
    expect(again.all).not.toContain("does not stand as it was recorded");
    // A folder INSIDE a checkout is not a source: from there the worktree would be registered where the record does not look.
    mkdirSync(join(s.src, "inside"));
    const inside = cmd(started(s, ["--repo", join(s.src, "inside"), "--recipe", "patch", "--input", "x", "--calls", "6", "--time-ms", "3600000", "--check-verify", "true"]), FAKE_ENV, ["22222222", "cccccccc"]);
    expect([inside.code, inside.err, existsSync(join(s.folder, "inside.adw-cccccccc"))]).toEqual([2, expect.stringContaining("is not the root of a checkout"), false]);
  });

  // Two minutes: two runs at once, each of three steps (a bound of five seconds ended it under a load on 2026-12-26).
  test("two runs of two workspaces work at once from one source: two worktrees, two branches, and the source as it was", 120_000, async () => {
    const s = source();
    const before = git(s.src, ["status", "--porcelain"]);
    const runs = [
      { ws: "0f0e0d0c", run: "aaaaaaaa", file: "made-by-the-model.txt", out: join(s.folder, "one.jsonl") },
      { ws: "11111111", run: "bbbbbbbb", file: "made-by-the-model.txt", out: join(s.folder, "two.jsonl") },
    ];
    const going = runs.map((x) =>
      Bun.spawn(["bun", BUNDLE, ...started(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "true"])], {
        cwd: ROOT,
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: `${x.ws},${x.run}`, ...FAKE_ENV, FAKE_MODEL_ECHO: x.out },
      })
    );
    const ended = await Promise.all(going.map((p) => p.exited));
    // What the two said when they did not end well (the lines of a refusal).
    const said = await Promise.all(
      going.map(async (p) => ((await new Response(p.stderr).text()) + (await new Response(p.stdout).text())).split("\n").filter((l) => /adw-flow:|adw-ledger:.*(not written|holds)|could not|cannot/.test(l)).join(" | ")),
    );
    expect([ended, said]).toEqual([[0, 0], ["", ""]]);
    for (const x of runs) {
      const wt = `${s.src}.adw-${x.run}`;
      expect([git(wt, ["rev-parse", "--abbrev-ref", "HEAD"]), existsSync(join(wt, x.file)), existsSync(join(wt, "count.c"))]).toEqual([`adw/${x.ws}-${x.run}`, true, true]);
      expect(git(wt, ["rev-parse", "HEAD"])).toBe(s.base);
    }
    expect(git(s.src, ["worktree", "list", "--porcelain"]).split("\n\n")).toHaveLength(3);
    expect([git(s.src, ["status", "--porcelain"]), git(s.src, ["rev-parse", "--abbrev-ref", "HEAD"]), git(s.src, ["rev-parse", "HEAD"])]).toEqual([before, "main", s.base]);
    const read = (path: string): Record<string, any>[] => lines(path).map((l) => JSON.parse(l));
    const [first, second] = runs as [(typeof runs)[0], (typeof runs)[0]];
    expect(read(first.out).map((x) => x.cwd)).toEqual(Array(2).fill(`${s.src}.adw-aaaaaaaa`.replace("/var/", "/private/var/"))); // the patch and the review: two jobs of a model
    expect(read(second.out).map((x) => x.cwd)).toEqual(Array(2).fill(`${s.src}.adw-bbbbbbbb`.replace("/var/", "/private/var/")));
    // The records of one run know only its own worktree, and its own folder under the agents.
    const record = (x: (typeof runs)[0]) => JSON.parse(text(join(s.agents, x.ws, "runs", x.run, "worktree.json")));
    expect([record(first).path.endsWith("src.adw-aaaaaaaa"), record(second).path.endsWith("src.adw-bbbbbbbb")]).toEqual([true, true]);
    expect(readdirSync(s.agents).sort()).toEqual(["0f0e0d0c", "11111111", "ledger"]); // both workspaces, in the folder the tests named
  });

  // Two minutes: the row starts two runs and reads the first five times (a bound of five seconds ended it on 2026-12-25).
  test("the shadow on a run decides and starts nothing; a status writes nothing; an ended run and an old workspace are refused", 120_000, () => {
    const s = source();
    const { box: b } = startWith(s, atCheck(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "false"])); // blocked at its check, a try left
    const records = readdirSync(ledgerOf(b)).sort().join();
    const prompts = readdirSync(join(runDir(b), "flow")).sort().join();
    const askedBefore = asked(b).length;
    const shadow = cmd(["flow", "preview", ...withRun(b, ["--shadow"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect(shadow.code).toBe(0);
    expect(shadow.out).toContain("Nothing is written and nothing is started.");
    expect(shadow.out).toContain("`patch`: ended well already (patch.1)");
    expect(shadow.out).toContain("the request `verify.2` (check) would be ALLOWED");
    expect([readdirSync(ledgerOf(b)).sort().join(), readdirSync(join(runDir(b), "flow")).sort().join(), asked(b).length, shadow.err]).toEqual([records, prompts, askedBefore, ""]);
    // The end of a run closes it for the flow, as for the task controls.
    const done = startWith(s, ["--id", b.ws, "--fresh", "--recipe", "patch", "--input", "x", "--calls", "6", "--time-ms", "3600000", "--check-verify", "true"], {}, b.ws, "dddddddd", ["dddddddd"]);
    expect(done.r.code).toBe(0);
    expect(cmd(["ledger", "end", ...withRun(done.box, ["--by", "coordinator"])]).code).toBe(0);
    const afterEnd = cmd(["flow", "resume", ...withRun(done.box, ["--retry"])], FAKE_ENV);
    expect([afterEnd.code, afterEnd.err]).toEqual([2, expect.stringContaining("was ended")]);
    const startAgain = cmd(started(s, ["--id", b.ws, "--run", "dddddddd", "--recipe", "patch", "--input", "x", "--check-verify", "true"]), FAKE_ENV);
    expect([startAgain.code, startAgain.err]).toEqual([2, expect.stringContaining("was given a flow already")]);
    // A task of the old layout has no run a flow works in.
    mkdirSync(join(s.agents, "01JZX8DRT2"), { recursive: true });
    expect(cmd(["flow", "status", "--id", "01JZX8DRT2", "--agents-dir", s.agents]).all).toContain("is a workspace of the old layout");
  });
});

// -- -- the graded loop: build, verify, review and correct (RFC-056 §3 and §4; checkpoint 7)

/** A verdict of the stand-in: at `score`, about C1 (met or not), with one finding of a severity (none when empty). */
const V = (score: number, severity: string, met = true): string =>
  JSON.stringify({ verdict: { score, criteria: [{ id: "C1", met, evidence: "the file says so" }], findings: severity ? [{ id: "F1", criterion: "C1", severity, location: "made-by-the-model.txt:1", what: "what is wrong", evidence: "line 1 reads so" }] : [] } });
/** A verdict with one finding WITHOUT evidence: a claim, not a finding. */
const NO_EVIDENCE = JSON.stringify({ verdict: { score: 8, criteria: [{ id: "C1", met: true, evidence: "the file says so" }], findings: [{ id: "F1", criterion: "C1", severity: "major", location: "made-by-the-model.txt:1", what: "what is wrong" }] } });
/** A plan of the stand-in that covers F1. */
const PLAN = JSON.stringify({ coach: [{ finding: "F1", class: "old-version", locations: ["made-by-the-model.txt:1"], correction: "write the next version" }] });
/** What the stand-in answers in a box, by role and in order. */
const script = (b: Pick<Box, "answers">, o: object) => writeFileSync(b.answers, JSON.stringify(o));
/** The array with `n` of its elements from `i` replaced. */
const swapped = (a: string[], i: number, n: number, ...replaced: string[]): string[] => [...a.slice(0, i), ...replaced, ...a.slice(i + n)];
const GRADED = ["--graded", "--recipe", "patch", "--input", "make the change", "--criterion", "C1: the file says version two", "--check-verify", "true", "--check-final", "true", "--calls", "24", "--time-ms", "7200000"];
const journal = (b: Box): Record<string, any>[] => lines(join(runDir(b), "loop.jsonl")).map((l) => JSON.parse(l));
/** Every request the ledger of the run reserved, in the order of the records. */
/** The ways a text names, read from the commands it holds: `flow resume … --retry` (a way that leads somewhere), `--fresh`. */
const waysNamed = (text: string): string[] => [/`flow resume --id \w+ --run \w+ --retry`/.test(text) ? "--retry" : "", text.includes("--fresh") ? "--fresh" : ""].filter((x) => x !== "");
const reserved = (b: Box): string[] =>
  readdirSync(ledgerOf(b)).sort().flatMap((f) => { const e = JSON.parse(text(join(ledgerOf(b), f))); return e.kind === "reserved" ? [e.request] : []; });
const roles = (b: Box) => asked(b).map((x) => x.role);
const loopOf = (b: Box): Record<string, any> => statusJson(b).loop;
const versions = ["version one\n", "version two\n", "version three\n", "version four\n", "version five\n", "version six\n", "version seven\n", "version eight\n", "version nine\n", "version ten\n", "version eleven\n"];

/** The environment of every command on a graded box: the stand-in with its script of answers. */
/** The ways a text names, read from the commands it holds (`--retry`, `--fresh`). */
const waysOf = (text: string): string[] => [/`flow resume --id \w+ --run \w+ --retry`/.test(text) ? "--retry" : "", text.includes("--fresh") ? "--fresh" : ""].filter((x) => x !== "");
const gradedEnv = (b: Pick<Box, "echo" | "answers">, more: Record<string, string> = {}): Record<string, string> => ({ ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo, FAKE_MODEL_ANSWERS: b.answers, ...more });

describe("adw flow, graded: the bounded loop of build, verify, review and correct", () => {
  test("a review at 8, a coach, a correction, a review at 9, the final checks once: VERIFIED, with every step on record", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "minor")], coach: [PLAN] });
    const { box: b, r } = startWith(s, GRADED);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(r.all).toContain("ends at: GRADED");
    // The journal: in order, every round pinned to its candidate, the second another than the first.
    const j = journal(b);
    const at = (i: number): Record<string, any> => {
      const e = j[i];
      if (!e) throw new Error(`no event ${i} in the journal`);
      return e;
    };
    expect(j.map((e) => e.kind)).toEqual(["round", "verify", "verdict", "coach", "corrected", "round", "verify", "verdict", "final"]);
    expect(j.map((e) => e.seq)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect([at(0).candidate, at(5).candidate]).toEqual([expect.stringMatching(/^[0-9a-f]{40}$/), expect.stringMatching(/^[0-9a-f]{40}$/)]);
    expect(at(0).candidate).not.toBe(at(5).candidate);
    expect([at(2).score, at(2).major, at(7).score, at(7).minor, at(8).round, at(8).request, at(8).exitCode]).toEqual([8, 1, 9, 1, 2, "final.2", 0]); // the final checks are recorded in their round
    expect(String(asked(b)[1]?.stdin)).toContain("Report only what you verified"); // the reviewer is told to verify what it reports
    expect(String(asked(b)[1]?.stdin)).toContain("Leave out what you did not verify, what is a guess");
    // Every request is one reservation in the ledger of the run: the final checks once.
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "review.1", "coach.1", "correct.1", "verify.2", "review.2", "final.2"]);
    expect(roles(b)).toEqual(["build", "verdict", "coach", "build", "verdict"]);
    const prompts = asked(b).map((x) => String(x.stdin));
    expect(prompts[1]).toContain("## The criteria this candidate is held to\n- C1: the file says version two");
    expect(prompts[1]).toContain("## The shape of your answer");
    expect(prompts[2]).toContain("## The verdict of the review (round 1)\n\nscore 8");
    expect(prompts[2]).toContain("finding F1 (major, C1, made-by-the-model.txt:1): what is wrong");
    expect(prompts[3]).toContain("## What this correction answers\n\n" + PLAN);
    expect(prompts[4]).toContain("round 2"); // no two rounds ask the same thing
    // The status, as text and as JSON.
    expect(loopOf(b)).toMatchObject({ state: "verified", round: 2, next: "nothing: the loop is over", scores: [8, 9], rule: "verified" });
    expect(statusJson(b).steps.map((x: Record<string, any>) => [x.name, x.kind, x.state])).toEqual([["patch", "model", "ok"], ["loop", "loop", "ok"]]);
    expect(cmd(["flow", "status", ...withRun(b, [])], FAKE_ENV).out).toContain("the loop: VERIFIED (verified)");
    canonical(committed(b));
    committedIsPublic(b);
    // A resume of the finished run dispatches nothing: the final checks do not run twice.
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([again.code, reserved(b).length, asked(b).length, text(join(b.wt, "made-by-the-model.txt"))]).toEqual([0, 8, 5, "version two\n"]);
    expect(git(s.src, ["status", "--porcelain"])).toContain("?? untracked-and-private.txt"); // the source, as it was
  });

  test("a check that fails three times in a row blocks the loop (the coach is asked at the second failure); a resume WITHOUT --retry dispatches nothing, and the report names the two ways", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"])] });
    const { box: b, r } = startWith(s, swapped(GRADED, GRADED.indexOf("--check-verify") + 1, 1, "false"));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("the loop is over, BLOCKED (verify-failed-thrice)")]);
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "coach", "corrected", "round", "verify"]);
    expect(loopOf(b)).toMatchObject({ state: "blocked", rule: "verify-failed-thrice", scores: [] });
    expect(String(asked(b)[1]?.stdin)).toContain("## What this correction answers\n"); // the correction was given what the check printed
    const before = reserved(b).length;
    const retry = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([retry.code, retry.all, reserved(b).length]).toEqual([1, expect.stringContaining("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` opens one round more"), before]);
  });

  test("an answer that is not a verdict blocks the loop and no grade is fabricated: not JSON, a score that does not agree with its findings, a criterion that is not pinned", 60000, () => {
    for (const [answer, said] of [
      ["The change looks good to me.", "no JSON object"],
      [V(9, "blocking"), "inconsistent"],
      [V(8, "major", false).replace('"C1"', '"C9"'), "not about the criteria pinned"],
    ] as const) {
      const s = source();
      script(s, { build: versions.slice(0, 1), verdict: [answer] });
      const { box: b, r } = startWith(s, GRADED);
      expect([r.code, r.all]).toEqual([1, expect.stringContaining("the loop is over, BLOCKED (verdict-invalid)")]);
      expect(r.all).toContain(said);
      expect(loopOf(b)).toMatchObject({ state: "blocked", rule: "verdict-invalid", scores: [] });
      expect(journal(b).at(-1)).toMatchObject({ kind: "over", state: "blocked", rule: "verdict-invalid" });
      expect(reserved(b).filter((x) => x.startsWith("final."))).toEqual([]); // nothing runs finally on a candidate nobody accepted
    }
  });

  test("the same score three rounds in a row, below the bar, stalls the grade; ten rounds without acceptance end the loop", 120000, () => {
    const stalled = source();
    script(stalled, { build: versions.slice(0, 4), verdict: [V(8, "major"), V(8, "major"), V(8, "major")], coach: [PLAN, PLAN, PLAN] });
    const a = startWith(stalled, GRADED);
    expect([a.r.code, a.r.all]).toEqual([1, expect.stringContaining("BLOCKED (grade-stalled): the same score three rounds in a row")]);
    expect(loopOf(a.box)).toMatchObject({ state: "blocked", rule: "grade-stalled", scores: [8, 8, 8], round: 3 });
    // 8, 7, 8, 7 … is never three in a row: the loop runs its ten rounds and stops there.
    const ten = source();
    script(ten, { build: versions, verdict: versions.slice(0, 10).map((_, k) => V(k % 2 === 0 ? 8 : 7, "major")), coach: versions.map(() => PLAN) });
    const b = startWith(ten, swapped(GRADED, GRADED.indexOf("--calls") + 1, 1, "60")); // a round is four calls: ten rounds need forty, and the final checks
    expect([b.r.code, b.r.all]).toEqual([1, expect.stringContaining("BLOCKED (rounds-exhausted)")]);
    expect(loopOf(b.box)).toMatchObject({ state: "blocked", rule: "rounds-exhausted", round: 10 });
    expect(loopOf(b.box).scores).toEqual([8, 7, 8, 7, 8, 7, 8, 7, 8, 7]);
    expect(reserved(b.box).filter((x) => x.startsWith("review."))).toHaveLength(10);
  });

  test("the candidate changes after its acceptance: the final checks are not run on what is no longer there", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    // Stopped by the hook of the test right after the acceptance, as a crash would.
    const { box: b, r } = startWith(s, GRADED, { ADW_TEST_STOP_AFTER: "verdict" });
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("STOPPED BY THE TEST HOOK after `verdict`")]);
    expect(loopOf(b)).toMatchObject({ state: "in-progress", next: "the final checks" });
    writeFileSync(join(b.wt, "made-by-hand.txt"), "somebody changed the worktree\n");
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([1, expect.stringContaining("BLOCKED (candidate-changed): the worktree changed under the loop")]);
    expect(reserved(b).filter((x) => x.startsWith("final."))).toEqual([]);
    expect(journal(b).at(-1)).toMatchObject({ kind: "over", rule: "candidate-changed" });
  });

  test("a resume goes on from the journal: what settled is read, not run again; what is open is looked up, never launched twice", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "")], coach: [PLAN] });
    const { box: b, r } = startWith(s, GRADED, { ADW_TEST_STOP_AFTER: "verify" });
    expect(r.all).toContain("STOPPED BY THE TEST HOOK after `verify`");
    expect([reserved(b), asked(b).length]).toEqual([["patch.1", "verify.1"], 1]);
    // Stopped again, after the plan of the coach: the correction has not been asked.
    const mid = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b, { ADW_TEST_HOOKS: "1", ADW_TEST_STOP_AFTER: "coach" }));
    expect(mid.all).toContain("STOPPED BY THE TEST HOOK after `coach`");
    expect([reserved(b), asked(b).map((x) => x.role)]).toEqual([["patch.1", "verify.1", "review.1", "coach.1"], ["build", "verdict", "coach"]]);
    const done = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([done.code, done.all]).toEqual([0, expect.stringContaining("is VERIFIED")]);
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "review.1", "coach.1", "correct.1", "verify.2", "review.2", "final.2"]);
    expect(loopOf(b).scores).toEqual([8, 9]);
    // The journal was only appended to: its first events are those of the first command.
    expect(journal(b).map((e) => e.seq)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  test("a hold inside the loop ends the command once (never a second ask), and a recorded extension lets it go on", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "")], coach: [PLAN] });
    // Five calls: the patch, the check, the review, the coach and the correction take them; the check of round 2 finds none.
    const { box: b, r } = startWith(s, swapped(GRADED, GRADED.indexOf("--calls") + 1, 1, "5"));
    expect([r.code, r.all]).toEqual([6, expect.stringContaining("is HELD: the request `verify.2` was not launched (held)")]);
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "review.1", "coach.1", "correct.1"]);
    expect(cmd(["task", "extend", ...withRun(b, ["--by", "coordinator", "--calls", "5", "--reason", "the run needs its second round and its final checks"]), "--no-ledger"]).code).toBe(0);
    const going = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([going.code, going.all]).toEqual([0, expect.stringContaining("is VERIFIED")]);
  });

  test("the final checks that fail end the loop as FAILED, once: a resume WITHOUT --retry does not run them again, and asks nothing", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, swapped(GRADED, GRADED.indexOf("--check-final") + 1, 1, "false"));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is FAILED (final-checks-failed)")]);
    expect(loopOf(b)).toMatchObject({ state: "failed", rule: "final-checks-failed", scores: [9] });
    expect(journal(b).find((e) => e.kind === "final")).toMatchObject({ round: 1, request: "final.1", exitCode: 1 }); // round 1, not 0
    const [before, askedBefore] = [reserved(b).length, asked(b).length];
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([1, expect.stringContaining("the loop is over, FAILED (final-checks-failed)")]);
    expect([reserved(b).length, asked(b).length, journal(b).filter((e) => e.kind === "final").length, journal(b).filter((e) => e.kind === "reopened").length]).toEqual([before, askedBefore, 1, 0]);
    // What `--retry` does there is "one correction after the final checks", at the end of this file (#797).
  });

  // Two minutes: five previews and a start (a bound of five seconds ended it under a load on 2026-12-26).
  test("a graded run is held to at least one criterion and has final checks; without --graded a run is not graded (the director's choice)", 120_000, () => {
    const noCriterion = cmd(["flow", "preview", "--graded", "--recipe", "patch", "--input", "x", "--check-verify", "true", "--check-final", "true"]);
    expect([noCriterion.code, noCriterion.out]).toEqual([1, expect.stringContaining("not given: --criterion")]);
    const noFinal = cmd(["flow", "preview", "--graded", "--recipe", "patch", "--input", "x", "--check-verify", "true", "--criterion", "C1: one"]);
    expect([noFinal.code, noFinal.out]).toEqual([1, expect.stringContaining("not given: --check-final")]);
    const s = source();
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "6", "--time-ms", "3600000"]);
    expect([r.code, statusJson(b).loop, journal(b)]).toEqual([0, null, []]); // no journal: no loop
    const refused = cmd(started(s, swapped(GRADED, GRADED.indexOf("--criterion"), 2)), FAKE_ENV, ["22222222", "cccccccc"]);
    expect([refused.code, refused.err, existsSync(s.agents)]).toEqual([2, expect.stringContaining("at least one criterion"), true]);
  });
});

// -- -- the corrections the pilot of #402 asked for (2026-12-13)

/** A source with a file that is TRACKED although it is ignored (as a committed local setting can be). */
function sourceWithIgnored(): Omit<Box, "ws" | "run" | "wt"> {
  const s = source();
  writeFileSync(join(s.src, ".gitignore"), "ignored-but-tracked.cfg\n");
  writeFileSync(join(s.src, "ignored-but-tracked.cfg"), "tracked setting: one\n");
  git(s.src, ["add", ".gitignore"]);
  git(s.src, ["add", "-f", "ignored-but-tracked.cfg"]);
  git(s.src, ["commit", "-q", "-m", "a file tracked although ignored"]);
  return { ...s, base: git(s.src, ["rev-parse", "HEAD"]) };
}

/** What git itself gives for the worktree once everything is added: `git add -A`, then `git write-tree`. */
const realTree = (wt: string): string => {
  git(wt, ["add", "-A"]);
  return git(wt, ["write-tree"]);
};

/** What an EMPTY index gives with `git add -A`: the tree without the files that are tracked although ignored (the fault of the pilot). */
const treeFromEmptyIndex = (wt: string): string => {
  const empty = join(wt, "..", "empty-index");
  const run = (args: string[]) => spawnSync("git", ["-C", wt, ...args], { encoding: "utf8", env: { ...process.env, ...GIT, GIT_INDEX_FILE: empty } });
  run(["add", "-A"]);
  return run(["write-tree"]).stdout.trim();
};

const namesIn = (repo: string, tree: string): string[] => git(repo, ["ls-tree", "-r", "--name-only", tree]).split("\n").sort();

/** A value a test knows is there (it fails saying what is missing when it is not). */
function need<T>(x: T | undefined, what: string): T {
  if (x === undefined) throw new Error(`missing ${what}`);
  return x;
}

/** A script of a test, executable. */
function shellScript(folder: string, name: string, body: string): string {
  const file = join(folder, name);
  writeFileSync(file, body);
  return file;
}

/** Two commands of the bundle at once; their outputs. */
async function together(commands: string[][], env: Record<string, string>): Promise<Run[]> {
  const going = commands.map((args) => Bun.spawn(["bun", BUNDLE, ...args], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...GIT, ...env } }));
  return Promise.all(
    going.map(async (p) => {
      const code = await p.exited;
      const out = await new Response(p.stdout).text();
      const err = await new Response(p.stderr).text();
      return { code, out, err, all: out + err };
    }),
  );
}

describe("adw flow, graded: the corrections the pilot of #402 asked for", () => {
  test("the candidate is what git itself gives: a file that is tracked although ignored stays in it, and a change of that file changes the candidate", 60000, () => {
    const s = sourceWithIgnored();
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "")], coach: [PLAN] });
    const { box: b, r } = startWith(s, GRADED, { ADW_TEST_STOP_AFTER: "verify" });
    expect(r.all).toContain("STOPPED BY THE TEST HOOK after `verify`");
    const c1 = need(journal(b)[0], "the first event").candidate;
    // What git gives, and what the empty index gave before: the two differ by the tracked file that is ignored.
    expect([c1, realTree(b.wt)]).toEqual([expect.stringMatching(/^[0-9a-f]{40}$/), c1]);
    const old = treeFromEmptyIndex(b.wt);
    expect([old === c1, namesIn(b.wt, c1).includes("ignored-but-tracked.cfg"), namesIn(b.wt, old).includes("ignored-but-tracked.cfg"), namesIn(b.wt, c1).includes("made-by-the-model.txt")]).toEqual([false, true, false, true]);
    // (A change made between the check of a round and its review is refused, as it should be.)
    const early = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect(early.all).not.toContain("candidate-changed");
    expect(loopOf(b).state).toBe("verified");
    // The file that is tracked although ignored changes DURING a correction: the candidate
    // of the next round changes with it.
    const c = sourceWithIgnored();
    script(c, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "")], coach: [PLAN] });
    const second = startWith(c, GRADED, { ADW_TEST_STOP_AFTER: "coach" });
    expect(second.r.all).toContain("STOPPED BY THE TEST HOOK after `coach`");
    const before = need(journal(second.box)[0], "the first event").candidate;
    writeFileSync(join(second.box.wt, "ignored-but-tracked.cfg"), "tracked setting: two\n");
    const round2 = cmd(["flow", "resume", ...withRun(second.box, [])], gradedEnv(second.box, { ADW_TEST_HOOKS: "1", ADW_TEST_STOP_AFTER: "round" }));
    expect(round2.all).toContain("STOPPED BY THE TEST HOOK after `round`");
    const rounds = journal(second.box).filter((e) => e.kind === "round");
    expect(rounds.map((e) => e.round)).toEqual([1, 2]);
    const secondRound = need(rounds[1], "the second round");
    expect([secondRound.candidate, realTree(second.box.wt)]).toEqual([secondRound.candidate, secondRound.candidate]);
    expect([secondRound.candidate !== before, secondRound.candidate !== c1]).toEqual([true, true]);
    expect(cmd(["flow", "resume", ...withRun(second.box, [])], gradedEnv(second.box)).code).toBe(0);
  });

  test("the final checks that change the worktree are not a verification: the candidate is read again after them, before VERIFIED", 60000, () => {
    const s = source();
    // A final check that edits a tracked file, as a suite that formats or generates can.
    const edits = shellScript(s.folder, "final-edits.sh", '#!/bin/sh\nprintf "/* changed by the final checks */\\n" >> count.c\n');
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, swapped(GRADED, GRADED.indexOf("--check-final") + 1, 1, `sh ${edits}`));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("BLOCKED (candidate-changed): the worktree changed under the loop")]);
    expect([r.all.includes("is VERIFIED"), journal(b).some((e) => e.kind === "final"), loopOf(b)]).toEqual([false, false, { state: "blocked", round: 1, next: expect.any(String), scores: [9], candidate: expect.any(String), rule: "candidate-changed", reopened: 0, again: 0, limit: 0, request: "", coach: null }]);
    expect(reserved(b).filter((x) => x.startsWith("final."))).toEqual(["final.1"]); // run once; never again
    // A blocked loop is opened again by `--retry` now (#519): the report names that way, and --fresh.
    expect(cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b)).all).toContain("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` opens one round more on the candidate that is in the worktree");
  });

  test("a final check that settled and a worktree that changed before its result was taken (a crash between the two): the stale success is refused, and the checks are not run again", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "")] });
    // Stopped after `final.1` settled and BEFORE its event: as a crash between the two.
    const { box: b, r } = startWith(s, GRADED, { ADW_TEST_STOP_BEFORE: "final" });
    expect(r.all).toContain("STOPPED BY THE TEST HOOK before `final` (the request `final.1` settled; its event is not in the journal)");
    expect([reserved(b).includes("final.1"), journal(b).some((e) => e.kind === "final")]).toEqual([true, false]);
    writeFileSync(join(b.wt, "made-by-hand.txt"), "changed while nobody looked\n");
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([1, expect.stringContaining("BLOCKED (candidate-changed)")]);
    expect([again.all.includes("is VERIFIED"), reserved(b).filter((x) => x.startsWith("final.")), journal(b).some((e) => e.kind === "final")]).toEqual([false, ["final.1"], false]);
    // Opened again (SPEC-560, round 2, F-12): the new round asks the final checks under the id of ITS round, on the tree
    // that is there now; the stale `final.1` is never read as the check of that tree.
    script(s, { build: versions.slice(0, 1), verdict: [V(9, ""), V(9, "")] });
    const retried = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([retried.code, retried.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(reserved(b).filter((x) => x.startsWith("final."))).toEqual(["final.1", "final.2"]);
    expect(journal(b).at(-1)).toMatchObject({ kind: "final", round: 2, request: "final.2", exitCode: 0 });
  });

  test("a branch of the run's name that is there already is never touched when git refuses; the lock of the adding is not left behind", 60000, () => {
    const s = source();
    git(s.src, ["branch", "adw/0f0e0d0c-aaaaaaaa", s.base]); // somebody's branch, under the name this run would take
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "6", "--time-ms", "3600000"]);
    expect([r.code, r.err]).toEqual([2, expect.stringContaining("git could not add the worktree")]);
    expect([r.err.includes("a branch of that name is there already"), r.err.includes("was removed")]).toEqual([true, false]);
    expect([git(s.src, ["rev-parse", "adw/0f0e0d0c-aaaaaaaa"]), s.base, existsSync(b.wt)]).toEqual([s.base, s.base, false]);
    expect(git(s.src, ["branch", "--list", "adw/*"]).includes("adw/0f0e0d0c-aaaaaaaa")).toBe(true);
    // A worktree that was added: the lock of the adding lived where Git keeps the repository, and is gone.
    const t = source();
    const { box: c, r: ok } = startWith(t, ["--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "6", "--time-ms", "3600000"]);
    expect([ok.code, existsSync(c.wt), existsSync(join(t.src, ".git", "adw-worktree-add.lock"))]).toEqual([0, true, false]);
  });

  test("the committed ledger holds every transition of the loop as it happens: a run held after a correction is complete there before any sync by hand", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "")], coach: [PLAN] });
    // Five calls: the patch, the check, the review, the coach and the correction take them; the check of round 2 is held.
    const { box: b, r } = startWith(s, swapped(GRADED, GRADED.indexOf("--calls") + 1, 1, "5"));
    expect(r.code).toBe(6);
    // No `ledger sync` was run: what the commands wrote is what the committed ledger holds.
    const file = committed(b);
    expect(kinds(file)).toEqual([
      "run-start", // the task opened
      "unit-start", "telemetry", // patch.1
      "unit-start", "telemetry", // verify.1
      "unit-start", "telemetry", // review.1
      "unit-start", "telemetry", // coach.1
      "unit-start", "telemetry", // correct.1
      "escalation", // the hold of verify.2
    ]);
    canonical(file);
    const last = events(file).at(-1);
    expect(last).toMatchObject({ event: "escalation", reason: "blocked" });
    // The hold is the LAST record of the run's ledger (it mirrors it by its number); a sync by hand has nothing to add.
    const recordsOfRun = readdirSync(ledgerOf(b)).length;
    expect([String(last?.action), String(last?.adw?.key)]).toEqual([expect.stringContaining("held by the task controls: limit-calls"), `record-${recordsOfRun - 1}`]);
    expect([recordsOfRun, events(file).length]).toEqual([13, 12]); // one more in the run: its warning at 80 per cent of the calls, which the committed ledger does not mirror
    expect(cmd(["ledger", "sync", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents]).out).toContain("nothing to append");
  });

  test("stopped in the middle of a loop, as a crash would: the committed ledger holds what settled before it, and nothing of what did not", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, GRADED, { ADW_TEST_STOP_AFTER: "verdict" });
    expect(r.all).toContain("STOPPED BY THE TEST HOOK after `verdict`");
    const file = committed(b);
    expect(kinds(file)).toEqual(["run-start", "unit-start", "telemetry", "unit-start", "telemetry", "unit-start", "telemetry"]);
    expect(events(file).at(-1)?.adw).toMatchObject({ key: "record-6", request: "record-5", role: "review", tokens: 650 }); // the review that settled: its settlement (record 6) speaks of its reservation (record 5)
    canonical(file);
    expect(cmd(["ledger", "sync", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents]).out).toContain("nothing to append");
  });

  test("a preview is of a recipe or of a run: --id with --recipe is refused, and neither alone is", 60000, () => {
    const s = source();
    const { box: b } = startWith(s, GRADED, { ADW_TEST_STOP_AFTER: "verify" });
    const mixed = cmd(["flow", "preview", ...withRun(b, ["--recipe", "research", "--input", "x"]), "--shadow"]);
    expect([mixed.code, mixed.err, mixed.out]).toEqual([2, expect.stringContaining("preview takes `--recipe <name>`"), ""]);
    expect(mixed.err).toContain("not both");
    const ofRun = cmd(["flow", "preview", ...withRun(b, ["--shadow"])]);
    expect([ofRun.code, ofRun.out]).toEqual([0, expect.stringContaining("Nothing is written and nothing is started")]);
    const ofRecipe = cmd(["flow", "preview", "--recipe", "research", "--input", "x"]);
    expect([ofRecipe.code, ofRecipe.out]).toEqual([0, expect.stringContaining("1. research: a job of a model, role review")]);
    expect(journal(b).length).toBe(2); // the shadow wrote nothing
  });

  test("the graded preview says that the run is graded", () => {
    const graded = cmd(["flow", "preview", "--graded", "--recipe", "patch", "--input", "x", "--check-verify", "true", "--check-final", "true", "--criterion", "C1: one"]);
    expect([graded.code, graded.out.includes("GRADED"), graded.out.includes("not graded")]).toEqual([0, true, false]);
    const plain = cmd(["flow", "preview", "--recipe", "patch", "--input", "x", "--check-verify", "true"]);
    expect([plain.code, plain.out.includes("not graded, and not landed")]).toEqual([0, true]);
  });

  test("a finding without evidence is a claim and is refused; the reviewer is asked to verify what it reports and to leave out speculation", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [NO_EVIDENCE] });
    const { box: b, r } = startWith(s, GRADED);
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("BLOCKED (verdict-invalid)")]);
    expect(r.all).toContain("the finding F1 has no evidence: say what you read, or the input and the wrong output you observed");
    expect(loopOf(b).scores).toEqual([]); // no grade is recorded for a verdict that does not stand
    expect(String(asked(b)[1]?.stdin)).toContain("A finding whose evidence does not hold is worse than no finding.");
  });

  test("two commands in one run at once: one works, the other is refused; the journal of the loop is written once", 60000, async () => {
    const s = source();
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "")], coach: [PLAN] });
    const { box: b, r } = startWith(s, GRADED, { ADW_TEST_STOP_AFTER: "verify" });
    expect(r.all).toContain("STOPPED BY THE TEST HOOK after `verify`");
    const two = await together(
      [
        ["flow", "resume", ...withRun(b, [])],
        ["flow", "resume", ...withRun(b, [])],
      ],
      gradedEnv(b),
    );
    // Either the second waited and then found the run over, or it was refused: it never worked beside the first.
    const refused = two.filter((x) => x.code === 2 && x.all.includes("another command is working in this run"));
    expect(refused.length <= 1).toBe(true);
    expect(two.every((x) => x.code === 0 || x.code === 1 || x === refused[0])).toBe(true);
    // A second command that found the lock taken works nothing: after at most one more resume the run is over.
    // (The run may be over already: the second command got the lock when the first released it.)
    const end = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([end.code, loopOf(b).state, end.all.includes("round 1:")]).toEqual([0, "verified", false]); // nothing worked again
    expect(journal(b).map((e) => e.seq)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]); // each event once, in order
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "review.1", "coach.1", "correct.1", "verify.2", "review.2", "final.2"]);
    expect(asked(b).length).toBe(5);
    expect(existsSync(join(s.agents, b.ws, `flow-${b.run}.lock`))).toBe(false); // the lock is released when a command ends
  });

  // -- the lock of the machine (RFC-060, S2; #513): the final checks of the engine take the lock
  //    of scripts/heavy-run.ts, the one the tabs take, under a folder of this file's own.
  /** The script of the lock, run as a tab runs it. */
  const HEAVY = join(ROOT, "scripts", "heavy-run.ts");
  /** A stand-in for a heavy run: writes `begin <name>`, works `seconds`, writes `end <name>`. */
  const standIn = (folder: string, name: string, seconds: number): string =>
    shellScript(folder, `${name}.sh`, `#!/bin/sh\necho "begin ${name}" >> "$1"\nsleep ${seconds}\necho "end ${name}" >> "$1"\n`);
  /** A run of the script, as a tab runs a suite: on the folder of the lock given, holding it while its stand-in works. */
  const tabRun = (lockDir: string, name: string, command: string, marker: string) =>
    Bun.spawn(["bun", HEAVY, "take", "--lock-dir", lockDir, "--label", `a run of a tab: ${name}`, "--", "sh", command, marker], { cwd: ROOT, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  /** Reads a run of the script to its end. */
  const tabDone = async (p: ReturnType<typeof tabRun>): Promise<{ exit: number; said: string }> => {
    const [exit, out, err] = await Promise.all([p.exited, new Response(p.stdout).text(), new Response(p.stderr).text()]);
    return { exit, said: out + err };
  };
  /** Waits (twenty seconds at most) until the marker holds a line; fails the row when it never does. */
  const untilMarked = async (marker: string, line: string): Promise<void> => {
    for (let i = 0; i < 200 && !lines(marker).includes(line); i++) await Bun.sleep(100);
    expect(lines(marker)).toContain(line);
  };
  /** A graded run of a box started under the hooks and read to its end, with its final checks and (by the flag) a folder of the lock. */
  const gradedRun = async (x: Box, ids: string[], finalCheck: string, lockDir?: string): Promise<Run> => {
    const flags = swapped(GRADED, GRADED.indexOf("--check-final") + 1, 1, finalCheck).concat(lockDir ? ["--heavy-lock-dir", lockDir] : []);
    const p = Bun.spawn(["bun", BUNDLE, ...started(x, flags)], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: ids.join(","), ...gradedEnv(x) } });
    const code = await p.exited;
    const out = await new Response(p.stdout).text();
    const err = await new Response(p.stderr).text();
    return { code, out, err, all: out + err };
  };
  /** A graded box from a source, under the ids of its run. */
  const gradedBox = (x: Omit<Box, "ws" | "run" | "wt">, ws: string, run: string): Box => ({ ...x, ws, run, wt: `${x.src}.adw-${run}` });
  const graded = (x: Pick<Box, "answers">) => script(x, { build: versions.slice(0, 1), verdict: [V(9, "")] });

  test("the final checks of two runs do not overlap: the second WAITS at the lock of the machine (the folder its flag names) and runs when it is free; no run is paused", 180000, async () => {
    const a = source();
    const b = source();
    const lockDir = join(a.folder, "heavy-lock");
    const marker = join(a.folder, "heavy.log");
    const finalCheck = `sh ${standIn(a.folder, "final", 3)} ${marker}`;
    graded(a);
    graded(b);
    const first = gradedBox(a, "0f0e0d0c", "aaaaaaaa");
    const second = gradedBox(b, "11111111", "bbbbbbbb");
    // Two workspaces from the two sources, started at once.
    const texts = await Promise.all([gradedRun(first, ["0f0e0d0c", "aaaaaaaa"], finalCheck, lockDir), gradedRun(second, ["11111111", "bbbbbbbb"], finalCheck, lockDir)]);
    expect(texts.map((x) => [x.code, x.all.includes("is VERIFIED"), x.all.includes("is PAUSED")])).toEqual([
      [0, true, false],
      [0, true, false],
    ]);
    // No check began while another was in: begin, end, begin, end.
    expect(lines(marker)).toEqual(["begin final", "end final", "begin final", "end final"]);
    for (const box of [first, second]) {
      expect(loopOf(box)).toMatchObject({ state: "verified", scores: [9] });
      expect(reserved(box).filter((q) => q.startsWith("final."))).toEqual(["final.1"]);
    }
    expect(existsSync(join(lockDir, "holder"))).toBe(false);
  });

  test("the lock of the engine and the lock of the script are ONE: a run of the script holds it, the final checks of the engine wait and begin after it; the final checks hold it, a run of the script waits", 240000, async () => {
    const a = source();
    const b = source();
    const marker = join(a.folder, "one-lock.log");
    // The folder this file names in its environment: the runs of the script below and the engine read the same lock.
    const lockDir = HEAVY_LOCK_DIR;
    graded(a);
    graded(b);
    // 1. A run of a tab holds the lock for twenty seconds.
    const tab = tabRun(lockDir, "the suite of a tab", standIn(a.folder, "tab", 20), marker);
    await untilMarked(marker, "begin tab");
    const one = await gradedRun(gradedBox(a, "0f0e0d0c", "aaaaaaaa"), ["0f0e0d0c", "aaaaaaaa"], `sh ${standIn(a.folder, "final", 5)} ${marker}`);
    const firstTab = await tabDone(tab);
    expect([one.code, one.all.includes("is VERIFIED"), one.all.includes("heavy-run: waiting behind")]).toEqual([0, true, true]);
    expect(firstTab.exit).toBe(0);
    expect(lines(marker)).toEqual(["begin tab", "end tab", "begin final", "end final"]);
    // 2. The final checks of the engine hold the lock: a run of a tab waits for it.
    rmSync(marker, { force: true });
    const two = gradedRun(gradedBox(b, "11111111", "bbbbbbbb"), ["11111111", "bbbbbbbb"], `sh ${standIn(b.folder, "final", 5)} ${marker}`);
    await untilMarked(marker, "begin final");
    const [secondRun, secondTab] = await Promise.all([two, tabDone(tabRun(lockDir, "the sweep of a tab", standIn(b.folder, "tab2", 1), marker))]);
    expect([secondRun.code, secondRun.all.includes("is VERIFIED")]).toEqual([0, true]);
    expect([secondTab.exit, secondTab.said.includes("heavy-run: waiting behind")]).toEqual([0, true]);
    expect(lines(marker)).toEqual(["begin final", "end final", "begin tab2", "end tab2"]);
    expect(existsSync(join(lockDir, "holder"))).toBe(false);
  });

  test("a test never takes the lock of the machine: under the test hooks a run that names no folder of its own is paused BEFORE its final checks, and nothing of them ran", 120000, () => {
    const s = source();
    const marker = join(s.folder, "no-lock.log");
    graded(s);
    // The environment of this file without the name of its private folder.
    const env: Record<string, string> = { ...process.env, ...GIT, ADW_TEST_HOOKS: "1", ADW_TEST_IDS: "0f0e0d0c,aaaaaaaa", ...FAKE_ENV, FAKE_MODEL_ECHO: s.echo, FAKE_MODEL_ANSWERS: s.answers };
    delete env.TMAX_HEAVY_LOCK_DIR;
    const result = Bun.spawnSync(["bun", BUNDLE, ...started(s, swapped(GRADED, GRADED.indexOf("--check-final") + 1, 1, `sh ${standIn(s.folder, "final", 1)} ${marker}`))], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env });
    expect(result.exitCode).toBe(3);
    expect(result.stdout.toString() + result.stderr.toString()).toContain(
      "is PAUSED before its final checks: the lock of the machine was not taken (a run under the test hooks gives a folder of its own for the lock",
    );
    expect(existsSync(marker)).toBe(false);
    expect(reserved(gradedBox(s, "0f0e0d0c", "aaaaaaaa")).filter((q) => q.startsWith("final."))).toEqual([]);
  });

});

// -- -- the documentation of what the run changed, after the acceptance (RFC-056; checkpoint 8)

const ADR = "docs/adrs/ADR-0001-count-starts-at-one.md";
const MANUAL = "docs/manual/count.md";
/** An impact of the stand-in: two documents and an ADR proposed, or none. */
const IMPACT = (documents: { path: string; change: string }[], adr = false): string =>
  JSON.stringify({ impact: { documents, adr: { proposed: adr, title: adr ? "the count starts at one" : "", because: adr ? "a reader has to know" : "" }, because: documents.length ? "the manual is wrong" : "nothing a reader meets changed" } });
/** What the writing job of the stand-in makes: the manual, the ADR, and (when `code` is named) a file that is not a document. */
const WRITES = (extra: Record<string, string> = {}): string => "FILES " + JSON.stringify({ [MANUAL]: "# the count\n\nThe count starts at one.\n", [ADR]: "---\nstatus: proposed\n---\n\n# the count starts at one\n", ...extra });
const DOCS = GRADED.concat(["--docs", "--check-docs", `test -f ${MANUAL}`]);
const docsJournal = (b: Box): Record<string, any>[] => lines(join(runDir(b), "docs.jsonl")).map((l) => JSON.parse(l));
const docsOf = (b: Box): Record<string, any> => statusJson(b).docs;
/** The candidate the loop verified, as its journal holds it. */
const verifiedOf = (b: Box): string => need(journal(b).find((e) => e.kind === "final"), "the final event").candidate;

describe("adw flow, docs: the documentation of what the run changed", () => {
  test("after the verified candidate: an impact, the documentation, and its own validation; the verified tree is kept and only documents differ", 60000, () => {
    const s = source();
    script(s, { build: ["version one\n", WRITES()], verdict: [V(9, "")], impact: [IMPACT([{ path: MANUAL, change: "say one" }, { path: ADR, change: "a new ADR" }], true)] });
    const { box: b, r } = startWith(s, DOCS);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("the documentation of the run")]);
    expect(r.all).toContain("is VERIFIED (verified): the documentation was written, changed no code, and passed its validation");
    const j = docsJournal(b);
    expect(j.map((e) => e.kind)).toEqual(["begin", "impact", "docs", "checked"]);
    expect([need(j[0], "the begin event").candidate, need(j[1], "the impact event").candidate, need(j[3], "the checked event").exitCode]).toEqual([expect.stringMatching(/^[0-9a-f]{40}$/), expect.stringMatching(/^[0-9a-f]{40}$/), 0]);
    // The verified candidate is the one the loop accepted: the tree the step begins from and reads the impact from.
    const verified = need(journal(b).find((e) => e.kind === "final"), "the final event").candidate;
    expect([need(j[0], "the begin event").candidate, need(j[1], "the impact event").candidate]).toEqual([verified, verified]);
    // The tree with its documentation is another, and only the documents named and the new ADR differ.
    expect(need(j[2], "the docs event").candidate !== verified).toBe(true);
    const changed = git(b.wt, ["diff", "--name-status", "--no-renames", verified, need(j[2], "the docs event").candidate]).split("\n").filter((x) => x !== "").sort();
    expect(changed.map((l) => l.split("\t")[1]).sort()).toEqual([ADR, MANUAL].sort());
    expect(changed.map((l) => l.split("\t")[0])).toEqual(["A", "A"]); // both are additions
    // Every request is one reservation: the three of the step, the check once.
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "review.1", "final.1", "impact.1", "write.1", "docs.1"]);
    expect(roles(b)).toEqual(["build", "verdict", "impact", "build"]);
    expect(String(asked(b)[2]?.stdin)).toContain("## The shape of your answer"); // the impact is asked for a shape
    expect(String(asked(b)[3]?.stdin)).toContain("- `" + MANUAL + "`: say one"); // the writing job gets the impact
    // The ADR the job made carries the workspace: a build stamps what it makes.
    expect(text(join(b.wt, ADR))).toContain(`adw_id: ${b.ws}`);
    expect(text(join(b.wt, MANUAL))).toContain("starts at one");
    expect(docsOf(b)).toMatchObject({ state: "verified", next: "nothing: the documentation is over", documents: [MANUAL, ADR], adrProposed: true, candidateBefore: verified, candidateWithDocs: need(j[2], "the docs event").candidate, rule: "verified" });
    expect(statusJson(b).steps.map((x: Record<string, any>) => [x.name, x.kind, x.state])).toEqual([["patch", "model", "ok"], ["loop", "loop", "ok"], ["document", "docs", "ok"]]);
    expect(cmd(["flow", "status", ...withRun(b, [])], FAKE_ENV).out).toContain("the documentation: VERIFIED (verified)");
    canonical(committed(b));
    expect(cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b)).code).toBe(0);
    expect(reserved(b).length).toBe(7); // nothing more, the validation once
  });

  test("no impact: the step is over after the impact, and says so; nothing is written", 60000, () => {
    const s = source();
    script(s, { build: ["version one\n"], verdict: [V(9, "")], impact: [IMPACT([])] });
    const { box: b, r } = startWith(s, DOCS);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is NO IMPACT (no-impact): nothing a user or a maintainer reads is touched by the change")]);
    expect(r.all).toContain("is DONE: 3 of 3 steps");
    expect(docsJournal(b).map((e) => [e.kind, e.candidate])).toEqual([["begin", verifiedOf(b)], ["impact", verifiedOf(b)]]); // the end is computed from the impact; the reader changed nothing, and was guarded
    expect(docsOf(b)).toMatchObject({ state: "none", documents: [], adrProposed: false, rule: "no-impact" });
    expect(roles(b)).toEqual(["build", "verdict", "impact"]);
  });

  test("a documentation job that changes something that is not a document blocks the step: the verified candidate is kept and nothing is validated", 60000, () => {
    const s = source();
    script(s, { build: ["version one\n", "FILES " + JSON.stringify({ [MANUAL]: "one\n", "count.c": "int n = 1;\n" })], verdict: [V(9, "")], impact: [IMPACT([{ path: MANUAL, change: "say one" }])] }); // the manual, and code beside it
    const { box: b, r } = startWith(s, DOCS);
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("BLOCKED (docs-overreach)")]);
    expect(r.all).toContain("what changed is not only the documents named and a new ADR: count.c");
    expect(docsJournal(b).slice(1).map((e) => [e.kind, e.rule, e.why])).toEqual([["impact", "", ""], ["over", "docs-overreach", "what changed is not only the documents named and a new ADR: count.c. The verified candidate is kept"]]); // an end the driver found is written as the event `over`
    expect(reserved(b)).not.toContain("docs.1"); // the validation did not run
    expect(docsOf(b)).toMatchObject({ state: "blocked", rule: "docs-overreach" });
    expect(journal(b).find((e) => e.kind === "final")).toMatchObject({ candidate: need(docsJournal(b)[0], "the begin event").candidate }); // the verified tree is what it was
    expect(cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b)).all).toContain("not opened again by `--retry`");
  });

  test("a validation that fails ends the step as failed, once; an impact that does not stand is refused", 60000, () => {
    const s = source();
    script(s, { build: ["version one\n", "FILES " + JSON.stringify({ [MANUAL]: "one\n" })], verdict: [V(9, "")], impact: [IMPACT([{ path: MANUAL, change: "say one" }])] }); // the manual only: no ADR is proposed
    const { box: b, r } = startWith(s, swapped(DOCS, DOCS.indexOf("--check-docs") + 1, 1, "false"));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is FAILED (docs-check-failed): the validation of the documentation failed")]);
    expect(docsJournal(b).map((e) => [e.kind, e.exitCode])).toEqual([["begin", 0], ["impact", 0], ["docs", 0], ["checked", 1]]); // the end is computed from the last
    expect(docsOf(b)).toMatchObject({ state: "failed", rule: "docs-check-failed" });
    expect(cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b)).code).toBe(1);
    expect(reserved(b).filter((x) => x === "docs.1")).toEqual(["docs.1"]); // not run again
    // An impact that names a path that is not a document: refused, and no documentation is written.
    const t = source();
    script(t, { build: ["version one\n"], verdict: [V(9, "")], impact: [IMPACT([{ path: "src/count.ts", change: "code, not a document" }])] });
    const c = startWith(t, DOCS);
    expect([c.r.code, c.r.all]).toEqual([1, expect.stringContaining("BLOCKED (impact-invalid)")]);
    expect(c.r.all).toContain("not a path of documentation in the repository: src/count.ts");
    expect(roles(c.box)).toEqual(["build", "verdict", "impact"]);
  });

  test("the guards of the review: what the writing job may change and what it must change", 120000, () => {
    // Each case: what the job writes (`null` removes a file), what the impact named, whether an ADR was proposed, and how the step ends.
    type Job = { name: string; writes: Record<string, string | null>; named: { path: string; change: string }[]; adr: boolean; rule: string; why: string; manualExists?: boolean };
    const jobs: Job[] = [
      { name: "writes nothing", writes: {}, named: [{ path: MANUAL, change: "say one" }], adr: false, rule: "docs-missing", why: "nothing changed: the documents named did not change" },
      { name: "leaves the ADR it proposed unwritten", writes: { [MANUAL]: "one\n" }, named: [{ path: MANUAL, change: "say one" }, { path: ADR, change: "a new ADR" }], adr: true, rule: "docs-missing", why: "documents the impact named that did not change: " + ADR },
      { name: "changes a document the impact did not name", writes: { [MANUAL]: "one\n", "docs/README.md": "changed\n" }, named: [{ path: MANUAL, change: "say one" }], adr: false, rule: "docs-overreach", why: "not only the documents named and a new ADR: docs/README.md" },
      { name: "writes an ADR when none was proposed", writes: { [MANUAL]: "one\n", [ADR]: "a\n" }, named: [{ path: MANUAL, change: "say one" }], adr: false, rule: "docs-overreach", why: "not only the documents named and a new ADR: " + ADR },
      { name: "changes code beside the documents", writes: { [MANUAL]: "one\n", "count.c": "int n = 1;\n" }, named: [{ path: MANUAL, change: "say one" }], adr: false, rule: "docs-overreach", why: "not only the documents named and a new ADR: count.c" },
      { name: "moves code into docs (a rename is read as a deletion and an addition)", writes: { [MANUAL]: "int n = 0;\n", "count.c": null }, named: [{ path: MANUAL, change: "say one" }], adr: false, rule: "docs-overreach", why: "not only the documents named and a new ADR: count.c" },
      { name: "deletes the document it named", writes: { [MANUAL]: null }, named: [{ path: MANUAL, change: "say one" }], adr: false, rule: "docs-overreach", why: "not only the documents named and a new ADR: " + MANUAL, manualExists: true },
      { name: "changes a build file in docs, which is not a document", writes: { [MANUAL]: "one\n", "docs/Makefile": "all:\\n" }, named: [{ path: MANUAL, change: "say one" }, { path: "docs/Makefile", change: "no" }], adr: false, rule: "impact-invalid", why: "" },
      { name: "adds another file under docs/adrs/ beside the new ADR", writes: { [MANUAL]: "one\n", [ADR]: "a\n", "docs/adrs/notes.md": "n\n" }, named: [{ path: MANUAL, change: "say one" }], adr: true, rule: "docs-overreach", why: "not only the documents named and a new ADR: docs/adrs/notes.md" },
      { name: "writes two ADRs with one proposed", writes: { [MANUAL]: "one\n", [ADR]: "a\n", "docs/adrs/ADR-0002-b.md": "b\n" }, named: [{ path: MANUAL, change: "say one" }], adr: true, rule: "docs-overreach", why: "not only the documents named and a new ADR: docs/adrs/ADR-0002-b.md" },
      { name: "writes its ADR under a name that is not an ADR's", writes: { [MANUAL]: "one\n", "docs/adrs/decision.md": "d\n" }, named: [{ path: MANUAL, change: "say one" }], adr: true, rule: "docs-overreach", why: "not only the documents named and a new ADR: docs/adrs/decision.md" },
    ];
    for (const job of jobs) {
      const s = source();
      if (job.manualExists) {
        // The manual is in the source; the job removes it.
        mkdirSync(join(s.src, "docs/manual"), { recursive: true });
        writeFileSync(join(s.src, MANUAL), "old\n");
        git(s.src, ["add", "-A"]);
        git(s.src, ["commit", "-q", "-m", "the manual exists"]);
      }
      script(s, { build: ["version one\n", "FILES " + JSON.stringify(job.writes)], verdict: [V(9, "")], impact: [IMPACT(job.named, job.adr)] });
      const { box: b, r } = startWith(s, DOCS);
      expect([job.name, r.code, r.all]).toEqual([job.name, 1, expect.stringContaining(job.rule == "impact-invalid" ? "BLOCKED (" + job.rule + ")" : "BLOCKED (" + job.rule + ")")]);
      if (job.why) expect(r.all).toContain(job.why);
      if (job.rule == "impact-invalid") expect(r.all).toContain("not a path of documentation in the repository: docs/Makefile");
      else expect([job.name, docsJournal(b).at(-1)]).toEqual([job.name, expect.objectContaining({ kind: "over", state: "blocked", rule: job.rule })]);
      expect([job.name, reserved(b).includes("docs.1")]).toEqual([job.name, false]); // nothing was validated
    }
  });

  test("the reader of the impact is read-only, with or without an impact: a tree that changed under it blocks the step", 60000, () => {
    for (const [name, named] of [["with an impact", [{ path: MANUAL, change: "say one" }]], ["with no impact", []]] as const) {
      const s = source();
      script(s, { build: ["version one\n"], verdict: [V(9, "")], impact: [IMPACT([...named], false)] });
      const { box: b, r } = startWith(s, DOCS, { FAKE_MODEL_HOSTILE: "1", FAKE_MODEL_HOSTILE_ROLE: "impact" });
      expect([name, r.code, r.all]).toEqual([name, 1, expect.stringContaining("BLOCKED (candidate-changed)")]);
      expect(r.all).toContain("the worktree changed while the impact was read");
      expect(docsJournal(b).map((e) => e.kind)).toEqual(["begin", "over"]); // the impact is not recorded: it was read from a tree that did not stay
      expect(roles(b)).toEqual(["build", "verdict", "impact"]);
    }
  });

  test("a validation that settled and a worktree that changed before its result was taken: no stale success; and a tree that changed after the verification is not documented", 60000, () => {
    const s = source();
    script(s, { build: ["version one\n", "FILES " + JSON.stringify({ [MANUAL]: "one\n" })], verdict: [V(9, "")], impact: [IMPACT([{ path: MANUAL, change: "say one" }])] });
    const { box: b, r } = startWith(s, DOCS, { ADW_TEST_STOP_BEFORE: "checked" });
    expect(r.all).toContain("STOPPED BY THE TEST HOOK before `checked`");
    writeFileSync(join(b.wt, "docs/manual/other.md"), "changed after the documentation was written\n");
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([1, expect.stringContaining("BLOCKED (candidate-changed): the worktree changed under the documentation step")]);
    expect([again.all.includes("is VERIFIED (verified): the documentation"), docsOf(b)]).toEqual([false, { state: "blocked", next: expect.any(String), documents: [MANUAL], adrProposed: false, candidateBefore: expect.any(String), candidateWithDocs: expect.any(String), rule: "candidate-changed" }]);
    // The documentation begins from the tree that was verified: one that changed before the step is refused before anything is asked.
    const t = source();
    script(t, { build: ["version one\n"], verdict: [V(9, "")], impact: [IMPACT([])] });
    const c = startWith(t, DOCS, { ADW_TEST_STOP_AFTER: "final" });
    expect(c.r.all).toContain("STOPPED BY THE TEST HOOK after `final`");
    writeFileSync(join(c.box.wt, "made-by-hand.txt"), "changed after the verification\n");
    const late = cmd(["flow", "resume", ...withRun(c.box, [])], gradedEnv(c.box));
    expect([late.code, late.all]).toEqual([1, expect.stringContaining("the worktree is not the candidate that was verified")]);
    expect(roles(c.box)).toEqual(["build", "verdict"]); // the impact was not even asked
  });

  test("--docs needs its validation; the preview shows the step and says what it lacks", 60000, () => {
    const none = cmd(["flow", "preview", "--graded", "--docs", "--recipe", "patch", "--input", "x", "--check-verify", "true", "--check-final", "true", "--criterion", "C1: one"]);
    expect([none.code, none.out]).toEqual([1, expect.stringContaining("not given: --check-docs")]);
    expect(none.out).toContain("3. document: the documentation of what the run changed");
    const s = source();
    const refused = cmd(started(s, swapped(DOCS, DOCS.indexOf("--check-docs"), 2)), FAKE_ENV, ["0f0e0d0c", "aaaaaaaa"]);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("a run with --docs validates its documentation")]);
    expect(existsSync(`${s.src}.adw-aaaaaaaa`)).toBe(false);
  });
});

/** The permissions of a file, as `ls` writes them. */
function statMode(path: string): string {
  return spawnSync("stat", ["-f", "%Lp", path]).stdout.toString().trim().padStart(4, "0");
}

const events = (path: string): Record<string, any>[] => lines(path).map((l) => JSON.parse(l));
const kinds = (path: string): string[] => lines(path).map((l) => JSON.parse(l).event);

// -- A failure that main ALSO has, allowed BY NAME (the user, 2026-12-17: "Allow, by name") ------------------
//
// A graded run is given the failing tests of origin/main, one name by line (`--baseline <file>`): the same
// check, run once on main. A check that failed is read by name against it: all its failures in the baseline,
// it is VERIFIED; one that main has not, it is BLOCKED and fails as it would have. A count is never compared.

/** A stand-in for the test command of an operator: it prints what a failing run prints and exits with the
 *  code given. A second word names a file to remove first (a baseline that disappears); the third, `new`,
 *  adds one failure that is in no baseline. */
function checkStandIn(b: Pick<Box, "folder">): string {
  const file = join(b.folder, "check.ts");
  writeFileSync(
    file,
    [
      'import { rmSync } from "node:fs";',
      "const [code, damage, extra] = [Number(process.argv[2]), process.argv[3], process.argv[4]];",
      "if (damage && damage !== \"-\") rmSync(damage, { force: true });",
      'console.log("bun test v1.4.5");',
      'console.log("(fail) test/unit/old.test.ts > already on main [3ms]");',
      'console.log("(fail) ./test/unit/older.test.ts > also on main:");',
      'if (extra === "new") console.log("(fail) test/unit/new.test.ts > fresh [3ms]");',
      'console.log(" " + (extra === "new" ? "3" : "2") + " fail");',
      "process.exit(code);",
      "",
    ].join("\n"),
  );
  return file;
}
const BASELINE = ["# the baseline of main", "test/unit/old.test.ts > already on main", "test/unit/older.test.ts > also on main", "test/unit/other.test.ts > never fails here", ""].join("\n");
const gradedOn = (check: string, more: string[] = []): string[] =>
  ["--graded", "--recipe", "patch", "--input", "make the change", "--criterion", "C1: the file says version two", "--check-verify", check, "--check-final", check, "--calls", "24", "--time-ms", "7200000", ...more];

describe("adw flow, graded: a failure that main also has is allowed BY NAME (2026-12-17)", () => {
  test("a check that failed only with failures the baseline of main has is VERIFIED, by name: the loop goes on to its review and to VERIFIED; the record says what the receipt said", 120_000, () => {
    const s = source();
    const checkFile = checkStandIn(s);
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const check = `bun ${checkFile} 1`;
    const { box: b, r } = startWith(s, gradedOn(check, ["--baseline", baseline]));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    // said at the start, and at each check that was allowed
    expect(r.all).toContain("the baseline of main: 3 failing name(s) are allowed by name (--baseline)");
    expect(r.all.split("verified: 2 failures, all in the baseline of main: the receipt says exit code 1").length).toBe(3); // the check of the round and the final checks
    expect(r.all).not.toContain("BLOCKED");
    // the journal: no correction was asked; the event of the check carries the code the rules acted on and the reason
    const j = journal(b);
    expect(j.map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final"]);
    expect([j[1]!.exitCode, j[1]!.why]).toEqual([0, "2 failures, all in the baseline of main: the receipt says exit code 1"]);
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "review.1", "final.1"]);
    // the receipt and the ledger say what really happened: the check exited with 1
    const settled = readdirSync(ledgerOf(b)).sort().map((f) => JSON.parse(text(join(ledgerOf(b), f)))).filter((e) => e.kind === "settled");
    expect(settled.map((e: Record<string, any>) => [e.request, e.exitCode])).toEqual([["patch.1", 0], ["verify.1", 1], ["review.1", 0], ["final.1", 1]]);
    // the comparison is kept in the record of the run
    const kept = JSON.parse(text(join(runDir(b), "baseline-verify.1.json")));
    expect(kept).toEqual({ v: 1, request: "verify.1", exitCode: 1, failures: ["test/unit/old.test.ts > already on main", "test/unit/older.test.ts > also on main"], baseline: 3, new: [], allowedByName: true });
    expect(text(join(runDir(b), "baseline.txt"))).toBe(BASELINE); // the baseline itself, in the record
    expect(cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b)).out).toContain("the baseline of main: 3 failing name(s) in `baseline.txt`");
  });

  test("a failure that main has NOT blocks: it is named, the correction is told which one, the coach is asked at the second failure, and the third time the loop is BLOCKED", 120_000, () => {
    const s = source();
    const checkFile = checkStandIn(s);
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"])] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${checkFile} 1 - new`, ["--baseline", baseline]));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED (verify-failed-thrice): the check failed three times in a row")]);
    expect(r.all).toContain("BLOCKED: a failure that main has not: test/unit/new.test.ts > fresh");
    expect(r.all).not.toContain("verified:");
    // the two failures that are in the baseline did not make the check pass: three failed, one is new
    expect(JSON.parse(text(join(runDir(b), "baseline-verify.1.json")))).toMatchObject({ exitCode: 1, new: ["test/unit/new.test.ts > fresh"], allowedByName: false });
    // the correction was told the failure that main has not, before what the check printed
    const corrections = asked(b).filter((x) => x.role === "build");
    expect(corrections.length).toBe(3); // the patch, then two corrections
    expect(String(corrections[1]!.stdin)).toContain("## The failures that main has NOT (the others are in its baseline, allowed by name)\n\n- test/unit/new.test.ts > fresh\n\n");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "coach", "corrected", "round", "verify"]);
    expect([journal(b)[1]!.exitCode, journal(b)[8]!.exitCode]).toEqual([1, 1]);
  });

  test("a baseline that cannot be read when a failed check is judged is said, and the check fails: nothing is allowed by a baseline that is not there", 120_000, () => {
    const s = source();
    const checkFile = checkStandIn(s);
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1", "C2"])] });
    // the check removes the baseline of the run before it ends: the ids are those the hook hands out
    const { box: b, r } = startWith(s, gradedOn(`bun ${checkFile} 1 ${join(s.agents, "0f0e0d0c", "runs", "aaaaaaaa", "baseline.txt")} -`, ["--baseline", baseline]));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED (verify-failed-thrice): the check failed three times in a row")]);
    expect(r.all).toContain("the baseline of main could not be read");
    expect(r.all).not.toContain("verified:");
    expect([journal(b)[1]!.exitCode, existsSync(join(runDir(b), "baseline-verify.1.json"))]).toEqual([1, false]); // no comparison could be kept
  });

  test("a baseline that is not there refuses the start before anything is made", () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const r = cmd(started(s, gradedOn("true", ["--baseline", join(s.folder, "no-such-baseline.txt")])), gradedEnv(s), ids("0f0e0d0c", "aaaaaaaa"));
    expect([r.code, r.all]).toEqual([2, expect.stringContaining("adw-flow: the baseline of main is not there: " + join(s.folder, "no-such-baseline.txt"))]);
    expect([existsSync(s.agents), existsSync(`${s.src}.adw-aaaaaaaa`)]).toEqual([false, false]);
  });

  test("a run WITHOUT a baseline is as before: a failed check fails, whatever its failures are named", 120_000, () => {
    const s = source();
    const checkFile = checkStandIn(s);
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1", "C2"])] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${checkFile} 1`));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED (verify-failed-thrice): the check failed three times in a row")]);
    expect(r.all).not.toContain("baseline of main"); // nothing is said of a baseline nobody gave
    expect([journal(b)[1]!.exitCode, text(join(runDir(b), "baseline.txt"))]).toEqual([1, "# no baseline of main was given: a failed check fails\n"]); // and its record says so
  });

  test("a name that begins with the number of its issue is a name: the suite of this repository names its rows `#201 …`, and a baseline that holds them allows them", 120_000, () => {
    // The rehearsal of the pilot (2026-12-17): 15 of the 23 names of main begin with `#201`, `#210`, `#276`… The
    // reader took each for a comment, said "8 failing name(s)" and BLOCKED the run with failures main has.
    const s = source();
    const file = join(s.folder, "check.ts");
    writeFileSync(
      file,
      [
        'console.log("(fail) #201 shell-mode end-to-end > editor resize resizes the active PTY [3ms]");',
        'console.log("(fail) #210 confirmation/mediate > stale token: one-time use enforced [2ms]");',
        'console.log("(fail) CHORE-44 Step 0 > the inventory equals the frozen baseline [2ms]");',
        'console.log(" 3 fail");',
        "process.exit(1);",
        "",
      ].join("\n"),
    );
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, ["# the baseline of main", "#201 shell-mode end-to-end > editor resize resizes the active PTY", "#210 confirmation/mediate > stale token: one-time use enforced", "CHORE-44 Step 0 > the inventory equals the frozen baseline", ""].join("\n"));
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${file}`, ["--baseline", baseline]));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(r.all).toContain("the baseline of main: 3 failing name(s) are allowed by name (--baseline)"); // the comment is not one
    expect(r.all).not.toContain("BLOCKED");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final"]);
    expect(JSON.parse(text(join(runDir(b), "baseline-verify.1.json")))).toMatchObject({ exitCode: 1, baseline: 3, new: [], allowedByName: true });
  });
});

// -- A BUILD before each round of a graded loop (the user, 2026-12-17 at 21:24: "A build step in the engine") -------------
//
// A file that is BUILT and committed (in tmax: docs/tmax/tlisp.info) is rebuilt by a command of the OPERATOR: no
// build of a model has a shell (the run of #481 was BLOCKED by a review that made "the built manual was not
// rebuilt" its major finding). `--check-build "<command>"` runs that command in the worktree of the run after
// the fix and after each correction, BEFORE the round pins its candidate, checks it and reviews it: what is
// reviewed is the built tree. Without the command nothing changes.

/** A stand-in for the build command of an operator: `ok` makes a file in its folder and ends well; `fail` prints
 *  what a failed build prints and exits with 2. */
function buildStandIn(b: Pick<Box, "folder">): string {
  const file = join(b.folder, "build.ts");
  writeFileSync(
    file,
    [
      'import { appendFileSync } from "node:fs";',
      'if (process.argv[2] === "fail") { console.log("make: *** [tlisp.info] Error 1"); process.exit(2); }',
      'appendFileSync("built-by-the-operator.txt", "built\\n");',
      'console.log("makeinfo --no-split tlisp.texinfo -o tlisp.info");',
      "",
    ].join("\n"),
  );
  return file;
}

describe("adw flow, graded: a build before each round (2026-12-17)", () => {
  test("the command of the operator runs in the worktree before the round pins its candidate: the built file is in the tree that is checked and reviewed, and the journal and the receipts say so", 120_000, () => {
    const s = source();
    const build = buildStandIn(s);
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOn("true", ["--check-build", `bun ${build} ok`]));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    // the build comes first, then the round that pins the tree WITH what it built
    expect(journal(b).map((e) => e.kind)).toEqual(["build", "round", "verify", "verdict", "final"]);
    expect([journal(b)[0]!.round, journal(b)[0]!.exitCode, journal(b)[0]!.request]).toEqual([1, 0, "build.1"]);
    expect(reserved(b)).toEqual(["patch.1", "build.1", "verify.1", "review.1", "final.1"]);
    expect(text(join(b.wt, "built-by-the-operator.txt"))).toBe("built\n"); // once: the first round is the only one
    expect(text(join(runDir(b), "p2-task", "receipts", "build.1.log"))).toContain("makeinfo --no-split tlisp.texinfo -o tlisp.info"); // its receipt
    expect(r.all).toContain("round 1: the build of the round");
    expect(r.all).not.toContain("BLOCKED");
  });



  test("a build command given to a recipe that is not graded is refused before anything is made", () => {
    const s = source();
    script(s, { build: versions.slice(0, 1) });
    const r = cmd(started(s, ["--recipe", "patch", "--input", "make the change", "--check-verify", "true", "--check-build", "true", "--calls", "3", "--time-ms", "3600000"]), gradedEnv(s), ids("0f0e0d0c", "aaaaaaaa"));
    expect(r.code).toBe(2); // refused by the rule of the checks ("a command given for a check this recipe has not"), not as an unknown word
    expect(r.all).not.toContain("unknown argument");
    expect(r.all).toContain("--check-build");
    expect(existsSync(s.agents)).toBe(false);
  });
});

// -- THE CHECKS OF A ROUND ARE TOLD to the review, the coach and the correction (2026-12-18) ---------------------------
//
// No step of a model has a shell. The review of the second run of #481 scored 5 because "nothing was run", and
// marked its three criteria not met, while the check of its round had just run the tests and the typechecks,
// green (its receipt: 233 pass, 0 fail; typecheck:src exit 0; typecheck:test exit 0). The prompts of the loop
// carry now each check of the round as it ended: its command, its exit code, the end of what it printed.

/** A stand-in for the check of an operator that ends well and says what it ran. */
function checkSaysStandIn(b: Pick<Box, "folder">): string {
  const file = join(b.folder, "check-says.ts");
  writeFileSync(file, ['console.log("CHECK-MARK: 233 pass, 0 fail; typecheck:src exit 0");', "process.exit(0);", ""].join("\n"));
  return file;
}

describe("adw flow, graded: the checks of the round are told to the review, the coach and the correction (2026-12-18)", () => {
  test("the prompt of the review, of the coach and of the correction names the check of the round: its command, its exit code, and the end of what it printed", 120_000, () => {
    const s = source();
    const checkFile = checkSaysStandIn(s);
    // 8 in round 1 (a coach and a correction are asked), 9 in round 2
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "minor"), V(9, "minor")], coach: [PLAN] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${checkFile}`));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    const prompts = asked(b);
    const reviews = prompts.filter((x) => x.role === "verdict"); // the stand-in calls the role of a review `verdict`
    const coaches = prompts.filter((x) => x.role === "coach");
    const builds = prompts.filter((x) => x.role === "build");
    expect([reviews.length, coaches.length, builds.length]).toEqual([2, 1, 2]); // two reviews, one coach, the patch and one correction
    const section = (p: unknown, request: string): string => {
      const text = String(p);
      const at = text.indexOf("## The checks of this round");
      return at < 0 ? "" : text.slice(at, at + 1600);
    };
    for (const [who, prompt, request] of [
      ["the review of round 1", reviews[0]!.stdin, "verify.1"],
      ["the coach of round 1", coaches[0]!.stdin, "verify.1"],
      ["the correction of round 1", builds[1]!.stdin, "verify.1"],
      ["the review of round 2", reviews[1]!.stdin, "verify.2"],
    ] as const) {
      const text = section(prompt, request);
      expect(text === "" ? `${who}: THE SECTION IS NOT THERE` : `${who}: the section is there`).toBe(`${who}: the section is there`);
      expect(text).toContain(`\`${request}\``); // the check of THIS round
      expect(text).toContain(`bun ${checkFile}`); // its command
      expect(text).toContain("exit code 0"); // its exit code
      expect(text).toContain("CHECK-MARK: 233 pass, 0 fail; typecheck:src exit 0"); // the end of what it printed
    }
    // a review is told the check of ITS round, not of the round before
    expect(section(reviews[1]!.stdin, "verify.2")).not.toContain("`verify.1`");
    expect(section(reviews[0]!.stdin, "verify.1")).not.toContain("`verify.2`");
  });
});

// -- THE ENGINE RECOVERS from its own failures (#560; with #556, #562, #519, #559, #561, #563, #555; 2026-12-20) -----
//
// The word of the user of 2026-12-20 ("Make it self-healing first"), after the pilot of three issues on the engine
// (two landed, one failed twice). SPEC-560. Four changes, each on the flow as this file runs it:
//   (a) a check that fails a second time in a row goes to the COACH before the block (#560), told the whole of what the
//       check printed, or a window of it (#556);
//   (b) a fix proves itself before its review (#562);
//   (c) a blocked loop is reopened in place, and a step tried again is told its try before (#519, #559);
//   (d) the research measures, sizes and names a blocker outside the issue in its report (#561, #563), and the limit of a job comes from the
//       committed ledgers (#555, #559).

/** A plan of the stand-in that covers the findings the engine makes of a failed check or build: `C1`, `C2`…, one by failing name. */
const planOf = (ids: string[]) => JSON.stringify({ coach: ids.map((finding) => ({ finding, class: "the row the check names", locations: ["made-by-the-model.txt:1"], correction: "make the row pass" })) });

/** A stand-in for the check of an operator: it prints `n` numbered lines, names the lines of `fails` as failing tests, says
 *  `error` on the lines of `errors`, and exits with 1. */
function printingStandIn(b: Pick<Box, "folder">, n: number, fails: number[], errors: number[] = []): string {
  const file = join(b.folder, "printing-check.ts");
  writeFileSync(
    file,
    [
      `const n = ${n}; const fails = new Set(${JSON.stringify(fails)}); const errors = new Set(${JSON.stringify(errors)});`,
      'for (let i = 1; i <= n; i++) {',
      '  if (fails.has(i)) console.log(`(fail) row ${i} is red [1.00ms]`);',
      '  else if (errors.has(i)) console.log(`LINE-${String(i).padStart(4, "0")}: error TS2322: a type error`);',
      '  else console.log(`LINE-${String(i).padStart(4, "0")}`);',
      "}",
      "process.exit(1);",
      "",
    ].join("\n"),
  );
  return file;
}

/** A stand-in for the check of an operator that FAILS its first `fails` calls and ends well after. Its calls are counted in a
 *  file beside it: the check runs in the worktree of the run, with an environment of its own. */
function failsThenPassesStandIn(b: Pick<Box, "folder">, fails: number): string {
  const file = join(b.folder, `fails-${fails}-then-passes.ts`);
  writeFileSync(
    file,
    [
      'import { existsSync, readFileSync, writeFileSync } from "node:fs";',
      'import { dirname, join } from "node:path";',
      'import { fileURLToPath } from "node:url";',
      `const fails = ${fails};`,
      `const count = join(dirname(fileURLToPath(import.meta.url)), "calls-${fails}.txt");`,
      "const n = (existsSync(count) ? Number(readFileSync(count, 'utf8')) : 0) + 1;",
      'writeFileSync(count, String(n));',
      "console.log(`call ${n}`);",
      "process.exit(n <= fails ? 1 : 0);",
      "",
    ].join("\n"),
  );
  return file;
}

describe("adw flow, graded: the coach is asked before the block (#560), told the whole of what the check printed (#556; 2026-12-20)", () => {
  // -- round 4 of the grading (F-28): a recipe whose step of a model was named like the build of the loop

  test("a recipe that writes with a step once named like the build of the loop (`implement`): the build of each round runs under its own id, the coach is asked at the second failure, and a reopening asks the build again — never the step that wrote", 300_000, () => {
    const s = source();
    const build = buildStandIn(s);
    script(s, { build: versions.slice(0, 6), coach: [planOf(["C1"]), planOf(["C1"])], verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, swapped(gradedOn("true", ["--check-build", `bun ${build} fail`]), gradedOn("true").indexOf("--recipe"), 2, "--recipe", "implement"));
    expect(r.all).toContain("is BLOCKED (build-failed-thrice)");
    // the step that wrote is `implement.1`; the builds of the loop are `build.<round>`: one id, one request
    expect(journal(b).map((e) => e.kind)).toEqual(["build", "corrected", "build", "coach", "corrected", "build"]);
    expect(reserved(b)).toEqual(["implement.1", "build.1", "correct.1", "build.2", "coach.2", "correct.2", "build.3"]);
    const plain = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([plain.code, plain.all]).toEqual([1, expect.stringContaining("BLOCKED (build-failed-thrice)")]);
    // The LOOP is what is over (step 2 of 2), never the step that wrote (step 1 of 2: `implement`).
    expect(plain.all).toContain("is BLOCKED at step 2 of 2: the loop is over, BLOCKED (build-failed-thrice)");
    expect(plain.all).not.toContain("BLOCKED at step 1 of 2");
    expect(plain.all).not.toContain("`build` failed");
    // The tree is changed by hand (Q-6), and the loop is opened again: the build is asked once more.
    writeFileSync(join(b.wt, "mended-by-hand.txt"), "changed by hand before the reopening\n");
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect(again.out).toContain("(reopened 1 of 3)");
    expect(reserved(b).slice(7)[0]).toBe("build.4");
    expect(reserved(b).filter((x) => x.startsWith("implement."))).toEqual(["implement.1"]); // never the step that wrote again
    expect(loopOf(b).reopened).toBe(1);
  });

  // -- round 3 of the grading (F-18): the window of a check that fails everywhere has a bound

  test("a check of 1,200 lines that fails every 30 lines is told by a WINDOW of at most 400 lines: the prompts carry fewer lines than the check printed, and the header says how many of its failures are not in the window", 120_000, () => {
    const s = source();
    // 40 failing lines, 30 lines apart: nearer than what one anchor keeps (41 lines).
    const check = printingStandIn(s, 1200, Array.from({ length: 40 }, (_, i) => 30 * (i + 1)));
    script(s, { build: versions.slice(0, 3), coach: [planOf(Array.from({ length: 20 }, (_, i) => `C${i + 1}`))] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${check}`));
    expect(r.all).toContain("is BLOCKED (verify-failed-thrice)");
    for (const [who, prompt] of [
      ["the first correction", String(asked(b)[1]!.stdin)],
      ["the coach", String(asked(b)[2]!.stdin)],
      ["the correction after the coach", String(asked(b)[3]!.stdin)],
    ] as const) {
      const printed = prompt.split("\n").filter((l) => /^(LINE-\d+|\(fail\) row \d+ is red)/.test(l));
      // the whole would be 1,200: the window carries at most 400, and says what it left out
      // the window's own header, in each prompt: bounded, and saying what it left out
      expect(prompt).toContain("(380 of 1200 lines: its head, 30 lines before and 10 after each line that names a failure or carries `error`, and its end; 820 lines left out; 29 more of the 40 lines that name a failure or carry `error` are not in the window");
      // (F-26) the fortieth, named apart from the window, in each prompt that carries it
      for (let i = 1; i <= 40; i++) expect([who, prompt.includes(`row ${30 * i} is red`)]).toEqual([who, true]);
      expect([who, printed.length <= 400]).toEqual([who, true]); // once, and never the whole
      // every failing line is still NAMED to the coach, whether or not it is in the window; the engine makes findings of the first twenty
      if (who === "the coach") {
        expect(prompt).toContain("row 1200 is red"); // the fortieth, by its name
        expect(prompt).toContain("C20 (major, C1, the output of the check: row 450 is red)"); // the twentieth by its id, its criterion and its place; and no C21
        expect(prompt).not.toContain("C21 (");
      }
    }
  });

  test("a check that fails a SECOND time in a row asks the coach, told each check of the row and the failing tests it names; one correction follows the plan; the THIRD failure blocks the loop (verify-failed-thrice)", 120_000, () => {
    const s = source();
    const check = printingStandIn(s, 5, [2]);
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"])] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${check}`));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED (verify-failed-thrice): the check failed three times in a row")]);
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "coach", "corrected", "round", "verify"]);
    expect(journal(b)[5]).toMatchObject({ kind: "coach", round: 2, request: "coach.2", why: "verify-failed" });
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "correct.1", "verify.2", "coach.2", "correct.2", "verify.3"]);
    expect(roles(b)).toEqual(["build", "build", "coach", "build"]); // no review: the check never passed
    const coach = String(asked(b)[2]!.stdin);
    expect(coach).toContain("You are the coach of a correction");
    expect(coach).toContain("## The checks that failed, one after the other");
    expect(coach).toContain("`verify.1`");
    expect(coach).toContain("`verify.2`");
    expect(coach).toContain("exit code 1");
    expect(coach).toContain("row 2 is red");
    // the finding the engine makes of the failure, as the plan of the coach has to cover it
    expect(coach).toContain("C1 (major, C1, the output of the check: row 2 is red)");
    // the first correction: what the check printed, as before; the second: the plan of the coach, then what the check printed
    expect(String(asked(b)[1]!.stdin)).toContain("## What this correction answers\n");
    expect(String(asked(b)[3]!.stdin)).toContain("## What this correction answers\n\n### The plan of the coach of this round\n\n" + planOf(["C1"]));
    expect(loopOf(b)).toMatchObject({ state: "blocked", rule: "verify-failed-thrice", scores: [], coach: { round: 2, why: "verify-failed" } });
    expect(cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b)).out).toContain("the coach was asked in round 2 for a check that failed (verify-failed)");
    canonical(committed(b));
    committedIsPublic(b);
  });

  test("a build that fails sends the round to a correction told by what the build printed; the second failure asks the coach; the third BLOCKS the loop, and no check and no review ran", 120_000, () => {
    const s = source();
    const build = buildStandIn(s);
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"])] });
    const { box: b, r } = startWith(s, gradedOn("true", ["--check-build", `bun ${build} fail`]));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED (build-failed-thrice)")]);
    expect(journal(b).map((e) => e.kind)).toEqual(["build", "corrected", "build", "coach", "corrected", "build"]);
    expect([journal(b)[0]!.exitCode, journal(b)[0]!.round, journal(b)[1]!.request, journal(b)[4]!.request, journal(b)[5]!.exitCode, journal(b)[5]!.round]).toEqual([2, 1, "correct.1", "correct.2", 2, 3]);
    expect(journal(b)[3]).toMatchObject({ kind: "coach", round: 2, request: "coach.2", why: "build-failed" });
    expect(asked(b).filter((x) => x.role === "review").length).toBe(0); // nothing was reviewed
    const corrections = asked(b).filter((x) => x.role === "build");
    expect(corrections.length).toBe(3); // the patch, then two corrections
    expect(String(corrections[1]!.stdin)).toContain("make: *** [tlisp.info] Error 1");
    expect(String(corrections[2]!.stdin)).toContain("### The plan of the coach of this round\n\n" + planOf(["C1"]));
    expect(String(corrections[2]!.stdin)).toContain("make: *** [tlisp.info] Error 1"); // and what the build printed
    expect(String(asked(b).find((x) => x.role === "coach")!.stdin)).toContain("the build failed and named no failing test"); // the finding the engine makes of it
    expect(text(join(b.wt, "built-by-the-operator.txt"))).toBe(""); // the build never ran to its end
  });

  test("a check that fails once and then passes asks no coach, as before: one correction, then the round is reviewed", 120_000, () => {
    const s = source();
    const check = failsThenPassesStandIn(s, 1);
    script(s, { build: versions.slice(0, 2), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${check}`));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "verdict", "final"]);
    expect(roles(b)).toEqual(["build", "build", "verdict"]);
    expect(loopOf(b)).toMatchObject({ state: "verified", scores: [9], coach: null });
  });

  test("what a check printed is carried WHOLE into the prompts while it is short: a check of 200 lines is told from its first line to its last", 120_000, () => {
    const s = source();
    const check = printingStandIn(s, 200, [100]);
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"])] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${check}`));
    expect(r.all).toContain("is BLOCKED (verify-failed-thrice)");
    const prompts = asked(b).map((x) => String(x.stdin));
    for (const [who, prompt] of [
      ["the first correction", prompts[1]!],
      ["the coach", prompts[2]!],
      ["the correction after the coach", prompts[3]!],
    ] as const) {
      expect([who, prompt.includes("LINE-0001"), prompt.includes("LINE-0200"), prompt.includes("row 100 is red"), prompt.includes("the whole of it"), prompt.includes("lines left out")]).toEqual([who, true, true, true, true, false]);
    }
  });

  test("a check of 1,200 lines is told by a window: its head, the lines before and after each failure and each `error`, and its end; the prompt says how many lines were left out and where the whole is", 120_000, () => {
    const s = source();
    const check = printingStandIn(s, 1200, [500, 501, 1100], [700]);
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1", "C2", "C3"])] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${check}`));
    expect(r.all).toContain("is BLOCKED (verify-failed-thrice)");
    const prompts = asked(b).map((x) => String(x.stdin));
    expect(prompts[1]).toContain("… 429 lines left out here …");
    expect(prompts[1]).toContain("What it printed (204 of 1200 lines: its head, 30 lines before and 10 after each line that names a failure or carries `error`, and its end; 996 lines left out. The whole of it is in ");
    for (const prompt of [prompts[1]!, prompts[2]!, prompts[3]!]) {
      // the failing lines (500, 501, 1100) and the line of the error (700) are anchors: each is in the window with its neighbours
      for (const line of ["LINE-0001", "LINE-0040", "LINE-0470", "LINE-0471", "LINE-0510", "LINE-0511", "LINE-0670", "LINE-0700", "LINE-0710", "LINE-1070", "LINE-1110", "LINE-1161", "LINE-1200", "row 500 is red", "row 501 is red", "row 1100 is red", "error TS2322"]) {
        expect([line, prompt.includes(line)]).toEqual([line, true]);
      }
      for (const line of ["LINE-0041", "LINE-0300", "LINE-0469", "LINE-0512", "LINE-0669", "LINE-0711", "LINE-0900", "LINE-1069", "LINE-1111", "LINE-1160"]) {
        expect([line, prompt.includes(line)]).toEqual([line, false]);
      }
    }
    // each is told the check of ITS round: the first correction that of round 1, the coach and the second correction that of round 2
    expect([prompts[1]!.includes("/receipts/verify.1.log"), prompts[1]!.includes("/receipts/verify.2.log"), prompts[2]!.includes("/receipts/verify.2.log"), prompts[3]!.includes("/receipts/verify.2.log")]).toEqual([true, false, true, true]);
  });
});

/** A loop blocked by its check three times, with the answers of the stand-in enough for three reopenings more (each one: a round, two corrections and a coach). */
const stalledLoop = (s: ReturnType<typeof source>) => {
  script(s, { build: versions.slice(0, 12), coach: Array.from({ length: 4 }, () => planOf(["C1"])) });
  const graded = gradedOn("false");
  return startWith(s, swapped(graded, graded.indexOf("--calls"), 2, "--calls", "40")); // the three reopenings need 25 calls
};

/** Three REAL reopenings: a reopening on a candidate that did not change is refused (Q-6), so the tree is changed by hand before each `--retry`; each opened round fails its check three times again. */
const reopenThreeChanged = (b: Box): void => {
  for (const n of [1, 2, 3]) {
    writeFileSync(join(b.wt, `mended-${n}.txt`), `changed by hand before the reopening ${n}\n`);
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.out]).toEqual([1, expect.stringContaining(`(reopened ${n} of 3)`)]);
    expect(again.all).toContain("is BLOCKED (verify-failed-thrice)");
  }
  expect(loopOf(b).reopened).toBe(3);
};

describe("adw flow: a blocked loop is reopened in place, and a step tried again is told its try before (#519, #559; 2026-12-20)", () => {
  test("Q-6 where no round pinned a candidate: a loop blocked by its BUILD at round 1 keeps the tree the last build ran on, and `--retry` on that tree is refused; the tree changed by hand, it is reopened and the build is asked again", 180_000, () => {
    const s = source();
    const build = buildStandIn(s);
    script(s, { build: versions.slice(0, 4), coach: [planOf(["C1"]), planOf(["C1"])] });
    const { box: b, r } = startWith(s, gradedOn("true", ["--check-build", `bun ${build} fail`]));
    expect(r.all).toContain("is BLOCKED (build-failed-thrice)");
    const before = reserved(b).length;
    // Nothing changed since the last build ran (no round was ever pinned).
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.err]).toEqual([2, expect.stringContaining("is NOT opened")]);
    expect(again.err).toContain("nothing changed since");
    expect([reserved(b).length, loopOf(b).reopened]).toEqual([before, 0]); // nothing spent
    writeFileSync(join(b.wt, "mended-by-hand.txt"), "changed by hand before the reopening\n");
    const reopened = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect(reopened.out).toContain("(reopened 1 of 3)");
    expect(reserved(b).slice(before)[0]).toBe("build.4");
  });

  // -- round 2 of the grading (F-12, F-13, F-15): the final checks under the id of their round; one reading of the ways

  test("the final checks of a round are asked under the id of THAT round: a loop opened again after its final checks changed the tree checks the candidate it accepts under its own id, and never reads the `final.1` of the candidate before", 180_000, () => {
    const s = source();
    // A final check that edits a tracked file the FIRST time it runs, as a suite that generates a file once can.
    const once = shellScript(s.folder, "final-once.sh", '#!/bin/sh\nif [ ! -f "$0.done" ]; then printf "/* changed by the final checks */\\n" >> count.c; : > "$0.done"; fi\n');
    script(s, { build: versions.slice(0, 1), verdict: [V(9, ""), V(9, "")] });
    const { box: b, r } = startWith(s, swapped(GRADED, GRADED.indexOf("--check-final") + 1, 1, `sh ${once}`));
    expect(r.all).toContain("BLOCKED (candidate-changed)");
    expect(reserved(b).filter((x) => x.startsWith("final."))).toEqual(["final.1"]);
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    // The success is the second check's own: it was reserved, it ran, and it is in the journal under ITS round. (Before
    // the fix the loop read the settled `final.1` as the check of round 2, and said VERIFIED with one final check.)
    expect(reserved(b).filter((x) => x.startsWith("final."))).toEqual(["final.1", "final.2"]);
    // the block the driver found is an event of the journal, before the reopening
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "verdict", "over", "reopened", "round", "verify", "verdict", "final"]);
    expect(journal(b).at(-1)).toMatchObject({ kind: "final", round: 2, request: "final.2", exitCode: 0 });
    expect(loopOf(b)).toMatchObject({ state: "verified", round: 2, reopened: 1, scores: [9, 9] });
  });

  test("the report of a blocked step names the same ways as the refusal of a new run beside it: a step that failed with a try left (both), a step the task controls denied with a try left (both), a documentation that is over (`--fresh` alone)", 180_000, () => {
    // The ways a text names, read from the commands it holds: `flow resume … --retry` (a way that leads somewhere), `--fresh`.
    const ways = (text: string): string[] => [/`flow resume --id \w+ --run \w+ --retry`/.test(text) ? "--retry" : "", text.includes("--fresh") ? "--fresh" : ""].filter((x) => x !== "");
    const s = source();
    const fresh = ["--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"];
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"], { FAKE_MODEL_FAIL_WRITES: "1", FAKE_MODEL_WRITES: "count.c", FAKE_MODEL_EXIT: "3" });
    expect(r.all).toContain("is BLOCKED at step 1 of 3: `patch` failed");
    const failing = gradedEnv(b, { FAKE_MODEL_FAIL_WRITES: "1", FAKE_MODEL_WRITES: "count.c", FAKE_MODEL_EXIT: "3" });
    // (a) failed, a try left: the report of a resume and the refusal of a new run name both
    const report = cmd(["flow", "resume", ...withRun(b, [])], failing);
    expect([report.code, ways(report.all)]).toEqual([1, ["--retry", "--fresh"]]);
    expect(report.all).toContain("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` tries the step once more");
    const refused = cmd(started(s, ["--id", b.ws, ...fresh]), gradedEnv(b), ["dddddddd"]);
    expect([refused.code, ways(refused.err)]).toEqual([2, ["--retry", "--fresh"]]);
    // (b) denied by the task controls, a try left: a denial of the next try is put on record, as the controls write one.
    const denied = cmd(["task", "ask", ...withRun(b, ["--request", "patch.2", "--kind", "delegate", "--estimate-ms", "0"]), "--no-ledger", "--", "true"], gradedEnv(b));
    expect([denied.code, denied.out + denied.err]).toEqual([4, expect.stringContaining("delegation-needs-a-justification")]);
    const report2 = cmd(["flow", "resume", ...withRun(b, [])], failing);
    expect([report2.code, report2.all]).toEqual([4, expect.stringContaining("is BLOCKED at step 1 of 3: `patch` was DENIED by the task controls")]); // a denial is reported with its exit
    expect(ways(report2.all)).toEqual(["--retry", "--fresh"]);
    const refused2 = cmd(started(s, ["--id", b.ws, ...fresh]), gradedEnv(b), ["dddddddd"]);
    expect([refused2.code, ways(refused2.err)]).toEqual([2, ["--retry", "--fresh"]]);
    // (c) a documentation that is over: `--retry` opens nothing there, and neither text offers it
    const d = source();
    script(d, { build: ["version one\n", "FILES " + JSON.stringify({ [MANUAL]: "one\n", "count.c": "int n = 1;\n" })], verdict: [V(9, "")], impact: [IMPACT([{ path: MANUAL, change: "say one" }])] });
    const { box: c, r: docs } = startWith(d, DOCS);
    expect(docs.all).toContain("BLOCKED (docs-overreach)");
    const wayReport = cmd(["flow", "resume", ...withRun(c, [])], gradedEnv(c));
    expect(ways(wayReport.all)).toEqual(["--fresh"]);
    const refused3 = cmd(started(d, ["--id", c.ws, ...fresh]), gradedEnv(c), ["dddddddd"]);
    expect([refused3.code, ways(refused3.err)]).toEqual([2, ["--fresh"]]);
    // (F-33) the refusal says what its report says: the documentation is over, and by which rule.
    expect(refused3.err).toContain("the documentation is over");
    expect(refused3.err).toContain("docs-overreach");
    expect(refused3.err).not.toContain("failed with exit code");
  });

  // -- round 1 of the grading (F-1, F-8, F-5): a journal of the rule before, and the ways a report names

  test("a journal written under the RULE BEFORE is read as this rule reads its own: its coach events say no reason, the status says where the loop stands, and --retry opens it in place", 180_000, () => {
    const s = source();
    // Three reviews at 8: the grade is stalled, after two coaches and two corrections.
    script(s, { build: versions.slice(0, 4), verdict: [V(8, "major"), V(8, "major"), V(8, "major")], coach: [planOf(["F1"]), planOf(["F1"])] });
    const { box: b, r } = startWith(s, gradedOn("true"));
    expect(r.all).toContain("is BLOCKED (grade-stalled)");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "verdict", "coach", "corrected", "round", "verify", "verdict", "coach", "corrected", "round", "verify", "verdict"]);
    // The journal as the rule before wrote it: the event of a coach carried no reason (`why` was ""). Every other
    // field is as now. The journals of the pilot hold it so: the runs a092a295, 4a8d406d and 34107b12.
    const file = join(runDir(b), "loop.jsonl");
    const asNow = text(file);
    expect(asNow.split("\n").filter((l) => l.includes('"kind":"coach"') && l.includes('"why":"below-the-bar"')).length).toBe(2); // what is changed is the two events of a coach
    writeFileSync(file, asNow.replaceAll('"why":"below-the-bar"', '"why":""'));
    const status = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect(status.code).toBe(0); // before the fix: exit 2, the fold refusing the journal
    expect(status.out).toContain("BLOCKED (grade-stalled)");
    expect(status.out).toContain("grade-stalled");
    expect(statusJson(b).loop).toMatchObject({ state: "blocked", rule: "grade-stalled", round: 3, reopened: 0, coach: { round: 2, why: "below-the-bar" } });
    // The cause is mended by hand in the worktree, and the loop is opened again in place, on the candidate that is there.
    writeFileSync(join(b.wt, "mended-by-hand.txt"), "the operator mended what stalled the grade\n");
    // The review of round 4 is the fourth answer of a verdict: the stand-in counts its invocations of a role.
    script(s, { build: versions.slice(0, 1), verdict: [V(8, "major"), V(8, "major"), V(8, "major"), V(9, "minor")] });
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(journal(b).map((e) => e.kind).slice(-5)).toEqual(["reopened", "round", "verify", "verdict", "final"]);
    expect(journal(b).filter((e) => e.kind === "coach").map((e) => e.why)).toEqual(["", ""]); // the journal was only appended to
  });

  test("after the THIRD reopening the loop is not opened again: the report of a resume and the refusal of a new run name `--fresh` alone, and say why", 180_000, () => {
    const s = source();
    const { box: b, r } = stalledLoop(s);
    expect(r.all).toContain("is BLOCKED (verify-failed-thrice)");
    reopenThreeChanged(b);
    const plain = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([plain.code, plain.all]).toEqual([1, expect.stringContaining("the loop is over, BLOCKED (verify-failed-thrice)")]);
    expect(plain.all).toContain("The loop was opened again three times in this run: it is not opened again.");
    expect(plain.all).toContain("`flow start --id 0f0e0d0c --fresh …`");
    expect(plain.all).not.toContain("--retry"); // a way that leads nowhere is not named
    const refused = cmd(started(s, ["--id", b.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(b), ["dddddddd"]);
    expect(refused.code).toBe(2);
    expect(refused.err).toContain("is BLOCKED (verify-failed-thrice)");
    expect(refused.err).toContain("The loop was opened again three times in this run: it is not opened again");
    // (F-24) the third text: `--retry` itself is refused with the same words
    const capped = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([capped.code, capped.err]).toEqual([2, expect.stringContaining("The loop was opened again three times in this run: it is not opened again")]);
    expect(waysNamed(capped.err)).toEqual(["--fresh"]);
    expect(refused.err).toContain("--fresh");
    expect(refused.err).not.toContain("--retry");
    expect(readdirSync(join(s.agents, b.ws, "runs"))).toEqual(["aaaaaaaa"]); // nothing was made
  });

  test("the refusal of a new run beside a blocked STEP names the ways that remain in that run: both while a try remains, `--fresh` alone when the step has no try left", 120_000, () => {
    const s = source();
    const fresh = ["--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"];
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"], { FAKE_MODEL_FAIL_WRITES: "1", FAKE_MODEL_WRITES: "count.c", FAKE_MODEL_EXIT: "3" });
    expect(r.all).toContain("is BLOCKED at step 1 of 3: `patch` failed");
    const withTries = cmd(started(s, ["--id", b.ws, ...fresh]), gradedEnv(b), ["dddddddd"]);
    expect(withTries.code).toBe(2);
    expect(withTries.err).toContain("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` tries the step once more");
    expect(withTries.err).toContain("--fresh");
    // Two tries more: the step has no try left.
    // Each try fails in its turn: the stand-in that fails is given to each resume.
    const failing = gradedEnv(b, { FAKE_MODEL_FAIL_WRITES: "1", FAKE_MODEL_WRITES: "count.c", FAKE_MODEL_EXIT: "3" });
    for (const n of [1, 2]) expect(cmd(["flow", "resume", ...withRun(b, ["--retry"])], failing).all).toContain("is BLOCKED at step 1 of 3: `patch` failed");
    expect(reserved(b)).toEqual(["patch.1", "patch.2", "patch.3"]);
    const outOfTries = cmd(started(s, ["--id", b.ws, ...fresh]), gradedEnv(b), ["dddddddd"]);
    expect(outOfTries.code).toBe(2);
    expect(outOfTries.err).toContain("is BLOCKED at its step `patch` (failed with exit code 3)");
    expect(outOfTries.err).toContain("It was tried 3 times in this run: another try is a new run (`flow start --id 0f0e0d0c --fresh …`)"); // as its report says it
    expect(outOfTries.err).not.toContain("--retry");
    // and the report of a resume, as the refusal
    const report = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b, { FAKE_MODEL_FAIL_WRITES: "1", FAKE_MODEL_WRITES: "count.c", FAKE_MODEL_EXIT: "3" }));
    expect([report.code, report.all]).toEqual([1, expect.stringContaining("it was tried 3 times in this run: another try is a new run (`flow start --id 0f0e0d0c --fresh …`)")]);
    expect(report.all).not.toContain("--retry");
    expect(readdirSync(join(s.agents, b.ws, "runs"))).toEqual(["aaaaaaaa"]);
  });

  test("`flow resume --retry` on a BLOCKED loop writes `reopened` and opens ONE round more on the candidate that is in the worktree, changed by hand since the block: no research, no fix and no request that settled is made again", 180_000, () => {
    const s = source();
    const check = failsThenPassesStandIn(s, 3);
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"])] });
    const { box: b, r } = startWith(s, gradedOn(`bun ${check}`));
    expect(r.all).toContain("is BLOCKED (verify-failed-thrice)");
    expect(r.all).toContain("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry`"); // the report names the way
    expect(r.all).toContain("--fresh");
    const before = reserved(b).length;
    const askedBefore = asked(b).length;
    // The cause was mended by hand in the worktree, as an operator does between two commands. The check passes from
    // its fourth call on (it is the final check too: its fifth); the review accepts.
    writeFileSync(join(b.wt, "mended-by-hand.txt"), "the operator mended what blocked the loop\n");
    script(s, { build: versions.slice(0, 3), verdict: [V(9, "minor")], coach: [planOf(["C1"])] });
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(again.out).toContain("--retry: the loop is opened again in place (reopened 1 of 3): one round more on the candidate that is in the worktree");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "coach", "corrected", "round", "verify", "reopened", "round", "verify", "verdict", "final"]);
    // round 4, on the candidate that is in the worktree now: another than the one round 3 pinned
    expect([journal(b)[9]!.round, journal(b)[10]!.round, journal(b)[10]!.candidate !== journal(b)[7]!.candidate]).toEqual([3, 4, true]);
    expect(reserved(b).slice(before)).toEqual(["verify.4", "review.4", "final.4"]);
    expect(reserved(b).filter((x) => x.startsWith("patch.") || x.startsWith("correct."))).toEqual(["patch.1", "correct.1", "correct.2"]);
    expect(asked(b).length).toBe(askedBefore + 1); // one review more, and nothing else
    expect(loopOf(b)).toMatchObject({ state: "verified", round: 4, scores: [9], reopened: 1 });
    canonical(committed(b));
  });

  test("a reopening needs a candidate that CHANGED (Q-6): on a candidate that did not change since the round before `--retry` is refused before `reopened` is written, and spends none of the three; with the tree changed by hand the loop is reopened, at most THREE times in a run, then the command refuses and names a new run", 300_000, () => {
    const s = source();
    const { box: b, r } = stalledLoop(s);
    expect(r.all).toContain("is BLOCKED (verify-failed-thrice)");
    const before = reserved(b).length;
    const askedBefore = asked(b).length;
    // Nothing changed since round 3 was pinned: three tries, three refusals; nothing written, nothing launched, nothing spent.
    for (const n of [1, 2, 3]) {
      const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
      expect([again.code, again.err]).toEqual([2, expect.stringContaining("is NOT opened: the candidate in the worktree is the candidate of round 3, and nothing changed since the round before")]);
      expect(again.err).toContain("Change the worktree first, by hand");
      expect(again.err).toContain("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` opens one round more (reopened 0 of 3 so far)");
      expect(again.err).toContain("--fresh");
    }
    expect([reserved(b).length, asked(b).length, loopOf(b).reopened, journal(b).filter((e) => e.kind === "reopened").length]).toEqual([before, askedBefore, 0, 0]);
    reopenThreeChanged(b);
    expect(journal(b).filter((e) => e.kind === "reopened")).toHaveLength(3);
    // At the cap: refused, though the tree changed.
    writeFileSync(join(b.wt, "mended-4.txt"), "changed once more\n");
    const fourth = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([fourth.code, fourth.err]).toEqual([2, expect.stringContaining("The loop was opened again three times in this run: it is not opened again")]); // one reading of the ways of a loop at its cap (F-24)
    expect(journal(b).filter((e) => e.kind === "reopened")).toHaveLength(3);
  });

  test("a step of a model that is asked again is told its try before: how it ended, and what it left in the worktree (SPEC-886: the engine asks again by itself)", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 2) });
    // The first try writes its file (a tracked one, so that the diff says something) and fails; the ENGINE asks the
    // step again (before SPEC-886 the run blocked there until a hand typed --retry), and the second try ends well.
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"], { FAKE_MODEL_FAIL_WRITES_FIRST: "1", FAKE_MODEL_WRITES: "count.c" });
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is DONE: 3 of 3 steps")]);
    expect(r.all).toContain("the step `patch` is asked again BY THE ENGINE (attempt 2 of 3): `patch.1` the try before it failed");
    expect(reserved(b)).toEqual(["patch.1", "patch.2", "verify.1", "review.1", "review.2"]); // the review fails its first try too (the setting is by role, the same for each): it is asked again the same way
    expect(String(asked(b)[0]!.stdin)).not.toContain("## The try before"); // the first try is told nothing of a try before
    expect(String(asked(b)[0]!.stdin)).not.toContain("## Why you are asked again");
    const second = String(asked(b)[1]!.stdin);
    // why it is asked again, FIRST
    expect(second.indexOf("## Why you are asked again")).toBe(0);
    // what the provider said of the try before is between the two, when it said something
    expect(second).toMatch(/^## Why you are asked again\n\nYour try before, `patch\.1`, did not finish the step: it failed: the CLI said the job did not succeed \(exit code 1\)\.\n(?:What the provider said of it: [^\n]+\n)?What it left in this checkout is under "The try before", at the end of this prompt: read it first and GO ON from what is there\./);
    // its own section, after the rules; what `git status --short` prints, then what `git diff --stat` prints: the tracked file the
    // try before changed (it wrote its line in the place of the one that was there)
    expect(second).toMatch(/\n\n## The try before\n\n`patch\.1` was tried before this one and did not end well: it failed: the CLI said the job did not succeed \(exit code 1\)\. What it left in this checkout \(`git status --short`, then `git diff --stat`\):\n\n```\n M count\.c\n count\.c \| 2 \+-\n 1 file changed, 1 insertion\(\+\), 1 deletion\(-\)\n```\n## How long this try is/);
  });

  // -- round 4 of the grading (F-32, F-36): a try before that the task controls denied

  test("a step tried again after a try the task controls DENIED is told that try as denied (it never ran), never as an exit code 0; the status says it as denied", 120_000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 2) });
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"], { FAKE_MODEL_FAIL_WRITES: "1", FAKE_MODEL_WRITES: "count.c", FAKE_MODEL_EXIT: "3" });
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED at step 1 of 3: `patch` failed")]);
    // The second try is denied by the task controls before anything ran (a denial is put on record by the task itself).
    const deniedAsk = cmd(["task", "ask", ...withRun(b, ["--request", "patch.2", "--kind", "delegate", "--estimate-ms", "0"]), "--no-ledger", "--", "true"], gradedEnv(b));
    expect([deniedAsk.code, deniedAsk.out + deniedAsk.err]).toEqual([4, expect.stringContaining("delegation-needs-a-justification")]);
    const denied = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([denied.code, denied.all]).toEqual([4, expect.stringContaining("`patch` was DENIED by the task controls")]);
    const status = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect(status.out).toContain("patch  denied  patch.2  denied: it never ran"); // (F-36) never "exit pending"
    expect(status.out).not.toContain("exit pending");
    expect(status.out).toContain("  its way: `task status --id 0f0e0d0c --run aaaaaaaa` says by which rule"); // (round 5, F-40)
    expect([statusJson(b).rule, waysOf(String(statusJson(b).way))]).toEqual(["denied", ["--retry", "--fresh"]]); // (F-45)
    expect(cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b)).all).toContain("--retry` asks that step again");
    // `--retry` asks `patch.3`; its prompt says the try that was denied as denied, and the try that failed as it ended.
    const third = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([third.code, third.all]).toEqual([0, expect.stringContaining("is DONE: 3 of 3 steps")]);
    expect(reserved(b)).toEqual(["patch.1", "patch.3", "verify.1", "review.1"]);
    const prompt3 = String(asked(b)[1]!.stdin);
    expect(prompt3).toContain("`patch.1` was tried before this one and did not end well: another model answered, not the one reserved (exit code 3).");
    expect(prompt3).toContain("`patch.2` was DENIED by the task controls before this one: it never ran.");
    expect(prompt3).not.toContain("exit code 0");

  });


  // -- round 5 of the grading (F-40, F-44, F-45): the status names the rule and the way of EACH block

  test("the status names the rule and the way of each block — a loop, a step, a documentation, a proof — under its line, the same ways its report and the refusal of a new run name; the JSON of the status holds `rule` and `way`", 240_000, () => {
    const head = ["flow", "status"];
    // (a) the loop, blocked after its coach
    const s = source();
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"])] });
    const { box: a, r } = startWith(s, gradedOn("false"));
    expect(r.all).toContain("is BLOCKED (verify-failed-thrice)");
    const loop = cmd([...head, ...withRun(a, [])], gradedEnv(a));
    // under the lines of the loop: its way, as the report of the block and the refusal of a new run name it
    expect(loop.out).toMatch(/the loop: [^\n]*\n(?:[^\n]*\n)*?  its way: `flow resume --id 0f0e0d0c --run aaaaaaaa --retry` opens one round more/); // the way itself: its report says "To go on IN THIS RUN" before it
    expect(waysOf(loop.out)).toEqual(["--retry", "--fresh"]);
    expect(loop.out.match(/its way:/g)).toHaveLength(1); // the loop is said once: never as a step under its line
    expect([statusJson(a).rule, waysOf(String(statusJson(a).way))]).toEqual(["verify-failed-thrice", ["--retry", "--fresh"]]);
    const beside = cmd(started(s, ["--id", a.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(a), ["dddddddd"]);
    expect([beside.code, waysOf(beside.err)]).toEqual([2, waysOf(loop.out)]);
    // (b) a step that failed, a try left
    const p = source();
    script(p, { build: versions.slice(0, 2) });
    const { box: b } = startWith(p, ["--recipe", "patch", "--input", "make the change", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"], { FAKE_MODEL_FAIL_WRITES: "1", FAKE_MODEL_WRITES: "count.c", FAKE_MODEL_EXIT: "3" });
    const step = cmd([...head, ...withRun(b, [])], gradedEnv(b));
    expect(step.out).toMatch(/1\. patch[^\n]*\n  its way: fix the cause, then `flow resume --id 0f0e0d0c --run aaaaaaaa --retry` tries the step once more \(attempt 2 of 3\)/);
    expect(waysOf(step.out)).toEqual(["--retry", "--fresh"]);
    expect(statusJson(b).rule).toBe("failed");
    // (c) a documentation that is over
    const d = source();
    script(d, { build: ["version one\n", "FILES " + JSON.stringify({ [MANUAL]: "one\n", "count.c": "int n = 1;\n" })], verdict: [V(9, "")], impact: [IMPACT([{ path: MANUAL, change: "say one" }])] });
    const { box: c, r: docs } = startWith(d, DOCS);
    expect(docs.all).toContain("BLOCKED (docs-overreach)");
    const over = cmd([...head, ...withRun(c, [])], gradedEnv(c));
    expect(over.out).toMatch(/\d\. document[^\n]*\n  its way: the documentation step is not opened again by `--retry`/);
    expect(waysOf(over.out)).toEqual(["--fresh"]);
    expect([statusJson(c).rule, waysOf(String(statusJson(c).way))]).toEqual(["docs-overreach", ["--fresh"]]);
    // (d) a proof the task controls denied: one reading for its report and for the status
    const q = source();
    script(q, { build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const { box: e } = startWith(q, swapped(gradedOn("true", ["--check-prove", "true"]), gradedOn("true").indexOf("--calls"), 2, "--calls", "1"));
    expect(cmd(["task", "ask", ...withRun(e, ["--request", "prove.1", "--kind", "check", "--estimate-ms", "0"]), "--no-ledger", "--", "true"], gradedEnv(e)).code).toBe(4);
    expect(cmd(["task", "extend", ...withRun(e, ["--by", "coordinator", "--calls", "1", "--reason", "the proof needs its call"]), "--no-ledger"], gradedEnv(e)).code).toBe(0);
    const denied = cmd(["flow", "resume", ...withRun(e, [])], gradedEnv(e));
    expect(denied.all).toContain("was DENIED by the task controls (prove.1)");
    const proof = cmd([...head, ...withRun(e, [])], gradedEnv(e));
    expect(proof.out).toMatch(/the proof of `patch`: DENIED \(prove\.1\)[^\n]*\n  its way: `flow resume --id 0f0e0d0c --run aaaaaaaa --retry` asks the proof again now\. To begin from nothing, give --fresh/);
    expect([waysOf(proof.out), waysOf(denied.all)]).toEqual([["--retry", "--fresh"], ["--retry", "--fresh"]]);
    expect([statusJson(e).rule, statusJson(e).way]).toEqual(["proof-denied", expect.stringContaining("--retry")]);
  });

  test("a new run in a workspace whose latest run is blocked is refused, and the two ways are named; --fresh starts one from nothing", 120_000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"])] });
    const { box: b, r } = startWith(s, gradedOn("false"));
    expect(r.all).toContain("is BLOCKED (verify-failed-thrice)");
    expect(readdirSync(join(s.agents, b.ws, "runs"))).toEqual(["aaaaaaaa"]);
    const fresh = ["--id", b.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"];
    const refused = cmd(started(s, fresh), gradedEnv(b), ["dddddddd"]);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("run aaaaaaaa of the workspace 0f0e0d0c is BLOCKED (verify-failed-thrice): its research, its candidate and what passed are kept there")]);
    expect(refused.err).toContain("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` opens one round more");
    // Round 3 (F-17): the refusal carries what the report carries: a candidate that did not change is not entered.
    expect(refused.err).toContain("a candidate that did not change is not entered");
    expect(cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b)).all).toContain("a candidate that did not change is not entered");
    expect(refused.err).toContain("--fresh");
    expect(readdirSync(join(s.agents, b.ws, "runs"))).toEqual(["aaaaaaaa"]); // nothing was made
    const started_ = cmd(started(s, ["--id", b.ws, "--fresh", ...fresh.slice(2)]), gradedEnv(b), ["dddddddd"]);
    expect([started_.code, readdirSync(join(s.agents, b.ws, "runs")).sort()]).toEqual([0, ["aaaaaaaa", "dddddddd"]]);
  });
});

describe("adw flow, graded: a fix proves itself before its review (#562; 2026-12-20)", () => {
  // -- round 1 of the grading (F-2, F-9, F-6): the step the proof proves under --docs; a proof the task controls denied

  test("with --docs the proof still proves the step that writes: it runs right after it and BEFORE the first round, and the documentation follows the loop", 180_000, () => {
    const s = source();
    script(s, { build: ["version one\n", WRITES()], verdict: [V(9, "")], impact: [IMPACT([{ path: MANUAL, change: "say one" }, { path: ADR, change: "a new ADR" }], true)] });
    const { box: b, r } = startWith(s, [...DOCS, "--check-prove", "true"]);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the documentation was written, changed no code, and passed its validation")]);
    // The proof is the second request of the run, after `patch`; the loop opens after it; the documentation is asked after the final checks.
    const order = reserved(b);
    expect(order.slice(0, 3)).toEqual(["patch.1", "prove.1", "verify.1"]);
    expect(order.indexOf("impact.1")).toBeGreaterThan(order.indexOf("final.1"));
    expect(r.all).toContain("the proof of what `patch` wrote, `true`, before the first round (prove.1)");
    expect(docsJournal(b).map((e) => e.kind)).toEqual(["begin", "impact", "docs", "checked"]);
  });

  test("with --docs a proof that failed at EVERY try is said by the status, and a new run beside it is refused, as without --docs (fix-unproven)", 180_000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 3) });
    const { box: b, r } = startWith(s, [...DOCS, "--check-prove", "false"]);
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED before its loop: the proof of what `patch` wrote FAILED at each of its 3 tries (fix-unproven). No round was opened.")]);
    expect(statusJson(b)).toMatchObject({ state: "blocked", proof: { step: "patch", request: "prove.3", exitCode: 1, denied: false, atCap: true } });
    expect(cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b)).out).toContain("the proof of `patch`: FAILED (prove.3, exit code 1) — the step has no try left: the run is blocked before its loop (fix-unproven)");
    // (round 5, F-40, F-44, F-45) the way of the proof at its cap: one reading for its report, the status and the refusal of a new run.
    const capStatus = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect(capStatus.out).toContain("  its way: The step has no try left: another try is a new run. To begin from nothing, give --fresh: a new run beside a blocked one is refused without it.");
    expect(capStatus.out).not.toContain("--retry");
    expect([statusJson(b).rule, waysOf(String(statusJson(b).way))]).toEqual(["fix-unproven", ["--fresh"]]);
    expect(waysOf(r.all)).toEqual(waysOf(capStatus.out)); // its report at the start and the status: one reading
    expect(docsJournal(b)).toEqual([]); // nothing was documented: nothing was verified
    const refused = cmd(started(s, ["--id", b.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(b), ["dddddddd"]);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("is BLOCKED before its loop: the proof of what `patch` wrote failed at each of its tries (fix-unproven)")]);
    expect(refused.err).not.toContain("--retry"); // the step has no try left: that way leads nowhere
  });

  test("a proof the task controls DENIED is said as denied, never as a proof that failed at every try: the status says it, a new run beside it is refused, and --retry asks the proof again", 180_000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    // One call: `patch` takes it, and the proof is held by the task controls before anything ran.
    const { box: b, r } = startWith(s, swapped(gradedOn("true", ["--check-prove", "true"]), gradedOn("true").indexOf("--calls"), 2, "--calls", "1"));
    expect([r.code, r.all]).toEqual([6, expect.stringContaining("is HELD: the request `prove.1` was not launched (held)")]);
    expect(reserved(b)).toEqual(["patch.1"]);
    // A denial of `prove.1` is put on record by the task itself: its `ask` writes one for a request that does not stand.
    const denied = cmd(["task", "ask", ...withRun(b, ["--request", "prove.1", "--kind", "check", "--estimate-ms", "0"]), "--no-ledger", "--", "true"], gradedEnv(b));
    expect([denied.code, denied.out + denied.err]).toEqual([4, expect.stringContaining("estimate-needed")]);
    // The hold ends by an extension, as a hold does; the denial stays.
    expect(cmd(["task", "extend", ...withRun(b, ["--by", "coordinator", "--calls", "1", "--reason", "the proof needs its call"]), "--no-ledger"], gradedEnv(b)).code).toBe(0);
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([4, expect.stringContaining("is BLOCKED before its loop: the proof of what `patch` wrote was DENIED by the task controls (prove.1). No round was opened.")]);
    expect(again.all).toContain("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` asks the proof again now");
    expect(again.all).not.toContain("fix-unproven"); // nothing failed: the proof never ran
    expect(statusJson(b)).toMatchObject({ state: "blocked", proof: { step: "patch", request: "prove.1", denied: true, atCap: false }, loop: { state: "not-begun" } });
    expect(cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b)).out).toContain("the proof of `patch`: DENIED (prove.1) — the task controls refused it");
    // (round 5, F-40, F-45) under the line of the proof: its way; and its rule in the JSON.
    expect(cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b)).out).toContain("  its way: `flow resume --id 0f0e0d0c --run aaaaaaaa --retry` asks the proof again now. To begin from nothing, give --fresh");
    expect([statusJson(b).rule, waysOf(String(statusJson(b).way))]).toEqual(["proof-denied", ["--retry", "--fresh"]]);
    expect(statusJson(b).proof).toMatchObject({ denied: true, exitCode: null }); // (F-37) a proof denied never ran: no exit code
    const refused = cmd(started(s, ["--id", b.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(b), ["dddddddd"]);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("is BLOCKED before its loop: the proof of what `patch` wrote was denied by the task controls (prove.1)")]);
    expect(refused.err).toContain("`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` asks the proof again now");
    expect(refused.err).toContain("--fresh");
    // `--retry` asks the proof again: a request the ledger merely denied is launched. It ends well, and the check of the
    // round is held by the calls of the task (the two it has were taken).
    const retried = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([retried.code, retried.all]).toEqual([6, expect.stringContaining("is HELD: the request `verify.1` was not launched (held)")]);
    expect(reserved(b)).toEqual(["patch.1", "prove.1"]);
    expect(roles(b)).toEqual(["build"]); // the step that wrote was not tried again
    expect([statusJson(b).proof, loopOf(b)]).toMatchObject([null, { state: "in-progress", round: 1 }]); // the proof ended well: the first round is to open
  });

  test("the proof of the OPERATOR runs right after the step that writes and BEFORE the first round; when it fails and tries remain, the step is tried again, told what the proof printed; the loop opens on a try that is proven", 180_000, () => {
    const s = source();
    const proof = failsThenPassesStandIn(s, 1); // fails its first call, ends well from its second on
    script(s, { build: versions.slice(0, 2), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOn("true", ["--check-prove", `bun ${proof}`]));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    // the proof is a check of the ledger, by the attempt of the step it proves: once by try
    expect(reserved(b)).toEqual(["patch.1", "prove.1", "patch.2", "prove.2", "verify.1", "review.1", "final.1"]);
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final"]); // one round: the journal of the loop holds no event of a proof
    expect(roles(b)).toEqual(["build", "build", "verdict"]); // no review before a try was proven
    expect(r.all).toContain(`the proof of what \`patch\` wrote, \`bun ${proof}\`, before the first round (prove.1)`);
    expect(r.all).toContain("the proof of what `patch` wrote FAILED (prove.1: exit code 1): `patch` is tried again (attempt 2 of 3), told what the proof printed");
    // the second try is told its try before, and what the proof printed
    const second = String(asked(b)[1]!.stdin);
    expect(second).toContain(`## The proof of what you wrote\n\nAfter your last try (\`patch.1\`) the operator's proof ran in this checkout: \`bun ${proof}\`, and it FAILED with exit code 1.`);
    expect(second).toContain("call 1");
    expect(second.indexOf("## The try before") > 0 && second.indexOf("## The proof of what you wrote") > second.indexOf("## The try before")).toBe(true);
    expect(text(join(runDir(b), "p2-task", "receipts", "prove.1.log"))).toContain("call 1"); // the receipt of the proof
    expect(text(join(b.wt, "made-by-the-model.txt"))).toBe("version two\n"); // what is checked and reviewed is the second try
    expect(loopOf(b)).toMatchObject({ state: "verified", round: 1, reopened: 0 });
    expect(statusJson(b).proof).toBeNull(); // nothing waits for a proof
  });

  test("a proof that fails at EVERY try blocks the run before any round (fix-unproven): no check and no review ran; a resume stays there, the status says it, and a new run beside it is refused", 180_000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 3), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOn("true", ["--check-prove", "false"]));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED before its loop: the proof of what `patch` wrote FAILED at each of its 3 tries (fix-unproven). No round was opened.")]);
    expect(reserved(b)).toEqual(["patch.1", "prove.1", "patch.2", "prove.2", "patch.3", "prove.3"]);
    expect(roles(b)).toEqual(["build", "build", "build"]); // no review: no round was opened
    expect([existsSync(join(runDir(b), "loop.jsonl")), text(join(b.wt, "made-by-the-model.txt"))]).toEqual([false, "version three\n"]);
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.all, asked(b).length]).toEqual([1, expect.stringContaining("(fix-unproven)"), 3]); // the step has no try left
    expect(loopOf(b)).toMatchObject({ state: "not-begun" });
    expect(cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b)).out).toContain("the proof of `patch`: FAILED (prove.3, exit code 1) — the step has no try left: the run is blocked before its loop (fix-unproven)");
    // (round 5, F-40, F-44, F-45) the way of the proof at its cap: one reading for its report, the status and the refusal of a new run.
    const capStatus = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect(capStatus.out).toContain("  its way: The step has no try left: another try is a new run. To begin from nothing, give --fresh: a new run beside a blocked one is refused without it.");
    expect(capStatus.out).not.toContain("--retry");
    expect([statusJson(b).rule, waysOf(String(statusJson(b).way))]).toEqual(["fix-unproven", ["--fresh"]]);
    expect(waysOf(r.all)).toEqual(waysOf(capStatus.out)); // its report at the start and the status: one reading
    expect(statusJson(b)).toMatchObject({ state: "blocked", proof: { step: "patch", request: "prove.3", exitCode: 1, atCap: true } });
    // a new run beside it is refused, as beside any blocked run
    const refused = cmd(started(s, ["--id", b.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(b), ["dddddddd"]);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("is BLOCKED before its loop: the proof of what `patch` wrote failed at each of its tries (fix-unproven)")]);
  });

  test("without --check-prove nothing changes: no proof is asked, and the loop opens on the first candidate", 120_000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOn("true"));
    expect(r.code).toBe(0);
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "review.1", "final.1"]);
    expect(statusJson(b).proof).toBeNull();
  });

  test("the preview names the proof; a proof given to a recipe that is not graded is refused, as a build is", () => {
    const p = cmd(["flow", "preview", "--graded", "--recipe", "patch", "--input", "x", "--criterion", "C1: one", "--check-verify", "true", "--check-final", "true", "--check-prove", "bun run typecheck"]);
    expect([p.code, p.out]).toEqual([0, expect.stringContaining("the proof of what the step that writes produced, before the first round: `bun run typecheck`")]);
    const s = source();
    const r = cmd(started(s, ["--recipe", "patch", "--input", "x", "--check-verify", "true", "--check-prove", "true", "--calls", "3", "--time-ms", "3600000"]), gradedEnv(s), ids("0f0e0d0c", "aaaaaaaa"));
    expect([r.code, r.all]).toEqual([2, expect.stringContaining("--check-prove was given, and the recipe `patch` has no such check")]);
    // Round 3 (F-20, F-25): a graded recipe that has no loop takes neither a proof nor a build: the preview says it, a start is refused.
    const said = "the recipe `planning` has no loop: --check-build, --check-final and --check-prove are refused there (a build, the final checks and a proof run in a loop)";
    const noLoop = cmd(["flow", "preview", "--graded", "--recipe", "planning", "--input", "x", "--criterion", "C1: one", "--check-final", "true", "--check-prove", "true", "--check-build", "true"]);
    expect([noLoop.code, noLoop.all]).toEqual([2, expect.stringContaining(said)]); // refused: the preview says it on its error output
    expect(noLoop.all).not.toContain("the proof of what the step that writes produced, before the first round");
    for (const flag of ["--check-prove", "--check-build"]) {
      const t = source();
      const startedNoLoop = cmd(started(t, ["--graded", "--recipe", "planning", "--input", "x", "--criterion", "C1: one", "--check-final", "true", flag, "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(t), ids("0f0e0d0c", "aaaaaaaa"));
      expect([flag, startedNoLoop.code, startedNoLoop.all]).toEqual([flag, 2, expect.stringContaining(said)]);
      expect(existsSync(t.agents)).toBe(false); // nothing was made
    }
    // Round 4 (F-27, F-35): the preview refuses what a start refuses, with the same sentence.
    const buildAlone = cmd(["flow", "preview", "--graded", "--recipe", "planning", "--input", "x", "--criterion", "C1: one", "--check-build", "true"]);
    expect([buildAlone.code, buildAlone.all]).toEqual([2, expect.stringContaining("the recipe `planning` has no loop: --check-build")]);
    const docsAlone = cmd(["flow", "preview", "--recipe", "patch", "--input", "x", "--check-verify", "true", "--check-docs", "true"]);
    expect([docsAlone.code, docsAlone.all]).toEqual([2, expect.stringContaining("--check-docs was given, and the recipe `patch` has no such check")]);
    // (the class of F-27, F-35: a door that reads a list shorter than its own) a command for a check of ANOTHER
    // recipe is refused by the preview and by a START, with one sentence: one list, one door.
    const ofAnother = cmd(["flow", "preview", "--recipe", "bugfix", "--input", "x", "--check-verify", "true", "--check-docs-check", "true"]);
    expect([ofAnother.code, ofAnother.err]).toEqual([2, expect.stringContaining("--check-docs-check was given, and the recipe `bugfix` has no such check")]);
    const startedOther = cmd(started(s, ["--recipe", "bugfix", "--input", "x", "--check-verify", "true", "--check-docs-check", "true", "--calls", "3", "--time-ms", "3600000"]), gradedEnv(s), ids("0f0e0d0c", "aaaaaaaa"));
    expect([startedOther.code, startedOther.all]).toEqual([2, expect.stringContaining("--check-docs-check was given, and the recipe `bugfix` has no such check")]);
    expect(existsSync(s.agents)).toBe(false);
  });
});

// -- (d) THE RESEARCH MEASURES, SIZES AND NAMES A BLOCKER OUTSIDE THE ISSUE IN ITS REPORT (#561, #563); the limit of a job comes from the ledgers (#555, #559)

/** The graded `bugfix` of these rows: research, fix, the loop. */
const BUGFIX = ["--graded", "--recipe", "bugfix", "--input", "fix the count", "--criterion", "C1: the file says version two", "--check-verify", "true", "--check-final", "true", "--calls", "24", "--time-ms", "7200000"];

/** The structured part at the end of the answer of a research, as a test writes it after a little prose. */
const researchAnswer = (facts: object[], size: object, blockers: object[] = []): string =>
  "## What is there\n\n`read-string` writes the prompt to the status line (src/editor/tlisp-api.ts:4120).\n\n" + JSON.stringify({ research: { facts, size, blockers } }) + "\n";
const FACT_MEASURED = { named: "read-string gives the empty string", how: "read src/editor/tlisp-api.ts:4120", measured: true, found: "line 4120: it returns the empty string" };
const FACT_NOT_MEASURED = { named: "the real client sends one key and waits for its answer", how: "read src/client/input.ts:40", measured: false, found: "" };
const SIZE_SMALL = { files: 2, lines: 80, pieces: [] };

/** The part `adw` of a record of a committed ledger: what the ledger knows of the unit beyond the event. */
const adwOf = (ws: string, run: string, key: string, request: string, kind: string, stage: string, tokens: number | null): Record<string, unknown> => ({
  key, workspace: ws, run, request, kind, stage, attempt: 1, role: kind === "delegate" ? "build" : "check", provider: kind === "delegate" ? "glm" : "", model: kind === "delegate" ? "glm-5.4" : "",
  calls: 1, "time-reserved-ms": kind === "delegate" ? 1200000 : 600000, "tokens-reserved": kind === "delegate" ? 100000 : 1, route: "glm-auto", "route-outcome": "glm", tokens, "tokens-reported": tokens !== null, "cached-tokens": null,
  credits: null, "cost-source": "", "exit-code": 0, how: "receipt", result: "exit-0", parents: [], children: [], related: [], issues: [], documents: [],
});

/** The `run-start` record of a committed ledger. */
const runStart = (ws: string, run: string, ts: string): string => JSON.stringify({ event: "run-start", ts, label: `adw-${ws}-${run}`, adw: { ...adwOf(ws, run, "record-0", "record-0", "check", "", null), result: "opened" } });

/** One unit of a run as the committed ledger holds it (agents/ledger/README.md): a `unit-start` record at the start of
 *  its reservation, and a `telemetry` record at its settlement with what it used and with the CLOCK of the run there
 *  (`wall-minutes`: the minutes since the run opened). The two are joined by `adw.request`. `n` counts the units of
 *  the run from 1: their records are numbered from it. */
const unit = (ws: string, run: string, n: number, kind: string, stage: string, tokens: number | null, start: string, end: string, clock: number): string[] => [
  JSON.stringify({ event: "unit-start", ts: start, unit: `adw-${ws}-${run}/${stage}/attempt-00${n}`, adw: { ...adwOf(ws, run, `record-${2 * n - 1}`, `record-${2 * n - 1}`, kind, stage, null), result: "reserved" } }),
  JSON.stringify({ event: "telemetry", ts: end, "wall-minutes": clock, "active-minutes": null, "in-tokens": null, "out-tokens": null, "ctx-remaining-pct": null, source: "adw-receipt", adw: adwOf(ws, run, `record-${2 * n}`, `record-${2 * n - 1}`, kind, stage, tokens) }),
];

/** The two ledgers of the pilot of #499 under the folder of the agents of a box, as they were committed on 2026-12-18
 *  (`agents/ledger/adw-d60f71f3-b30cd8e3.jsonl`: run 2, six units; `adw-d60f71f3-6d74a91e.jsonl`: run 1, two units and
 *  one line that is no record): their stamps, their clocks and their tokens. A time taken is nowhere in them: it is the
 *  two stamps of a unit. */
function plantLedgers(b: Pick<Box, "agents" | "folder">): string {
  const dir = join(b.agents, "ledger");
  mkdirSync(dir, { recursive: true });
  const W = "d60f71f3";
  const D = "2026-12-18T";
  writeFileSync(
    join(dir, "adw-d60f71f3-b30cd8e3.jsonl"),
    [
      runStart(W, "b30cd8e3", `${D}15:10:47.938Z`),
      ...unit(W, "b30cd8e3", 1, "delegate", "research", 540431, `${D}15:10:48.723Z`, `${D}15:13:24.289Z`, 2.60585),
      ...unit(W, "b30cd8e3", 2, "delegate", "fix", 6994545, `${D}15:13:25.605Z`, `${D}15:28:19.252Z`, 17.5219),
      ...unit(W, "b30cd8e3", 3, "check", "build", null, `${D}15:28:19.707Z`, `${D}15:28:25.091Z`, 17.619216666666667),
      ...unit(W, "b30cd8e3", 4, "check", "verify", null, `${D}15:28:25.331Z`, `${D}15:35:38.962Z`, 24.8504),
      ...unit(W, "b30cd8e3", 5, "delegate", "correct", 2655768, `${D}15:35:40.146Z`, `${D}15:44:08.941Z`, 33.35005),
      ...unit(W, "b30cd8e3", 6, "check", "build", null, `${D}15:44:09.080Z`, `${D}15:44:09.265Z`, 33.35545),
      ...unit(W, "b30cd8e3", 7, "check", "verify", null, `${D}15:44:09.402Z`, `${D}15:56:33.235Z`, 45.75495),
    ].join("\n") + "\n",
  );
  writeFileSync(
    join(dir, "adw-d60f71f3-6d74a91e.jsonl"),
    [runStart(W, "6d74a91e", `${D}14:41:46.566Z`), ...unit(W, "6d74a91e", 1, "delegate", "research", 1095681, `${D}14:41:47.279Z`, `${D}14:44:55.405Z`, 3.1473166666666668), ...unit(W, "6d74a91e", 2, "delegate", "fix", 4098599, `${D}14:44:56.925Z`, `${D}15:03:30.873Z`, 21.73845), "{ not a record"].join("\n") + "\n",
  );
  return dir;
}

describe("adw flow, graded: the research measures, sizes and names a blocker outside the issue in its report (#561, #563; 2026-12-20)", () => {
  // -- round 3 of the grading (F-16, F-22, F-23): a new run beside a run blocked by its research, or by a blocker

  test("a research that does not stand at EACH of its tries blocks the run for good: the refusal of a new run beside it names `--fresh` alone, and the status names the rule", 120_000, () => {
    const s = source();
    const bad = researchAnswer([], { files: 14, lines: 900, pieces: [] });
    script(s, { review: [bad, bad, bad] });
    const { box: b, r } = startWith(s, BUGFIX);
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("(research-invalid)")]);
    for (const n of [2, 3]) expect(cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b)).all).toContain("(research-invalid)");
    expect(reserved(b)).toEqual(["research.1", "research.2", "research.3"]); // nothing was written after the research
    const refused = cmd(started(s, ["--id", b.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(b), ["dddddddd"]);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("is BLOCKED after its research: the answer of the research has no structured part that stands (research-invalid)")]);
    expect(waysNamed(refused.err)).toEqual(["--fresh"]); // no try of the research remains
    expect(readdirSync(join(s.agents, b.ws, "runs"))).toEqual(["aaaaaaaa"]); // nothing was made
    const status = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect(status.out).toContain("BLOCKED (research-invalid)");
    expect(status.out).toContain("no try of the research remains");
  });

  // -- round 1 of the grading (F-3): an object printed on several lines

  test("an object printed on SEVERAL LINES is read as the one on a line: a research that indents it, in a fence, goes on to its fix; the research is told it may print it so", 120_000, () => {
    const s = source();
    const printed = JSON.stringify({ research: { facts: [FACT_MEASURED, FACT_NOT_MEASURED], size: SIZE_SMALL, blockers: [] } }, null, 2);
    expect(printed.split("\n").filter((l) => l.trim().startsWith("{")).length).toBe(3); // a brace for the object, one for each fact: the last of them is not where the object opens
    script(s, { review: ["## What is there\n\nThe change stands on two facts.\n\n```json\n" + printed + "\n```\n"], build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, BUGFIX);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "review.1", "final.1"]);
    expect(statusJson(b).research).toEqual({ factsToMeasure: 1, files: 2, lines: 80, pieces: [], blockers: 0 });
    expect(String(asked(b)[0]!.stdin)).toContain("printed on one line or on several lines");
  });

  test("the research ends its answer with a structured part; a fact it names and does not measure is carried to the fix with how to measure it, and the size of the piece is told", 120_000, () => {
    const s = source();
    script(s, { review: [researchAnswer([FACT_MEASURED, FACT_NOT_MEASURED], SIZE_SMALL)], build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, BUGFIX);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "review.1", "final.1"]);
    expect(String(asked(b)[0]!.stdin)).toContain("End your final answer with ONE JSON object, and nothing after it"); // the research is asked for it
    const fix = String(asked(b)[1]!.stdin);
    expect(fix).toContain("## Things to measure before you fix\n\nThe research named these facts and did not measure them. You have no shell: read each one where it says, before you change what stands on it.\n- the real client sends one key and waits for its answer. To measure it: read src/client/input.ts:40");
    expect(fix).not.toContain("To measure it: read src/editor/tlisp-api.ts:4120"); // a fact measured is not one to measure
    expect(fix).toContain("## The size of the piece\n\nThe research sized this change at 2 file(s) and 80 line(s): one piece.");
    expect(statusJson(b).research).toEqual({ factsToMeasure: 1, files: 2, lines: 80, pieces: [], blockers: 0 });
    expect(cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b)).out).toContain("the research: 1 fact(s) not measured (the step that writes is told them, with how); sized at 2 file(s) and 80 line(s), in 0 piece(s) named; 0 blocker(s) outside the issue");
  });

  test("a piece too large for one fix is split: the run does the FIRST piece and its files alone are named to the fix; the others are said to be out of it", 120_000, () => {
    const s = source();
    script(s, { review: [researchAnswer([], { files: 14, lines: 900, pieces: [{ name: "the primitive", files: ["src/editor/api/minibuffer.ts"] }, { name: "the callers", files: ["a.tlisp", "b.tlisp"] }] })], build: versions.slice(0, 1), verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, BUGFIX);
    expect(r.code).toBe(0);
    const fix = String(asked(b)[1]!.stdin);
    expect(fix).toContain("THIS RUN DOES PIECE 1 OF 2: `the primitive`, and its files alone:\n- `src/editor/api/minibuffer.ts`\nOut of this run, for runs of their own: `the callers` (a.tlisp, b.tlisp)");
    expect(statusJson(b).research).toMatchObject({ pieces: ["the primitive", "the callers"], files: 14, lines: 900 });
    // and the TEXT of the status names every piece, with its number (SPEC-560, round 2, F-14)
    expect(cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b)).out).toContain("in 2 piece(s) named: this run does piece 1 of 2, `the primitive`; out of this run: `the callers`");
  });

  test("a structured part that does not stand (research-invalid): the research is asked again BY THE ENGINE, told why and told its try before (SPEC-886); asked three times and refused three times, the run blocks after its research: nothing is written, and the status and the refusal of a new run name the rule", 180_000, () => {
    const overTheBound = researchAnswer([], { files: 14, lines: 900, pieces: [] });
    // The first answer sizes the piece over the bound and gives no piece; the second stands: asked again by the engine, the run goes on.
    const s = source();
    script(s, { review: [overTheBound, researchAnswer([FACT_MEASURED], SIZE_SMALL)], build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, BUGFIX);
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(r.all).toContain("the research of the run does not stand: the piece is sized at 14 file(s) and 900 line(s), over the bound of 5 files or 200 lines, and gives no piece: split it (`size.pieces`), each piece with its files. It is asked again BY THE ENGINE (attempt 2 of 3)");
    expect(reserved(b)).toEqual(["research.1", "research.2", "fix.1", "verify.1", "review.1", "final.1"]);
    expect(reservationOf(b, "research.2")).toMatchObject({ why: "asked-again-answer" });
    const second = String(asked(b)[1]!.stdin);
    expect(second.indexOf("## Why you are asked again")).toBe(0);
    expect(second).toContain("Your answer before (`research.1`) was refused: the reason is under \"Why the answer before was refused\", below.");
    expect(second).toContain("## Why the answer before was refused\n\nthe piece is sized at 14 file(s) and 900 line(s), over the bound of 5 files or 200 lines, and gives no piece");
    expect(second).toContain("## The try before");
    // Refused three times: the run BLOCKS after its research, and no try remains.
    const t = source();
    script(t, { review: [overTheBound, overTheBound, overTheBound], build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: c, r: spent } = startWith(t, BUGFIX);
    expect([spent.code, spent.all]).toEqual([1, expect.stringContaining("is BLOCKED after its research: the answer of the research has no structured part that stands (research-invalid): the piece is sized at 14 file(s) and 900 line(s)")]);
    expect(reserved(c)).toEqual(["research.1", "research.2", "research.3"]); // nothing was written
    expect(spent.all).toContain("The research was tried 3 times in this run: no try of the research remains.");
    // Round 3 (F-16, F-22, F-23): beside the blocked run a new one is refused; the status and the refusal name the rule and the same ways.
    const refused = cmd(started(t, ["--id", c.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(c), ["dddddddd"]);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("is BLOCKED after its research: the answer of the research has no structured part that stands (research-invalid): the piece is sized at 14 file(s) and 900 line(s)")]);
    expect(refused.err).toContain("The research was tried 3 times in this run: no try of the research remains.");
    expect(refused.err).toContain("--fresh");
    const status = cmd(["flow", "status", ...withRun(c, [])], gradedEnv(c));
    expect([status.code, status.out]).toEqual([0, expect.stringContaining("BLOCKED (research-invalid)")]);
    expect(status.out).toContain("The research was tried 3 times in this run: no try of the research remains.");
    expect(statusJson(c).research).toMatchObject({ invalid: expect.stringContaining("the piece is sized at 14 file(s) and 900 line(s)") });
    expect(statusJson(c).again).toHaveLength(2);
    expect(readdirSync(join(t.agents, c.ws, "runs"))).toEqual(["aaaaaaaa"]); // nothing was made
  });

  test("a blocker OUTSIDE the issue does not stop the run (the decision of the user of 2026-12-20, \"Report only\"): it is named in the report of the command and by `flow status`; nothing is written to a file and no command is run", 120_000, () => {
    const s = source();
    const blocker = { what: "project-search-cmd gives three arguments to project-search", where: "src/tlisp/core/commands/project.tlisp:68", issue: "SPC p s fails after its prompt: the command gives a third argument the primitive refuses." };
    script(s, { review: [researchAnswer([FACT_MEASURED], SIZE_SMALL, [blocker])], build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, BUGFIX);
    // The run goes on: the fix is written, the loop verifies it.
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "review.1", "final.1"]);
    // The report of the command names the blocker: what, and where.
    expect(r.all).toContain("The research names 1 blocker(s) OUTSIDE the issue. The run goes on: filing them is by hand.");
    expect(r.all).toContain("1. project-search-cmd gives three arguments to project-search (src/tlisp/core/commands/project.tlisp:68)");
    expect(r.all).not.toContain("blocker.md"); // nothing is written to a file
    expect(readdirSync(runDir(b)).filter((n) => n.startsWith("blocker"))).toEqual([]);
    // And the status names it too.
    const status = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect([status.code, status.out]).toEqual([0, expect.stringContaining("1 blocker(s) outside the issue: project-search-cmd gives three arguments to project-search (src/tlisp/core/commands/project.tlisp:68)")]);
    expect(status.out.match(/blocker\(s\) outside the issue/g)).toHaveLength(1); // (F-29) said once
    expect(statusJson(b).research).toMatchObject({ blockers: 1 });
    // The two flags of the rule before are gone: they are refused as unknown.
    expect(cmd(["flow", "resume", ...withRun(b, ["--past-blocker"])], gradedEnv(b)).code).toBe(2);
    expect(cmd(["flow", "preview", "--graded", "--recipe", "bugfix", "--input", "x", "--check-verify", "true", "--file-blocker", "gh issue create"]).code).toBe(2);
  });

  test("the research of a run that was NOT asked for the structured part (a run of the rule before) is read as before: its prose alone stands", 120_000, () => {
    // A research that WAS asked and answers in prose only is refused…
    const s = source();
    script(s, { review: ["Only prose: six callers, each named."], build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, BUGFIX, { FAKE_MODEL_RESEARCH_PLAIN: "1" });
    // Asked for the part and answering in prose only: refused, and asked again BY THE ENGINE while a try remains (SPEC-886: before, the run blocked at the first try).
    expect([r.code, r.all, reserved(b)]).toEqual([1, expect.stringContaining("(research-invalid)"), ["research.1", "research.2", "research.3"]]);
    // …but the prompt of a research of a run started before this day asked for none. With such a prompt the same answer is
    // read as it was, and the step that writes is asked nothing of the part.
    for (const n of [1, 2, 3]) {
      const promptOf = join(runDir(b), "flow", `research.${n}.prompt.md`);
      const promptText = text(promptOf);
      const at = promptText.indexOf("## The structured end of your answer");
      expect(at > 0).toBe(true); // the prompt did ask: the sentence and the shape follow from here
      writeFileSync(promptOf, promptText.slice(0, at));
    }
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([again.code, reserved(b)]).toEqual([0, ["research.1", "research.2", "research.3", "fix.1", "verify.1", "review.1", "final.1"]]);
    expect(asked(b).map((x) => x.role)).toEqual(["review", "review", "review", "build", "verdict"]); // no research was asked again after the three
    expect(String(asked(b)[3]!.stdin)).not.toContain("## Things to measure before you fix");
    expect(statusJson(b).research).toBeNull();
  });
});

describe("adw flow: the limit of a job comes from the committed ledgers (#555, #559; 2026-12-20)", () => {
  // The minutes are read from the two stamps of a unit (round 1 of the grading, F-4): `wall-minutes` is the clock of the
  // run at a record, not a time taken. Run 1 of #499: its research ran 14:41:47.279 to 14:44:55.405 (3.14 minutes) and
  // its fix 14:44:56.925 to 15:03:30.873 (18.57); the clocks of its records were 3.15 and 21.74.
  test("`flow limits` reads the ledgers by stage: the jobs, the most one used, the LONGEST ONE TOOK (from the two stamps of each unit), and the limit; a job whose start is not in the ledger has no time, and it is said; a line that is no record is counted and read by none", 60000, () => {
    const s = source();
    const dir = plantLedgers(s);
    // A usage given by hand: a settlement with no reservation before it.
    writeFileSync(join(dir, "adw-2ea7fd08-6a9032d4.jsonl"), JSON.stringify({ event: "telemetry", ts: "2026-12-18T17:40:02.000Z", "wall-minutes": 12.0, "active-minutes": null, "in-tokens": null, "out-tokens": null, "ctx-remaining-pct": null, source: "hand", adw: { ...adwOf("2ea7fd08", "6a9032d4", "record-9", "record-9", "delegate", "coach", 198366), result: "reported" } }) + "\n");
    writeFileSync(join(dir, "adw-d60f71f3-b30cd8e3.jsonl"), text(join(dir, "adw-d60f71f3-b30cd8e3.jsonl")) + "{ not a record\n");
    // (F-19) a second usage given by hand, in the stage `fix`: the stage has three jobs, and two of them a time.
    writeFileSync(join(dir, "adw-2ea7fd08-6a9032d4.jsonl"), text(join(dir, "adw-2ea7fd08-6a9032d4.jsonl")) + JSON.stringify({ event: "telemetry", ts: "2026-12-18T17:50:02.000Z", "wall-minutes": 13.0, "active-minutes": null, "in-tokens": null, "out-tokens": null, "ctx-remaining-pct": null, source: "hand", adw: { ...adwOf("2ea7fd08", "6a9032d4", "record-10", "record-10", "delegate", "fix", 700000), result: "reported" } }) + "\n");
    const r = cmd(["flow", "limits", "--ledger-dir", dir]);
    expect([r.code, r.out]).toEqual([
      0,
      `the limits of a job of a model, measured from the committed ledgers under ${dir}\n`
        + "  coach: 1 job(s); the most used 198366 token(s); the time it took is not known (the ledger holds no start of its reservation); the limit 298000 token(s)\n"
        + "  correct: 1 job(s); the most used 2655768 token(s); the longest took 8.48 minute(s) among the 1 job(s) whose start is in the ledger; the limit 3984000 token(s)\n"
        + "  fix: 3 job(s); the most used 6994545 token(s); the longest took 18.57 minute(s) among the 2 job(s) whose start is in the ledger (1 without one); the limit 10492000 token(s)\n"
        + "  research: 2 job(s); the most used 1095681 token(s); the longest took 3.14 minute(s) among the 2 job(s) whose start is in the ledger; the limit 1644000 token(s)\n"
        + "2 record(s) there could not be read: none of them is counted\n",
    ]);
    expect(JSON.parse(cmd(["flow", "limits", "--ledger-dir", dir, "--json"]).out)).toEqual({
      v: 1,
      ledgerDir: dir,
      stages: [
        // (#738, #741) the reason a coach was asked (a record that keeps none is read as a coach of a review below the bar) and the jobs its limit ended
        { stage: "coach", why: "below-the-bar", jobs: 1, stopped: 0, most: 198366, timed: 0, minutes: null, limit: 298000 },
        { stage: "correct", why: "", jobs: 1, stopped: 0, most: 2655768, timed: 1, minutes: 8.48, limit: 3984000 },
        { stage: "fix", why: "", jobs: 3, stopped: 0, most: 6994545, timed: 2, minutes: 18.57, limit: 10492000 },
        { stage: "research", why: "", jobs: 2, stopped: 0, most: 1095681, timed: 2, minutes: 3.14, limit: 1644000 },
      ],
      unread: 2,
    });
    const none = cmd(["flow", "limits", "--ledger-dir", join(s.folder, "no-ledger")]);
    expect([none.code, none.out]).toEqual([0, expect.stringContaining("no job of a model that reported its usage is recorded there: no limit is measured")]);
  });

  test("a start WITHOUT --max-tokens gives each job of a model the limit of ITS stage from the ledgers, and says so; with no job of the stage, none; given, it is kept", 180_000, () => {
    const s = source();
    plantLedgers(s);
    script(s, { review: [researchAnswer([FACT_MEASURED], SIZE_SMALL)], build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { r } = startWith(s, BUGFIX);
    expect(r.code).toBe(0);
    expect(r.all).toContain("the limit of tokens in flight of this job: 1644000 (from the ledgers: 2 job(s) of research, the most 1095681)");
    expect(r.all).toContain("the limit of tokens in flight of this job: 10492000 (from the ledgers: 2 job(s) of fix, the most 6994545)");
    expect(r.all).toContain("no limit of tokens in flight is given or measured for a job of `review`: it ends at what remains of the allowance of tokens of the task");
    // (the landing, 2026-12-21: the mutant C10 survived this row) the limit the JOB was given is read in what the job
    // says of its bound: the most × 1.5, rounded up to a thousand — not only in the line that says it.
    expect(r.all).toContain("the job is bounded in flight: it ends when its provider reports 1644000 tokens (--max-tokens)");
    expect(r.all).toContain("the job is bounded in flight: it ends when its provider reports 10492000 tokens (--max-tokens)");
    expect(r.all).not.toContain("tokens (--max-tokens, the smaller"); // the task has no allowance: the limit of the stage is the bound
    // Given on the command line, it is kept.
    const t = source();
    plantLedgers(t);
    script(t, { review: [researchAnswer([FACT_MEASURED], SIZE_SMALL)], build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { r: given } = startWith(t, swapped(BUGFIX, BUGFIX.indexOf("--calls"), 0, "--max-tokens", "123456"));
    expect([given.code, given.all]).toEqual([0, expect.stringContaining("the limit of tokens in flight of this job: 123456 (--max-tokens, given)")]);
    // No ledger: said as such, and the job ends at what remains of the allowance.
    const u = source();
    script(u, { review: [researchAnswer([FACT_MEASURED], SIZE_SMALL)], build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { r: bare } = startWith(u, BUGFIX);
    expect([bare.code, bare.all]).toEqual([0, expect.stringContaining("no limit of tokens in flight is given or measured for a job of `research`: it ends at what remains of the allowance of tokens of the task")]);
  });

  // The minutes of a run are its LENGTH: the clock of its last record since it opened (45.75 for run 2), never a sum of clocks (F-4).
  test("a preview says what the runs of its recipe needed in the ledgers: how many, and the tokens and the minutes of the run that used the most; or that there is none", 60000, () => {
    const s = source();
    const dir = plantLedgers(s);
    // The recipe of each run, as the run's record holds it.
    for (const run of ["b30cd8e3", "6d74a91e"]) {
      mkdirSync(join(s.agents, "d60f71f3", "runs", run), { recursive: true });
      writeFileSync(
        join(s.agents, "d60f71f3", "runs", run, "flow.json"),
        JSON.stringify({ v: 1, recipe: "bugfix", request: "x", spec: "", issues: [], checks: [{ name: "verify", argv: ["true"] }], base: "0123456789abcdef0123456789abcdef01234567", by: "coordinator", route: "glm-auto", codex: "codex", glm: "claude", graded: false, docs: false, criteria: [] }),
      );
    }
    const r = cmd(["flow", "preview", "--recipe", "bugfix", "--agents-dir", s.agents, "--input", "x", "--check-verify", "true"]);
    expect([r.code, r.out]).toEqual([0, expect.stringContaining(`in the ledgers under ${dir}: 2 run(s) of \`bugfix\`; the run that used the most took 10190744 token(s) in 45.75 minute(s)`)]);
    const other = cmd(["flow", "preview", "--recipe", "patch", "--agents-dir", s.agents, "--input", "x", "--check-verify", "true"]);
    expect([other.code, other.out]).toEqual([0, expect.stringContaining(`no run of \`patch\` is in the ledgers under ${dir}: nothing is estimated`)]);
  });
});

// ── #738, #739, #741 (2026-12-21): a coach of FAILED CHECKS has its own measure in the ledgers, and a job of the loop whose limit of tokens
// in flight ended it is ASKED AGAIN ─────────────────────────────────────────────────────────────────────────────────────────────────────
// The third run of #499 (run `b30cd8e3`), on the engine as it stood: the coach asked for two failed checks was bounded at 298,000 tokens — the limit of
// its stage, measured on four coaches of a REVIEW below the bar — and stopped at 308,523 after five calls; the loop was BLOCKED `coach-failed`. Opened
// again by hand, the coach was bounded at 463,000 (half of itself more) and stopped at 483,359 after eight calls: blocked again, no review made.
// The user (2026-12-21 at about 05:40, "Fix the engine first"): the coach of failed checks has its own measure; a job its limit ended is asked again
// (a recorded extension), never a block that needs a hand change of the worktree.

/** The stand-in of the provider that STREAMS the usage of its calls, as the real CLI is asked to under a limit (fixtures/glm/fake-claude.ts). */
const CLAUDE = join(ROOT, "adws", "engine", "fixtures", "glm", "fake-claude");
/** The environment of that stand-in in a flow: each of its two calls reports 700 tokens, 200 ms apart; its answers are a QUEUE (the file of the answers
 *  of the box, one answer by line): a job that answers takes the first line; a job stopped before it answers takes none. */
const claudeEnv = (b: Pick<Box, "echo" | "answers">, more: Record<string, string> = {}): Record<string, string> => ({ FAKE_CLAUDE_REPORTS: "glm-5.4", FAKE_CLAUDE_STREAM_USAGE: "700,700", FAKE_CLAUDE_STREAM_STEP_MS: "200", FAKE_CLAUDE_WRITES: "1", FAKE_CLAUDE_ECHO: b.echo, FAKE_CLAUDE_ANSWERS: b.answers, ...more });
/** A graded `bugfix` whose check fails every time, its limits measured under the ledger given. */
const failingBugfix = (ledger: string): string[] => swapped(swapped(BUGFIX, BUGFIX.indexOf("--check-verify") + 1, 1, "false"), 0, 0, "--ledger-dir", ledger);
/** A flow on the streaming stand-in, under the ids 0f0e0d0c / aaaaaaaa: the stand-in replaces the one of the other flows. */
function startClaude(b0: Omit<Box, "ws" | "run" | "wt">, more: string[], env: Record<string, string> = {}): { box: Box; r: Run } {
  const s0 = started(b0, more);
  const r = cmd(swapped(s0, s0.indexOf("--glm") + 1, 1, CLAUDE), claudeEnv(b0, env), ids("0f0e0d0c", "aaaaaaaa"));
  return { box: { ...b0, ws: "0f0e0d0c", run: "aaaaaaaa", wt: `${b0.src}.adw-aaaaaaaa` }, r };
}
/** The answers of the stand-in, in the order the jobs take them: a research, the fix, a correction, [the coach that is stopped takes none], the plan, a correction. */
const queueOf = (b: Pick<Box, "answers">): void => writeFileSync(b.answers, ["The research is done.", "The fix is made.", "A correction.", planOf(["C1"]), "A correction."].join("\n") + "\n");
/** A committed ledger holding coaches, as the convention writes them: each by the reason it was asked (`why`: a record written before 2026-12-21 keeps
 *  none), by its tokens, and by whether its limit of tokens ended it. */
function coachLedger(b: Pick<Box, "agents">, coaches: Array<{ why?: string; tokens: number; stopped?: boolean }>): string {
  const dir = join(b.agents, "ledger");
  mkdirSync(dir, { recursive: true });
  const W = "bb000000";
  const RUN = "11111111";
  const D = "2026-12-21T";
  writeFileSync(
    join(dir, `adw-${W}-${RUN}.jsonl`),
    [
      runStart(W, RUN, `${D}01:00:00.000Z`),
      ...coaches.flatMap((c, i) =>
        unit(W, RUN, i + 1, "delegate", "coach", c.tokens, `${D}01:0${i}:00.000Z`, `${D}01:0${i}:30.000Z`, 1.0).map((line) => {
          const o = JSON.parse(line);
          if (c.why) o.adw.why = c.why;
          if (c.stopped) Object.assign(o.adw, { "exit-code": 125, result: "failed" });
          return JSON.stringify(o);
        }),
      ),
    ].join("\n") + "\n",
  );
  return dir;
}
/** What the stand-in was asked, in the order of its invocations. */
const claudePrompts = (b: Box): string[] => lines(b.echo).map((l) => String(JSON.parse(l).stdin));
/** The records of the committed ledger that speak of a stage, as [the event, the reason kept, the exit code]. */
const stageRecords = (b: Box, stage: string): Array<[string, string | undefined, number | undefined]> =>
  lines(committed(b)).map((l) => JSON.parse(l)).filter((e) => e.adw?.stage === stage).map((e) => [e.event, e.adw.why, e.adw["exit-code"]]);

describe("adw flow, graded: a coach of FAILED CHECKS has its own measure, and a job of the loop its limit ended is asked again (#738, #739, #741; 2026-12-21)", () => {
  test("a coach asked for FAILED CHECKS is not bounded by the limit of the coaches of a REVIEW below the bar: it has its own measure in the ledgers, and with no job of it there it ends at what remains of the allowance; it answers, and the loop goes on", 180_000, () => {
    const s = source();
    // one coach in the ledgers, of a review below the bar: 600 tokens, so their limit is 1,000 — and the coach of this run reports 1,400
    const ledger = coachLedger(s, [{ why: "below-the-bar", tokens: 600 }]);
    queueOf(s);
    const { box: b, r } = startClaude(s, failingBugfix(ledger));
    expect([r.code, r.all.includes("BLOCKED (coach-failed)"), journal(b).map((e) => e.kind)]).toEqual([1, false, ["round", "verify", "corrected", "round", "verify", "coach", "corrected", "round", "verify"]]);
    expect(r.all).toContain("no limit of tokens in flight is given or measured for a job of `coach` asked for verify-failed: it ends at what remains of the allowance of tokens of the task");
    expect(r.all).not.toContain("(from the ledgers: 1 job(s) of coach");
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED (verify-failed-thrice)")]);
    expect(r.all).not.toContain("coach-failed");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "coach", "corrected", "round", "verify"]);
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "correct.1", "verify.2", "coach.2", "correct.2", "verify.3"]);
    // the plan of the coach is what the second correction followed
    expect(claudePrompts(b)[4]).toContain("### The plan of the coach of this round\n\n" + planOf(["C1"]));
  });

  test("a coach whose LIMIT OF TOKENS ended it is ASKED AGAIN under its own id, bounded at three times what it reported: the event `extended` is the record, the plan of that asking is what the correction follows, and nothing blocks the loop for it", 180_000, () => {
    const s = source();
    // one coach in the ledgers, asked for failed checks: 600 tokens, so their limit is 1,000; the coach of this run reports 1,400 and is stopped
    const ledger = coachLedger(s, [{ why: "verify-failed", tokens: 600 }]);
    queueOf(s);
    const { box: b, r } = startClaude(s, failingBugfix(ledger));
    expect([r.code, r.all.includes("BLOCKED (coach-failed)"), journal(b).map((e) => e.kind)]).toEqual([1, false, ["round", "verify", "corrected", "round", "verify", "extended", "coach", "corrected", "round", "verify"]]);
    expect(r.all).toContain("the limit of tokens in flight of this job: 1000 (from the ledgers: 1 job(s) of coach asked for verify-failed, the most 600)");
    expect(r.all).toContain("the request `coach.2` was ended by its limit of tokens in flight (exit code 125; it reported 1400 tokens, a lower bound): it is asked again as `coach.2.2`, bounded at 5000 tokens (three times what it reported)");
    expect(r.all).toContain("the limit of tokens in flight of this job: 5000 (asked again: `coach.2` was ended by its limit)");
    expect(r.all).not.toContain("coach-failed");
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED (verify-failed-thrice)")]);
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "extended", "coach", "corrected", "round", "verify"]);
    expect(journal(b)[5]).toMatchObject({ kind: "extended", round: 2, request: "coach.2", exitCode: 125, rule: "limit-tokens", limit: 5000, why: "it is asked again as `coach.2.2`, bounded at 5000 tokens" });
    expect(journal(b)[6]).toMatchObject({ kind: "coach", round: 2, request: "coach.2.2", why: "verify-failed" });
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "correct.1", "verify.2", "coach.2", "coach.2.2", "correct.2", "verify.3"]);
    // the asking that was stopped took no answer; the one after it took the plan; the correction followed the plan
    expect(claudePrompts(b).length).toBe(6);
    expect(claudePrompts(b)[3]).toContain("You are the coach of a correction");
    expect(claudePrompts(b)[5]).toContain("### The plan of the coach of this round\n\n" + planOf(["C1"]));
    // the ledgers keep the reason a coach was asked: the committed records of both askings name it
    expect(stageRecords(b, "coach")).toEqual([["unit-start", "verify-failed", undefined], ["telemetry", "verify-failed", 125], ["unit-start", "verify-failed", undefined], ["telemetry", "verify-failed", 0]]);
    expect(stageRecords(b, "correct").map((x) => x[1])).toEqual(["", "", "", ""]);
    canonical(committed(b));
    committedIsPublic(b);
  });

  test("a stop between the asking again and its launch: the journal holds the event, the status names the asking again and its limit, and `flow resume` launches THAT asking under THAT limit", 180_000, () => {
    const s = source();
    const ledger = coachLedger(s, [{ why: "verify-failed", tokens: 600 }]);
    queueOf(s);
    const { box: b, r } = startClaude(s, failingBugfix(ledger), { ADW_TEST_STOP_AFTER: "extended" });
    expect([r.all.includes("STOPPED BY THE TEST HOOK after `extended`"), r.all.includes("BLOCKED (coach-failed)"), journal(b).map((e) => e.kind)]).toEqual([true, false, ["round", "verify", "corrected", "round", "verify", "extended"]]);
    expect(r.all).toContain("STOPPED BY THE TEST HOOK after `extended`");
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "correct.1", "verify.2", "coach.2"]); // the asking again is not launched
    expect(statusJson(b).loop).toMatchObject({ state: "in-progress", round: 2, again: 1, limit: 5000, request: "coach.2.2" });
    const shown = cmd(["flow", "status", ...withRun(b, [])]).out;
    expect(shown).toContain("`coach.2` was ended by its limit of tokens in flight and is asked again (1 time so far): the next asking is `coach.2.2`, bounded at 5000 tokens");
    expect(shown).not.toContain("coach-failed");
    const again = cmd(["flow", "resume", ...withRun(b, [])], claudeEnv(b));
    expect(again.all).toContain("the limit of tokens in flight of this job: 5000 (asked again: `coach.2` was ended by its limit)");
    expect(again.all).toContain("is BLOCKED (verify-failed-thrice)");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "extended", "coach", "corrected", "round", "verify"]);
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "correct.1", "verify.2", "coach.2", "coach.2.2", "correct.2", "verify.3"]);
  });

  test("`flow limits` measures a coach BY THE REASON it was asked, and a job its limit ended counts for TWICE what it reported; a record that keeps no reason reads as a coach of a review below the bar", 60_000, () => {
    const s = source();
    const dir = coachLedger(s, [{ why: "below-the-bar", tokens: 600 }, { why: "verify-failed", tokens: 600 }, { why: "verify-failed", tokens: 1400, stopped: true }, { tokens: 900 }]);
    const r = cmd(["flow", "limits", "--ledger-dir", dir]);
    expect(r.out).toContain("  coach: 2 job(s); the most used 900 token(s); the longest took 0.5 minute(s) among the 2 job(s) whose start is in the ledger; the limit 2000 token(s)\n");
    expect(r.out).toContain("  coach (asked for verify-failed): 2 job(s); the most used 2800 token(s) (1 of them was stopped at its limit of tokens in flight: it counts for twice what it reported); the longest took 0.5 minute(s) among the 2 job(s) whose start is in the ledger; the limit 5000 token(s)\n");
    const json = JSON.parse(cmd(["flow", "limits", "--ledger-dir", dir, "--json"]).out);
    expect(json.stages).toEqual([
      { stage: "coach", why: "below-the-bar", jobs: 2, stopped: 0, most: 900, timed: 2, minutes: 0.5, limit: 2000 },
      { stage: "coach", why: "verify-failed", jobs: 2, stopped: 1, most: 2800, timed: 2, minutes: 0.5, limit: 5000 },
    ]);
  });
});

// A journal the engine BEFORE this piece left: no `extended` was written, the loop was ended on the coach its limit stopped.
describe("adw flow, graded: a run the engine before #739 blocked on a coach its limit ended is resumed by a plain `flow resume`", () => {
  test("BLOCKED `coach-failed` on a coach that its limit of tokens ended, with no `extended` in the journal: the fold reads the loop at that coach, a plain resume (no `--retry`, no hand change of the worktree) asks it again under its own id, and no reopening is spent", 180_000, () => {
    const s = source();
    const ledger = coachLedger(s, [{ why: "verify-failed", tokens: 600 }]);
    queueOf(s);
    // the hook stops between the settlement of the coach and its event: what the engine before wrote there is the END of the loop
    const { box: b, r } = startClaude(s, failingBugfix(ledger), { ADW_TEST_STOP_BEFORE: "extended" });
    expect(r.all).toContain("STOPPED BY THE TEST HOOK before `extended`");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify"]);
    // the end the engine before wrote: `agents/d60f71f3/runs/b30cd8e3/loop.jsonl` of #499, seq 16, as it stands (here round 2)
    const journalFile = join(runDir(b), "loop.jsonl");
    const last = JSON.parse(lines(journalFile).at(-1)!) as Record<string, unknown>;
    writeFileSync(journalFile, text(journalFile) + JSON.stringify({ ...last, seq: (last.seq as number) + 1, kind: "over", request: "", candidate: "", state: "blocked", rule: "coach-failed", why: "the request `coach.2` ended with exit code 125" }) + "\n");
    const shown = cmd(["flow", "status", ...withRun(b, [])]).out;
    expect([shown.includes("BLOCKED (coach-failed)"), shown.includes("next: the plan of the coach"), shown.includes("--retry` opens one round more")]).toEqual([false, true, false]);
    const again = cmd(["flow", "resume", ...withRun(b, [])], claudeEnv(b));
    expect(again.all).toContain("the request `coach.2` was ended by its limit of tokens in flight (exit code 125; it reported 1400 tokens, a lower bound): it is asked again as `coach.2.2`, bounded at 5000 tokens (three times what it reported)");
    expect(again.all).toContain("is BLOCKED (verify-failed-thrice)");
    // the end the engine before wrote stays in the journal (nothing is rewritten): it is read as no end
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "corrected", "round", "verify", "over", "extended", "coach", "corrected", "round", "verify"]);
    expect(loopOf(b)).toMatchObject({ state: "blocked", rule: "verify-failed-thrice", reopened: 0, again: 0 });
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "correct.1", "verify.2", "coach.2", "coach.2.2", "correct.2", "verify.3"]);
  });
});

// -- ONE CORRECTION AFTER THE FINAL CHECKS (#797; 2026-12-21) ----------------------------------------------------------------
//
// The third run of #499 (b30cd8e3) reached a review at 9 and FAILED its final checks on one real name (a public defun
// not exported by its module) and one of chance; the engine ended the run for good (`final-checks-failed`: "the final
// checks do not run twice in one run"). Decided by the lead under the window of the user (ADW056-ORDER.md, question 10,
// 2026-12-21 at 10:56; the recommended option of the tab): a run whose final checks fail on a failure that main has NOT
// is not over. `flow resume … --retry` opens ONE correction more in place — told those failures by name, the first thing
// in its prompt — then the build, the check, the review and the final checks of the next round, under the ids of that
// round; bounded by the three reopenings. The fold: Test.ADW.Loop, on the journal of that run as the engine left it.

const NEW_1 = "test/unit/new.test.ts > fresh";
const NEW_2 = "test/unit/another.test.ts > newer";
/** The first thing in the prompt of a correction after the final checks: the failures that main has not. */
const LEAD = "## The failures that main has NOT: this correction makes them pass\n\n";
/** What stands before the prompt of the step itself (`# <recipe>: …`): the lead. */
const leadOf = (prompt: string): string => prompt.slice(0, Math.max(0, prompt.indexOf("\n\n# ")));

/** A stand-in for the FINAL CHECKS of an operator: its call number `k` names the tests of `calls[k - 1]` as failing, as a
 *  test run prints them, and exits with 1; a call whose entry is empty (the last entry repeats) ends well. Its calls are
 *  counted in a file beside it. */
function finalStandIn(b: Pick<Box, "folder">, calls: string[][]): string {
  const file = join(b.folder, `final-${calls.length}.ts`);
  writeFileSync(
    file,
    [
      'import { existsSync, readFileSync, writeFileSync } from "node:fs";',
      'import { dirname, join } from "node:path";',
      'import { fileURLToPath } from "node:url";',
      `const calls: string[][] = ${JSON.stringify(calls)};`,
      `const count = join(dirname(fileURLToPath(import.meta.url)), "final-calls-${calls.length}.txt");`,
      "const n = (existsSync(count) ? Number(readFileSync(count, 'utf8')) : 0) + 1;",
      "writeFileSync(count, String(n));",
      'console.log("bun test v1.4.5");',
      "const names = calls[Math.min(n, calls.length) - 1] ?? [];",
      "for (const name of names) console.log(`(fail) ${name} [3ms]`);",
      "console.log(names.length === 0 ? ` ${n} pass` : ` ${names.length} fail`);",
      'console.log("FINAL-MARK: the end of what the final checks printed");',
      "process.exit(names.length === 0 ? 0 : 1);",
      "",
    ].join("\n"),
  );
  return file;
}

/** A flow whose final checks are the stand-in given: the graded flow of these tests with that one check replaced. */
const gradedOnFinal = (final: string, more: string[] = []): string[] => [...swapped(GRADED, GRADED.indexOf("--check-final") + 1, 1, `bun ${final}`), ...more];
const beside = (b: Box): Run => cmd(started(b, ["--id", b.ws, "--recipe", "patch", "--input", "x", "--check-verify", "true", "--calls", "12", "--time-ms", "3600000"]), gradedEnv(b), ["dddddddd"]);
const WAY = "`flow resume --id 0f0e0d0c --run aaaaaaaa --retry` opens ONE correction more in place";

describe("adw flow, graded: one correction after final checks that fail on a failure that main has not (#797; 2026-12-21)", () => {
  test("`flow resume --retry` on a loop that FAILED its final checks opens ONE correction more in place, told the failures by name, the first thing in its prompt; the next round checks, reviews and finally checks the corrected candidate under its own ids: VERIFIED, and nothing that settled is made again", 180_000, () => {
    const s = source();
    const final = finalStandIn(s, [[NEW_1, NEW_2], []]); // the final checks fail once, naming two tests, and end well after
    script(s, { build: [versions[0], "version two, mended by the correction\n"], verdict: [V(9, "minor"), V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOnFinal(final));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is FAILED (final-checks-failed)")]);
    expect(loopOf(b)).toMatchObject({ state: "failed", rule: "final-checks-failed", round: 1, reopened: 0, scores: [9] });
    expect(r.all).toContain(WAY); // the report of the failed loop names its way
    const [before, askedBefore] = [reserved(b).length, asked(b).length];
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(again.out).toContain("--retry: the loop is opened again in place (reopened 1 of 3): one correction more, told the failures that main has not");
    const j = journal(b);
    expect(j.map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final", "reopened", "corrected", "round", "verify", "verdict", "final"]);
    // the reopening is written after the round that failed; the correction is the FIRST request of the next round; that round's final check is its own
    // the reopening is written after the round that failed; the correction is the FIRST request of the next round — under an id that says
    // what it follows (#882: `correct.<round>.after-final`; before this piece it was `correct.<round>`, the id that round's own correction
    // needs when its check fails); that round's final check is its own
    expect([j[4]!.round, j[5]!.round, j[5]!.request, j[6]!.round, j[9]!.round, j[9]!.request, j[9]!.exitCode]).toEqual([1, 2, "correct.2.after-final", 2, 2, "final.2", 0]);
    expect(j[6]!.candidate === j[0]!.candidate).toBe(false);
    expect(j[9]!.candidate).toBe(j[6]!.candidate);
    expect(reserved(b).slice(before)).toEqual(["correct.2.after-final", "verify.2", "review.2", "final.2"]);
    expect(roles(b).slice(askedBefore)).toEqual(["build", "verdict"]); // one correction and one review more: no second fix, no coach
    expect(text(join(b.wt, "made-by-the-model.txt"))).toBe("version two, mended by the correction\n");
    expect(loopOf(b)).toMatchObject({ state: "verified", rule: "verified", round: 2, reopened: 1, scores: [9, 9], next: "nothing: the loop is over" });
    // What the correction was told. FIRST the failures, by name (no baseline was given: none is allowed by name).
    const prompt = String(asked(b)[askedBefore]!.stdin);
    expect(leadOf(prompt)).toBe(LEAD + `- ${NEW_2}\n- ${NEW_1}\n\n(No baseline of main was given to this run: no failure is allowed by name.)`);
    // Then what the final checks printed, as a check of a round is told (whole here: it is short) …
    expect(prompt).toContain("## What this correction answers\n\n## The checks of round 1, as they ended\n");
    expect(prompt).toContain(`### \`final.1\` — \`bun ${final}\` — exit code 1\n`);
    expect(prompt).toContain("(fail) test/unit/new.test.ts > fresh [3ms]");
    expect(prompt).toContain("FINAL-MARK: the end of what the final checks printed");
    expect(prompt).toContain("What it printed (5 line(s), the whole of it):");
    // … and the verdict of the review that accepted the candidate.
    expect(prompt).toContain("## The verdict of the review that accepted the candidate of round 1\n\nscore 9\nMET C1: the file says so\n");
    expect(prompt).toContain("finding F1 (minor, C1, made-by-the-model.txt:1): what is wrong — evidence: line 1 reads so");
    expect(prompt).not.toContain("`final.2`"); // the round before is told; nothing of the round to come is there yet
    canonical(committed(b));
    committedIsPublic(b);
  });

  test("#882: a second correction in the round that a correction after failed final checks OPENED is launched under an id of its own: the two corrections are never one request, and the loop goes on instead of reading the old receipt", 240_000, () => {
    const s = source();
    // The final checks of round 1 fail; the reopening opens round 2 with a correction; the CHECK of round 2 fails too.
    // The check of a round: its SECOND call (the check of round 2) fails on one name; the first (round 1) and the third (round 3) pass.
    const verify = join(s.folder, "verify-fails-once.ts");
    writeFileSync(verify, 'import { existsSync, readFileSync, writeFileSync } from "node:fs";\nconst c = import.meta.dir + "/verify-calls.txt";\nconst n = (existsSync(c) ? Number(readFileSync(c, "utf8")) : 0) + 1;\nwriteFileSync(c, String(n));\nif (n === 2) { console.log("(fail) test/unit/new.test.ts > fresh [3ms]"); console.log(" 1 fail"); process.exit(1); }\nconsole.log(" 1 pass");\n');
    const final = finalStandIn(s, [[NEW_1], []]);
    // The stand-in's answers are taken in order by role. build: the fix, then each correction — the one after the final checks writes the
    // second text, the one the failed check of round 2 asks for writes the third. verdict: one review by round that has one (1 and 3: round 2
    // has none, its check failed). No coach is asked: a FIRST failure of a check gets one correction with no coach.
    script(s, { build: [versions[0], "version two, after the final checks\n", "version three, the second correction\n"], verdict: [V(9, "minor"), V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOnFinal(final, ["--check-verify", `bun ${verify}`]));
    expect(r.all).toContain("is FAILED (final-checks-failed)");
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    // Before the piece the correction round 2 needed was `correct.2`: an id the ledger held as settled, read as `corrected` seconds after
    // the check, never launched; the next round opened on the same candidate and the loop was BLOCKED `candidate-unchanged` (the pilot run
    // 698e9b04: seq 23 and seq 27 of its journal, both `correct.5`).
    expect(again.all).not.toContain("candidate-unchanged");
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    const j = journal(b);
    expect(j.map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final", "reopened", "corrected", "round", "verify", "corrected", "round", "verify", "verdict", "final"]);
    // The correction that opens round 2 follows the failed final checks: its id says so. The correction round 2 needs follows its failed
    // check: `correct.2`. Two corrections in one round, two ids.
    expect([j[5]!.round, j[5]!.request, j[8]!.round, j[8]!.request]).toEqual([2, "correct.2.after-final", 2, "correct.2"]);
    // Both were LAUNCHED, each a run of its own: three builds of the model in all — the fix and TWO corrections. Before the piece there were
    // two: the second correction was never launched, its id read as settled.
    expect(reserved(b).filter((x) => x.startsWith("correct."))).toEqual(["correct.2.after-final", "correct.2"]);
    expect(asked(b).filter((x) => x.role === "build").length).toBe(3);
    expect(text(join(b.wt, "made-by-the-model.txt"))).toBe("version three, the second correction\n");
    // Rounds 1 and 3 are reviewed (9 each); round 2 is not: its check failed, and a correction followed.
    expect(loopOf(b)).toMatchObject({ state: "verified", rule: "verified", round: 3, reopened: 1, scores: [9, 9] });
    canonical(committed(b));
  });

  test("with a baseline of main the correction is told the failures that main has NOT, alone: those the baseline has are named as allowed, under the first lines", 180_000, () => {
    const s = source();
    const old = ["test/unit/old.test.ts > already on main", "test/unit/older.test.ts > also on main"];
    const final = finalStandIn(s, [[...old, NEW_1], []]);
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0], "version two, mended by the correction\n"], verdict: [V(9, ""), V(9, "")] });
    const { box: b, r } = startWith(s, gradedOnFinal(final, ["--baseline", baseline]));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is FAILED (final-checks-failed)")]);
    // the comparison of the final checks is kept in the record of the run, as that of a check of the round
    expect(JSON.parse(text(join(runDir(b), "baseline-final.1.json")))).toMatchObject({ request: "final.1", exitCode: 1, baseline: 3, new: [NEW_1], allowedByName: false });
    expect(JSON.parse(text(join(runDir(b), "baseline-final.1.json"))).failures).toEqual([...old, NEW_1].sort());
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    const prompt = String(asked(b).filter((x) => x.role === "build")[1]!.stdin);
    expect(leadOf(prompt)).toBe(LEAD + `- ${NEW_1}\n\n(2 other failures are in the baseline of main: allowed by name, not this correction's to mend.)`);
    expect(prompt).toContain("## The verdict of the review that accepted the candidate of round 1\n\nscore 9\n");
  });

  test("a correction after the final checks that changed NOTHING enters no round: the loop is BLOCKED (`candidate-unchanged`), the reopening is spent, and `--retry` on that candidate is refused (Q-6) and spends no more", 180_000, () => {
    const s = source();
    const final = finalStandIn(s, [[NEW_1], []]);
    script(s, { build: [versions[0], versions[0]], verdict: [V(9, "minor"), V(9, "minor")] }); // the correction writes what the fix wrote
    const { box: b, r } = startWith(s, gradedOnFinal(final));
    expect(r.all).toContain("is FAILED (final-checks-failed)");
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([1, expect.stringContaining("is BLOCKED (candidate-unchanged)")]);
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final", "reopened", "corrected", "round"]);
    expect(loopOf(b)).toMatchObject({ state: "blocked", rule: "candidate-unchanged", round: 2, reopened: 1 });
    const before = reserved(b).length;
    const refused = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("is NOT opened: the candidate in the worktree is the candidate of round 2, and nothing changed since the round before")]);
    expect([reserved(b).length, loopOf(b).reopened, journal(b).filter((e) => e.kind === "reopened").length]).toEqual([before, 1, 1]);
  });

  test("at most THREE corrections after final checks that fail: the fourth `--retry` is refused and names `--fresh`; so do the report of a resume, the status and the refusal of a new run beside the run", 300_000, () => {
    const s = source();
    const final = finalStandIn(s, [[NEW_1], [NEW_1], [NEW_1], [NEW_1], []]); // four times red, however it is corrected
    script(s, { build: [versions[0], "mended one\n", "mended two\n", "mended three\n"], verdict: [V(9, "minor"), V(9, "minor"), V(9, "minor"), V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOnFinal(final));
    expect(r.all).toContain("is FAILED (final-checks-failed)");
    for (const n of [1, 2, 3]) {
      const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
      expect([again.code, again.out, again.all]).toEqual([1, expect.stringContaining(`(reopened ${n} of 3): one correction more`), expect.stringContaining("is FAILED (final-checks-failed)")]);
    }
    expect(loopOf(b)).toMatchObject({ state: "failed", rule: "final-checks-failed", round: 4, reopened: 3, scores: [9, 9, 9, 9] });
    // Each reopening opens its round with the correction that follows the failed final checks: `correct.<round>.after-final` (#882).
    expect(reserved(b).filter((x) => x.startsWith("final.") || x.startsWith("correct."))).toEqual(["final.1", "correct.2.after-final", "final.2", "correct.3.after-final", "final.3", "correct.4.after-final", "final.4"]);
    const fourth = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([fourth.code, fourth.err]).toEqual([2, expect.stringContaining("The loop was opened again three times in this run: it is not opened again")]);
    expect(waysNamed(fourth.err)).toEqual(["--fresh"]);
    const plain = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([plain.code, plain.all, waysNamed(plain.all)]).toEqual([1, expect.stringContaining("the loop is over, FAILED (final-checks-failed)"), ["--fresh"]]);
    const status = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect([status.code, waysOf(status.out), status.out.match(/its way:/g)?.length]).toEqual([0, ["--fresh"], 1]);
    expect(statusJson(b).loop).toMatchObject({ state: "failed", rule: "final-checks-failed", reopened: 3 });
    const refused = beside(b);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("run aaaaaaaa of the workspace 0f0e0d0c is BLOCKED (final-checks-failed)")]);
    expect([waysOf(refused.err), readdirSync(join(s.agents, b.ws, "runs"))]).toEqual([["--fresh"], ["aaaaaaaa"]]);
  });

  test("a loop that FAILED its final checks names its way in every text that names the ways of a run: the report of a resume, the status (its text and its JSON) and the refusal of a new run beside it, which needs --fresh", 180_000, () => {
    const s = source();
    const final = finalStandIn(s, [[NEW_1], []]);
    script(s, { build: [versions[0]], verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOnFinal(final));
    expect(r.all).toContain("is FAILED (final-checks-failed)");
    const report = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([report.code, waysNamed(report.all)]).toEqual([1, ["--retry", "--fresh"]]);
    expect(report.all).toContain("To go on IN THIS RUN: " + WAY);
    const status = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect(status.out).toMatch(/the loop: [^\n]*\n(?:[^\n]*\n)*?  its way: `flow resume --id 0f0e0d0c --run aaaaaaaa --retry` opens ONE correction more in place/);
    expect([waysOf(status.out), status.out.match(/its way:/g)?.length]).toEqual([["--retry", "--fresh"], 1]); // the loop is said once: never as a step under its line
    expect([statusJson(b).rule, waysOf(String(statusJson(b).way))]).toEqual(["final-checks-failed", ["--retry", "--fresh"]]);
    const refused = beside(b);
    expect([refused.code, refused.err]).toEqual([2, expect.stringContaining("run aaaaaaaa of the workspace 0f0e0d0c is BLOCKED (final-checks-failed): its research, its candidate and what passed are kept there")]);
    expect([waysOf(refused.err), readdirSync(join(s.agents, b.ws, "runs"))]).toEqual([["--retry", "--fresh"], ["aaaaaaaa"]]);
  });
});

// -- A failure that main has not is measured ALONE before it is called new (the word of the user of 2026-12-22 on
// question 11) --------------------------------------------------------------------------
//
// Two final checks of one run on 2026-12-21 each ended on rows that fail only in a whole run under load: three names
// that no baseline of the run held, each green alone. The rule of scripts/main-baseline.ts alone, as the engine keeps
// it: a name the baseline of main has not is run ALONE in the worktree of the run, by the command of the operator
// (`--check-alone`, with `{file}`, `{name}` and `{pattern}` in it), before the check is judged. A name green alone is
// a row of CHANCE: allowed, and named apart. `--retry` on a loop that FAILED its final checks re-judges FIRST. The
// fold: Test.ADW.Loop, on the journal of run 2 of #499 as its engine left it at 19:01.

/** Names as a suite prints them: the file of a row, its suite, the row. */
const CHANCE_1 = "test/unit/chance.test.ts > flaky under load";
const CHANCE_2 = "test/unit/other.test.ts > tab-g$-cut (a tab)"; // characters of a regular expression: the pattern escapes them
const RED_1 = "test/unit/real.test.ts > broken by the change";
const NOFILE_1 = "test/unit/nowhere.test.ts > the log names no file for it";
const OLD_2 = "test/unit/old.test.ts > already on main";

/** The id of a run alone SINCE #881 (2026-12-24): `alone.<check>.` and twelve hexadecimal signs, the id Git gives to what the run is
 *  (the row, its pattern, the command as it is run, the pass and the tree). Before, a number of a pass: `alone.final.1.1`. A row that
 *  pinned those numbers now matches the SHAPE and keeps the order — which is what it pinned. */
const ANY_ALONE = /^alone\.final\.1\.[0-9a-f]{12}$/;
/** The matcher of a list of reserved ids, where every run alone is any id of that shape, in its place. */
const withAlone = (ids: string[]) => ids.map((id) => (/^alone\.final\.1\.\d+$/.test(id) ? expect.stringMatching(ANY_ALONE) : id));
/** Every id of runs alone among those reserved, in their order. */
const aloneIds = (b: Box, from = 0): string[] => reserved(b).slice(from).filter((x) => x.startsWith("alone."));

/** A stand-in for the FINAL CHECKS of an operator AND for the command of a row alone, as `bun test` answers:
 *  `bun <it> <plan.json> <k>` is the suite: call `k` names the rows of `calls[k - 1]` as failing — the file of a row
 *  alone on its line, then its `(fail)` line, as the runner prints them — and exits 1 (a call past the last ends well);
 *  `bun <it> <plan.json> --alone <file> <pattern>` is one row alone: a pattern with ` > ` names no row (an error, exit 1),
 *  one with `.*` names its row — `(pass)` and exit 0 for a row of `chance`, `(fail)` and exit 1 for one of `red`. A row of
 *  `noFile` has no line of a file in the suite. Its calls are counted in a file beside it. */
function aloneStandIn(b: Pick<Box, "folder">, plan: { chance?: string[]; red?: string[]; noFile?: string[]; calls: string[][] }): { suite: string; alone: string } {
  const n = plan.calls.length;
  const planFile = join(b.folder, `plan-${n}.json`);
  writeFileSync(planFile, JSON.stringify(plan));
  const file = join(b.folder, `suite-${n}.ts`);
  writeFileSync(
    file,
    [
      'import { existsSync, readFileSync, writeFileSync } from "node:fs";',
      'import { dirname, join } from "node:path";',
      'import { fileURLToPath } from "node:url";',
      `const calls: string[][] = ${JSON.stringify(plan.calls)};`,
      "const plan = JSON.parse(readFileSync(process.argv[2], 'utf8'));",
      "const noFile = plan.noFile ?? [];",
      'const fileOf = (name: string): string => name.slice(0, name.indexOf(" > ")) + ":";',
      'if (process.argv[3] === "--alone") {',
      "  const [, , , , file, pattern] = process.argv;",
      "  // The engine escapes every character of a regular expression in the pattern: the escape is undone to find the row.",
      "  const plain = pattern.replace(/\\\\(.)/g, '$1');",
      "  // As the runner: a pattern with ` > ` names no row, and the separator made wide names the row.",
      "  const name = plain.includes(' > ') ? undefined : [...(plan.chance ?? []), ...(plan.red ?? [])].find((x) => plain === x.split(' > ').join('.*'));",
      '  console.log("bun test v1.4.5");',
      "  if (name === undefined) {",
      '    console.log(`error: regex "${pattern}" matched 0 tests. Searched 1 file (skipping 9 tests)`);',
      "    process.exit(1);",
      "  }",
      '  const green = (plan.chance ?? []).includes(name);',
      "  console.log(`${file}:`);",
      '  console.log(`(${green ? "pass" : "fail"}) ${name} [${green ? 1 : 3}ms]`);',
      "  console.log(` ${green ? 1 : 0} pass`);",
      "  console.log(` ${green ? 0 : 1} fail`);",
      '  console.log("Ran 1 test across 1 file. [2.00ms]");',
      "  process.exit(green ? 0 : 1);",
      "}",
      `const count = join(dirname(fileURLToPath(import.meta.url)), "suite-calls-${n}.txt");`,
      "const k = (existsSync(count) ? Number(readFileSync(count, 'utf8')) : 0) + 1;",
      "writeFileSync(count, String(k));",
      'console.log("bun test v1.4.5");',
      "const names = calls[Math.min(k, calls.length) - 1] ?? [];",
      "for (const name of names) {",
      "  if (!noFile.includes(name)) console.log(fileOf(name));",
      '  console.log(`(fail) ${name} [3ms]`);',
      "}",
      "console.log(` ${names.length === 0 ? 9019 : 9019 - names.length} pass`);",
      "console.log(` ${names.length} fail`);",
      'console.log("Ran 9019 tests across 458 files. [1370.39s]");',
      "process.exit(names.length === 0 ? 0 : 1);",
      "",
    ].join("\n"),
  );
  return { suite: `bun ${file} ${planFile}`, alone: `bun ${file} ${planFile} --alone {file} {pattern}` };
}
/** The graded flow of these tests with its final checks (and, when `alone` is given, its command for a row alone) replaced. */
const gradedOnAlone = (s: { suite: string; alone: string }, withAlone: boolean, more: string[] = []): string[] =>
  [...swapped(GRADED, GRADED.indexOf("--check-final") + 1, 1, s.suite), ...(withAlone ? ["--check-alone", s.alone] : []), ...more];
const recordOf = (b: Box, name: string): Record<string, any> => JSON.parse(text(join(runDir(b), name)));

describe("adw flow, graded: a failure that main has not is measured ALONE before it is called new (the word of the user of 2026-12-22 on question 11, #829)", () => {
  test("--check-alone is the command of a row alone: the preview names it; a command without {pattern} is refused before anything is made, and so is one given to a recipe that has no loop", () => {
    const s = source();
    const preview = cmd(["flow", "preview", "--graded", "--recipe", "patch", "--input", "x", "--criterion", "C1: x", "--check-verify", "true", "--check-final", "true", "--check-alone", "bun row.ts {file} {pattern}"]);
    expect([preview.code, preview.out]).toEqual([0, expect.stringContaining("each failure that main has not is run alone by: `bun row.ts {file} {pattern}`")]);
    const noPattern = cmd(started(s, gradedOnAlone({ suite: "true", alone: "bun row.ts" }, true)), gradedEnv(s), ids("0f0e0d0c", "aaaaaaaa"));
    expect([noPattern.code, noPattern.all]).toEqual([2, expect.stringContaining("adw-flow: --check-alone is a command with {pattern} in it, the pattern that names the row: `--check-alone \"bun … {file} -t {pattern}\"`")]);
    expect([existsSync(s.agents), existsSync(`${s.src}.adw-aaaaaaaa`)]).toEqual([false, false]);
    const noLoop = cmd(["flow", "preview", "--graded", "--recipe", "planning", "--input", "x", "--criterion", "C1: one", "--check-final", "true", "--check-alone", "bun row.ts {file} {pattern}"]);
    // The build, the final checks and the proof the preview also gives are refused first (a recipe without a loop); a row
    // alone alone is refused by its own cause (Test.ADW.Flow, `againCases`: "has no check: --check-alone is refused there").
    expect([noLoop.code, noLoop.all]).toEqual([2, expect.stringContaining("the recipe `planning` has no loop: --check-build, --check-final and --check-prove are refused there (a build, the final checks and a proof run in a loop)")]);
  });

  test("final checks that fail on rows that pass ALONE end the loop VERIFIED at once: each name the baseline has not is run alone in the worktree of the run (two patterns for a name under a suite), the record names the rows of chance apart, and no correction is asked", 180_000, () => {
    const s = source();
    const standIn = aloneStandIn(s, { chance: [CHANCE_1, CHANCE_2], calls: [[OLD_2, CHANCE_1, CHANCE_2]] });
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0]], verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOnAlone(standIn, true, ["--baseline", baseline]));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(r.all).toContain("a row alone is run by: `bun " + join(s.folder, `suite-1.ts`) + " " + join(s.folder, "plan-1.json") + " --alone {file} {pattern}`");
    expect(r.all).toContain("verified: 3 failures: 1 in the baseline of main, 2 green alone (rows of chance): the receipt says exit code 1");
    expect(r.all).not.toContain("BLOCKED");
    // the journal: the final checks ended well for the loop, and no correction was asked
    const j = journal(b);
    expect(j.map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final"]);
    expect([j[3]!.exitCode, j[3]!.why]).toEqual([0, "3 failures: 1 in the baseline of main, 2 green alone (rows of chance): the receipt says exit code 1"]);
    expect(roles(b)).toEqual(["build", "verdict"]); // the fix and its review: no correction
    // each name was run alone under the id of the check it comes from: the name as printed named no row, its separator made wide named one
    expect(reserved(b)).toEqual(withAlone(["patch.1", "verify.1", "review.1", "final.1", "alone.final.1.1", "alone.final.1.2", "alone.final.1.3", "alone.final.1.4"]));
    expect(text(join(b.agents, b.ws, "runs", b.run, "p2-task", "receipts", `${aloneIds(b)[1]}.log`))).toContain(`(pass) ${CHANCE_1} [1ms]`);
    expect(JSON.parse(text(join(b.agents, b.ws, "runs", b.run, "p2-task", "receipts", `${aloneIds(b)[3]}.json`))).exitCode).toBe(0);
    // the record of the comparison names the rows of chance apart from what main has not
    expect(recordOf(b, "baseline-final.1.json")).toMatchObject({ request: "final.1", exitCode: 1, new: [], chance: [CHANCE_1, CHANCE_2], allowedByName: true });
    expect(recordOf(b, "baseline-final.1.json").failures).toEqual([CHANCE_1, CHANCE_2, OLD_2].sort());
    expect(recordOf(b, "alone-final.1.json")).toMatchObject({ request: "final.1", chance: [CHANCE_1, CHANCE_2], runs: [
      { name: CHANCE_1, file: "test/unit/chance.test.ts", request: aloneIds(b)[0], exitCode: 1, ran: 0, outcome: "not-made" },
      { name: CHANCE_1, file: "test/unit/chance.test.ts", request: aloneIds(b)[1], exitCode: 0, ran: 1, outcome: "green" },
      { name: CHANCE_2, file: "test/unit/other.test.ts", request: aloneIds(b)[2], exitCode: 1, ran: 0, outcome: "not-made" },
      { name: CHANCE_2, file: "test/unit/other.test.ts", request: aloneIds(b)[3], exitCode: 0, ran: 1, outcome: "green" },
    ] });
    // The record names each run by the id the ledger reserved for it, and each id is of the shape of a run alone (#881).
    expect(recordOf(b, "alone-final.1.json").runs.map((x: Record<string, any>) => x.request)).toEqual(aloneIds(b));
    for (const id of aloneIds(b)) expect(id).toMatch(ANY_ALONE);
    expect(new Set(aloneIds(b)).size).toBe(4);
    expect([loopOf(b).state, loopOf(b).rule]).toEqual(["verified", "verified"]);
    canonical(committed(b));
    committedIsPublic(b);
  });

  test("a name that ends in a bracket group keeps its end: its file is found and its row runs alone (the rows of #497 end in `cells [ ] and [l]`; on 2026-12-22 at 07:19 the engine cut that end at its second reading of the name, found no file, asked no row, and spent the last reopening of a run on a correction for two rows of chance)", 180_000, () => {
    const s = source();
    const bracketed = 'test/unit/edge.test.ts > zs on a tab: "zs" on a line of 27 characters — first column 2, cursor at column 2, cells [ ] and [l]';
    const standIn = aloneStandIn(s, { chance: [bracketed], calls: [[bracketed]] }); // the row alone, with no name in the baseline before it
    const baseline = join(s.folder, "baseline.txt");
    // … and the same name, with its end, in the file of the baseline: read as the whole name there too.
    const baselineWhole = join(s.folder, "baseline-whole.txt");
    writeFileSync(baseline, BASELINE);
    writeFileSync(baselineWhole, BASELINE.replace("test/unit/other.test.ts > never fails here", bracketed));
    script(s, { build: [versions[0], versions[0]], verdict: [V(9, "minor"), V(9, "minor")] }); // two runs in one box: the answers of the stand-in by run
    const { box: b, r } = startWith(s, gradedOnAlone(standIn, true, ["--baseline", baseline]));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(r.all).toContain("verified: 1 failures: 0 in the baseline of main, 1 green alone (rows of chance): the receipt says exit code 1");
    expect(reserved(b)).toEqual(withAlone(["patch.1", "verify.1", "review.1", "final.1", "alone.final.1.1", "alone.final.1.2"]));
    expect(text(join(b.agents, b.ws, "runs", b.run, "p2-task", "receipts", `${aloneIds(b)[1]}.log`))).toContain(`(pass) ${bracketed} [1ms]`);
    // the pattern as printed named no row, the one with its separator made wide named the row: its last run is its answer
    expect(recordOf(b, "alone-final.1.json")).toMatchObject({ chance: [bracketed], runs: [
      { name: bracketed, file: "test/unit/edge.test.ts", request: aloneIds(b)[0], ran: 0, outcome: "not-made" },
      { name: bracketed, file: "test/unit/edge.test.ts", request: aloneIds(b)[1], ran: 1, outcome: "green" },
    ] });
    // the same final checks, with the name in the file of the baseline: allowed by name, nothing runs alone
    const { box: c, r: r2 } = startWith(s, gradedOnAlone(standIn, true, ["--baseline", baselineWhole]), {}, "1a2b3c4d", "bbbbbbbb", ids("1a2b3c4d", "bbbbbbbb"));
    expect([r2.code, r2.all]).toEqual([0, expect.stringContaining("verified: 1 failures, all in the baseline of main: the receipt says exit code 1")]);
    expect(reserved(c)).toEqual(["patch.1", "verify.1", "review.1", "final.1"]);
  });

  test("a row of chance is not told to a correction: when one name stays red ALONE and another passes alone, the loop FAILS on the first alone, and the correction after the final checks is told that one, the row of chance named as allowed under it", 180_000, () => {
    const s = source();
    const standIn = aloneStandIn(s, { chance: [CHANCE_1], red: [RED_1], calls: [[OLD_2, CHANCE_1, RED_1], []] });
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0], "version two, mended by the correction\n"], verdict: [V(9, "minor"), V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOnAlone(standIn, true, ["--baseline", baseline]));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is FAILED (final-checks-failed)")]);
    expect(r.all).toContain("BLOCKED: a failure that main has not: " + RED_1);
    expect(recordOf(b, "baseline-final.1.json")).toMatchObject({ new: [RED_1], chance: [CHANCE_1], allowedByName: false });
    expect(reserved(b)).toEqual(withAlone(["patch.1", "verify.1", "review.1", "final.1", "alone.final.1.1", "alone.final.1.2", "alone.final.1.3", "alone.final.1.4"]));
    const before = asked(b).length;
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    // judged under this rule already: the resume does not re-judge, and writes no `rejudged`
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final", "reopened", "corrected", "round", "verify", "verdict", "final"]);
    const prompt = String(asked(b)[before]!.stdin);
    expect(leadOf(prompt)).toBe(LEAD + `- ${RED_1}\n\n(2 other failures are in the baseline of main (1) or green alone (1: a row of chance): allowed, not this correction's to mend.)`);
    expect(prompt).not.toContain(`- ${CHANCE_1}`);
  });

  test("#881: a run alone is known by WHAT IT RUNS: a pass of runs alone that a hold cut is resumed with another list, and no receipt of the pass before is read as the answer of a row it did not run", 240_000, () => {
    const s = source();
    // The final checks fail on two names main has not. The first pass: both GREEN alone (plan one). The allowance of calls
    // ends the pass before its record is written — as the pilot run 698e9b04 was held after 22 runs alone. The second pass (the
    // baseline of the run completed by the operator, the plan changed): the SAME two names are RED alone. The receipts of the
    // first pass answer nothing of the second.
    const first = { chance: [CHANCE_1, CHANCE_2], calls: [[CHANCE_1, CHANCE_2]] };
    const standIn = aloneStandIn(s, first);
    const planOne = join(s.folder, "plan-1.json");
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0]], verdict: [V(9, "minor")] });
    // SIX calls: the fix, its check, its review, the final checks, the first pattern of the first name (it names no row), and its second
    // pattern — the run that ANSWERS the first name. The seventh (the first pattern of the second name) is held: the pass is cut with one
    // answer standing under its number, as the pilot's was cut with twenty-two.
    const { box: b, r } = startWith(s, gradedOnAlone(standIn, true, ["--baseline", baseline, "--calls", "6"]));
    expect([r.code, r.all]).toEqual([6, expect.stringContaining("is HELD")]);
    expect(existsSync(join(b.agents, b.ws, "runs", b.run, "alone-final.1.json"))).toBe(false); // the record of a cut pass is written by no one
    const before = reserved(b).length;
    // The pass before the hold: what it launched, and the ids it launched it under (kept to be compared with the second pass).
    const heldIds = reserved(b).filter((x) => x.startsWith("alone."));
    expect(heldIds.length).toBe(2); // the pattern that named no row, then the run that answers the first name
    const answerOfFirst = heldIds[1]!;
    expect(text(join(b.agents, b.ws, "runs", b.run, "p2-task", "receipts", `${answerOfFirst}.log`))).toContain(`(pass) ${CHANCE_1}`);
    // The allowance is extended on record (the way of the lead, 2026-12-23 at 09:27: `task extend`); the plan of the stand-in changes.
    const extended = cmd(["task", "extend", ...withRun(b, ["--by", "coordinator", "--calls", "5", "--reason", "the runs alone need their calls"]), "--no-ledger"], FAKE_ENV);
    expect(extended.code).toBe(0);
    writeFileSync(planOne, JSON.stringify({ red: [CHANCE_1, CHANCE_2], calls: [[CHANCE_1, CHANCE_2]] }));
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    // THE CLAIM, first: two names red alone, that the pass before had found green — a failure that main has not. The engine before this
    // piece read the receipt of the cut pass and said "green" for the first: this is where it is red.
    expect([again.code, again.all]).toEqual([1, expect.stringContaining("BLOCKED: a failure that main has not: " + CHANCE_1)]);
    expect(again.all).not.toContain("green alone (rows of chance)");
    const record = recordOf(b, "alone-final.1.json");
    expect([record.chance, record.red.map((name: string) => name)]).toEqual([[], [CHANCE_1, CHANCE_2]]);
    // The second pass is ANOTHER pass: four runs were reserved under it (the two patterns of each name), and none of its ids is an id
    // of the pass the hold cut — the row the first pass answered green was RUN AGAIN, under an id of its own, and found red.
    const secondIds = reserved(b).slice(before).filter((x) => x.startsWith("alone."));
    expect(secondIds.length).toBe(4);
    for (const id of secondIds) expect(heldIds).not.toContain(id);
    const answerOfFirstAgain = secondIds[1]!;
    expect(text(join(b.agents, b.ws, "runs", b.run, "p2-task", "receipts", `${answerOfFirstAgain}.log`))).toContain(`(fail) ${CHANCE_1}`);
    expect(text(join(b.agents, b.ws, "runs", b.run, "p2-task", "receipts", `${answerOfFirst}.log`))).toContain(`(pass) ${CHANCE_1}`); // the old receipt is untouched: it is simply not read
    // Then HOW a run is named: by what it is — `alone.<check>.` and twelve hexadecimal signs, never a number of a pass; two runs, two ids.
    for (const id of [...heldIds, ...secondIds]) expect(id).toMatch(/^alone\.final\.1\.[0-9a-f]{12}$/);
    expect(new Set([...heldIds, ...secondIds]).size).toBe(6);
    expect(recordOf(b, "baseline-final.1.json")).toMatchObject({ new: [CHANCE_1, CHANCE_2].sort(), chance: [], allowedByName: false });
  });

  test("#881, the other side (a GUARD, green on the engine before the piece too): a pass that a STOP cut — no hold between — is the SAME pass at the resume: what ran before is not run again, and its answer stands; the fix must not make every resume a new pass, for a run alone costs a call", 240_000, () => {
    const s = source();
    // The final checks fail on one name main has not; its two patterns are the answer (the first names no row). The command is stopped by
    // the hook after the final checks settle and before the runs alone — or in the middle of them is a hold only; so: the stop comes first,
    // the resume makes the whole pass, and the pass is counted by its reservations: four at most (two by name), never one more.
    const standIn = aloneStandIn(s, { chance: [CHANCE_1], calls: [[CHANCE_1]] });
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0]], verdict: [V(9, "minor")] });
    const { box: b, r } = startWith(s, gradedOnAlone(standIn, true, ["--baseline", baseline]), { ADW_TEST_STOP_AFTER: "final" });
    expect(r.all).toContain("STOPPED BY THE TEST HOOK");
    const [before, idsBefore] = [reserved(b).length, reserved(b).filter((x) => x.startsWith("alone."))];
    const again = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    // A run that ends within its flow is DONE (the wording of a run that ends in one command; `VERIFIED` is that of a reopening).
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("the final checks passed on it")]);
    // No hold since the pass opened: the number of the pass is the same. Nothing of the pass is made twice.
    const idsAfter = reserved(b).slice(before).filter((x) => x.startsWith("alone."));
    for (const id of idsAfter) expect(idsBefore).not.toContain(id);
    expect(idsBefore.length + idsAfter.length).toBe(2); // the pattern that named no row, the run that answers: once each
    expect(recordOf(b, "alone-final.1.json")).toMatchObject({ chance: [CHANCE_1], red: [] });
    expect(loopOf(b).loop ?? loopOf(b)).toMatchObject({ state: "verified", rule: "verified" });
  });

  test("`--retry` on a loop that FAILED its final checks RE-JUDGES FIRST when the resume gives --check-alone to a run started without it: each name main has not is run alone on the candidate the round pinned; every one green makes the loop VERIFIED (`rejudged`), with no correction, no model asked and no reopening spent; the command is kept with the run", 240_000, () => {
    const s = source();
    const standIn = aloneStandIn(s, { chance: [CHANCE_1, CHANCE_2], calls: [[OLD_2, CHANCE_1, CHANCE_2]] });
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0]], verdict: [V(9, "minor")] });
    // started as the engine before this piece judged it: the three names made the loop FAIL
    const { box: b, r } = startWith(s, gradedOnAlone(standIn, false, ["--baseline", baseline]));
    expect(r.all).toContain("is FAILED (final-checks-failed)");
    expect(recordOf(b, "baseline-final.1.json").new).toEqual([CHANCE_1, CHANCE_2]);
    expect(statusJson(b).loop).toMatchObject({ state: "failed", rule: "final-checks-failed", round: 1, reopened: 0 });
    const [reservedBefore, askedBefore] = [reserved(b).length, asked(b).length];
    // the same `--retry` with no command for a row alone is the way it was: one correction more (#797)
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry", "--check-alone", standIn.alone])], gradedEnv(b));
    expect([again.code, again.out]).toEqual([0, expect.stringContaining("is VERIFIED (rejudged): the final checks failed on failures that pass alone in the worktree of the run (rows of chance): the candidate was accepted and stands verified")]);
    expect(again.out).toContain("--retry: the failures that main has not are re-judged first: 2 name(s) run alone in the worktree of the run, 2 green (rows of chance), 0 red: the loop is VERIFIED; no correction is asked and no reopening is spent");
    const j = journal(b);
    expect(j.map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final", "rejudged"]);
    expect([j[4]!.round, j[4]!.request, j[4]!.exitCode, j[4]!.candidate]).toEqual([1, "final.1", 0, j[0]!.candidate]);
    expect(loopOf(b)).toMatchObject({ state: "verified", rule: "rejudged", round: 1, reopened: 0, scores: [9], next: "nothing: the loop is over" });
    expect(reserved(b).slice(reservedBefore)).toEqual(withAlone(["alone.final.1.1", "alone.final.1.2", "alone.final.1.3", "alone.final.1.4"]));
    expect(asked(b).length).toBe(askedBefore); // no model was asked
    expect(recordOf(b, "alone-final.1.json").chance).toEqual([CHANCE_1, CHANCE_2]);
    // the command the resume gave is kept with the run: a later resume needs it no more
    expect(JSON.parse(text(join(runDir(b), "alone.json"))).argv).toEqual(standIn.alone.split(" "));
    const status = cmd(["flow", "status", ...withRun(b, [])], gradedEnv(b));
    expect([status.code, status.out]).toEqual([0, expect.stringContaining("VERIFIED (rejudged): the final checks failed on failures that pass alone in the worktree of the run (rows of chance): the candidate was accepted and stands verified")]);
    const plain = cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b));
    expect([plain.code, reserved(b).slice(reservedBefore).length, journal(b).length]).toEqual([0, 4, 5]); // nothing runs again
    canonical(committed(b));
    committedIsPublic(b);
  });

  test("a re-judgement that finds a name RED alone, and one that cannot be run (its log names no file): the loop stays FAILED and the way of #797 follows, ONE correction more, told those two by name and nothing of the rows the baseline has", 240_000, () => {
    const s = source();
    // The name without a file is printed BEFORE any line of a file: the rule of the script gives it none.
    const standIn = aloneStandIn(s, { red: [RED_1], noFile: [NOFILE_1], calls: [[NOFILE_1, OLD_2, RED_1], []] });
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0], "version two, mended by the correction\n"], verdict: [V(9, "minor"), V(9, "minor")] });
    const { box: b } = startWith(s, gradedOnAlone(standIn, false, ["--baseline", baseline]));
    const before = asked(b).length;
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry", "--check-alone", standIn.alone])], gradedEnv(b));
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(again.out).toContain("re-judged first: 2 name(s) run alone in the worktree of the run, 0 green (rows of chance), 1 red, 1 not made: the loop stays FAILED; one correction more");
    const j = journal(b);
    expect(j.map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final", "rejudged", "reopened", "corrected", "round", "verify", "verdict", "final"]);
    expect([j[4]!.exitCode, j[4]!.findings, j[5]!.round]).toEqual([1, [NOFILE_1, RED_1], 1]);
    // the record: the name without a file was not run; the red one took two tries (the pattern as printed named no row), and its LAST run is its answer
    const rejudged = aloneIds(b); // the ids of the runs alone of the re-judgement (none other ran), as the ledger reserved them
    expect(recordOf(b, "alone-final.1.json").runs.map((x: Record<string, any>) => [x.name, x.file, x.request, x.outcome, x.why])).toEqual([
      [NOFILE_1, "", "", "not-made", "the log of the check names no file for it"],
      [RED_1, "test/unit/real.test.ts", rejudged[0], "not-made", "the pattern named no row"],
      [RED_1, "test/unit/real.test.ts", rejudged[1], "red", "red alone: the line of the row"],
    ]);
    expect(recordOf(b, "alone-final.1.json")).toMatchObject({ chance: [], red: [RED_1], notMade: [NOFILE_1] }); // a try is not an answer
    const prompt = String(asked(b)[before]!.stdin);
    expect(leadOf(prompt)).toBe(LEAD + `- ${NOFILE_1}\n- ${RED_1}\n\n(1 other failure is in the baseline of main: allowed by name, not this correction's to mend.)`);
    expect(loopOf(b)).toMatchObject({ state: "verified", rule: "verified", round: 2, reopened: 1 });
  });

  test("a re-judgement is made on the candidate the round pinned: a worktree changed by hand since is not re-judged, nothing runs alone, and the way is the correction of #797", 240_000, () => {
    const s = source();
    const standIn = aloneStandIn(s, { chance: [CHANCE_1], calls: [[OLD_2, CHANCE_1], []] });
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0], "version two, mended by the correction\n"], verdict: [V(9, "minor"), V(9, "minor")] });
    const { box: b } = startWith(s, gradedOnAlone(standIn, false, ["--baseline", baseline]));
    const before = reserved(b).length;
    writeFileSync(join(b.wt, "made-by-the-model.txt"), "version two, changed by hand\n");
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry", "--check-alone", standIn.alone])], gradedEnv(b));
    expect(again.out).toContain("--retry: the failures that main has not are NOT re-judged: the worktree changed since round 1 pinned ");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "verdict", "final", "reopened", "corrected", "round", "verify", "verdict", "final"]);
    expect(reserved(b).slice(before).some((x) => x.startsWith("alone."))).toBe(false);
    expect(loopOf(b)).toMatchObject({ state: "verified", rule: "verified", reopened: 1 });
  });

  test("at the cap of three reopenings a loop that FAILED its final checks is still VERIFIED by a re-judgement: no reopening is spent, and none was left", 420_000, () => {
    const s = source();
    const standIn = aloneStandIn(s, { chance: [CHANCE_1], calls: [[CHANCE_1], [CHANCE_1], [CHANCE_1], [CHANCE_1]] });
    const baseline = join(s.folder, "baseline.txt");
    writeFileSync(baseline, BASELINE);
    script(s, { build: [versions[0], "mended one\n", "mended two\n", "mended three\n"], verdict: [V(9, "minor"), V(9, "minor"), V(9, "minor"), V(9, "minor")] });
    const { box: b } = startWith(s, gradedOnAlone(standIn, false, ["--baseline", baseline]));
    for (const n of [1, 2, 3]) {
      const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
      expect(again.out).toContain(`(reopened ${n} of 3): one correction more`);
    }
    const capped = cmd(["flow", "resume", ...withRun(b, ["--retry"])], gradedEnv(b));
    expect(capped.err).toContain("The loop was opened again three times in this run: it is not opened again");
    expect(loopOf(b)).toMatchObject({ state: "failed", rule: "final-checks-failed", round: 4, reopened: 3 });
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry", "--check-alone", standIn.alone])], gradedEnv(b));
    expect([again.code, again.out]).toEqual([0, expect.stringContaining("is VERIFIED (rejudged)")]);
    expect(loopOf(b)).toMatchObject({ state: "verified", rule: "rejudged", round: 4, reopened: 3, scores: [9, 9, 9, 9] });
    expect(journal(b).slice(-2).map((e) => [e.kind, e.round, e.request])).toEqual([["final", 4, "final.4"], ["rejudged", 4, "final.4"]]);
  });
});

// -- The command the README gives for one issue on the engine carries the piece (#829; the word of the user of 2026-12-22 at
// about 13:37, "Fresh run today": the first thing asked was that the starter of the pilot gives --check-alone) -------------------------

describe("adw flow: the command the README gives for one issue on the engine carries --check-alone (#829)", () => {
  test("the block \"Run one issue on the engine\" gives --check-alone beside --baseline in its start, a command with {file} and {pattern} in it, and names it in its preview: without it a failure that the baseline lacks blocks as it did before #829", () => {
    const readme = text(join(ROOT, "adws", "engine", "README.md"));
    const at = readme.indexOf("## Run one issue on the engine");
    expect(at).toBeGreaterThan(0);
    const fence = readme.indexOf("```sh", at);
    const block = readme.slice(fence, readme.indexOf("```", fence + 5));
    const lines = block.split("\n");
    const startAt = lines.findIndex((l) => l.includes("flow start"));
    const start = lines.slice(startAt, lines.findIndex((l, i) => i > startAt && l.includes("flow status"))).join("\n");
    // The start: the baseline and the command of a row alone, with the two placeholders the engine replaces.
    expect(start).toContain("--baseline");
    const alone = [...block.matchAll(/--check-alone "([^"]+)"/g)].map((m) => m[1]!);
    expect([alone.length, new Set(alone).size]).toEqual([2, 1]); // one command, in the preview and in the start
    expect([alone[0]!.includes("{file}"), alone[0]!.includes("{pattern}")]).toEqual([true, true]);
    expect(start).toContain(`--check-alone "${alone[0]}"`);
    // The preview is given the same command, and names it: said by the engine itself on the words of the block.
    const previewAt = lines.findIndex((l) => l.includes("flow preview"));
    const previewLines = lines.slice(previewAt, lines.findIndex((l, i) => i > previewAt && l.startsWith("bun $B")));
    // The words of the preview, as a shell would read them: the lines joined, the placeholders of the block replaced.
    const preview = previewLines.join(" ");
    expect(preview).toContain(`--check-alone "${alone[0]}"`);
    const words = preview.replace(/ \\\s* /g, " ").replace(/^bun \$B flow preview\s+/, "").replace(/--input "[^"]*"/, '--input "x"').replace(/--criterion "[^"]*"/, '--criterion "C1: x"').replace(/<N>/g, "402").match(/"[^"]*"|\S+/g)!.map((w) => w.replace(/^"|"$/g, ""));
    const said = cmd(["flow", "preview", ...words]);
    expect([said.code, said.out]).toEqual([0, expect.stringContaining(`each failure that main has not is run alone by: \`${alone[0]}\``)]);
  });

  test("the block gives --deadline-ms too: the deadline of a job of a model is twenty minutes in the engine, a typed number — a fix of a piece of many files is ended at twenty with its work half made (#499, 2026-12-22); the block gives sixty (the user, 2026-12-23, \"Resume, longer limit\")", () => {
    const readme = text(join(ROOT, "adws", "engine", "README.md"));
    const at = readme.indexOf("## Run one issue on the engine");
    const fence = readme.indexOf("```sh", at);
    const block = readme.slice(fence, readme.indexOf("```", fence + 5));
    const lines = block.split("\n");
    const startAt = lines.findIndex((l) => l.includes("flow start"));
    const start = lines.slice(startAt, lines.findIndex((l, i) => i > startAt && l.includes("flow status"))).join("\n");
    const deadlines = [...block.matchAll(/--deadline-ms (\d+)/g)].map((m) => m[1]!);
    // One number in the preview and in the start: sixty minutes, the word of the user; and the words of the preview stand
    // with it (the engine takes the flag beside the others).
    expect([deadlines.length, new Set(deadlines).size, deadlines[0]]).toEqual([2, 1, "3600000"]);
    expect(start).toContain("--deadline-ms 3600000");
    const previewAt = lines.findIndex((l) => l.includes("flow preview"));
    const preview = lines.slice(previewAt, startAt).join(" ");
    expect(preview).toContain("--deadline-ms 3600000");
    const words = preview.replace(/ \\\s* /g, " ").replace(/^bun \$B flow preview\s+/, "").replace(/--input "[^"]*"/, '--input "x"').replace(/--criterion "[^"]*"/, '--criterion "C1: x"').replace(/<N>/g, "402").match(/"[^"]*"|\S+/g)!.map((w) => w.replace(/^"|"$/g, ""));
    const said = cmd(["flow", "preview", ...words]);
    expect(said.code).toBe(0);
  });
});

// -- -- the engine goes on by itself (SPEC-886): the three stops of the first real run through the door, #906, #910 and #911

describe("adw flow: the engine goes on by itself (SPEC-886)", () => {
  const PATCH = ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "true"];
  const BUGFIX = ["--recipe", "bugfix", "--input", "the count is one short", "--calls", "12", "--time-ms", "3600000", "--check-verify", "true"];
  const deadlineLine = (b: Box, more: string[] = []): string => cmd(["flow", "status", ...withRun(b, more)], FAKE_ENV).out.split("\n").find((l) => l.startsWith("the deadline of the jobs of this run")) ?? "";

  test("#910: the flags of a job are KEPT with the run: a resume typed without them gives every job the deadline of the start, and one typed wins; the reservation names the deadline and is it (C-1, C-2, C-21)", 300_000, () => {
    const s = source();
    const still = { FAKE_MODEL_FAIL: "1", FAKE_MODEL_EXIT: "3" }; // a class that stays: the run blocks at its first try
    // Two hours of time: a job given an hour reserves an hour until it settles, so three jobs of an hour want more than one.
    const TWO_HOURS = ["--time-ms", "7200000"];
    const { box: b, r } = startWith(s, [...PATCH, ...TWO_HOURS, "--deadline-ms", "3600000", "--max-tokens", "900000"], still);
    // (A flag of the scope, as `--route` is, is not kept with the jobs: only the twelve names of `keptJobFlags`.)
    expect(r.code).toBe(1);
    // The record of the run, version 2: the flags of a job the start was GIVEN, and no other.
    const flow = JSON.parse(text(join(runDir(b), "flow.json")));
    // The three the start was given, in their order: the quota deadline of the stand-in, the deadline, the limit. --route is the run's; --calls the task's.
    expect([flow.v, flow.job]).toEqual([2, [{ k: "--quota-deadline-ms", v: "5000" }, { k: "--deadline-ms", v: "3600000" }, { k: "--max-tokens", v: "900000" }]]);
    // The reservation names the deadline, and reserves it where no estimate is given.
    expect(reservationOf(b, "patch.1")).toMatchObject({ deadlineMs: 3600000, timeMs: 3600000 });
    expect(String(asked(b)[0]?.stdin)).toMatch(/This try ends at its deadline, 1 h after it began/);
    expect(deadlineLine(b)).toBe("the deadline of the jobs of this run: 1 h (kept at the start of the run)");
    expect(deadlineLine(b, ["--deadline-ms", "1200000"])).toBe("the deadline of the jobs of this run: 20 min (given on this command line)");
    expect(statusJson(b).jobDeadline).toBe("1 h (kept at the start of the run)");
    // A resume typed on `flow` with no flag of a job: the kept one reaches the job (before this piece: twenty minutes).
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect(again.code).toBe(0);
    expect(reservationOf(b, "patch.2")).toMatchObject({ deadlineMs: 3600000, timeMs: 3600000 });
    expect(reservationOf(b, "review.1")).toMatchObject({ deadlineMs: 3600000, timeMs: 3600000 });
    // The committed ledger says it too.
    // The committed record says what the reservation said: three jobs of a model, each its reservation and its settlement.
    const jobs = lines(committed(b)).filter((l) => l.includes('"kind":"delegate"'));
    expect([jobs.length, jobs.every((l) => l.includes('"deadline-ms":3600000'))]).toEqual([6, true]);
    canonical(committed(b));
    // A flag typed at the resume wins.
    const t = source();
    const { box: c } = startWith(t, [...PATCH, ...TWO_HOURS, "--deadline-ms", "3600000"], still);
    expect(cmd(["flow", "resume", ...withRun(c, ["--retry", "--deadline-ms", "900000"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: c.echo }).code).toBe(0);
    expect(deadlineLine(c)).toBe("the deadline of the jobs of this run: 1 h (kept at the start of the run)"); // the flag of the resume was for that resume alone
    expect(reservationOf(c, "patch.2")).toMatchObject({ deadlineMs: 900000, timeMs: 900000 });
    // A run started with no deadline: the default of the engine, said as that.
    const u = source();
    const { box: d, r: plain } = startWith(u, PATCH);
    expect(plain.code).toBe(0);
    expect(JSON.parse(text(join(runDir(d), "flow.json"))).job).toEqual([{ k: "--quota-deadline-ms", v: "5000" }]); // no deadline was given: none is kept
    expect(reservationOf(d, "patch.1")).toMatchObject({ deadlineMs: 1200000, timeMs: 1200000 });
    expect(deadlineLine(d)).toBe("the deadline of the jobs of this run: 20 min (the default of the engine: the run kept none, and none is given)");
  });

  test("a record of version 1 (a run started before) is read as it was: its jobs have what the command line gives, else the default (C-18)", 300_000, () => {
    const s = source();
    const { box: b } = startWith(s, [...PATCH, "--deadline-ms", "3600000"], { FAKE_MODEL_FAIL: "1", FAKE_MODEL_EXIT: "3" });
    const file = join(runDir(b), "flow.json");
    const flow = JSON.parse(text(file));
    writeFileSync(file, JSON.stringify({ ...flow, v: 1, job: undefined }, (_k, v) => (v === undefined ? undefined : v)).replace(',"job":[]', "") + "\n");
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry", "--deadline-ms", "900000"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect(again.code).toBe(0);
    expect(reservationOf(b, "patch.2")).toMatchObject({ deadlineMs: 900000 });
    expect(reservationOf(b, "review.1")).toMatchObject({ deadlineMs: 900000 }); // given again at this resume, for the jobs after
  });

  test("C-18, the second half: a run of version 1 resumed with NO flag keeps nothing: the default", 300_000, () => {
    const s = source();
    const { box: b } = startWith(s, [...PATCH, "--deadline-ms", "3600000"], { FAKE_MODEL_FAIL: "1", FAKE_MODEL_EXIT: "3" });
    const file = join(runDir(b), "flow.json");
    const flow = JSON.parse(text(file));
    delete flow.job;
    writeFileSync(file, JSON.stringify({ ...flow, v: 1 }) + "\n");
    expect(cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo }).code).toBe(0);
    expect(reservationOf(b, "patch.2")).toMatchObject({ deadlineMs: 1200000, timeMs: 1200000 });
    expect(reservationOf(b, "review.1")).toMatchObject({ deadlineMs: 1200000 });
  });

  test("#910: a job its DEADLINE ended is asked again BY THE ENGINE, told how the try before ended and how long this try is; the run is DONE with nobody at the keyboard (C-8)", 300_000, () => {
    const s = source();
    // The first try of each role sleeps a minute: its deadline of eight seconds ends it. The second answers.
    const { box: b, r } = startWith(s, [...PATCH, "--deadline-ms", "8000"], { FAKE_MODEL_SLEEP_FIRST_MS: "60000" });
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("is DONE: 3 of 3 steps")]);
    expect(r.out).toContain("the step `patch` is asked again BY THE ENGINE (attempt 2 of 3): `patch.1` the try before it was ended by its deadline");
    expect(readdirSync(ledgerOf(b)).map((f) => JSON.parse(text(join(ledgerOf(b), f)))).find((e) => e.kind === "settled" && e.request === "patch.1")?.exitCode).toBe(124);
    expect(reservationOf(b, "patch.2")).toMatchObject({ why: "asked-again-deadline", deadlineMs: 8000 });
    const told = String(asked(b)[1]?.stdin);
    expect(told.indexOf("## Why you are asked again")).toBeGreaterThan(-1);
    expect(told.indexOf("## Why you are asked again")).toBeLessThan(told.indexOf("# patch: make the change the request names")); // told FIRST
    expect(told).toContain("## Why you are asked again\n\nYour try before, `patch.1`, did not finish the step: its deadline ended it, ");
    expect(told).toContain("8 s after it began.\nWhat the provider said of it: the deadline ended the command.\nWhat it left in this checkout is under \"The try before\"");
    expect(told).toContain("GO ON from what is there. Do not begin again, and do not redo what is done.");
    expect(told).toContain("This try ends at its deadline, 8 s after it began");
    expect(told).toContain("## The try before");
    expect(told).toContain("`patch.1` was tried before this one and did not end well: its deadline ended it (exit code 124).");
    // The review slept at its first try too: it was asked again the same way. Two askings, and the run is DONE.
    expect(r.out.trimEnd().split("\n").at(-1)).toMatch(/^asked again by the engine in this run: 2: `patch\.2` \(the try before it was ended by its deadline; its job had a deadline of 8 s\); `review\.2` \(the try before it was ended by its deadline; its job had a deadline of 8 s\)$/);
    expect(statusJson(b).again).toEqual(["`patch.2` (the try before it was ended by its deadline; its job had a deadline of 8 s)", "`review.2` (the try before it was ended by its deadline; its job had a deadline of 8 s)"]);
    expect(cmd(["flow", "status", ...withRun(b, [])], FAKE_ENV).out).toContain("2. verify  ok  verify.1  exit 0");
    canonical(committed(b));
    committedIsPublic(b);
  });

  test("a job that CRASHED is asked again too, told how; at the third crash the run stops and its first line says why and the way (C-9, C-11, C-15, C-17)", 300_000, () => {
    const s = source();
    const once = startWith(s, PATCH, { FAKE_MODEL_FAIL_FIRST: "1", FAKE_MODEL_EXIT: "7" });
    expect([once.r.code, once.r.out]).toEqual([0, expect.stringContaining("is DONE: 3 of 3 steps")]);
    expect(reservationOf(once.box, "patch.2")).toMatchObject({ why: "asked-again-crashed" });
    expect(String(asked(once.box)[1]?.stdin)).toContain("did not finish the step: it crashed (exit code 7).");
    // Three tries, and no fourth.
    const t = source();
    const { box: b, r } = startWith(t, PATCH, { FAKE_MODEL_FAIL: "1", FAKE_MODEL_EXIT: "7" });
    const first = r.out.split("\n").find((l) => l.includes("is BLOCKED at step 1 of 3")) ?? "";
    expect(r.code).toBe(1);
    expect(first).toContain("`patch` failed (exit code 7) (patch.3, attempt 3 of 3); its job had a deadline of 20 min. It did not end well at each of its tries; the last: it crashed (exit code 7). Its 3 tries are spent: another try is a new run (`flow start --id 0f0e0d0c --fresh …`). What each try left is in " + realpathSync(b.wt));
    expect(r.out.trimEnd().split("\n").at(-1)).toMatch(/^asked again by the engine in this run: 2: `patch\.2` \(the try before it crashed; its job had a deadline of 20 min\); `patch\.3` \(the try before it crashed; its job had a deadline of 20 min\)$/);
    expect(reserved(b)).toEqual(["patch.1", "patch.2", "patch.3"]);
    const after = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([after.code, reserved(b).length]).toEqual([1, 3]); // at the cap: no fourth try, not by a hand
  });

  test("#906: a research whose structured end does not stand is asked again BY THE ENGINE, told why with the keys found at each level (C-7, C-10)", 300_000, () => {
    const s = source();
    // The first research holds `facts` under `research` and nothing else: no `size` anywhere. The second is right.
    script(s, { review: ['{"research":{"facts":[]}}', "", ""] });
    const { box: b, r } = startWith(s, BUGFIX, gradedEnv(s));
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("is DONE: 4 of 4 steps")]);
    expect(r.out).toContain("the research of the run does not stand: no `size` in `research` or beside it: the keys found inside `research`: `facts`; beside it: none. The answer ends with one JSON object whose `research` holds `facts`, `size` and `blockers`. It is asked again BY THE ENGINE (attempt 2 of 3)");
    expect(reservationOf(b, "research.2")).toMatchObject({ why: "asked-again-answer" });
    const told = String(asked(b)[1]?.stdin);
    expect(told.indexOf("## Why you are asked again")).toBeGreaterThan(-1);
    expect(told).toContain("Your answer before (`research.1`) was refused: the reason is under \"Why the answer before was refused\"");
    expect(told).toContain("## Why the answer before was refused\n\nno `size` in `research` or beside it: the keys found inside `research`: `facts`; beside it: none");
    expect(told).toContain("`research.1` was tried before this one and ended with exit code 0.");
    expect(r.out.trimEnd().split("\n").at(-1)).toMatch(/^asked again by the engine in this run: 1: `research\.2` \(the answer of the try before it does not stand; its job had a deadline of 20 min\)$/);
  });

  test("#906: a research that holds `size` and `blockers` BESIDE `research` is read at once; the record of the run says which was read (C-6)", 300_000, () => {
    const s = source();
    // The shape of the answer of research.1 of the first real run (ce0355f1).
    script(s, { review: ['{"research":{"facts":[]},"size":{"files":6,"lines":115,"pieces":[{"name":"the keys","files":["src/a.tlisp"]}]},"blockers":[]}', "", ""] });
    const { box: b, r } = startWith(s, BUGFIX, gradedEnv(s));
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("is DONE: 4 of 4 steps")]);
    expect(r.out).toContain("the answer of the research (attempt 1) holds `size` and `blockers` beside `research`, not inside it: read there");
    expect(r.out.split("holds `size` and `blockers` beside `research`").length).toBe(2); // said once
    expect(text(join(runDir(b), "flow", "research.1.beside.txt"))).toBe("size\nblockers\n");
    expect(reserved(b)).toEqual(["research.1", "fix.1", "verify.1", "review.1"]);
    expect(String(asked(b)[1]?.stdin)).toContain("The research sized this change at 6 file(s) and 115 line(s), in 1 piece(s)");
    expect(r.out.trimEnd().split("\n").at(-1)).toBe("asked again by the engine in this run: none");
    const status = cmd(["flow", "status", ...withRun(b, [])], FAKE_ENV).out;
    expect(status).toContain("the answer of the research holds `size` and `blockers` beside `research`, not inside it: read there");
    expect(status).toContain("asked again by the engine in this run: none");
  });

  test("#911: a check that failed is JUDGED BY NAME as a graded run judges it: every failure in the baseline of main stands; a failure main has not, green alone, stands (C-23)", 300_000, () => {
    // (a) all in the baseline of main.
    const s1 = source();
    const a = aloneStandIn(s1, { calls: [["test/unit/old.test.ts > already on main"]] });
    writeFileSync(join(s1.folder, "baseline.txt"), BASELINE);
    const first = startWith(s1, [...PATCH, "--baseline", join(s1.folder, "baseline.txt"), "--check-verify", a.suite, "--check-alone", a.alone]);
    expect([first.r.code, first.r.out]).toEqual([0, expect.stringContaining("is DONE: 3 of 3 steps")]);
    expect(first.r.out).toContain("the check `verify.1` failed (exit code 1): 1 failing name(s), 0 that main has not: it stands as one that ended well, judged by name");
    expect(statusJson(first.box).steps.map((x: Record<string, any>) => [x.name, x.state])).toEqual([["patch", "ok"], ["verify", "ok"], ["review", "ok"]]);
    expect(first.r.out.trimEnd().split("\n").at(-1)).toBe("asked again by the engine in this run: none");
    // (b) one failure main has not: run ALONE, green alone: it stands.
    const s2 = source();
    const b = aloneStandIn(s2, { chance: ["test/unit/chance.test.ts > flaky under load"], calls: [["test/unit/old.test.ts > already on main", "test/unit/chance.test.ts > flaky under load"]] });
    writeFileSync(join(s2.folder, "baseline.txt"), BASELINE);
    const second = startWith(s2, [...PATCH, "--baseline", join(s2.folder, "baseline.txt"), "--check-verify", b.suite, "--check-alone", b.alone]);
    expect([second.r.code, second.r.out]).toEqual([0, expect.stringContaining("is DONE: 3 of 3 steps")]);
    expect(second.r.out).toContain("a failure that main has not is run alone: `test/unit/chance.test.ts > flaky under load`");
    expect(second.r.out).toContain("green alone");
    expect(second.r.out).toContain("1 green alone (rows of chance): it stands as one that ended well, judged by name");
    // Two asks of a row alone and one answer: the first pattern named no row, the second (with ` > ` made wide) is the answer.
    expect(reserved(second.box).filter((x) => x.startsWith("alone."))).toHaveLength(2);
    expect(text(join(runDir(second.box), "baseline.txt"))).toBe(BASELINE);
  });

  test("#911: a failure that main has NOT and that is red alone stops the run at its first try: nobody asks it again; the first line names the failure and the way (C-12, C-17)", 300_000, () => {
    const s = source();
    const a = aloneStandIn(s, { red: ["test/unit/logic.test.ts > wrong"], calls: [["test/unit/old.test.ts > already on main", "test/unit/logic.test.ts > wrong"]] });
    writeFileSync(join(s.folder, "baseline.txt"), BASELINE);
    const { box: b, r } = startWith(s, [...PATCH, "--baseline", join(s.folder, "baseline.txt"), "--check-verify", a.suite, "--check-alone", a.alone]);
    expect([r.code, r.out]).toEqual([1, expect.stringContaining("is BLOCKED at step 2 of 3: `verify` failed (exit code 1) (verify.1, attempt 1 of 3). The check named 2 failing name(s), 1 that main has not: test/unit/logic.test.ts > wrong. The recipe `patch` has no step that corrects: change " + realpathSync(b.wt) + " by hand, then `flow resume --id 0f0e0d0c --run aaaaaaaa --retry` runs the check once more (attempt 2 of 3). To begin from nothing: `flow start --id 0f0e0d0c --fresh …`")]);
    expect(r.out.trimEnd().split("\n").at(-1)).toBe("asked again by the engine in this run: none");
    expect(reserved(b)).toEqual(["patch.1", "verify.1"].concat(reserved(b).filter((x) => x.startsWith("alone."))));
    // Two asks of a row alone, one answer: the first pattern named no row, the second (with ` > ` made wide) is the answer.
    expect(reserved(b).filter((x) => x.startsWith("alone."))).toHaveLength(2);
    expect(statusJson(b)).toMatchObject({ state: "blocked", steps: [{ state: "ok" }, { state: "failed", attempts: 1, request: "verify.1" }, { state: "pending" }], again: [] });
  });

  test("#911: a check KILLED before it ended is asked again BY THE ENGINE; at the third the run stops and says it (C-24)", 300_000, () => {
    const s = source();
    const killed = join(s.folder, "killed.ts");
    writeFileSync(killed, 'console.log("the check began");\nprocess.exit(137);\n');
    const { box: b, r } = startWith(s, [...PATCH, "--check-verify", `bun ${killed}`]);
    expect([r.code, r.out]).toEqual([1, expect.stringContaining("is BLOCKED at step 2 of 3: `verify` failed (exit code 137) (verify.3, attempt 3 of 3). It failed at each of its tries. The run has no baseline of main: nothing tells a row of load from a row of logic.")]);
    expect(reserved(b)).toEqual(["patch.1", "verify.1", "verify.2", "verify.3"]);
    expect(reservationOf(b, "verify.2")).toMatchObject({ why: "asked-again-killed" });
    expect(r.out.trimEnd().split("\n").at(-1)).toMatch(/^asked again by the engine in this run: 2: `verify\.2` \(the check before it was killed before it ended\); `verify\.3` \(the check before it was killed before it ended\)$/);
  });

  test("a run HELD by the task controls stays: nothing is asked again, and the last line says none was (C-12)", 300_000, () => {
    const s = source();
    // One call: the job takes it; the check is held (the allowance of calls is used).
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--calls", "1", "--time-ms", "3600000", "--check-verify", "true"]);
    expect([r.code, r.out]).toEqual([6, expect.stringContaining("is HELD (limit-calls): the allowance of the task is used")]);
    expect(r.out.trimEnd().split("\n").at(-1)).toBe("asked again by the engine in this run: none");
    expect(reserved(b)).toEqual(["patch.1"]);
  });

  test("the LOOP: a review whose job failed is asked again BY THE ENGINE, its event in the journal, and the loop goes on to VERIFIED (C-13)", 300_000, () => {
    const s = source();
    // The first try of each role fails; the answers that follow are the ones of a run that is accepted at 9.
    script(s, { build: ["", "version two\n"], verdict: ["", V(9, "minor")] });
    const { box: b, r } = startWith(s, GRADED, gradedEnv(s, { FAKE_MODEL_FAIL_FIRST: "1" }));
    expect([r.code, r.all]).toEqual([0, expect.stringContaining("is VERIFIED (verified): the candidate was accepted and the final checks passed on it")]);
    expect(r.all).toContain("the request `review.1` it failed: the CLI said the job did not succeed (exit code 1): it is asked again BY THE ENGINE as `review.1.2` (try 2 of 3)");
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "extended", "verdict", "final"]);
    expect(journal(b)[2]).toMatchObject({ kind: "extended", round: 1, request: "review.1", exitCode: 1, rule: "asked-again-failed" });
    expect(reserved(b)).toEqual(["patch.1", "patch.2", "verify.1", "review.1", "review.1.2", "final.1"]); // one round: the second answer scores 9
    const told = String(asked(b).filter((x) => x.role === "verdict")[1]?.stdin);
    expect(told.indexOf("## Why you are asked again")).toBe(0);
    expect(told).toContain("Your try before, `review.1`, did not finish the work: it failed: the CLI said the job did not succeed (exit code 1). Do the same work again");
    expect(told).toContain("This try ends at its deadline, 20 min after it began");
    expect(statusJson(b).again).toEqual(["`patch.2` (the try before it failed; its job had a deadline of 20 min)", "`review.1.2` (the try before it failed; its job had a deadline of 20 min)"]);
    canonical(committed(b));
  });

  test("the LOOP at the cap: a review whose job fails at every try is asked again twice, and at the third the loop is BLOCKED by its rule, with no fourth asking (C-13)", 300_000, () => {
    const s = source();
    // Every role fails its first two tries and answers after; the review has no answer that stands after them.
    script(s, { build: ["", "", "version two\n"], verdict: ["", "", ""] });
    const { box: b, r } = startWith(s, GRADED, gradedEnv(s, { FAKE_MODEL_FAIL_FIRST: "2", FAKE_MODEL_FAIL_FIRST_BY_ROLE: '{"verdict":3}' }));
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED (review-failed): a request of the loop did not end well — the request `review.1.3` did not end well: it failed: the CLI said the job did not succeed (exit code 1); it was asked again 2 time(s) by the engine, and no try remains")]);
    expect(r.all).toContain("asked again by the engine in this run: 4: `patch.2` (the try before it failed; its job had a deadline of 20 min); `patch.3` (the try before it failed; its job had a deadline of 20 min); `review.1.2` (the try before it failed; its job had a deadline of 20 min); `review.1.3` (the try before it failed; its job had a deadline of 20 min)");
    expect(reserved(b)).toEqual(["patch.1", "patch.2", "patch.3", "verify.1", "review.1", "review.1.2", "review.1.3"]);
    expect(journal(b).map((e) => e.kind)).toEqual(["round", "verify", "extended", "extended", "over"]);
    expect(statusJson(b).again).toHaveLength(4);
    expect(loopOf(b)).toMatchObject({ state: "blocked", rule: "review-failed" });
    // Nothing is asked again by a resume without --retry.
    const before = reserved(b).length;
    expect([cmd(["flow", "resume", ...withRun(b, [])], gradedEnv(b)).code, reserved(b).length]).toEqual([1, before]);
  });
});
