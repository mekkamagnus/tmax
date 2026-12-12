// adw-workspace.test.ts — the workspace and the run, through the real commands of the
// bundle (RFC-056, checkpoint 4):
//   bun adws/engine/bundle/adw-gate.js ws new|show|issue|relate …   run new|show …
//   bun adws/engine/bundle/adw-gate.js task … --id <workspace> [--run <run>]
// Nothing is launched and no model is called: the ids a case needs are given to the bundle
// through ADW_TEST_IDS (the seam of the host for a deterministic id). Every case uses a
// folder of its own.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
    expect(show.out).toContain("stages: (none yet)");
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
    void FAKE_CODEX;
    void FAKE_CLAUDE;
    void PROMPT_FILE;
    void MON_1359;
  });
});
