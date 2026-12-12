// adw-flow.test.ts — the workflows of typed steps (RFC-056, checkpoint 6), through the
// real commands:
//   bun adws/engine/bundle/adw-gate.js flow recipes|preview|start|resume|status …
// A run works in a worktree of its own, made from a commit of a source checkout. The
// provider is a stand-in (adws/engine/fixtures/flow/fake-model): a build changes one file
// of its checkout, a review changes nothing. No model is called.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { validateLedgerLine } from "../../scripts/ledger-schema.ts";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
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

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  const now = namesUnder(join(ROOT, "agents"));
  if (now !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}, the DEFAULT folder of the agents of this checkout:\n${now.replace(defaultAgentsBefore, "")}`);
});

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; src: string; agents: string; echo: string; ws: string; run: string; wt: string; base: string };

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
  return { folder, src, agents: join(folder, "agents"), echo: join(folder, "echo.jsonl"), base: git(src, ["rev-parse", "HEAD"]) };
}

/** The flags every flow of these tests is started with: the automatic route of GLM and its stand-in. */
const started = (b: Omit<Box, "ws" | "run" | "wt">, more: string[]) =>
  ["flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--route", "glm-auto", "--glm", FAKE, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...more];
const FAKE_ENV = { FAKE_MODEL_REPORTS: "glm-5.4" };
const ids = (ws: string, run: string) => [ws, run];
const withRun = (b: Box, more: string[]) => ["--id", b.ws, "--run", b.run, "--agents-dir", b.agents, ...more];

/** A source, and a flow started in it under the ids 0f0e0d0c / aaaaaaaa. What the command printed is returned with the box. `hook` is what the test hook hands out: the run's id alone when the workspace is given. */
function startWith(b: Omit<Box, "ws" | "run" | "wt">, more: string[], env: Record<string, string> = {}, ws = "0f0e0d0c", run = "aaaaaaaa", hook: string[] = ids(ws, run)): { box: Box; r: Run } {
  const r = cmd(started(b, more), { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo, ...env }, hook);
  return { box: { ...b, ws, run, wt: `${b.src}.adw-${run}` }, r };
}

const text = (path: string): string => (existsSync(path) ? readFileSync(path, "utf8") : "");
const lines = (path: string): string[] => text(path).split("\n").filter((l) => l !== "");
const asked = (b: Box): Record<string, any>[] => lines(b.echo).map((l) => JSON.parse(l));
const ledgerOf = (b: Box) => join(b.agents, b.ws, "runs", b.run, "p2-task", "ledger");
const runDir = (b: Box) => join(b.agents, b.ws, "runs", b.run);
const committed = (b: Box) => join(b.agents, "ledger", `adw-${b.ws}-${b.run}.jsonl`);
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

  test("a run goes from its start to its end in a worktree of its own; the source is as it was; every step is a reservation with a receipt", () => {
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

  test("a check that fails blocks the run; nothing is tried again without --retry; a retry is the next attempt; three tries and the run stays blocked", () => {
    const s = source();
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "false"]);
    expect([r.code, r.out]).toEqual([1, expect.stringContaining("is BLOCKED at step 2 of 3: `verify` failed (exit code 1) (verify.1, attempt 1 of 3)")]);
    expect(r.out).toContain("what the check printed is in");
    expect(r.out).toContain("--retry` tries the step once more (attempt 2 of 3)");
    expect(statusJson(b)).toMatchObject({ state: "blocked", current: "verify", steps: [{ state: "ok" }, { state: "failed", attempts: 1, request: "verify.1", exitCode: 1 }, { state: "pending" }] });
    const askedBefore = asked(b).length;
    const noRetry = cmd(["flow", "resume", ...withRun(b, [])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([noRetry.code, asked(b).length]).toEqual([1, askedBefore]); // the run stands: nothing is launched
    const retry = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([retry.code, retry.all]).toEqual([1, expect.stringContaining("is BLOCKED at step 2 of 3: `verify` failed (exit code 1) (verify.2, attempt 2 of 3)")]);
    expect(asked(b).length).toBe(askedBefore); // a check is no job of a model: none was asked
    const third = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect(third.all).toContain("(verify.3, attempt 3 of 3)");
    const fourth = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([fourth.code, fourth.all]).toEqual([1, expect.stringContaining("it was tried 3 times in this run: another try is a new run")]);
    expect(readdirSync(ledgerOf(b)).length).toBe(9); // the opening, the job, and three tries of the check: each one reservation and one settlement
    // With a check that passes now, a new run goes through: the tries of one run are not its.
    const { r: fresh } = startWith(s, ["--id", b.ws, "--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "true"], {}, b.ws, "bbbbbbbb", ["bbbbbbbb"]);
    expect(fresh.code).toBe(0);
  });

  test("a job that fails blocks the run at its step; --retry tries the step once more, under the next attempt", () => {
    const s = source();
    const { box: b, r } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "true"], { FAKE_MODEL_FAIL: "1" });
    expect([r.code, r.all]).toEqual([1, expect.stringContaining("is BLOCKED at step 1 of 3: `patch` failed")]);
    expect(statusJson(b).steps[0]).toMatchObject({ name: "patch", state: "failed", attempts: 1, request: "patch.1" });
    expect(git(b.wt, ["status", "--porcelain"])).toBe(""); // the job that failed changed nothing
    const again = cmd(["flow", "resume", ...withRun(b, ["--retry"])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo });
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is DONE: 3 of 3 steps")]);
    expect(statusJson(b).steps[0]).toMatchObject({ name: "patch", state: "ok", attempts: 2, request: "patch.2" });
    expect(asked(b).map((x) => x.stdin.match(/attempt (\d) of 3/)?.[1])).toEqual(["1", "2", "1"]); // the job twice, the review once: a check asks no model
    expect(String(asked(b)[1]?.stdin)).toContain("What came before\n\nNothing: this is the first step."); // a failed step passes no answer on
  });

  test("the run is held when the allowance runs out, and the flow says so: nothing is launched past a hold, and a recorded extension lets it go on", () => {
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

  test("a source that is itself a worktree (a branch checked out beside its repository): the run's worktree belongs to that repository, and a resume verifies it there", () => {
    const s = source();
    // The source of the run is a linked worktree of the repository, as a branch of development is.
    const linked = join(s.folder, "linked");
    const before = git(s.src, ["status", "--porcelain"]);
    git(s.src, ["worktree", "add", "-q", "-b", "topic", linked, s.base]);
    expect(existsSync(join(linked, ".git")) && !statSync(join(linked, ".git")).isDirectory()).toBe(true); // a file: the objects are not under it
    const { box: b, r } = startWith({ ...s, src: linked }, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "false"]);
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

  test("two runs of two workspaces work at once from one source: two worktrees, two branches, and the source as it was", async () => {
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
    expect(ended).toEqual([0, 0]);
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

  test("the shadow on a run decides and starts nothing; a status writes nothing; an ended run and an old workspace are refused", () => {
    const s = source();
    const { box: b } = startWith(s, ["--recipe", "patch", "--input", "make the change", "--calls", "12", "--time-ms", "3600000", "--check-verify", "false"]); // blocked at its check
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
    const done = startWith(s, ["--id", b.ws, "--recipe", "patch", "--input", "x", "--calls", "6", "--time-ms", "3600000", "--check-verify", "true"], {}, b.ws, "dddddddd", ["dddddddd"]);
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

/** The permissions of a file, as `ls` writes them. */
function statMode(path: string): string {
  return spawnSync("stat", ["-f", "%Lp", path]).stdout.toString().trim().padStart(4, "0");
}

const kinds = (path: string): string[] => lines(path).map((l) => JSON.parse(l).event);
