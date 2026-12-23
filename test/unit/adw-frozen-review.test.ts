// adw-frozen-review.test.ts — GRADING APART (RFC-056 §3: "Reviewers see a frozen checkout and recorded live
// evidence"; step 9 of the order of the engine, the word of the user of 2026-12-17, "Safety ones first").
//
// The review and the coach of a graded loop do not read the worktree of the run. They read a FROZEN CHECKOUT of the
// tree the round pinned: a worktree of its own, detached, on a commit whose tree is that candidate and whose parent is
// the commit the run started from; the change is also written beside the prompt, as a diff, for a reader without a
// shell. The checkout is removed when its job has settled (Git removes it: nothing is forced), and one left by a
// controller that died is removed by the next command of the run.
//
// What was measured on the engine before this piece (2026-12-23): every job of the loop ran in the live worktree; the
// candidate was compared with the pinned tree only BEFORE a launch, and the review — which has no shell — was told to
// read `git status` and `git diff`.
//
// The provider is a stand-in (adws/engine/fixtures/flow/fake-model). No model is called.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FAKE = join(ROOT, "adws", "engine", "fixtures", "flow", "fake-model");
const HEAVY_LOCK_DIR = mkdtempSync(join(tmpdir(), "adw-heavy-frozen-"));
process.env.TMAX_HEAVY_LOCK_DIR = HEAVY_LOCK_DIR;
/** A Monday, 13:59 in Shanghai: the automatic route of GLM takes glm-5.4 there. */
const MON_1359 = 1797094740000;

const privateFolders: string[] = [];
afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; src: string; agents: string; echo: string; answers: string; ws: string; run: string; wt: string; base: string };

function namesUnder(folder: string): string {
  if (!existsSync(folder)) return "";
  return readdirSync(folder, { recursive: true }).map(String).sort().join("\n");
}
const defaultAgentsBefore = namesUnder(join(ROOT, "agents"));
afterAll(() => {
  const now = namesUnder(join(ROOT, "agents"));
  if (now !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}, the DEFAULT folder of the agents of this checkout`);
});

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

const GIT = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", GIT_CONFIG_NOSYSTEM: "1" };
const git = (cwd: string, args: string[]): string => {
  const r = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", env: { ...process.env, ...GIT } });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work in ${cwd}: ${r.stderr}`);
  return r.stdout.trim();
};

/** A source repository with one commit, and the folder of the agents beside it. Nothing is started. */
function source(): Omit<Box, "ws" | "run" | "wt"> {
  const folder = mkdtempSync(join(tmpdir(), "adw-frozen-test."));
  privateFolders.push(folder);
  const src = join(folder, "src");
  mkdirSync(src);
  git(src, ["init", "-q", "-b", "main", "."]);
  writeFileSync(join(src, "count.c"), "int n = 0;\n");
  git(src, ["add", "count.c"]);
  git(src, ["commit", "-q", "-m", "first"]);
  return { folder, src, agents: join(folder, "agents"), echo: join(folder, "echo.jsonl"), answers: join(folder, "answers.json"), base: git(src, ["rev-parse", "HEAD"]) };
}

const started = (b: Omit<Box, "ws" | "run" | "wt">, more: string[]) =>
  ["flow", "start", "--repo", b.src, "--agents-dir", b.agents, "--route", "glm-auto", "--glm", FAKE, "--now-ms", String(MON_1359), "--quota-deadline-ms", "5000", "--by", "coordinator", ...more];
/** The environment of every command on a box: the stand-in, saying what Git reports of the checkout it reads (FAKE_MODEL_GIT). */
const FAKE_ENV = { FAKE_MODEL_REPORTS: "glm-5.4", FAKE_MODEL_GIT: "1" };
const startWith = (b: Omit<Box, "ws" | "run" | "wt">, more: string[], env: Record<string, string> = {}): { box: Box; r: Run } => {
  const ws = "0f0e0d0c";
  const run = "aaaaaaaa";
  const r = cmd(started(b, more), { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo, FAKE_MODEL_ANSWERS: b.answers, ...env }, [ws, run]);
  return { box: { ...b, ws, run, wt: `${b.src}.adw-${run}` }, r };
};
const withRun = (b: Box, more: string[]) => ["--id", b.ws, "--run", b.run, "--agents-dir", b.agents, ...more];

const text = (path: string): string => (existsSync(path) ? readFileSync(path, "utf8") : "");
const lines = (path: string): string[] => text(path).split("\n").filter((l) => l !== "");
type Asked = { role: string; cwd: string; read?: string | null; git?: { head: string; tree: string; parent: string; branch: string } };
const asked = (b: Box): Asked[] => lines(b.echo).map((l) => JSON.parse(l));
const byRole = (b: Box, role: string): Asked[] => asked(b).filter((x) => x.role === role);
const runDir = (b: Box) => join(b.agents, b.ws, "runs", b.run);
/** The journal of the loop: one event by line. */
const journal = (b: Box): Record<string, any>[] => lines(join(runDir(b), "loop.jsonl")).map((l) => JSON.parse(l));
/** The candidate a round pinned: the tree of the worktree at its `round` event. */
const candidateOf = (b: Box, round: number): string => journal(b).find((e) => e.kind === "round" && e.round === round)!.candidate;
/** The path as Git registers a worktree: real (mkdtemp under /var/folders gives a link path; git records /private/var/...). */
const real = (path: string): string => { try { return realpathSync(path); } catch { return path; } };
const registered = (b: Box, path: string): boolean => git(b.src, ["worktree", "list", "--porcelain"]).split("\n").includes(`worktree ${real(path)}`);

const GRADED = ["--graded", "--recipe", "patch", "--input", "make the change", "--criterion", "C1: the file says version one", "--check-verify", "true", "--check-final", "true", "--heavy-lock-dir", HEAVY_LOCK_DIR, "--calls", "24", "--time-ms", "7200000"];
/** The array with `n` of its elements from `i` replaced. */
const swapped = (a: string[], i: number, n: number, ...replaced: string[]): string[] => [...a.slice(0, i), ...replaced, ...a.slice(i + n)];
const V = (score: number, severity: string): string => JSON.stringify({ verdict: { score, criteria: [{ id: "C1", met: true, evidence: "the file says so" }], findings: severity ? [{ id: "F1", criterion: "C1", severity, location: "made-by-the-model.txt:1", what: "what is wrong", evidence: "line 1 reads so" }] : [] } });
/** A plan that covers the findings the ENGINE names when a check or a build failed (C1): a coach of a failed build answers those. */
const planOf = (ids: string[]): string => JSON.stringify({ coach: ids.map((finding) => ({ finding, class: "the row the build names", locations: ["made-by-the-model.txt:1"], correction: "make the build pass" })) });
const PLAN = JSON.stringify({ coach: [{ finding: "F1", class: "old-version", locations: ["made-by-the-model.txt:1"], correction: "write the next version" }] });
const versions = ["version one\n", "version two\n", "version three\n"];
const script = (b: Pick<Box, "answers">, o: object) => writeFileSync(b.answers, JSON.stringify(o));

describe("adw flow, graded: the review and the coach read a frozen checkout (grading apart)", () => {
  test("the review reads a checkout of its own: detached, on a commit whose tree is the candidate the round pinned and whose parent is the commit the run started from; the step that writes reads the worktree", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, GRADED, { FAKE_MODEL_GIT: "1" });
    expect(r.code).toBe(0);
    const verdict = byRole(b, "verdict")[0]!;
    expect([verdict.cwd === real(b.wt), verdict.cwd.startsWith(`${real(b.wt)}.`), verdict.git]).toEqual([
      false,
      true,
      { head: expect.stringMatching(/^[0-9a-f]{40}$/), tree: candidateOf(b, 1), parent: b.base, branch: "HEAD" },
    ]);
    expect(byRole(b, "build").map((x) => x.cwd)).toEqual([real(b.wt)]);
  });

  test("what is reviewed does not change under the review: a hand that edits the worktree while the review runs changes nothing of what the review reads", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, GRADED, { FAKE_MODEL_READ: "made-by-the-model.txt", FAKE_MODEL_TOUCH: join(`${s.src}.adw-aaaaaaaa`, "made-by-the-model.txt") });
    // The hand changed the worktree of the run (the file says so), and the loop refused to go to its final checks on it.
    expect(text(join(b.wt, "made-by-the-model.txt"))).toContain("changed under the review");
    expect(r.all).toContain("candidate-changed");
    // What the review read was the candidate of the round, as the step that writes left it.
    expect(byRole(b, "verdict")[0]!.read).toBe(versions[0]);
  });

  test("the review is told where it reads, and where the change is: its prompt names the frozen checkout and the file of the diff, which holds the change of the round", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, GRADED);
    expect(r.code).toBe(0);
    const frozen = byRole(b, "verdict")[0]!.cwd;
    const prompt = text(join(runDir(b), "flow", "review.1.prompt.md"));
    expect(prompt).toContain(`in the checkout \`${frozen}\``);
    expect(prompt).toContain("frozen");
    expect(prompt).not.toContain(`in the checkout \`${real(b.wt)}\``);
    const diff: string = text(join(runDir(b), "flow", "review.1.diff"));
    expect(diff.includes("made-by-the-model.txt") && diff.includes(`+${versions[0]!.trim()}`)).toBe(true);
  });

  test("a coach reads a frozen checkout too", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "")], coach: [PLAN] });
    const { box: b, r } = startWith(s, GRADED, { FAKE_MODEL_GIT: "1" });
    expect(r.code).toBe(0);
    const coach = byRole(b, "coach")[0]!;
    expect([coach.cwd === real(b.wt), coach.git?.tree, coach.git?.parent]).toEqual([false, candidateOf(b, 1), b.base]);
    // Both reviews of the run read a checkout of the candidate of THEIR round.
    expect(byRole(b, "verdict").map((x) => x.git?.tree)).toEqual([candidateOf(b, 1), candidateOf(b, 2)]);
  });

  test("when its job has settled the frozen checkout is gone — its folder and its registration in Git — and the worktree of the run stays", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 2), verdict: [V(8, "major"), V(9, "")], coach: [PLAN] });
    const { box: b, r } = startWith(s, GRADED);
    expect(r.code).toBe(0);
    const read = [...byRole(b, "verdict"), ...byRole(b, "coach")].map((x) => x.cwd);
    expect(read.length).toBe(3);
    for (const path of read) expect([existsSync(path), registered(b, path)]).toEqual([false, false]);
    expect([existsSync(b.wt), registered(b, b.wt)]).toEqual([true, true]);
    expect(namesUnder(join(runDir(b), "frozen"))).toBe("");
  });

  test("a frozen checkout left by a controller that died is removed by the next command of the run: Git removes it, nothing is forced, and a folder that is not Git's to remove stays", 60000, () => {
    const s = source();
    script(s, { build: versions.slice(0, 1), verdict: [V(9, "")] });
    const { box: b, r } = startWith(s, GRADED);
    expect(r.code).toBe(0);
    // What a controller leaves when it dies between its checkout and the end of its job: the checkout, and the record of it.
    const orphan = `${b.wt}.review.9`;
    git(s.src, ["worktree", "add", "-q", "--detach", orphan, "HEAD"]);
    mkdirSync(join(runDir(b), "frozen"), { recursive: true });
    // The engine records the REAL path (the worktree of a run is recorded real): the record holds that form.
    writeFileSync(join(runDir(b), "frozen", "review.9"), JSON.stringify({ v: 1, path: real(orphan) }));
    // A record that names a folder Git did not make for the run: it is not the engine's to remove.
    const notGit = join(s.folder, "not-gits");
    mkdirSync(notGit);
    writeFileSync(join(notGit, "yours.txt"), "a folder of the operator\n");
    writeFileSync(join(runDir(b), "frozen", "review.8"), JSON.stringify({ v: 1, path: notGit }));
    expect([existsSync(orphan), registered(b, orphan)]).toEqual([true, true]);
    const again = cmd(["flow", "resume", ...withRun(b, [])], { ...FAKE_ENV, FAKE_MODEL_ECHO: b.echo, FAKE_MODEL_ANSWERS: b.answers, FAKE_MODEL_GIT: "1" });
    if (existsSync(orphan)) console.log("RESUME SAID:", JSON.stringify(again.all.slice(0, 1200)));
    expect(again.all).not.toContain("adw-flow: another command");
    expect([existsSync(orphan), registered(b, orphan), existsSync(join(runDir(b), "frozen", "review.9"))]).toEqual([false, false, false]);
    expect([existsSync(join(notGit, "yours.txt")), existsSync(join(runDir(b), "frozen", "review.8"))]).toEqual([true, true]);
    expect([existsSync(b.wt), registered(b, b.wt)]).toEqual([true, true]);
  });

  test("a coach asked for a BUILD that failed has no candidate of a round: it reads a frozen checkout of the tree the build ran on, and the loop goes on to its block", 60000, () => {
    const s = source();
    // The build of the operator fails; the round is opened, the check runs, and the coach is asked for the second failure.
    const build = join(s.folder, "build-fails.ts");
    writeFileSync(build, "console.error('the build of the operator failed'); process.exit(2);\n");
    // A coach asked for a BUILD that failed answers the findings the ENGINE makes of the failures (C1, as the rows of the flow word it).
    script(s, { build: versions.slice(0, 3), coach: [planOf(["C1"]), planOf(["C1"]), planOf(["C1"])] });
    const { box: b, r } = startWith(s, [...GRADED, "--check-build", `bun ${build}`]);
    // Nothing pinned a candidate when the coach was asked (the build failed before the round opened): the first version
    // gave the empty id to Git — "the commit of the pinned tree cannot be made" — and the run stopped there, seven rows
    // of the flow with it. The coach reads the tree the build RAN ON.
    expect(r.all).not.toContain("the frozen checkout of the candidate could not be made");
    expect(r.all).toContain("is BLOCKED (build-failed-thrice)");
    // The coach is asked ONCE: at the second failure of the build in a row; the third blocks the loop.
    const coach = byRole(b, "coach")[0]!;
    expect([byRole(b, "coach").length, coach.cwd === real(b.wt), coach.cwd.startsWith(`${real(b.wt)}.`)]).toEqual([1, false, true]);
    // The tree the coach read is the one the build of ITS round ran on: what the step that wrote left, as the loop kept it.
    expect(coach.git?.tree).toBe(builtOn(b, 2));
    expect(coach.git?.parent).toBe(b.base);
    expect(existsSync(coach.cwd)).toBe(false);
  });
});

/** The tree the build of a round ran on, as the loop recorded it: the `build` event of that round in the journal. */
function builtOn(b: Box, round: number): string {
  const e = journal(b).find((x) => x.kind === "build" && x.round === round);
  return e ? String(e.candidate) : "";
}
