// adw-default-switch.test.ts — the default switch of the pipeline (RFC-056, step 10; SPEC-885): every caller
// goes through the engine, the old runner stays whole behind ONE setting (`ADW_RUNNER`).
//
// Through the real commands, with the stand-ins: the door of a caller (`adws/engine/bundle/adw-gate.js launch`),
// the scripts `adw` and `adw:resume` of package.json, the command lines of the two skills (read from their
// SKILL.md as they stand) and the entry scripts of the old runner typed by hand. The provider is the stand-in
// of the flows (adws/engine/fixtures/flow/fake-model), tmux is a stand-in that opens nothing (fake-tmux), and
// no model is called.
//
// THE CALLERS RUN IN A COPY OF THE TREE where every file of the TypeScript runner is a module that says so when
// it is loaded and throws: a caller that still went to the old runner would fail on that file, loudly, instead of
// starting a pipeline; and after the four callers ran, nothing had said so.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { classAdwFiles } from "../../scripts/adw-test-classes.ts";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE_REL = "adws/engine/bundle/adw-gate.js";
const BUNDLE = join(ROOT, BUNDLE_REL);
const FLOW = join(ROOT, "adws", "engine", "fixtures", "flow");
const FAKE = join(FLOW, "fake-model");
/** The stand-ins of this file, first on the PATH of EVERY command: `tmux` that opens nothing, and `claude` and
 *  `codex` that are NOT the CLIs. No row reaches the real tmux or a real model, by default and without a row
 *  having to remember it. */
const BIN = join(ROOT, "adws", "engine", "fixtures", "launch", "bin");
/** The folder of the lock of the machine for this file: a PRIVATE one. A test never takes the lock of the
 *  machine (`~/.heavy-run`): the engine under its test hooks refuses a run that names no folder. */
const HEAVY_LOCK_DIR = mkdtempSync(join(tmpdir(), "adw-heavy-"));
// A Monday, 13:59 in Shanghai: the automatic route of GLM takes glm-5.4 there.
const MON_1359 = 1797094740000;
/** The flags of the engine every run of these rows is started with: the clock pinned outside the peak hours,
 *  and no window of the plan read (no key is there to read it with). */
const COMMON = ["--now-ms", String(MON_1359), "--quota-deadline-ms", "5000"];

const privateFolders: string[] = [];

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; src: string; agents: string; caps: string; base: string };

/** Every name under a folder, as one sorted list ("" when the folder is not there). */
function namesUnder(folder: string): string {
  if (!existsSync(folder)) return "";
  return readdirSync(folder, { recursive: true }).map(String).sort().join("\n");
}

// The tripwire of these tests: every command names its own private `--agents-dir`. What is under the default
// folder of the agents of this checkout before the tests must be what is under it after.
const defaultAgentsBefore = namesUnder(join(ROOT, "agents"));

const GIT = {
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@t",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@t",
  GIT_CONFIG_NOSYSTEM: "1",
};

/** The environment of a command: that of the test, the hooks of the engine, a private folder for the lock,
 *  and NO value of the switch unless the row gives one. */
function envOf(given: Record<string, string> = {}): Record<string, string> {
  const env: Record<string, string | undefined> = { ...process.env, ...GIT };
  delete env.ADW_RUNNER;
  return { ...env, PATH: `${BIN}:${process.env.PATH ?? ""}`, ADW_TEST_HOOKS: "1", TMAX_HEAVY_LOCK_DIR: HEAVY_LOCK_DIR, FAKE_MODEL_REPORTS: "glm-5.4", ...given };
}

/** A row of this file: each may take minutes (a run of the engine with the stand-in is seconds; a row makes
 *  several). Bun ends a row after five seconds by default. */
const t = (name: string, fn: () => void | Promise<void>): void => test(name, fn, 180_000);

function cmd(given: string[], o: { cwd?: string; env?: Record<string, string> } = {}): Run {
  // A command that begins with `bun` runs under the Bun THAT RUNS THIS FILE, never the first of the PATH: the
  // door names its own executable in the command of a tmux window, and under Bun 1.3.9 the first `bun` of the
  // PATH was another one (the row of tmux was red there for it, on 2026-12-25).
  const argv = given[0] === "bun" ? [process.execPath, ...given.slice(1)] : given;
  const result = Bun.spawnSync(argv, { cwd: o.cwd ?? ROOT, stdout: "pipe", stderr: "pipe", stdin: "ignore", env: envOf(o.env) });
  const out = result.stdout.toString();
  const err = result.stderr.toString();
  return { code: result.exitCode, out, err, all: out + err };
}

/** The door of a caller: `bun adws/engine/bundle/adw-gate.js launch …` */
const door = (args: string[], o: Parameters<typeof cmd>[1] = {}): Run => cmd(["bun", BUNDLE, "launch", ...args], o);

/** `bun scripts/run-unit-tests.ts <flags>` */
const wrapper = (flags: string[], o: Parameters<typeof cmd>[1] = {}): Run => cmd(["bun", "scripts/run-unit-tests.ts", ...flags], o);

const git = (cwd: string, args: string[]): string => {
  const r = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", env: { ...process.env, ...GIT } });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work in ${cwd}: ${r.stderr}`);
  return r.stdout.trim();
};

const SPEC_ONE = "docs/specs/SPEC-1-one.md";
const SPEC_PLAIN = "docs/specs/SPEC-2-plain.md";

/** A source repository with one commit: two specifications (one with its table of criteria, one without),
 *  and the folder of the baselines beside it. Nothing is started. */
function source(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-switch."));
  privateFolders.push(folder);
  const src = join(folder, "src");
  mkdirSync(join(src, "docs", "specs"), { recursive: true });
  git(src, ["init", "-q", "-b", "main", "."]);
  writeFileSync(join(src, "count.c"), "int n = 0;\n");
  writeFileSync(
    join(src, SPEC_ONE),
    "# SPEC-1 — one\n\n## Goal\n\nThe count.\n\n## Criteria\n\n| ID | Criterion | Evidence |\n|---|---|---|\n| C-1 | the count starts at one | a row |\n| C-2 | nothing else changes | a row |\n\n## Open\n\n| ID | Point |\n|---|---|\n| Q-1 | not a criterion |\n",
  );
  writeFileSync(join(src, SPEC_PLAIN), "# SPEC-2 — plain\n\n## Acceptance Criteria\n\n- it works\n");
  const caps = join(folder, "captures", "baselines");
  mkdirSync(caps, { recursive: true });
  git(src, ["add", "-A"]);
  git(src, ["commit", "-q", "-m", "first"]);
  return { folder, src, agents: join(folder, "agents"), caps, base: git(src, ["rev-parse", "HEAD"]) };
}

/** The profile of the operator of a source: the stand-in as the provider, small allowances, and two checks
 *  that pass. `more` is added to its flags (or, as a key of the object itself, beside them). */
function profile(b: Box, flags: Record<string, string> = {}, beside: Record<string, unknown> = {}): void {
  mkdirSync(join(b.src, "adws"), { recursive: true });
  writeFileSync(
    join(b.src, "adws", "operator.json"),
    JSON.stringify({ flags: { "--glm": FAKE, "--route": "glm-auto", "--by": "a test", "--calls": "12", "--time-ms": "3600000", "--tokens": "900000", "--check-verify": "true", "--check-final": "true", ...flags }, baseline: "../captures/baselines", ...beside }, null, 2) + "\n",
  );
}

/** The baseline of main for a commit of the source, in the folder the profile names: the shape of
 *  scripts/main-baseline.ts. */
function baseline(b: Box, sha: string, names: string[]): void {
  mkdirSync(b.caps, { recursive: true });
  writeFileSync(join(b.caps, `${sha}.json`), JSON.stringify({ sha, at: "2026-12-25 00:00:00", ran: 1, pass: 1, fail: names.length, failures: names.map((name) => ({ name, file: "test/unit/a.test.ts" })) }, null, 2) + "\n");
}

/** The run a start made in a source: the one workspace under its folder of the agents. */
function workspaceOf(b: Box): { ws: string; run: string; dir: string } {
  const wses = readdirSync(b.agents).filter((n) => /^[0-9a-f]{8}$/.test(n));
  if (wses.length !== 1) throw new Error(`one workspace expected under ${b.agents}; found ${JSON.stringify(readdirSync(b.agents))}`);
  const ws = wses[0]!;
  const runs = readdirSync(join(b.agents, ws, "runs"));
  if (runs.length !== 1) throw new Error(`one run expected; found ${JSON.stringify(runs)}`);
  const run = runs[0]!;
  return { ws, run, dir: join(b.agents, ws, "runs", run) };
}

const flowJson = (b: Box): Record<string, any> => JSON.parse(readFileSync(join(workspaceOf(b).dir, "flow.json"), "utf8"));

/** Whether a start was made in a source: a workspace under its folder of the agents. */
const started = (b: Box): boolean => existsSync(b.agents) && readdirSync(b.agents).some((n) => /^[0-9a-f]{8}$/.test(n));

/** The command line of a skill, as its SKILL.md gives it: the line of a block of code that carries `$ARGUMENTS`. */
function skillCommand(skill: string): string {
  const text = readFileSync(join(ROOT, ".zcode", "skills", skill, "SKILL.md"), "utf8");
  const line = text.split("\n").find((l) => l.includes("$ARGUMENTS") && /^bun /.test(l.trim()));
  if (!line) throw new Error(`no command line with $ARGUMENTS in the skill ${skill}`);
  return line.trim();
}

/** The command of a skill, with its arguments, as the shell of a skill would type it. */
function runSkill(skill: string, args: string[], o: Parameters<typeof cmd>[1] = {}): Run {
  return cmd(["sh", "-c", `${skillCommand(skill).replace("$ARGUMENTS", '"$@"')}`, "sh", ...args], o);
}

// -- -- the copy of the tree where every file of the TypeScript runner says so when it is loaded

/** The files of the TypeScript runner under `adws/`: everything tracked there that is not the engine's and is code. */
function oldRunnerFiles(): string[] {
  const tracked = Bun.spawnSync(["git", "-C", ROOT, "ls-files", "-z"], { stdout: "pipe", env: envOf() }).stdout.toString().split("\0").filter(Boolean);
  return tracked.filter((f) => f.startsWith("adws/") && !f.startsWith("adws/engine/") && f.endsWith(".ts"));
}

let COPY = "";
let MARKER = "";

/** A copy of the tracked files of the tree (as they are in the working folder), where each file of the
 *  TypeScript runner is a module that writes its name to MARKER and throws. Nothing of the old runner can run
 *  there: a caller that still went to it fails on that file. */
function copyWithMarkers(): { copy: string; marker: string; marked: number } {
  const copy = mkdtempSync(join(tmpdir(), "adw-switch-copy."));
  privateFolders.push(copy);
  // What a caller reads: package.json, the skills, adws/ and scripts/. The rest of the tree is not needed.
  const tracked = Bun.spawnSync(["git", "-C", ROOT, "ls-files", "-z", "--", "package.json", ".zcode/skills", "adws", "scripts"], { stdout: "pipe", env: envOf() }).stdout.toString().split("\0").filter(Boolean);
  for (const f of tracked) {
    const from = join(ROOT, f);
    if (!existsSync(from)) continue;
    const to = join(copy, f);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
  const marker = join(copy, "adw-switch.marker");
  const old = oldRunnerFiles();
  for (const f of old) {
    writeFileSync(join(copy, f), `import { appendFileSync } from "node:fs";\nappendFileSync(process.env.ADW_SWITCH_MARKER ?? "", ${JSON.stringify(f + "\n")});\nthrow new Error(${JSON.stringify(`a file of the TypeScript runner was read through the door: ${f}`)});\n`);
  }
  return { copy, marker, marked: old.length };
}

/** The four callers, each with the arguments that make a run in a source. */
type Caller = { name: string; run: (spec: string, b: Box, o?: Parameters<typeof cmd>[1]) => Run };

const callers: Caller[] = [
  { name: "bun run adw", run: (spec, b, o) => cmd(["bun", "run", "adw", spec, "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON], o) },
  {
    name: "/adw-implement",
    run: (spec, b, o) => runSkill("adw-implement", [spec, "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON], o),
  },
];

const plans: Caller[] = [
  {
    name: "/adw-plan",
    run: (_spec, b, o) => runSkill("adw-plan", ["a feature for the count", "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON], o),
  },
];

/** The engine files of a run: the workspace, its run, and the worktree the run works in. */
function expectEngineFiles(b: Box, r: Run): void {
  expect([r.all.slice(-600), started(b)]).toEqual([r.all.slice(-600), true]);
  const w = workspaceOf(b);
  for (const f of ["workspace.json", join("runs", w.run, "flow.json"), join("runs", w.run, "worktree.json")]) {
    expect([f, existsSync(join(b.agents, w.ws, f))]).toEqual([f, true]);
  }
  // The file of state of the old runner is not there: the run is the engine's.
  expect(existsSync(join(b.agents, w.ws, "adw-state.json"))).toBe(false);
}

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
  rmSync(HEAVY_LOCK_DIR, { recursive: true, force: true });
  const now = namesUnder(join(ROOT, "agents"));
  if (now !== defaultAgentsBefore) throw new Error(`LEAK: something was written under ${join(ROOT, "agents")}, the DEFAULT folder of the agents of this checkout:\n${now.replace(defaultAgentsBefore, "")}`);
});

beforeAll(() => {
  const made = copyWithMarkers();
  COPY = made.copy;
  MARKER = made.marker;
}, 120_000);

describe("the default switch (SPEC-885, RFC-056): every caller goes through the engine", () => {
  // -- -- the switch

  t("the switch: not set, empty or `engine`: the engine runs", () => {
    for (const given of [undefined, "", "engine"]) {
      const b = source();
      profile(b);
      baseline(b, b.base, []);
      const r = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON], { env: given === undefined ? {} : { ADW_RUNNER: given } });
      expect([String(given), [0, 1].includes(r.code ?? -1), started(b), r.all.includes("TypeScript runner"), r.all.slice(-300)]).toEqual([String(given), true, true, false, r.all.slice(-300)]);
      expect([String(given), flowJson(b).recipe]).toEqual([String(given), "implement"]);
    }
  });

  t("the switch: `typescript`: the words go to the old runner", () => {
    const full = door(["--dry-run", "add a URL bar"], { env: { ADW_RUNNER: "typescript" } });
    expect([full.code, full.err.includes("[dry-run] Orchestrator command:"), full.err.includes("adw-plan-review-build-patch.ts"), full.err.includes("ADW_RUNNER=typescript: the TypeScript runner")]).toEqual([0, true, true, true]);
    // `--plan` becomes the script the old launcher reads for a planning.
    const plan = door(["--plan", "--dry-run", "add a URL bar"], { env: { ADW_RUNNER: "typescript" } });
    expect([plan.code, plan.err.includes("adw-plan-reviewspec.ts"), plan.err.includes("adw-plan-review-build-patch.ts")]).toEqual([0, true, false]);
    // A dry run of the old runner starts nothing.
    expect(existsSync(join(ROOT, "agents", "adw-state.json"))).toBe(false);
  });

  t("the switch: any other value is refused: exit 2, nothing started, the two values named, on the two doors", () => {
    const engineDoor = door(["--dry-run", "x"], { env: { ADW_RUNNER: "typscript" } });
    expect([engineDoor.code, engineDoor.err.includes("`engine` (the default) or `typescript`"), engineDoor.err.includes("Nothing was started")]).toEqual([2, true, true]);
    const oldDoor = cmd(["bun", "adws/adw-launch.ts", "--dry-run", "x"], { env: { ADW_RUNNER: "Typscript" } });
    expect([oldDoor.code, oldDoor.all.includes("`engine` (the default) or `typescript`"), oldDoor.all.includes("[dry-run] Orchestrator command:")]).toEqual([2, true, false]);
  });

  // -- -- every caller, in the copy where the files of the old runner say so

  t("every caller: `bun run adw <specification>` and the command line of /adw-implement start the engine", () => {
    expect(oldRunnerFiles().length).toBeGreaterThanOrEqual(28);
    expect(existsSync(MARKER)).toBe(false);
    for (const c of callers) {
      const b = source();
      profile(b);
      baseline(b, b.base, []);
      const r = c.run(SPEC_ONE, b, { cwd: COPY, env: { ADW_SWITCH_MARKER: MARKER } });
      // What the copy printed names its file if a caller still went to the old runner.
      expect([c.name, r.all.includes("a file of the TypeScript runner was read"), [0, 1].includes(r.code ?? -1)]).toEqual([c.name, false, true]);
      expectEngineFiles(b, r);
      expect([c.name, flowJson(b).recipe, flowJson(b).graded]).toEqual([c.name, "implement", true]);
    }
  });

  t("every caller: the command line of /adw-plan starts the engine", () => {
    for (const c of plans) {
      const b = source();
      profile(b);
      const r = c.run("", b, { cwd: COPY, env: { ADW_SWITCH_MARKER: MARKER } });
      expect([c.name, r.all.includes("a file of the TypeScript runner was read"), r.code]).toEqual([c.name, false, 0]);
      expectEngineFiles(b, r);
      expect([c.name, flowJson(b).recipe, flowJson(b).graded]).toEqual([c.name, "planning", false]);
    }
  });

  t("every caller: `bun run adw:resume <workspace>` goes on where the run stands", () => {
    const b = source();
    profile(b);
    const first = door(["--plan", "a feature", "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([first.code, started(b)]).toEqual([0, true]);
    const { ws } = workspaceOf(b);
    const again = cmd(["bun", "run", "adw:resume", ws, "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON], { cwd: COPY, env: { ADW_SWITCH_MARKER: MARKER } });
    expect([again.all.includes("a file of the TypeScript runner was read"), again.code, again.all.includes("adw-launch:"), again.all.includes("Orchestrator")]).toEqual([false, 0, false, false]);
    // Still the one workspace and the one run: a resume is not a new run, and nothing was started again.
    expect(readdirSync(join(b.agents, ws, "runs")).length).toBe(1);
    expect(existsSync(join(b.agents, ws, "adw-state.json"))).toBe(false);
  });

  // -- -- the engine goes on by itself (SPEC-886): #910 and #911 through the door

  t("SPEC-886: a recipe that HAS a check, graded or not, takes the baseline of main and the command of a row alone from the profile; a recipe without a check takes neither", () => {
    const b = source();
    profile(b, { "--deadline-ms": "3600000", "--check-alone": "bun row.ts {file} {pattern}" }, { baseline: b.caps });
    baseline(b, b.base, []);
    const alone = "'--check-alone' 'bun row.ts {file} {pattern}'";
    // `bugfix` is not graded: until SPEC-886 the door dropped both, and the first real run blocked at its check.
    const bugfix = door(["--dry-run", "--recipe", "bugfix", "x", "--repo", b.src, "--agents-dir", b.agents, ...COMMON]);
    expect(bugfix.all).toEqual(expect.stringContaining("[dry-run] the command of the engine:")); // the door refuses nothing
    expect([bugfix.err.includes(alone), bugfix.err.includes("'--baseline'"), bugfix.err.includes("'--deadline-ms' '3600000'")]).toEqual([true, true, true]);
    const research = door(["--dry-run", "--recipe", "research", "x", "--repo", b.src, "--agents-dir", b.agents, ...COMMON]);
    expect([research.code, research.err.includes(alone), research.err.includes("'--baseline'"), research.err.includes("'--check-verify'")]).toEqual([0, false, false, false]);
    // A recipe without a check is refused a row alone, by its cause.
    const refused = cmd(["bun", BUNDLE, "flow", "preview", "--recipe", "research", "--input", "x", "--check-alone", "bun row.ts {file} {pattern}"]);
    expect([refused.code, refused.all]).toEqual([2, expect.stringContaining("the recipe `research` has no check: --check-alone is refused there")]);
  });

  t("SPEC-886: through the door a run KEEPS the flags of a job the profile gives, with its baseline and its row alone; a resume typed on the engine gives them again", () => {
    const b = source();
    const still = { ADW_SWITCH_MARKER: MARKER, FAKE_MODEL_FAIL: "1", FAKE_MODEL_EXIT: "3" }; // the research names another model: a class that stays
    profile(b, { "--time-ms": "7200000", "--deadline-ms": "3600000", "--check-alone": "bun row.ts {file} {pattern}" }, { baseline: b.caps });
    baseline(b, b.base, []);
    const first = door(["--foreground", "--recipe", "bugfix", "fix the count", "--issue", "7", "--repo", b.src, "--agents-dir", b.agents, ...COMMON], { env: still });
    expect([first.code, started(b)]).toEqual([1, true]); // blocked at its first step, a class the engine does not ask again
    const run = workspaceOf(b);
    const flow = JSON.parse(readFileSync(join(run.dir, "flow.json"), "utf8"));
    expect(flow.job).toEqual([{ k: "--quota-deadline-ms", v: "5000" }, { k: "--deadline-ms", v: "3600000" }]); // the quota deadline of COMMON, and the deadline of the profile
    expect(flow.checks.map((c: { name: string }) => c.name)).toEqual(["verify", "alone"]);
    // Not graded, and it keeps the BASELINE OF MAIN (not the record of none given): its first line names the commit.
    expect(readFileSync(join(run.dir, "baseline.txt"), "utf8")).toContain("# the baseline of main: " + b.base);
    expect(first.all).toContain("the baseline of main: 0 failing name(s) are allowed by name (--baseline)");
    expect(first.all).toContain("asked again by the engine in this run: none");
    // The reservation of the first job of a model: the deadline of the profile, and what it reserves.
    const ledger = () => readdirSync(join(run.dir, "p2-task", "ledger")).sort().map((f) => JSON.parse(readFileSync(join(run.dir, "p2-task", "ledger", f), "utf8")));
    expect(ledger().find((e) => e.kind === "reserved" && e.request === "research.1")).toMatchObject({ deadlineMs: 3600000, timeMs: 3600000 });
    // A resume typed on `flow` (the way a block names), with no flag of a job: the kept deadline reaches every job after.
    const again = cmd(["bun", BUNDLE, "flow", "resume", "--id", run.ws, "--run", run.run, "--agents-dir", b.agents, "--retry", ...COMMON], { env: { ADW_SWITCH_MARKER: MARKER, FAKE_MODEL_REPORTS: "glm-5.4" } });
    expect(again.code).toBe(0); // DONE: the research again, the fix, the check, the review
    const jobs = ledger().filter((e) => e.kind === "reserved" && e.rkind === "delegate");
    expect(jobs.map((e) => e.request)).toEqual(["research.1", "research.2", "fix.1", "review.1"]);
    expect(jobs.every((e) => e.deadlineMs === 3600000)).toBe(true);
    expect(ledger().filter((e) => e.kind === "reserved" && e.rkind === "check").every((e) => e.deadlineMs === 0)).toBe(true); // a check names no deadline
  });

  t("no file of the TypeScript runner is read through the door: after every caller ran in the copy, no file had said so", () => {
    expect(existsSync(MARKER)).toBe(false);
  });

  // -- -- the way back

  t("the way back: with the switch each caller runs the old runner as before (its own words of --dry-run)", () => {
    const back = { ADW_RUNNER: "typescript" };
    const script = cmd(["bun", "run", "adw", "--dry-run", "add a URL bar"], { env: back });
    expect([script.code, script.err.includes("[dry-run] Orchestrator command:"), script.err.includes("adw-plan-review-build-patch.ts")]).toEqual([0, true, true]);
    const resume = cmd(["bun", "run", "adw:resume", "01KVFS25X8", "--dry-run"], { env: back });
    expect([resume.code, resume.err.includes("'--id' '01KVFS25X8'"), resume.err.includes("adw-plan-review-build-patch.ts")]).toEqual([0, true, true]);
    for (const skill of ["adw-implement", "adw-plan"]) {
      const r = runSkill(skill, ["--dry-run", "add a URL bar"], { env: back });
      const scriptOf = skill === "adw-plan" ? "adw-plan-reviewspec.ts" : "adw-plan-review-build-patch.ts";
      // The old launcher names the script it resolved; for a planning that is not the full orchestrator.
      expect([skill, r.code, r.err.includes("/" + scriptOf + "'"), r.err.includes("adw-plan-review-build-patch.ts")]).toEqual([skill, 0, true, skill !== "adw-plan"]);
    }
    // The engine's own door, under the switch: the same old runner.
    const own = door(["--dry-run", "add a URL bar"], { env: back });
    expect([own.code, own.err.includes("adw-plan-review-build-patch.ts")]).toEqual([0, true]);
  });

  t("the way back: an old entry script typed by hand runs as before with the switch", () => {
    const back = { ADW_RUNNER: "typescript" };
    const launcher = cmd(["bun", "adws/adw-launch.ts", "--dry-run", "add a URL bar"], { env: back });
    expect([launcher.code, launcher.err.includes("[dry-run] Orchestrator command:"), launcher.all.includes("adw-launch:")]).toEqual([0, true, false]);
    for (const script of ["adw-plan-review-build-patch.ts", "adw-plan-reviewspec.ts", "adw-plan.ts", "adw-spec-review.ts", "adw-build.ts", "adw-test.ts", "adw-patch-review.ts", "adw-status.ts", "adw-watchdog.ts"]) {
      const r = cmd(["bun", `adws/${script}`, "--help"], { env: back });
      // Each prints its own usage, and none hands over: the engine's usage names the bundle.
      expect([script, r.code, (r.out + r.err).includes("adw-gate.js launch")]).toEqual([script, 0, false]);
    }
  });

  // -- -- an old script typed by hand

  t("an old script typed by hand: four hand over to the door of the engine when the switch is not set", () => {
    const b = source();
    profile(b);
    baseline(b, b.base, []);
    const launcher = cmd(["bun", "adws/adw-launch.ts", SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([[0, 1].includes(launcher.code ?? -1), launcher.all.includes("Orchestrator command"), started(b), launcher.all.slice(-700)]).toEqual([true, false, true, launcher.all.slice(-700)]);
    expect(flowJson(b).recipe).toBe("implement");
    for (const script of ["adw-plan-review-build-patch.ts"]) {
      const c = source();
      profile(c);
      baseline(c, c.base, []);
      const r = cmd(["bun", `adws/${script}`, SPEC_ONE, "--repo", c.src, "--agents-dir", c.agents, "--foreground", ...COMMON]);
      expect([script, [0, 1].includes(r.code ?? -1), started(c), flowJson(c).recipe]).toEqual([script, true, true, "implement"]);
    }
    for (const script of ["adw-plan-reviewspec.ts", "adw-plan.ts"]) {
      const c = source();
      profile(c);
      const r = cmd(["bun", `adws/${script}`, "a feature", "--repo", c.src, "--agents-dir", c.agents, "--foreground", ...COMMON]);
      expect([script, r.code, started(c), flowJson(c).recipe, flowJson(c).graded]).toEqual([script, 0, true, "planning", false]);
    }
  });

  t("an old script typed by hand: the seven the engine has no equivalent for are refused, naming the way back; nothing is started", () => {
    for (const script of ["adw-plan-reviewspec-build.ts", "adw-spec-review.ts", "adw-build.ts", "adw-test.ts", "adw-patch-review.ts", "adw-status.ts", "adw-watchdog.ts"]) {
      const r = cmd(["bun", `adws/${script}`, SPEC_ONE, "--id", "01KVFS25X8"]);
      expect([script, r.code, r.err.includes("ADW_RUNNER=typescript"), r.err.includes(script), r.err.includes("no equivalent")]).toEqual([script, 2, true, true, true]);
    }
    expect(namesUnder(join(ROOT, "agents"))).toBe(defaultAgentsBefore);
  });

  t("an old script typed by hand: a flag of the old runner that the engine does not read is refused, naming the way back", () => {
    for (const flag of ["--remote", "--watchdog", "--chore", "--bug", "--model", "--max-retries", "--from-stage", "--setup-only"]) {
      const r = cmd(["bun", "adws/adw-launch.ts", flag, "x", "--dry-run", "add a URL bar"]);
      expect([flag, r.code, r.all.includes("ADW_RUNNER=typescript"), r.all.includes("Orchestrator command")]).toEqual([flag, 2, true, false]);
    }
  });

  // -- -- a resume

  t("a resume: eight hexadecimal characters go to `flow resume`; a run goes on where it stands", () => {
    const b = source();
    profile(b);
    const first = door(["--plan", "a feature", "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([first.code, started(b)]).toEqual([0, true]);
    const { ws } = workspaceOf(b);
    const dry = door(["--resume", ws, "--repo", b.src, "--agents-dir", b.agents, "--dry-run"]);
    expect([dry.code, dry.err.includes("'flow' 'resume' '--id' '" + ws + "'")]).toEqual([0, true]);
    const again = door(["--resume", ws, "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([again.code, readdirSync(join(b.agents, ws, "runs")).length]).toEqual([0, 1]);
    // The allowances of the profile are not given again at a resume (a run that has them keeps them): the
    // command of a dry run carries none of them.
    expect(dry.err.includes("'--calls'")).toBe(false);
  });

  t("a resume: ten characters of an old workspace go to the old runner, said, whatever the switch says", () => {
    const givens: Record<string, string>[] = [{}, { ADW_RUNNER: "engine" }];
    for (const given of givens) {
      const r = door(["--resume", "01KVFS25X8", "--dry-run"], { env: given });
      expect([r.code, r.err.includes("is of the old runner (a ten-character id)"), r.err.includes("'--id' '01KVFS25X8'"), r.err.includes("adw-plan-review-build-patch.ts")]).toEqual([0, true, true, true]);
    }
  });

  t("refused: an id of another shape", () => {
    for (const id of ["abc", "01KVFS25X", "0F0E0D0C", "adw/2ea7fd08"]) {
      const r = door(["--resume", id, "--dry-run"]);
      expect([id, r.code, r.err.includes("is not a workspace"), r.err.includes("Nothing was started")]).toEqual([id, 2, true, true]);
    }
  });

  // -- -- what a caller gets

  t("what a caller gets: a specification is a graded `implement` with the criteria of its table and the commands and the allowances of the profile", () => {
    const b = source();
    profile(b);
    baseline(b, b.base, []);
    const r = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([[0, 1].includes(r.code ?? -1), started(b)]).toEqual([true, true]);
    const fl = flowJson(b);
    expect([fl.recipe, fl.graded, fl.spec]).toEqual(["implement", true, SPEC_ONE]);
    expect(fl.criteria.map((c: any) => `${c.id}: ${c.text}`)).toEqual(["C-1: the count starts at one", "C-2: nothing else changes"]);
    // The record of the run holds a check for each name the recipe can have; the two of the profile have their command.
    expect(fl.checks.filter((c: any) => c.argv.length > 0).map((c: any) => `${c.name}: ${c.argv.join(" ")}`)).toEqual(["verify: true", "final: true"]);
    const status = JSON.parse(cmd(["bun", BUNDLE, "flow", "status", "--id", workspaceOf(b).ws, "--agents-dir", b.agents, "--json"]).out);
    expect([status.budget.calls.allowance, status.budget.tokens.allowance, status.budget.timeMs.allowance]).toEqual([12, 900000, 3600000]);
    expect(readFileSync(join(workspaceOf(b).dir, "baseline.txt"), "utf8").split("\n")[0]).toBe("# the baseline of main: " + b.base);
  });

  t("what a caller gets: a description with --plan is the recipe `planning`, not graded, and it ends planned", () => {
    const b = source();
    profile(b);
    const r = door(["--plan", "a feature", "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([r.code, r.out.includes("planned"), started(b)]).toEqual([0, true, true]);
    const fl = flowJson(b);
    expect([fl.recipe, fl.graded, fl.request, fl.checks.length]).toEqual(["planning", false, "a feature", 0]);
    // The specification the planning wrote stays in the worktree of the run, uncommitted.
    const wt = readFileSync(join(workspaceOf(b).dir, "worktree.json"), "utf8");
    expect(wt.includes(".adw-")).toBe(true);
  });

  t("what a caller gets: with --recipe, that recipe; a flag of the caller wins over the profile", () => {
    const b = source();
    profile(b);
    const r = door(["--recipe", "research", "what does the count start at", "--calls", "7", "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([r.code, started(b)]).toEqual([0, true]);
    const fl = flowJson(b);
    expect([fl.recipe, fl.graded, fl.request]).toEqual(["research", false, "what does the count start at"]);
    const status = JSON.parse(cmd(["bun", BUNDLE, "flow", "status", "--id", workspaceOf(b).ws, "--agents-dir", b.agents, "--json"]).out);
    // 7: the caller's. The route is still the profile's.
    expect([status.budget.calls.allowance, fl.route]).toEqual([7, "glm-auto"]);
    // The commands of the checks are not given to a recipe that has none.
    expect(fl.checks).toEqual([]);
  });

  // -- -- refused: exit 2, nothing started

  t("refused: a description without --plan or --recipe; nothing given; the work given twice", () => {
    const b = source();
    profile(b);
    for (const args of [["add a URL bar"], ["--plan", "--recipe", "bugfix", "x"], ["a", "b"]]) {
      const r = door([...args, "--repo", b.src, "--agents-dir", b.agents, "--foreground"]);
      expect([args.join(" "), r.code, started(b)]).toEqual([args.join(" "), 2, false]);
    }
    const alone = door(["add a URL bar", "--repo", b.src, "--agents-dir", b.agents]);
    expect([alone.code, alone.err.includes("planned first"), alone.err.includes("Nothing was started")]).toEqual([2, true, true]);
    const none = door(["--repo", b.src, "--agents-dir", b.agents]);
    expect([none.code, none.err.includes("no work was given")]).toEqual([2, true]);
    // A flag of the old runner at the door of the engine.
    const old = door(["--remote", "host", "x", "--repo", b.src, "--agents-dir", b.agents, "--dry-run"]);
    expect([old.code, old.err.includes("ADW_RUNNER=typescript")]).toEqual([2, true]);
  });

  t("refused: a specification without a table `## Criteria`; a path that is not a file", () => {
    const b = source();
    profile(b);
    baseline(b, b.base, []);
    const plain = door([SPEC_PLAIN, "--repo", b.src, "--agents-dir", b.agents, "--foreground"]);
    expect([plain.code, plain.err.includes("no line `## Criteria`"), started(b), plain.all.slice(-700)]).toEqual([2, true, false, plain.all.slice(-700)]);
    const absent = door(["docs/specs/SPEC-9-nope.md", "--repo", b.src, "--agents-dir", b.agents]);
    expect([absent.code, absent.err.includes("no file `docs/specs/SPEC-9-nope.md`")]).toEqual([2, true]);
    // `--plan` with a file that is there: the engine reviews no specification alone.
    const file = door(["--plan", SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents]);
    expect([file.code, file.err.includes("reviews a specification alone")]).toEqual([2, true]);
  });

  t("refused: a specification that is not in the commit the run starts from", () => {
    const b = source();
    profile(b);
    baseline(b, b.base, []);
    // A second commit, and a specification that is only in the working folder.
    writeFileSync(join(b.src, "count.c"), "int n = 1;\n");
    git(b.src, ["commit", "-q", "-am", "second"]);
    const late = join(b.src, "docs", "specs", "SPEC-3-late.md");
    writeFileSync(late, "# SPEC-3 — late\n\n## Criteria\n\n| ID | Criterion | Evidence |\n|---|---|---|\n| C-1 | it is there | a row |\n");
    const r = door(["docs/specs/SPEC-3-late.md", "--repo", b.src, "--agents-dir", b.agents]);
    expect([r.code, r.err.includes("not in the commit the run starts from"), r.err.includes("Commit it first"), started(b)]).toEqual([2, true, true, false]);
    // Committed: the run starts.
    git(b.src, ["add", "-A"]);
    git(b.src, ["commit", "-q", "-m", "third"]);
    baseline(b, git(b.src, ["rev-parse", "HEAD"]), []);
    const ok = door(["docs/specs/SPEC-3-late.md", "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([[0, 1].includes(ok.code ?? -1), started(b), flowJson(b).recipe]).toEqual([true, true, "implement"]);
  });

  t("refused: a profile with a key that is not a flag of the operator, or a key nobody reads, or a file that is not there", () => {
    const b = source();
    baseline(b, b.base, []);
    profile(b, { "--input": "x" });
    const scope = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents]);
    expect([scope.code, scope.err.includes("field `flags.--input`: not a flag of the operator")]).toEqual([2, true]);
    profile(b, {}, { timeout: 4 });
    const stray = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents]);
    expect([stray.code, stray.err.includes("field `timeout`: the profile has `flags` and `baseline`, nothing else")]).toEqual([2, true]);
    const absent = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents, "--profile", join(b.folder, "nope.json")]);
    expect([absent.code, absent.err.includes("is not there")]).toEqual([2, true]);
    expect(started(b)).toBe(false);
  });

  t("refused: a graded run whose base has no baseline names the command that makes it and the nearest ancestor that has one", () => {
    const b = source();
    profile(b);
    // The first commit has a baseline; the base (the second commit) has none.
    baseline(b, b.base, ["a > one"]);
    writeFileSync(join(b.src, "count.c"), "int n = 1;\n");
    git(b.src, ["commit", "-q", "-am", "second"]);
    const head = git(b.src, ["rev-parse", "HEAD"]);
    const r = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents]);
    expect([r.code, started(b)]).toEqual([2, false]);
    // The folder is said as the door reads it: from the root of the checkout, as the profile names it.
    expect([r.err.includes("has no baseline in `"), r.err.includes("/../captures/baselines`.")]).toEqual([true, true]);
    expect(r.err).toContain("bun scripts/main-baseline.ts make --sha " + head);
    expect(r.err).toContain("The nearest ancestor that has one is " + b.base + " (1 commit(s) before the base).");
    // `--baseline-of` names that ancestor.
    const of = door([SPEC_ONE, "--baseline-of", b.base, "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON]);
    expect([[0, 1].includes(of.code ?? -1), started(b)]).toEqual([true, true]);
    expect(readFileSync(join(workspaceOf(b).dir, "baseline.txt"), "utf8")).toContain("a > one");
  });

  t("refused: no ancestor of the base has a baseline; --baseline-of a commit that is not an ancestor", () => {
    const b = source();
    profile(b);
    const none = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents]);
    expect([none.code, none.err.includes("No ancestor of the base has one there either")]).toEqual([2, true]);
    // A commit on another branch is not an ancestor of the base.
    git(b.src, ["checkout", "-q", "-b", "side"]);
    writeFileSync(join(b.src, "side.c"), "int s = 0;\n");
    git(b.src, ["add", "-A"]);
    git(b.src, ["commit", "-q", "-m", "side"]);
    const side = git(b.src, ["rev-parse", "HEAD"]);
    git(b.src, ["checkout", "-q", "main"]);
    // The profile went with the commit of the side branch: on main it is written again.
    profile(b);
    const notAncestor = door([SPEC_ONE, "--baseline-of", side, "--repo", b.src, "--agents-dir", b.agents, "--foreground"]);
    expect([notAncestor.code, notAncestor.err.includes("is not an ancestor of the base"), started(b), notAncestor.all.slice(-700)]).toEqual([2, true, false, notAncestor.all.slice(-700)]);
  });

  // -- -- tmux

  type Call = string[];
  function tmuxCalls(log: string): Call[] {
    if (!existsSync(log)) return [];
    const calls: Call[] = [];
    for (const line of readFileSync(log, "utf8").split("\n").filter((l) => l !== "")) {
      if (line === "call") calls.push([]);
      else calls[calls.length - 1]!.push(line);
    }
    return calls;
  }

  t("tmux: by default one window `adw-<HHMMSS>` of the session `tmax`, created if missing, runs the command of the engine", () => {
    const b = source();
    profile(b);
    baseline(b, b.base, []);
    const log = join(b.folder, "tmux.log");
    const r = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents, ...COMMON], { env: ({ FAKE_TMUX_LOG: log }) });
    expect([r.code, started(b), r.err.includes("Launched in tmux session `tmax`, window `adw-")]).toEqual([0, false, true]);
    const calls = tmuxCalls(log);
    expect(calls.slice(0, 3)).toEqual([["-V"], ["has-session", "-t", "tmax"], ["new-session", "-d", "-s", "tmax"]]);
    const opened = calls[3]!;
    // new-window, the session, the name of the window, the command of the engine.
    expect([opened.length, opened[0], opened[1], opened[2], opened[3]]).toEqual([6, "new-window", "-t", "tmax:", "-n"]);
    expect(opened[4]).toMatch(/^adw-[0-9]{6}$/);
    expect([opened[5]!.startsWith("cd '" + process.cwd() + "' && PATH='"), opened[5]!.includes(` exec '${process.execPath}' '${BUNDLE}' flow 'start' '--graded' '--recipe' 'implement' '--spec' '${SPEC_ONE}'`)]).toEqual([true, true]);
    expect(calls.length).toBe(4);
  });

  t("tmux: --session and --window are honoured; a session that is there is not created again; --foreground opens no window; --dry-run prints and previews, and opens none", () => {
    const b = source();
    profile(b);
    const log = join(b.folder, "tmux.log");
    const named = door(["--plan", "a feature", "--repo", b.src, "--agents-dir", b.agents, "--session", "dev", "--window", "plan-1", ...COMMON], { env: ({ FAKE_TMUX_LOG: log, FAKE_TMUX_HAS: "1" }) });
    expect([named.code, named.err.includes("session `dev`, window `plan-1`")]).toEqual([0, true]);
    expect(tmuxCalls(log)).toEqual([["-V"], ["has-session", "-t", "dev"], ["new-window", "-t", "dev:", "-n", "plan-1", expect.stringContaining("flow 'start' '--recipe' 'planning'")]]);

    const here = door(["--plan", "a feature", "--repo", b.src, "--agents-dir", b.agents, "--foreground", ...COMMON], { env: ({ FAKE_TMUX_LOG: log + ".fore" }) });
    // The last words of the door travel with the row: a run that ends HELD (exit 6) says why there.
    expect([here.code, existsSync(log + ".fore"), started(b), here.all.slice(-1500)]).toEqual([0, false, true, here.all.slice(-1500)]);

    const dry = door(["--plan", "a feature", "--repo", b.src, "--agents-dir", b.agents, "--dry-run", ...COMMON], { env: ({ FAKE_TMUX_LOG: log + ".dry" }) });
    expect([dry.code, existsSync(log + ".dry"), dry.err.includes("[dry-run] the command of the engine:"), dry.out.includes("recipe `planning`: planned")]).toEqual([0, false, true, true]);
    // Still the one workspace: the dry run started nothing (the ledger of the run made is beside it).
    expect(readdirSync(b.agents).filter((n) => /^[0-9a-f]{8}$/.test(n)).length).toBe(1);
  });

  t("tmux: when tmux is not installed, or the window cannot be opened, the door exits 1 and says so", () => {
    const b = source();
    profile(b);
    baseline(b, b.base, []);
    const log = join(b.folder, "tmux.log");
    const none = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents, ...COMMON], { env: ({ FAKE_TMUX_LOG: log, FAKE_TMUX_NO: "1" }) });
    expect([none.code, none.err.includes("tmux is not installed"), started(b)]).toEqual([1, true, false]);
    const failed = door([SPEC_ONE, "--repo", b.src, "--agents-dir", b.agents, ...COMMON], { env: ({ FAKE_TMUX_LOG: log, FAKE_TMUX_FAIL: "1" }) });
    expect([failed.code, failed.err.includes("failed to open the window"), started(b)]).toEqual([1, true, false]);
  });

  // -- -- the tests, and the texts

  t("the tests are classed: `test:adw` runs the list of the engine, `test:adw:typescript` the list of the old runner, and a file in neither is refused", () => {
    const files = readdirSync(join(ROOT, "test", "unit")).filter((f) => f.startsWith("adw-") && f.endsWith(".test.ts"));
    // A list names one path by line; a line that begins with `#` says what the list is.
    const listOf = (path: string): string[] => readFileSync(path, "utf8").split("\n").map((l) => l.trim()).filter((l) => l !== "" && !l.startsWith("#"));
    const engine = listOf(join(ROOT, "adws", "engine", "tests.txt"));
    const old = listOf(join(ROOT, "adws", "typescript-runner-tests.txt"));
    const classed = classAdwFiles(files.map((f) => `test/unit/${f}`), engine, old);
    expect(classed.unclassed).toEqual([]);
    expect([engine.length, old.length, engine.length + old.length, files.length]).toEqual([engine.length, old.length, files.length, files.length]);
    expect(engine).toContain("test/unit/adw-default-switch.test.ts");
    expect(engine).toContain("test/unit/adw-flow.test.ts");
    expect(engine).toContain("test/unit/adw-view.test.ts");
    expect(engine).not.toContain("test/unit/adw-launch.test.ts");
    expect(old).toContain("test/unit/adw-launch.test.ts");
    expect(old).toContain("test/unit/adw-build.test.ts");
    // A file in neither list is named, and nothing is run: the wrapper refuses it.
    const stray = classAdwFiles([...files.map((f) => `test/unit/${f}`), "test/unit/adw-zzz-stray.test.ts"], engine, old);
    expect(stray.unclassed).toEqual(["test/unit/adw-zzz-stray.test.ts"]);
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect([pkg.scripts["test:adw"], pkg.scripts["test:adw:typescript"]]).toEqual(["bun scripts/run-unit-tests.ts --adw", "bun scripts/run-unit-tests.ts --adw-typescript"]);
  });

  t("the texts: the two scripts of package.json name the bundle and no file of the old runner; the command lines of the two skills name `launch`; the old commands appear in them only as the way back", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect([pkg.scripts.adw, pkg.scripts["adw:resume"]]).toEqual([`bun ${BUNDLE_REL} launch`, `bun ${BUNDLE_REL} launch --resume`]);
    for (const skill of ["adw-implement", "adw-plan"]) {
      const text = readFileSync(join(ROOT, ".zcode", "skills", skill, "SKILL.md"), "utf8");
      const command = skillCommand(skill);
      const planning = skill === "adw-plan";
      expect([skill, command.startsWith(`bun ${BUNDLE_REL} launch${planning ? " --plan" : ""} $ARGUMENTS`)]).toEqual([skill, true]);
      // Every line that names a file of the old runner says how it is reached.
      const oldLines = text.split("\n").filter((l) => /adws\/adw-launch\.ts|adws\/adw-plan|adws-modules/.test(l) && !l.includes("ADW_RUNNER=typescript"));
      expect([skill, oldLines]).toEqual([skill, []]);
    }
  });
});
