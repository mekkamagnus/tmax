// adw-workspace.test.ts — the workspace and the run, through the real commands of the
// bundle (RFC-056, checkpoint 4):
//   bun adws/engine/bundle/adw-gate.js ws new|show|issue|relate …   run new|show …
//   bun adws/engine/bundle/adw-gate.js task … --id <workspace> [--run <run>]
// Nothing is launched and no model is called: the ids a case needs are given to the bundle
// through ADW_TEST_IDS (the seam of the host for a deterministic id). Every case uses a
// folder of its own.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FAKE_CODEX = join(ROOT, "adws", "engine", "fixtures", "quota", "fake-codex");
const FAKE_CLAUDE = join(ROOT, "adws", "engine", "fixtures", "glm", "fake-claude");
const PROMPT_FILE = join(ROOT, "adws", "engine", "fixtures", "glm", "prompt.txt");

const privateFolders: string[] = [];

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

type Run = { code: number | null; out: string; err: string; all: string };

function sandbox(): { folder: string; agents: string; cwd: string; echo: { codex: string; claude: string } } {
  const folder = mkdtempSync(join(tmpdir(), "adw-workspace-test."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  mkdirSync(agents);
  mkdirSync(join(folder, "cwd"));
  return { folder, agents, cwd: join(folder, "cwd"), echo: { codex: join(folder, "codex.jsonl"), claude: join(folder, "claude.jsonl") } };
}

/** One command of the bundle. `ids` are the ids it will hand out, in order. */
function cmd(args: string[], env: Record<string, string> = {}, ids: string[] = []): Run {
  const result = Bun.spawnSync(["bun", BUNDLE, ...args], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...(ids.length > 0 ? { ADW_TEST_HOOKS: "1", ADW_TEST_IDS: ids.join(",") } : {}), ...env },
  });
  const out = result.stdout.toString();
  const err = result.stderr.toString();
  return { code: result.exitCode, out, err, all: out + err };
}

const newWorkspace = (box: ReturnType<typeof sandbox>, description: string, more: string[] = [], ids: string[] = []) =>
  cmd(["ws", "new", "--agents-dir", box.agents, "--description", description, ...more], {}, ids);

/** The id a `ws new` made, from its first line. */
const idOf = (r: Run): string => {
  const found = /^the workspace ([0-9a-f]{8}) is created/m.exec(r.out);
  if (!found?.[1]) throw new Error(`no workspace was made: ${r.all}`);
  return found[1];
};

/** The id a `run new` made, from its first line. */
const runIdOf = (r: Run): string => {
  const found = /^the run ([0-9a-f]{8}) of the workspace ([0-9a-f]{8}) is made/m.exec(r.out);
  if (!found?.[1]) throw new Error(`no run was made: ${r.all}`);
  return found[1];
};

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const names = (path: string): string[] => (existsSync(path) ? readdirSync(path).sort() : []);

const MON_1359 = Date.UTC(2026, 11, 14, 5, 59); // a Monday, outside the peak hours, in Shanghai

type Box = ReturnType<typeof sandbox>;

/** A workspace of the new layout with one run, made through the commands. */
function workspaceWithRun(box: Box, description = "the quota fallback", ids: string[] = ["1a2b3c4d"], runIds: string[] = ["aaaaaaaa"]): { id: string; run: string } {
  const id = idOf(newWorkspace(box, description, [], ids));
  const run = runIdOf(cmd(["run", "new", "--agents-dir", box.agents, "--id", id, "--description", "the first run"], {}, runIds));
  return { id, run };
}

const runPath = (box: Box, id: string, run: string) => join(box.agents, id, "runs", run);

/** The records of the ledger of a task, in their order. */
const records = (dir: string): Record<string, any>[] => names(join(dir, "p2-task", "ledger")).map((n) => json(join(dir, "p2-task", "ledger", n)));

const opened = (box: Box, id: string, run: string | null, calls = 6) =>
  cmd(["task", "open", "--id", id, ...(run ? ["--run", run] : []), "--agents-dir", box.agents, "--calls", String(calls), "--time-ms", "600000", "--tokens", "50000", "--by", "coordinator"]);

const asked = (request: string, question = `who reads the ledger of a task (${request})`) => [
  "--question", question, "--reason", "the fix is one file; the tests run outside the model", "--scope", "adws/engine/src/ADW/Task",
  "--expect", "the one row that fails is changed", "--stop", "when the row is changed, or the deadline", "--estimate-ms", "60000", "--estimate-tokens", "5000",
];

type JobOptions = { route?: string; role?: string; quota?: string; now?: number; glmReports?: string; shadow?: boolean; more?: string[]; question?: string; makes?: string; work?: string; stages?: boolean };

/** A job of a model, asked of the task controls of a run, with the two stand-ins. */
function job(box: Box, id: string, run: string | null, request: string, o: JobOptions = {}): Run {
  const now = o.now ?? MON_1359;
  return cmd(
    ["task", "job", "--id", id, ...(run ? ["--run", run] : []), "--agents-dir", box.agents, "--request", request, "--route", o.route ?? "codex-first", "--role", o.role ?? "build",
      ...asked(request, o.question), "--prompt", PROMPT_FILE, "--cwd", box.cwd, "--now-ms", String(now), "--quota-deadline-ms", "5000", "--deadline-ms", "5000",
      "--codex", FAKE_CODEX, "--glm", FAKE_CLAUDE, ...(o.shadow ? ["--shadow"] : []), ...(o.more ?? [])],
    {
      FAKE_CODEX_QUOTA: o.quota ?? "ok", FAKE_CODEX_JOB: o.work ?? "ok", FAKE_CODEX_NOW_MS: String(now), FAKE_CODEX_ECHO: box.echo.codex,
      FAKE_CLAUDE_SCENARIO: "ok", FAKE_CLAUDE_ECHO: box.echo.claude, FAKE_CLAUDE_REPORTS: o.glmReports ?? "glm-fake",
      ...(o.makes ? { FAKE_CODEX_MAKES: o.makes } : {}),
      ...(o.stages ? { FAKE_CODEX_STAGES: "1" } : {}),
    },
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(ready: () => boolean, limitMs: number, what: string): Promise<void> {
  const until = performance.now() + limitMs;
  while (!ready()) {
    if (performance.now() > until) throw new Error(`waited ${limitMs} ms for ${what}`);
    await sleep(20);
  }
}

describe("adw ws and run: the workspace, the run and their files", () => {
  test("a new workspace: eight lowercase hex characters, its files, and a taken id is skipped", () => {
    const box = sandbox();
    // A folder is in the way of the first id the bundle will hand out.
    mkdirSync(join(box.agents, "a1b2c3d4"));
    const before = Date.now();
    const r = newWorkspace(box, "the quota fallback", ["--repository", "tmax", "--issue", "412", "--issue", "#413"], ["a1b2c3d4", "0f0e0d0c"]);
    expect([r.code, r.all]).toEqual([0, expect.not.stringContaining("adw-ws")]);
    expect(r.out).toContain("the workspace 0f0e0d0c is created");
    expect(r.out).toContain("ADW-ID: 0f0e0d0c");
    expect(names(join(box.agents, "a1b2c3d4"))).toEqual([]); // the folder in the way is not touched
    expect(names(join(box.agents, "0f0e0d0c")).filter((n) => n !== "runs")).toEqual(["relationships.json", "workspace.json"]);
    const w = json(join(box.agents, "0f0e0d0c", "workspace.json"));
    expect(w).toEqual({ schema: 1, id: "0f0e0d0c", createdAt: expect.stringMatching(/^2026-12-1\dT.*Z$/), createdAtMs: expect.any(Number), description: "the quota fallback", repository: "tmax", issues: ["412", "#413"] });
    expect(w.createdAtMs).toBeGreaterThanOrEqual(before);
    expect(w.createdAtMs).toBeLessThanOrEqual(Date.now());
    expect(json(join(box.agents, "0f0e0d0c", "relationships.json"))).toEqual({ schema: 1, parents: [], children: [], related: [], artifacts: [] });
    // With no id given, the id is random: eight lowercase hex characters, and not the one before.
    const second = idOf(newWorkspace(box, "another one"));
    expect(second).toMatch(/^[0-9a-f]{8}$/);
    expect(second).not.toBe("0f0e0d0c");
    // Nothing is a slug.
    expect(existsSync(join(box.agents, "the-quota-fallback"))).toBe(false);
  });

  test("sixteen ids in a row that are taken: refused, and nothing is made", () => {
    const box = sandbox();
    const taken = Array.from({ length: 16 }, (_, i) => (0x10000000 + i).toString(16).padStart(8, "0"));
    for (const id of taken) mkdirSync(join(box.agents, id));
    const r = newWorkspace(box, "no luck", [], taken);
    expect([r.code, r.all]).toEqual([2, expect.stringContaining("no free id for a workspace was found in 16 tries: nothing was made")]);
    expect(names(box.agents)).toEqual(taken.sort());
    for (const id of taken) expect(names(join(box.agents, id))).toEqual([]);
  });

  test("parents, children, related workspaces and documents: each said once, on both sides; a cycle and an unsafe path are refused", () => {
    const box = sandbox();
    const rfc = idOf(newWorkspace(box, "the RFC"));
    const spec = idOf(newWorkspace(box, "the spec it drives", ["--parent", rfc]));
    const review = idOf(newWorkspace(box, "the review"));
    // The parent is on the child, and the child on the parent.
    expect(json(join(box.agents, spec, "relationships.json")).parents).toEqual([rfc]);
    expect(json(join(box.agents, rfc, "relationships.json")).children).toEqual([spec]);
    // Again: nothing is said twice.
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", spec, "--parent", rfc]).code).toBe(0);
    expect(json(join(box.agents, spec, "relationships.json")).parents).toEqual([rfc]);
    expect(json(join(box.agents, rfc, "relationships.json")).children).toEqual([spec]);
    // A cycle: the RFC is made a child of its own spec.
    const cycle = cmd(["ws", "relate", "--agents-dir", box.agents, "--id", rfc, "--parent", spec]);
    expect([cycle.code, cycle.all]).toEqual([2, expect.stringContaining("the link would make a cycle")]);
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", rfc, "--parent", rfc]).all).toContain("a workspace is not its own parent");
    // Related: said on both.
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", rfc, "--related", review]).code).toBe(0);
    expect(json(join(box.agents, rfc, "relationships.json")).related).toEqual([review]);
    expect(json(join(box.agents, review, "relationships.json")).related).toEqual([rfc]);
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", rfc, "--related", review]).code).toBe(0);
    expect(json(join(box.agents, rfc, "relationships.json")).related).toEqual([review]);
    // A document of the repository: by a safe repository-relative path, once by its path.
    const doc = "docs/specs/SPEC-777-quota.md";
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", spec, "--artifact", doc]).code).toBe(0);
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", spec, "--artifact", doc, "--kind", "chore"]).code).toBe(0);
    expect(json(join(box.agents, spec, "relationships.json")).artifacts).toEqual([{ path: doc, kind: "chore", origin: false, registeredAt: expect.stringMatching(/Z$/) }]);
    for (const unsafe of ["../etc/passwd.md", "/etc/passwd.md", "docs/../x.md", "docs//x.md", "docs/x.json", ""]) {
      const bad = cmd(["ws", "relate", "--agents-dir", box.agents, "--id", spec, "--artifact", unsafe]);
      expect([unsafe, bad.code]).toEqual([unsafe, 2]);
    }
    // One link at a time; a workspace that is not there.
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", spec, "--parent", rfc, "--related", review]).all).toContain("one link at a time");
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", spec, "--related", "ffffffff"]).all).toContain("`ffffffff` is not a workspace");
    // What the workspace says of itself.
    const show = cmd(["ws", "show", "--agents-dir", box.agents, "--id", rfc]);
    expect([show.code, show.out]).toEqual([0, expect.stringContaining(`children: ${spec}; related: ${review}`)]);
    expect(show.out).toContain("the trailer of its commits: ADW-ID: " + rfc);
    expect(JSON.parse(cmd(["ws", "show", "--agents-dir", box.agents, "--id", spec, "--json"]).out)).toMatchObject({ id: spec, parents: [rfc], artifacts: [{ path: doc, kind: "chore" }] });
    // A known issue is kept once.
    expect(cmd(["ws", "issue", "--agents-dir", box.agents, "--id", rfc, "--issue", "412"]).code).toBe(0);
    expect(cmd(["ws", "issue", "--agents-dir", box.agents, "--id", rfc, "--issue", "412"]).code).toBe(0);
    expect(json(join(box.agents, rfc, "workspace.json")).issues).toEqual(["412"]);
  });

  test("runs: a new run starts fresh; the one taken is the latest by its recorded time, never by the sort of its id", () => {
    const box = sandbox();
    const id = idOf(newWorkspace(box, "a workspace with runs"));
    // The older run has the greater id: a sort by id would put it last.
    const first = runIdOf(cmd(["run", "new", "--agents-dir", box.agents, "--id", id, "--description", "the first"], {}, ["ffffffff"]));
    const second = runIdOf(cmd(["run", "new", "--agents-dir", box.agents, "--id", id, "--description", "the second"], {}, ["00000000"]));
    expect([first, second]).toEqual(["ffffffff", "00000000"]);
    const ofFirst = json(join(box.agents, id, "runs", first, "run.json"));
    expect(ofFirst).toEqual({ schema: 1, id: first, workspace: id, createdAt: expect.stringMatching(/Z$/), createdAtMs: expect.any(Number), sequence: 1, description: "the first" });
    expect(json(join(box.agents, id, "runs", second, "run.json")).sequence).toBe(2);
    // By the recorded time: the first is the first, the second is the latest.
    const show = cmd(["run", "show", "--agents-dir", box.agents, "--id", id]);
    expect([show.code, show.out]).toEqual([0, expect.stringContaining(`the run ${second} of the workspace ${id} (`)]);
    expect(show.out).toContain("the second");
    expect(show.out).toContain("attempts by stage (0 stage(s))");
    expect(cmd(["run", "show", "--agents-dir", box.agents, "--id", id, "--run", first]).out).toContain("the first");
    expect(names(join(box.agents, id, "runs"))).toEqual([second, first].sort());
    // A run that is not of this workspace, an id that is not a run id, a workspace without runs.
    expect(cmd(["run", "show", "--agents-dir", box.agents, "--id", id, "--run", "12345678"]).all).toContain("has no run `12345678`");
    expect(cmd(["run", "show", "--agents-dir", box.agents, "--id", id, "--run", "../x"]).all).toContain("eight lowercase hex characters");
    const bare = idOf(newWorkspace(box, "no runs yet"));
    expect(cmd(["run", "show", "--agents-dir", box.agents, "--id", bare]).all).toContain("has no run: make one");
    // A run.json that names another workspace is refused, not read.
    writeFileSync(join(box.agents, id, "runs", second, "run.json"), JSON.stringify({ ...ofFirst, id: second, workspace: bare }));
    expect(cmd(["run", "show", "--agents-dir", box.agents, "--id", id]).all).toContain("names another workspace");
  });

  test("the real shape of a workspace of the old layout (01JZX8DRT2): a parent, never written into; a link of related needs both of the new layout", () => {
    const box = sandbox();
    const legacy = "01JZX8DRT2";
    mkdirSync(join(box.agents, legacy));
    writeFileSync(join(box.agents, legacy, "adw-state.json"), "{}");
    // The task controls read it where its files always were.
    expect(cmd(["task", "open", "--agents-dir", box.agents, "--id", legacy, "--calls", "2", "--time-ms", "60000"]).code).toBe(0);
    expect(names(join(box.agents, legacy, "p2-task", "ledger")).length).toBe(1);
    // A parent of a workspace of the new layout.
    const child = idOf(newWorkspace(box, "driven by a workflow of the old runner", ["--parent", legacy]));
    expect(json(join(box.agents, child, "relationships.json")).parents).toEqual([legacy]);
    expect(names(join(box.agents, legacy))).toEqual(["adw-state.json", "p2-task"]); // nothing was written into it
    // A related link needs workspace.json on both sides.
    const related = cmd(["ws", "relate", "--agents-dir", box.agents, "--id", child, "--related", legacy]);
    expect([related.code, related.all]).toEqual([2, expect.stringContaining("is a workspace of the old layout: a link of related workspaces needs workspace.json on both sides")]);
    // What is not the shape of an id of the old layout is not a workspace.
    for (const bad of ["01IZX8DRT2", "01LZX8DRT2", "01OZX8DRT2", "01UZX8DRT2", "01jzx8drt2", "01JZX8DRT"]) {
      const r = newWorkspace(box, "no such parent", ["--parent", bad]);
      expect([bad, r.code]).toEqual([bad, 2]);
      expect(r.all).toContain("is not the id of a workspace");
    }
  });

  test("an id from the test hook that is not eight lowercase hex characters is refused before any path is made of it", () => {
    const box = sandbox();
    // A traversal, a slug, an uppercase id: nothing is made, anywhere.
    for (const bad of ["../../etc", "ZZZZZZZZ", "0F0E0D0C", "0f0e0d0", "0f0e0d0c/runs/x"]) {
      const r = newWorkspace(box, "never made", [], [bad]);
      expect([bad, r.code]).toEqual([bad, 2]);
      expect(r.all).toContain("not eight lowercase hex characters. Nothing is made.");
    }
    expect(names(box.agents)).toEqual([]);
    expect(names(join(box.folder, "etc"))).toEqual([]);
    // The same for a run.
    const id = idOf(newWorkspace(box, "a workspace", [], ["1a2b3c4d"]));
    const bad = cmd(["run", "new", "--agents-dir", box.agents, "--id", id, "--description", "never made"], {}, ["../" + id]);
    expect([bad.code, bad.all]).toEqual([2, expect.stringContaining("for a run`: not eight lowercase hex characters. Nothing is made.")]);
    expect(names(join(box.agents, id))).not.toContain("runs");
    // Off, the hook is not looked at: the id is random.
    const r = cmd(["ws", "new", "--agents-dir", box.agents, "--description", "random all the same"], { ADW_TEST_IDS: "feedface" });
    expect(idOf(r)).toMatch(/^[0-9a-f]{8}$/);
    expect(idOf(r)).not.toBe("feedface");
  });

  test("an id that is unsafe, or a workspace that cannot be read, is refused before anything is touched", () => {
    const box = sandbox();
    const id = idOf(newWorkspace(box, "well formed"));
    const traversal = cmd(["ws", "show", "--agents-dir", box.agents, "--id", "../../etc"]);
    expect([traversal.code, traversal.all]).toEqual([1, expect.stringContaining("is not a name a workspace can have")]);
    expect(traversal.all).not.toContain("/../../etc/workspace.json");
    // A folder shaped like a workspace with no workspace.json: ambiguous.
    mkdirSync(join(box.agents, "a1b2c3d4"));
    expect(cmd(["ws", "show", "--agents-dir", box.agents, "--id", "a1b2c3d4"]).all).toContain("is not a workspace of the new layout");
    expect([cmd(["run", "new", "--agents-dir", box.agents, "--id", "a1b2c3d4"]).code]).toEqual([1]); // refused, and nothing is made in it
    expect(names(join(box.agents, "a1b2c3d4"))).toEqual([]);
    // A file that cannot be read, and one that names another workspace.
    writeFileSync(join(box.agents, id, "workspace.json"), "{");
    expect([cmd(["ws", "show", "--agents-dir", box.agents, "--id", id]).code]).toEqual([1]);
    expect(cmd(["ws", "show", "--agents-dir", box.agents, "--id", id]).all).toContain("workspace.json");
    writeFileSync(join(box.agents, id, "workspace.json"), JSON.stringify({ schema: 1, id: "ffffffff", createdAt: "x", createdAtMs: 1, description: "", repository: "", issues: [] }));
    expect(cmd(["ws", "show", "--agents-dir", box.agents, "--id", id]).all).toContain("ambiguous");
    // Relationships that cannot be read are refused too.
    writeFileSync(join(box.agents, id, "workspace.json"), JSON.stringify({ schema: 1, id, createdAt: "x", createdAtMs: 1, description: "", repository: "", issues: [] }));
    writeFileSync(join(box.agents, id, "relationships.json"), "[]");
    expect(cmd(["ws", "relate", "--agents-dir", box.agents, "--id", id, "--artifact", "docs/x.md"]).all).toContain("relationships.json");
    expect(cmd(["ws", "new", "--agents-dir", box.agents, "--description", "x", "--parent", "zzzzzzzz"]).all).toContain("--parent: `zzzzzzzz` is not the id of a workspace");
    expect(cmd(["ws", "show", "--agents-dir", box.agents]).all).toContain("no --id <workspace>");
    expect(cmd(["ws", "bogus", "--agents-dir", box.agents, "--id", id]).all).toContain("unknown ws command");
    expect(cmd(["ws", "show", "--agents-dir", box.agents, "--id", id, "--bogus"]).all).toContain("unknown argument `--bogus`");
  });
  test("one run from end to end: allocation, a job of a model, the same stage again, a resume, and the next run", () => {
    const box = sandbox();
    const { id, run } = workspaceWithRun(box);
    const dir = runPath(box, id, run);
    // The task is opened in the run: nothing is written at the root of the workspace.
    const open = opened(box, id, run);
    expect([open.code, open.out]).toEqual([0, expect.stringContaining(`the task ${id} (run ${run}) is opened`)]);
    expect(records(dir)[0]).toMatchObject({ kind: "task-opened", workspace: id, run, stage: "", attempt: 0 });
    expect(existsSync(join(box.agents, id, "p2-task"))).toBe(false);

    // A job of a model: Codex, while its plan has capacity. No folder was given for its private
    // files: they are under the attempt of its stage.
    const j1 = job(box, id, run, "j1");
    expect(j1.code).toBe(0); // its folder is not a git repository: no document is looked for (said)
    expect(j1.out).toContain("is not a repository git reads (nothing was stamped)");
    const attempt = join(dir, "stages", "build", "attempt-001");
    expect(names(attempt).sort()).toEqual(["attempt.json", "private"]);
    expect(names(join(attempt, "private")).sort()).toEqual(["answer.md", "job.json", "report.json", "stderr.log", "stdout.jsonl"]); // the report is the stage's live one (RFC-056)
    expect(json(join(attempt, "attempt.json"))).toMatchObject({ schema: 1, attempt: 1, label: "j1" });
    expect(records(dir).map((r) => r.kind)).toEqual(["task-opened", "reserved", "settled"]);
    for (const record of records(dir).slice(1)) expect(record).toMatchObject({ workspace: id, run, stage: "build", attempt: 1 });
    expect(records(dir)[1]).toMatchObject({ request: "j1", provider: "codex", model: "gpt-fake" });
    const firstJob = readFileSync(join(attempt, "private", "job.json"), "utf8");

    // The same stage, again, in the same run: the next number. The first attempt is not touched.
    const j2 = job(box, id, run, "j2", { route: "glm-auto", glmReports: "glm-5.4", question: "what the review left (j2)" });
    expect(j2.code).toBe(0);
    expect(names(join(dir, "stages", "build")).sort()).toEqual(["attempt-001", "attempt-002"]);
    expect(readFileSync(join(attempt, "private", "job.json"), "utf8")).toBe(firstJob);
    expect(json(join(dir, "stages", "build", "attempt-002", "attempt.json"))).toMatchObject({ attempt: 2, label: "j2" });
    expect(records(dir).at(-2)).toMatchObject({ kind: "reserved", request: "j2", provider: "glm", model: "glm-5.4", stage: "build", attempt: 2 });

    // A resume: worked in again, the ledger, the reservations, the identity and the usage are kept.
    const before = records(dir).length;
    const resume = opened(box, id, run);
    expect([resume.code, resume.out]).toEqual([0, expect.stringContaining(`the run ${run} of the workspace ${id} is resumed: its ledger is kept (2 request(s)`)]);
    expect(records(dir)).toHaveLength(before + 1);
    expect(records(dir).at(-1)).toMatchObject({ kind: "resumed", by: "coordinator", workspace: id, run });
    // The first job, asked again when the quota is used up: it keeps its identity; nothing is launched.
    const again = job(box, id, run, "j1", { quota: "primary-exhausted" });
    expect([again.code, again.all]).toEqual([0, expect.stringContaining("is in the ledger already (settled, codex/gpt-fake)")]);
    expect(records(dir)).toHaveLength(before + 1);
    expect(names(join(dir, "stages", "build"))).toEqual(["attempt-001", "attempt-002"]);

    // The status of the run (the latest is taken), and its report from the durable evidence.
    const status = cmd(["task", "status", "--id", id, "--agents-dir", box.agents]);
    expect(status.out).toContain(`workspace ${id}, run ${run}`);
    expect(status.out).toContain("j1 [build/attempt-001] settled codex/gpt-fake (exit 0)");
    const statusJson = JSON.parse(cmd(["task", "status", "--id", id, "--agents-dir", box.agents, "--json"]).out);
    expect(statusJson).toMatchObject({ workspace: id, run });
    expect(statusJson.attempts.map((a: Record<string, any>) => [a.request, a.stage, a.attempt, a.state])).toEqual([["j1", "build", 1, "settled"], ["j2", "build", 2, "settled"]]);
    const report = cmd(["run", "show", "--id", id, "--agents-dir", box.agents, "--run", run]);
    expect([report.code, report.out]).toEqual([0, expect.stringContaining(`the run ${run} of the workspace ${id} (`)]);
    expect(report.out).toContain("worked in again 1 time(s)");
    expect(report.out).toContain("resumed: worked in again by coordinator");
    expect(report.out).toContain("reserved j1 [build/attempt-001]: reserved for build codex/gpt-fake: 1 call, 60000 ms, 5000 tokens");
    expect(report.out).toContain("why: route codex-first: Codex/gpt-fake");
    expect(report.out).toContain("settled j1 [build/attempt-001]: settled (exit 0)");
    expect(report.out).toContain("build: attempt-001 j1 settled codex/gpt-fake (exit 0), 1200 tokens; attempt-002 j2 settled glm/glm-5.4 (exit 0), 650 tokens");
    // The usage, each attempt once; the cost, with the estimates kept apart; the private record read against the ledger.
    expect(report.out).toContain("build, codex, gpt-fake: 1 attempt(s), 1 call(s)");
    expect(report.out).toContain("build, glm, glm-5.4: 1 attempt(s), 1 call(s)");
    expect(report.out).toContain("no credits were reported (2 attempt(s): unknown, never read as zero)");
    const shown = JSON.parse(cmd(["run", "show", "--id", id, "--agents-dir", box.agents, "--run", run, "--json"]).out);
    expect(shown).toMatchObject({ workspace: id, run, sequence: 1, resumed: 1 });
    expect(shown.journal.map((r: Record<string, any>) => r.kind)).toEqual(["task-opened", "reserved", "settled", "reserved", "settled", "resumed"]);
    expect(shown.stages).toEqual([expect.objectContaining({ stage: "build" })]);
    expect(shown.usage.map((g: Record<string, any>) => [g.role, g.provider, g.model, g.attempts, g.tokensCharged, g.creditsKnown, g.creditsUnknown])).toEqual([
      ["build", "codex", "gpt-fake", 1, 1200, null, 1],
      ["build", "glm", "glm-5.4", 1, 650, null, 1],
    ]);
    // The GLM job's CLI estimated 12 milli-USD: kept apart from the credits, and both private records match the ledger.
    expect(shown.cost).toMatchObject({ creditsKnown: null, creditsUnknown: 2, sources: [], estimatesMilliUsd: 12 });
    expect(shown.cost.evidence.map((e: Record<string, any>) => [e.stage, e.attempt, e.request, e.tool, e.model, e.tokens, e.estimatedMilliUsd, e.matchesLedger])).toEqual([
      ["build", 1, "j1", "adw-codex", "gpt-fake", 1200, null, true],
      ["build", 2, "j2", "adw-glm", "glm-5.4", 650, 12, true],
    ]);
    expect(report.out).toContain("12 milli-USD over 1 job(s) (an estimate by a price table: not credits, and no bill)");
    expect(report.out).toContain("build/attempt-002 j2: adw-glm, the model glm-5.4, 650 tokens (the same as in the ledger); the estimate of the CLI: 12 milli-USD");
    // No prompt, no answer and no raw output in the report.
    expect(JSON.stringify(shown)).not.toContain("PROMPT-MARKER-7f3a");
    expect(JSON.stringify(shown)).not.toContain("ANSWER-CODEX-MARKER-5b2a");

    // The next run starts fresh; the first is where it was.
    const firstKept = records(dir).map((r) => r.seq).join(",");
    const second = runIdOf(cmd(["run", "new", "--agents-dir", box.agents, "--id", id, "--description", "the second run"], {}, ["bbbbbbbb"]));
    expect(second).toBe("bbbbbbbb");
    expect(opened(box, id, null).out).toContain(`the task ${id} (run ${second}) is opened`);
    expect(records(runPath(box, id, second)).map((r) => r.kind)).toEqual(["task-opened"]);
    expect(names(join(runPath(box, id, second), "stages"))).toEqual([]);
    expect(records(dir).map((r) => r.seq).join(",")).toBe(firstKept);
    // Either run is worked in by its id.
    expect(cmd(["task", "status", "--id", id, "--agents-dir", box.agents, "--run", run]).out).toContain("2 requests");
    expect(cmd(["task", "status", "--id", id, "--agents-dir", box.agents]).out).toContain("0 requests");
    // A workspace with no run yet is refused for the task commands, and says what to do.
    const bare = idOf(newWorkspace(box, "no run"));
    expect([cmd(["task", "status", "--id", bare, "--agents-dir", box.agents]).code]).toEqual([2]);
    expect(cmd(["task", "status", "--id", bare, "--agents-dir", box.agents]).all).toContain("has no run: make one");
    expect(cmd(["task", "status", "--id", id, "--agents-dir", box.agents, "--run", bare]).all).toContain("has no run");
  });

  test("what is refused or not launched leaves nothing in a run: a shadow, a denial, a quota that cannot be read", () => {
    const box = sandbox();
    const { id, run } = workspaceWithRun(box);
    const dir = runPath(box, id, run);
    opened(box, id, run);
    const before = records(dir).length;
    // The shadow of a job and of a request: nothing written, nothing taken, nothing started.
    const shadow = job(box, id, run, "j1", { shadow: true });
    expect([shadow.code, shadow.all]).toEqual([0, expect.stringContaining("nothing was written and nothing was started")]);
    expect(cmd(["task", "shadow", "--id", id, "--run", run, "--agents-dir", box.agents, "--request", "s1", "--kind", "search", "--question", "q", "--target", "x", "--estimate-ms", "1000", "--estimate-tokens", "500", "--", "true"]).code).toBe(0);
    expect(existsSync(join(dir, "stages"))).toBe(false);
    expect(records(dir)).toHaveLength(before);
    // A request that is denied after its attempt was taken: the attempt and its empty stage are given back.
    const denied = job(box, id, run, "j1", { quota: "stale" });
    expect([denied.code, denied.all]).toEqual([2, expect.stringContaining("the reading is stale")]);
    expect(existsSync(join(dir, "stages"))).toBe(false);
    expect(records(dir)).toHaveLength(before);
    // The same question asked twice: the second is a duplicate assignment (denied by the ledger).
    expect(job(box, id, run, "j1").code).toBe(0);
    const duplicate = job(box, id, run, "j9", { question: "who reads the ledger of a task (j1)" });
    expect([duplicate.code, duplicate.all]).toEqual([4, expect.stringContaining("duplicate-assignment")]);
    expect(names(join(dir, "stages", "build"))).toEqual(["attempt-001"]);
    expect(names(join(dir, "stages"))).toEqual(["build"]);
    expect(records(dir).at(-1)).toMatchObject({ kind: "denied", request: "j9", stage: "", attempt: 0 });
    // A stage that is not a name a stage can have is refused before anything, in a shadow too.
    expect(job(box, id, run, "j5", { more: ["--stage", "Bad Name"], shadow: true }).all).toContain("--stage is one to thirty-two lowercase letters");
    expect(job(box, id, run, "j5", { more: ["--stage", "../x"] }).code).toBe(2);
    // A stage given is kept on the record.
    expect(job(box, id, run, "j6", { role: "build", more: ["--stage", "spec-build"], question: "a stage of its own (j6)" }).code).toBe(0);
    expect(records(dir).at(-2)).toMatchObject({ kind: "reserved", request: "j6", stage: "spec-build", attempt: 1 });
    // A request of the controls that is not a job, in a run: its stage is its kind.
    const search = cmd(["task", "ask", "--id", id, "--run", run, "--agents-dir", box.agents, "--request", "s1", "--kind", "search", "--question", "q", "--target", "x", "--estimate-ms", "1000", "--estimate-tokens", "500", "--", "sh", "-c", "echo found"]);
    expect(search.code).toBe(0);
    expect(records(dir).at(-2)).toMatchObject({ kind: "reserved", request: "s1", stage: "search", attempt: 1 });
    expect(json(join(dir, "stages", "search", "attempt-001", "attempt.json"))).toMatchObject({ attempt: 1, label: "s1" });
  });

  test("the reservation of a dead worker keeps its attempt; its reconciliation writes the stage and the number on the settlement", 60000, async () => {
    const box = sandbox();
    const { id, run } = workspaceWithRun(box);
    const dir = runPath(box, id, run);
    opened(box, id, run);
    const slow = join(box.folder, "slow.sh");
    writeFileSync(slow, "sleep 20\n");
    const worker = Bun.spawn(["bun", BUNDLE, "task", "ask", "--id", id, "--run", run, "--agents-dir", box.agents, "--request", "w1", "--kind", "search", "--question", "q", "--target", "x", "--estimate-ms", "9000", "--estimate-tokens", "500", "--", "sh", slow], {
      cwd: ROOT, stdout: "pipe", stderr: "pipe", env: { ...process.env },
    });
    const pidFile = join(dir, "p2-task", "receipts", "w1.pid");
    const said = async () => ((await new Response(worker.stdout).text()) + (await new Response(worker.stderr).text())).slice(0, 600);
    await waitFor(() => existsSync(pidFile), 5000, `the child to start; the worker said: ${await Promise.race([said(), sleep(1500).then(() => "(no end in 1500 ms: still running)")])}; the ledger holds ${records(dir).map((r) => r.kind).join(",")}; the run folder holds ${existsSync(dir) ? readdirSync(join(dir, "p2-task")).join(",") : "(no run folder)"}`);
    const child = Number(readFileSync(pidFile, "utf8").trim());
    process.kill(worker.pid, "SIGKILL");
    process.kill(child, "SIGKILL");
    await worker.exited;
    await waitFor(() => {
      try {
        process.kill(child, 0);
        return false;
      } catch {
        return true;
      }
    }, 5000, "the child to be gone");
    expect(records(dir).at(-1)).toMatchObject({ kind: "reserved", request: "w1", stage: "search", attempt: 1 });
    expect(names(join(dir, "stages", "search"))).toEqual(["attempt-001"]);
    // A second request of that stage takes the next number while the first is still open.
    expect(cmd(["task", "ask", "--id", id, "--run", run, "--agents-dir", box.agents, "--request", "w2", "--kind", "search", "--question", "q2", "--target", "x", "--estimate-ms", "1000", "--estimate-tokens", "500", "--", "true"]).code).toBe(0);
    expect(names(join(dir, "stages", "search"))).toEqual(["attempt-001", "attempt-002"]);
    const reconciled = cmd(["task", "reconcile", "--id", id, "--run", run, "--agents-dir", box.agents, "--request", "w1"]);
    expect(reconciled.code).toBe(0);
    const settled = records(dir).at(-1);
    expect(settled).toMatchObject({ kind: "settled", request: "w1", how: "abandoned", stage: "search", attempt: 1, workspace: id, run });
    const report = JSON.parse(cmd(["run", "show", "--id", id, "--agents-dir", box.agents, "--json"]).out);
    expect(report.stages.find((s: Record<string, any>) => s.stage === "search").attempts.map((a: Record<string, any>) => [a.attempt, a.request, a.state])).toEqual([[1, "w1", "settled"], [2, "w2", "settled"]]);
  });

  test("old and new side by side: a task of the old layout keeps its files and its records as they were", () => {
    const box = sandbox();
    // The real shape of a workspace of the old runner.
    const legacy = "01JZX8DRT2";
    mkdirSync(join(box.agents, legacy));
    const modern = workspaceWithRun(box, "a workspace of the new layout", ["2b3c4d5e"], ["cccccccc"]);
    expect(opened(box, legacy, null).code).toBe(0);
    expect(opened(box, modern.id, modern.run).code).toBe(0);
    const oldDir = join(box.agents, legacy);
    expect(records(oldDir)[0]).toMatchObject({ kind: "task-opened", workspace: legacy, run: "", stage: "", attempt: 0 });
    const search = cmd(["task", "ask", "--id", legacy, "--agents-dir", box.agents, "--request", "s1", "--kind", "search", "--question", "q", "--target", "x", "--estimate-ms", "1000", "--estimate-tokens", "500", "--", "sh", "-c", "echo found"]);
    expect(search.code).toBe(0);
    expect(names(oldDir)).toEqual(["p2-task"]); // no stages, no runs: nothing of the new layout is written
    for (const record of records(oldDir).slice(1)) expect(record).toMatchObject({ workspace: legacy, run: "", stage: "", attempt: 0 });
    // A job of a model in a task of the old layout needs a folder for its private files, as before.
    const noFolder = job(box, legacy, null, "j1", {});
    expect([noFolder.code, noFolder.all]).toEqual([2, expect.stringContaining("a job in a task of the old layout needs one")]);
    expect(names(oldDir)).toEqual(["p2-task"]);
    const withFolder = job(box, legacy, null, "j1", { more: ["--out", join(box.folder, "private-j1")] });
    expect([withFolder.code, withFolder.all]).toEqual([0, expect.not.stringContaining("adw-")]);
    expect(records(oldDir).at(-2)).toMatchObject({ kind: "reserved", request: "j1", provider: "codex", stage: "", attempt: 0 });
    // A record written before these were kept reads as before; one that cannot be read is refused.
    for (const name of names(join(oldDir, "p2-task", "ledger"))) {
      const file = join(oldDir, "p2-task", "ledger", name);
      const { workspace, run, stage, attempt, ...older } = json(file);
      writeFileSync(file, JSON.stringify(older) + "\n");
    }
    expect(cmd(["task", "status", "--id", legacy, "--agents-dir", box.agents]).out).toContain("2 requests");
    expect(cmd(["task", "status", "--id", legacy, "--agents-dir", box.agents, "--json"]).out).toContain(`"run": ""`);
    const last = join(oldDir, "p2-task", "ledger", names(join(oldDir, "p2-task", "ledger")).at(-1) as string);
    const good = json(last);
    writeFileSync(last, JSON.stringify({ ...good, attempt: "1" }) + "\n");
    expect(cmd(["task", "status", "--id", legacy, "--agents-dir", box.agents]).all).toContain("field `attempt`");
    // The report of a run refuses a ledger that cannot be read, and says which record.
    const dir = runPath(box, modern.id, modern.run);
    writeFileSync(join(dir, "p2-task", "ledger", "00000000"), "{\n");
    const report = cmd(["run", "show", "--id", modern.id, "--agents-dir", box.agents]);
    expect([report.code, report.all]).toEqual([1, expect.stringContaining("ledger/00000000)")]); // the file is named
    // The gate stage refuses an id a path cannot be made of.
    expect(cmd(["status", "--id", "../../etc", "--agents-dir", box.agents]).all).toContain("is not a name a workspace can have");
  });
});

describe("adw ws stamp: the mark of a workspace on a document", () => {
  const git = (repo: string, args: string[]) =>
    Bun.spawnSync(["git", "-C", repo, ...args], { stdout: "pipe", stderr: "pipe", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" } });

  /** A folder of its own that is a git repository: where a job of the workflow works. */
  function repository(): Box {
    const box = sandbox();
    const made = git(box.cwd, ["init", "-q"]);
    if (made.exitCode !== 0) throw new Error(`git init did not work: ${made.stderr.toString()}`);
    return box;
  }

  const put = (box: Box, path: string, text: string) => {
    mkdirSync(dirname(join(box.cwd, path)), { recursive: true });
    writeFileSync(join(box.cwd, path), text);
  };
  const got = (box: Box, path: string) => readFileSync(join(box.cwd, path), "utf8");
  const stamp = (box: Box, id: string, path: string, more: string[] = []) => cmd(["ws", "stamp", "--agents-dir", box.agents, "--id", id, "--path", path, "--repo", box.cwd, ...more]);
  const artifacts = (box: Box, id: string) => json(join(box.agents, id, "relationships.json")).artifacts as Array<Record<string, any>>;
  /** The first of a list: when there is none, the case fails and says so. */
  const firstOf = <T>(xs: T[] | undefined, what: string): T => {
    if (!xs || xs.length === 0) throw new Error(`no ${what} to read`);
    return xs[0] as T;
  };
  const lines = (xs: string[]) => xs.join("\n") + "\n";

  const RFC = "docs/rfcs/RFC-056-purescript-adw.md";
  const withYaml = lines(["---", "number: 56", "title: \"RFC-056: the PureScript runner\"", "estimate: 1.5", "owner: 'someone'", "---", "# RFC-056", "", "The goal of it."]);

  test("a document made outside the runner: stamped once; its number, its title and its text stay as they are; it is an artifact of the workspace", () => {
    const box = sandbox();
    const id = idOf(newWorkspace(box, "the RFC", [], ["1a2b3c4d"]));
    put(box, RFC, withYaml);
    const first = stamp(box, id, RFC, ["--issue", "412"]);
    const originLine = "stamped " + RFC + " (rfc): this workspace is its origin (`adw_id: " + id + "`)";
    expect([first.code, first.out]).toEqual([0, expect.stringContaining(originLine)]);
    expect(first.out).toContain("ADW-ID: " + id);
    expect(got(box, RFC)).toBe(lines(["---", `adw_id: ${id}`, "number: 56", "title: \"RFC-056: the PureScript runner\"", "estimate: 1.5", "owner: 'someone'", "---", "# RFC-056", "", "The goal of it."]));
    // Again: nothing to add, and the file is the same.
    const again = stamp(box, id, RFC);
    expect([again.code, again.out]).toEqual([0, expect.stringContaining(`already marked, nothing to add: ${RFC}`)]);
    expect(got(box, RFC)).toBe(lines(["---", `adw_id: ${id}`, "number: 56", "title: \"RFC-056: the PureScript runner\"", "estimate: 1.5", "owner: 'someone'", "---", "# RFC-056", "", "The goal of it."]));
    expect(artifacts(box, id)).toEqual([{ path: RFC, kind: "rfc", origin: true, registeredAt: expect.stringMatching(/Z$/) }]);
    expect(json(join(box.agents, id, "workspace.json")).issues).toEqual(["412"]); // a known issue, kept with the document
    expect(cmd(["ws", "show", "--agents-dir", box.agents, "--id", id]).out).toContain(`${RFC} (rfc, made by this workspace)`);
    // A document with no YAML at its head gets one, and nothing else changes.
    put(box, "docs/specs/SPEC-777-quota.md", "# Spec\n\nBody\n");
    expect(stamp(box, id, "docs/specs/SPEC-777-quota.md").code).toBe(0);
    expect(got(box, "docs/specs/SPEC-777-quota.md")).toBe(`---\nadw_id: ${id}\n---\n# Spec\n\nBody\n`);
    expect(artifacts(box, id).map((a) => [a.path, a.kind, a.origin])).toEqual([[RFC, "rfc", true], ["docs/specs/SPEC-777-quota.md", "spec", true]]);
  });

  test("the origin is never reassigned: a document another workspace made keeps it, and this one goes among its related ones; quoted and numeric values stay", () => {
    const box = sandbox();
    const one = idOf(newWorkspace(box, "the first", [], ["1a2b3c4d"]));
    const two = idOf(newWorkspace(box, "the second", [], ["2b3c4d5e"]));
    put(box, RFC, `---\nadw_id: ${one}\ntitle: T\n---\nBody\n`);
    const r = stamp(box, two, RFC);
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("another workspace is its origin: this one is among its `related_adws`")]);
    expect(got(box, RFC)).toBe(`---\nadw_id: ${one}\nrelated_adws:\n  - ${two}\ntitle: T\n---\nBody\n`);
    expect(firstOf(artifacts(box, two), "artifact").origin).toBe(false); // a document of the second workspace, which did not make it
    expect(artifacts(box, one)).toEqual([]); // the first was not told of it: it only made the document
    // Stamped by its own workspace afterwards: still its own, and both are said.
    expect(stamp(box, one, RFC).code).toBe(0);
    expect(got(box, RFC)).toBe(`---\nadw_id: ${one}\nrelated_adws:\n  - ${two}\ntitle: T\n---\nBody\n`);
    expect(firstOf(artifacts(box, one), "artifact").origin).toBe(true);
    expect(firstOf(artifacts(box, two), "artifact").origin).toBe(false);
    // Quoted and numeric origins, and other quoted or numeric values, stay byte for byte.
    put(box, "docs/adrs/ADR-0001-quoted.md", "---\nadw_id: \"01JZX8DRT2\"\nweight: 07\nratio: 0.5\n---\nB\n");
    expect(stamp(box, two, "docs/adrs/ADR-0001-quoted.md").code).toBe(0);
    expect(got(box, "docs/adrs/ADR-0001-quoted.md")).toBe(`---\nadw_id: "01JZX8DRT2"\nrelated_adws:\n  - ${two}\nweight: 07\nratio: 0.5\n---\nB\n`);
    put(box, "docs/adrs/ADR-0002-numeric.md", "---\nadw_id: 0123456789\n---\nB\n");
    expect(stamp(box, two, "docs/adrs/ADR-0002-numeric.md").code).toBe(0);
    expect(got(box, "docs/adrs/ADR-0002-numeric.md")).toBe(`---\nadw_id: 0123456789\nrelated_adws:\n  - ${two}\n---\nB\n`);
    // A list that is there is only added to.
    put(box, "docs/adrs/ADR-0003-list.md", `---\nadw_id: ${one}\nrelated_adws: ['33334444']\n---\nB\n`);
    expect(stamp(box, two, "docs/adrs/ADR-0003-list.md").code).toBe(0);
    expect(got(box, "docs/adrs/ADR-0003-list.md")).toBe(`---\nadw_id: ${one}\nrelated_adws: ['33334444', ${two}]\n---\nB\n`);
    // A workspace whose id is all digits is written quoted: YAML would read a bare number.
    const digits = idOf(newWorkspace(box, "all digits", [], ["12345678"]));
    put(box, "docs/specs/SPEC-0005-digits.md", "B\n");
    expect(stamp(box, digits, "docs/specs/SPEC-0005-digits.md").code).toBe(0);
    expect(got(box, "docs/specs/SPEC-0005-digits.md")).toBe("---\nadw_id: \"12345678\"\n---\nB\n");
  });

  test("a parent workflow: a spec made in another ADW carries the RFC that drives it among its related workspaces", () => {
    const box = sandbox();
    const rfc = idOf(newWorkspace(box, "the RFC", [], ["aaaaaaaa"]));
    const spec = idOf(newWorkspace(box, "the spec it drives", ["--parent", rfc], ["bbbbbbbb"]));
    put(box, "docs/specs/SPEC-777-quota.md", "---\ntitle: the spec\n---\nBody\n");
    const r = stamp(box, spec, "docs/specs/SPEC-777-quota.md");
    expect([r.code, r.out]).toEqual([0, expect.stringContaining("among its related workspaces: " + rfc)]);
    expect(got(box, "docs/specs/SPEC-777-quota.md")).toBe(`---\nadw_id: ${spec}\nrelated_adws:\n  - ${rfc}\ntitle: the spec\n---\nBody\n`);
    expect(json(join(box.agents, spec, "relationships.json"))).toMatchObject({ parents: [rfc], artifacts: [{ path: "docs/specs/SPEC-777-quota.md", origin: true }] });
    expect(json(join(box.agents, rfc, "relationships.json")).children).toEqual([spec]);
    // A workflow of the old runner can be the parent: its id goes among the related ones.
    mkdirSync(join(box.agents, "01JZX8DRT2"));
    const child = idOf(newWorkspace(box, "the child of an old workflow", ["--parent", "01JZX8DRT2"], ["cccccccc"]));
    put(box, "docs/bugs/BUG-0009-old-parent.md", "B\n");
    expect(stamp(box, child, "docs/bugs/BUG-0009-old-parent.md").code).toBe(0);
    expect(got(box, "docs/bugs/BUG-0009-old-parent.md")).toBe(`---\nadw_id: ${child}\nrelated_adws:\n  - 01JZX8DRT2\n---\nB\n`);
  });

  test("what is unsafe or cannot be read is refused, and the file is left as it was", () => {
    const box = sandbox();
    const id = idOf(newWorkspace(box, "the RFC", [], ["1a2b3c4d"]));
    const untouched: [string, string][] = [
      ["docs/rfcs/RFC-0001-open.md", "---\ntitle: never closed\nBody\n"],
      ["docs/rfcs/RFC-0002-scalar.md", "---\nadw_id: 1a2b3c4d\nrelated_adws: not-a-list\n---\nB\n"],
      ["docs/rfcs/RFC-0003-origin.md", "---\nadw_id: not-an-id\n---\nB\n"],
      ["docs/rfcs/RFC-0006-empty-origin.md", "---\nadw_id:\n---\nB\n"],
      ["docs/rfcs/RFC-0007-twice.md", "---\nadw_id: 1b1b1b1b\nadw_id: 3c3c3c3c\n---\nB\n"],
      ["docs/rfcs/RFC-0008-related-twice.md", "---\nadw_id: 1b1b1b1b\nrelated_adws: []\nrelated_adws: []\n---\nB\n"],
      ["docs/rfcs/RFC-0009-related-id.md", "---\nadw_id: 1b1b1b1b\nrelated_adws: [RFC-056]\n---\nB\n"],
    ];
    for (const [path, text] of untouched) {
      put(box, path, text);
      const r = stamp(box, id, path);
      expect([path, r.code, r.all]).toEqual([path, 2, expect.stringContaining("nothing is stamped and the file is left as it is")]);
      expect([path, got(box, path)]).toEqual([path, text]);
    }
    // A document with CRLF keeps its ends of lines.
    const crlf = ["---", "number: 56", "---", "# RFC", "Body", ""].join("\r\n") + "\r\n";
    put(box, "docs/rfcs/RFC-0010-crlf.md", crlf);
    expect(stamp(box, id, "docs/rfcs/RFC-0010-crlf.md").code).toBe(0);
    expect(got(box, "docs/rfcs/RFC-0010-crlf.md")).toBe(["---", `adw_id: ${id}`, "number: 56", "---", "# RFC", "Body", ""].join("\r\n") + "\r\n");
    expect(stamp(box, id, "docs/rfcs/RFC-0010-crlf.md").out).toContain("already marked, nothing to add");
    // Paths that are not a document of the repository.
    put(box, "docs/rfcs/RFC-0004-there.md", "B\n");
    writeFileSync(join(box.folder, "outside.md"), "B\n"); // beside the repository, not in it
    symlinkSync(join(box.folder, "outside.md"), join(box.cwd, "docs", "rfcs", "RFC-0005-link.md"));
    for (const [path, said] of [["../outside.md", "has an empty part, a `.` or a `..` in it"], ["/etc/passwd.md", "is an absolute path"], ["docs/rfcs/RFC-0006-nope.md", "is not a document that is there"], ["docs/rfcs/RFC-0005-link.md", "it leads out of"]] as const) {
      const r = stamp(box, id, path);
      expect([path, r.code, r.all]).toEqual([path, 2, expect.stringContaining(said)]);
    }
    expect(got(box, "docs/rfcs/RFC-0004-there.md")).toBe("B\n"); // never asked for
    expect(artifacts(box, id).map((a) => a.path)).toEqual(["docs/rfcs/RFC-0010-crlf.md"]); // the one document stamped in this case, and no other
    expect(stamp(box, "ffffffff", RFC).code).toBe(1);
    expect(cmd(["ws", "stamp", "--agents-dir", box.agents, "--id", id]).all).toContain("no --path");
  });

  // (a build of the workflow with its checks and its review through stand-ins: 5 to 7 s on this machine by the Bun that
  // runs it; the default of 5 s of Bun ended it first there; 2026-12-14)
  test("a build of the workflow stamps only the RFC, ADR, spec, BUG and CHORE documents it made: never one that was there, a review, or a shadow", 60_000, () => {
    const box = repository();
    const { id, run } = workspaceWithRun(box, "the spec of the quota fallback", ["1a2b3c4d"], ["aaaaaaaa"]);
    opened(box, id, run);
    // Documents that are there before the job: one the repository knows, one it does not track
    // yet (unrelated, untracked), and one it does not track that the job itself will change.
    const oldTracked = "docs/specs/SPEC-001-old.md";
    const oldUntrackedRfc = "docs/rfcs/RFC-0009-untracked.md";
    const oldUntrackedSpec = "docs/specs/SPEC-0010-untracked.md";
    put(box, oldTracked, "---\ntitle: an old spec\n---\nB\n");
    put(box, oldUntrackedRfc, "---\ntitle: somebody's RFC, not this job's\n---\nB\n");
    put(box, oldUntrackedSpec, "before\n");
    git(box.cwd, ["add", oldTracked]);
    const before = [oldTracked, oldUntrackedRfc].map((path) => [path, got(box, path)] as const);
    // The job makes two documents and stages one of them, rewrites the untracked spec that was
    // there, stages it too, and makes files that are not documents of the workflow.
    const made = "docs/specs/SPEC-9000-quota.md,docs/bugs/BUG-0004-staged.md,docs/notes.md,README.md,docs/specs/draft.md";
    const j1 = job(box, id, run, "j1", { makes: `${made},${oldUntrackedSpec}`, stages: true });
    expect([j1.code, j1.all]).toEqual([0, expect.not.stringContaining("NOT stamped")]);
    expect(j1.out).toContain("stamped docs/specs/SPEC-9000-quota.md (spec)");
    expect(j1.out).toContain("stamped docs/bugs/BUG-0004-staged.md (bug)"); // staged by the job: found like an untracked one
    expect(j1.out.split("\n").filter((line) => line.startsWith("stamped "))).toHaveLength(2);
    for (const [path, text] of before) expect([path, got(box, path)]).toEqual([path, text]); // untouched
    expect(got(box, oldUntrackedSpec)).not.toContain("adw_id");
    expect(git(box.cwd, ["ls-files", "--", "docs"]).stdout.toString()).toContain(oldUntrackedSpec); // staged, and still not claimed
    expect(got(box, "docs/specs/SPEC-9000-quota.md")).toBe(`---\nadw_id: ${id}\n---\n# SPEC-9000-quota.md\n\nThe goal of this document.\n`);
    expect(got(box, "docs/bugs/BUG-0004-staged.md")).toBe(`---\nadw_id: ${id}\n---\n# BUG-0004-staged.md\n\nThe goal of this document.\n`);
    for (const notOne of ["docs/notes.md", "README.md", "docs/specs/draft.md"]) expect(got(box, notOne)).not.toContain("adw_id");
    expect(artifacts(box, id).map((a) => [a.path, a.kind, a.origin])).toEqual([["docs/bugs/BUG-0004-staged.md", "bug", true], ["docs/specs/SPEC-9000-quota.md", "spec", true]]);
    // A review never stamps: not even a file it should not have made.
    const review = job(box, id, run, "j2", { role: "review", makes: "docs/adrs/ADR-0001-review.md", question: "a review (j2)" });
    expect(review.code).toBe(0);
    expect(existsSync(join(box.cwd, "docs/adrs/ADR-0001-review.md"))).toBe(true); // the file is there…
    expect(got(box, "docs/adrs/ADR-0001-review.md")).not.toContain("adw_id"); // …and carries no mark
    expect(review.out).not.toContain("stamped");
    // A shadow launches nothing: nothing is made and nothing is stamped.
    const shadow = job(box, id, run, "j3", { shadow: true, makes: "docs/adrs/ADR-0002-shadow.md", question: "a shadow (j3)" });
    expect(shadow.code).toBe(0);
    expect(existsSync(join(box.cwd, "docs/adrs/ADR-0002-shadow.md"))).toBe(false);
    expect(shadow.out).not.toContain("stamped");
    // A job that made no document says nothing about any.
    expect(job(box, id, run, "j4", { question: "a job that made nothing (j4)" }).out).not.toContain("stamped");
    // --no-stamp: nothing is looked at.
    expect(job(box, id, run, "j5", { question: "no stamping (j5)", makes: "docs/specs/SPEC-0005-no-stamp.md", more: ["--no-stamp"] }).out).not.toContain("stamped");
    expect(got(box, "docs/specs/SPEC-0005-no-stamp.md")).not.toContain("adw_id");
    // A job that failed stamps nothing.
    const failed = job(box, id, run, "j6", { question: "a job that fails (j6)", makes: "docs/specs/SPEC-9001-failed.md", work: "limit" });
    expect([failed.code, failed.out]).toEqual([1, expect.not.stringContaining("stamped")]);
    // A job in a task of the old layout never stamps: an id there is not a workspace of the new layout.
    const legacy = "01JZX8DRT2";
    mkdirSync(join(box.agents, legacy));
    expect(opened(box, legacy, null).code).toBe(0);
    const old = job(box, legacy, null, "j1", { makes: "docs/specs/SPEC-9002-old.md", more: ["--out", join(box.folder, "private-old")] });
    expect(old.code).toBe(0);
    expect(got(box, "docs/specs/SPEC-9002-old.md")).not.toContain("adw_id");
    expect(artifacts(box, id)).toHaveLength(2);
    // A folder git cannot read: said, and nothing is stamped.
    const plain = sandbox();
    const bare = workspaceWithRun(plain, "not a repository", ["3c3c3c3c"], ["dddddddd"]);
    opened(plain, bare.id, bare.run);
    const said = job(plain, bare.id, bare.run, "j1", { makes: "docs/specs/SPEC-9003-plain.md" });
    expect(said.out).toContain("is not a repository git reads (nothing was stamped)");
  });
});
