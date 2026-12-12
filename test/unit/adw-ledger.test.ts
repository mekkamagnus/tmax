// adw-ledger.test.ts — the durable, committed record of the opt-in PureScript ADW runs in
// the convention of agents/ledger/ (RFC-036; RFC-056, checkpoint 5), through the real
// commands:
//   bun adws/engine/bundle/adw-gate.js task … (the record is written at each transition)
//   bun adws/engine/bundle/adw-gate.js ledger sync|link|end|show|search …
// Every line the commands write is checked with the CANONICAL validator
// (scripts/ledger-schema.ts), and the reader of the convention (scripts/ledger-report.ts)
// is run on the files. The providers are the two stand-ins: no model is called.
import { afterAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { validateLedgerLine } from "../../scripts/ledger-schema.ts";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-gate.js");
const FAKE_CODEX = join(ROOT, "adws", "engine", "fixtures", "quota", "fake-codex");
const FAKE_CLAUDE = join(ROOT, "adws", "engine", "fixtures", "glm", "fake-claude");
const PROMPT_FILE = join(ROOT, "adws", "engine", "fixtures", "glm", "prompt.txt");
const PROMPT_MARKER = "PROMPT-MARKER-7f3a";
const MON_1359 = Date.UTC(2026, 11, 14, 5, 59);

const privateFolders: string[] = [];

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

type Run = { code: number | null; out: string; err: string; all: string };
type Box = { folder: string; agents: string; ledger: string; cwd: string; ws: string; run: string };

/** One command of the bundle. `ids` are the ids it hands out, in order (the hook of a test). */
function cmd(args: string[], env: Record<string, string> = {}, ids: string[] = []): Run {
  const result = Bun.spawnSync(["bun", BUNDLE, ...args], {
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", ...(ids.length > 0 ? { ADW_TEST_HOOKS: "1", ADW_TEST_IDS: ids.join(",") } : {}), ...env },
  });
  const out = result.stdout.toString();
  const err = result.stderr.toString();
  return { code: result.exitCode, out, err, all: out + err };
}

/** A workspace of the new layout with one run whose task is opened, and a git repository as the folder of its jobs. */
function box(withTask = true): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-ledger-test."));
  privateFolders.push(folder);
  const agents = join(folder, "agents");
  const cwd = join(folder, "repo");
  mkdirSync(agents, { recursive: true });
  mkdirSync(cwd);
  const made = Bun.spawnSync(["git", "-C", cwd, "init", "-q"], { stdout: "pipe", stderr: "pipe", env: GIT_ID });
  if (made.exitCode !== 0) throw new Error(`git init did not work: ${made.stderr.toString()}`);
  const ws = /^the workspace ([0-9a-f]{8})/m.exec(cmd(["ws", "new", "--agents-dir", agents, "--description", "a description that is private to the workspace", "--repository", "tmax"], {}, ["1a2b3c4d"]).out)?.[1];
  const run = /^the run ([0-9a-f]{8})/m.exec(cmd(["run", "new", "--agents-dir", agents, "--id", ws ?? "", "--description", "private too"], {}, ["aaaaaaaa"]).out)?.[1];
  if (!ws || !run) throw new Error("no workspace or no run was made");
  const b: Box = { folder, agents, ledger: join(agents, "ledger"), cwd, ws, run };
  if (withTask) expect(opened(b).code).toBe(0);
  return b;
}

const opened = (b: Box) => cmd(["task", "open", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--calls", "12", "--time-ms", "900000", "--tokens", "200000", "--by", "coordinator"]);
const runFile = (b: Box) => join(b.ledger, `adw-${b.ws}-${b.run}.jsonl`);
const wsFile = (b: Box) => join(b.ledger, `adw-${b.ws}.jsonl`);
const text = (path: string): string => (existsSync(path) ? readFileSync(path, "utf8") : "");
const lines = (path: string): string[] => text(path).split("\n").filter((l) => l !== "");
const events = (path: string): Record<string, any>[] => lines(path).map((l) => JSON.parse(l));
const kinds = (path: string): string[] => events(path).map((e) => e.event);

/** Every line of a file must stand the canonical validator of the convention. */
function canonical(path: string): void {
  lines(path).forEach((line, i) => {
    const v = validateLedgerLine(line);
    expect([path.split("/").pop(), i + 1, v.ok, v.ok ? "" : v.errors]).toEqual([path.split("/").pop(), i + 1, true, ""]);
  });
}

type JobOptions = { request?: string; sameQuestionAs?: string; route?: string; role?: string; quota?: string; glmReports?: string; makes?: string; more?: string[]; shadow?: boolean; work?: string; noLedger?: boolean };

/** A job of a model through the task controls, with the two stand-ins. */
function job(b: Box, o: JobOptions = {}): Run {
  const request = o.request ?? "j1";
  return cmd(
    ["task", "job", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", request, "--route", o.route ?? "codex-first", "--role", o.role ?? "build",
      "--question", `a question that is private (${o.sameQuestionAs ?? request})`, "--reason", "private reason", "--scope", "s", "--expect", "e", "--stop", "s",
      "--estimate-ms", "60000", "--estimate-tokens", "5000", "--prompt", PROMPT_FILE, "--cwd", b.cwd,
      ...(o.noLedger ? ["--no-ledger"] : []), ...(o.more ?? []), ...(o.shadow ? ["--shadow"] : []),
      "--quota-deadline-ms", "5000", "--deadline-ms", "5000", "--codex", FAKE_CODEX, "--glm", FAKE_CLAUDE],
    { FAKE_CODEX_QUOTA: o.quota ?? "ok", FAKE_CODEX_JOB: o.work ?? "ok", FAKE_CLAUDE_SCENARIO: "ok", FAKE_CLAUDE_REPORTS: o.glmReports ?? "glm-fake", ...(o.makes ? { FAKE_CODEX_MAKES: o.makes } : {}) },
  );
}

const search = (b: Box, more: string[], extra: string[] = []) => cmd(["ledger", "search", "--ledger-dir", b.ledger, ...more, ...extra]);
const sync = (b: Box, more: string[] = []) => cmd(["ledger", "sync", "--id", b.ws, "--agents-dir", b.agents, ...more]);

/** Nothing of a machine, of a prompt or of a command output is in the committed ledger. */
function privateNothing(b: Box, ...paths: string[]): void {
  for (const path of paths) {
    const t = text(path);
    for (const secret of [PROMPT_MARKER, b.folder, "private description", "private too", "private question", "private reason", "quota read at", "/var/folders", "/Users/", process.env.HOME ?? "~never~"]) {
      expect([path.split("/").pop(), secret, t.includes(secret)]).toEqual([path.split("/").pop(), secret, false]);
    }
  }
}

const GIT_ID = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };

/** A commit of the job's repository with one file, and its full id. */
function commit(b: Box, file: string, content: string, message: string): string {
  mkdirSync(dirname(join(b.cwd, file)), { recursive: true });
  writeFileSync(join(b.cwd, file), content);
  const git = (args: string[], input?: string) => {
    const r = spawnSync("git", ["-C", b.cwd, ...args], { encoding: "utf8", env: GIT_ID, ...(input === undefined ? {} : { input }) });
    if (r.status !== 0) throw new Error(`git ${args.join(" ")} did not work: ${r.stderr}`);
    return r.stdout.trim();
  };
  git(["add", "-A"]);
  git(["commit", "-q", "-m", message]);
  return git(["rev-parse", "HEAD"]);
}

describe("adw ledger: the committed record of PureScript ADW runs", () => {
  test("a run and a job of a model write the ledger of agents at each transition; every line stands the canonical validator", () => {
    const b = box();
    // The opening of the run: its record, and the links of the workspace.
    expect(kinds(runFile(b))).toEqual(["run-start"]);
    expect(kinds(wsFile(b))).toEqual(["workspace-links"]);
    expect(events(runFile(b))[0]).toMatchObject({ label: `adw-${b.ws}-${b.run}`, goal: `workspace ${b.ws}, run ${b.run} (number 1), of the PureScript ADW`, "order-file-ref": `ADW-ID: ${b.ws}` });
    expect(events(runFile(b))[0]?.adw).toMatchObject({ key: "record-0", workspace: b.ws, run: b.run, result: "opened", parents: [], related: [], issues: [], documents: [] });
    // A job of a model: the reservation and the settlement, written by the job itself when it ended.
    const j1 = job(b, { makes: "docs/specs/SPEC-9000-quota.md,docs/notes.md" });
    // Two records of the run, and the links of the workspace (the document the job stamped).
    expect([j1.code, j1.err]).toEqual([0, expect.stringContaining("adw-ledger: 3 record(s) of this run written to agents/ledger")]);
    expect(kinds(runFile(b))).toEqual(["run-start", "unit-start", "telemetry"]);
    const [, unit, usage] = events(runFile(b)) as [Record<string, any>, Record<string, any>, Record<string, any>];
    // The unit is made of ids; who was asked and by which allow-listed route, never the sentence of the route.
    expect(unit).toMatchObject({ unit: `adw-${b.ws}-${b.run}/build/attempt-001` });
    expect(unit.adw).toMatchObject({ key: "record-1", request: "record-1", kind: "delegate", stage: "build", attempt: 1, role: "build", provider: "codex", model: "gpt-fake", calls: 1, "time-reserved-ms": 60000, "tokens-reserved": 5000, route: "codex-first", "route-outcome": "codex", result: "reserved" });
    // The usage: what was reported, and null for what nobody measures. It says which request it is.
    expect(usage).toMatchObject({ event: "telemetry", source: "adw-receipt", "wall-minutes": expect.any(Number), "active-minutes": null, "in-tokens": null, "out-tokens": null, "ctx-remaining-pct": null });
    expect(usage.adw).toMatchObject({ key: "record-2", request: "record-1", role: "build", provider: "codex", route: "codex-first", tokens: 1200, "tokens-reported": true, credits: null, "exit-code": 0, result: "exit-0" });
    // The document the job stamped is among the links of the workspace.
    const links = events(wsFile(b)).at(-1) as Record<string, any>;
    expect(links.adw.documents).toEqual([{ path: "docs/specs/SPEC-9000-quota.md", origin: true }]);
    canonical(runFile(b));
    canonical(wsFile(b));
    privateNothing(b, runFile(b), wsFile(b));
  });

  test("a repeated sync, a resume and a repeated command duplicate no record and no usage", () => {
    const b = box();
    expect(job(b).code).toBe(0);
    const before = [text(runFile(b)), text(wsFile(b))];
    expect(search(b, ["--result", "exit-0"]).out.match(/exit-0/g)?.length).toBe(1);
    expect(sync(b).out).toContain("nothing to append");
    expect(sync(b, ["--run", b.run]).out).toContain("nothing to append");
    expect(opened(b).out).toContain("is resumed");
    expect([text(runFile(b)), text(wsFile(b))]).toEqual(before); // a resume is not a record of the committed ledger
    // The same request asked again launches nothing and writes nothing.
    expect(job(b).out).toContain("is in the ledger already");
    expect([text(runFile(b)), text(wsFile(b))]).toEqual(before);
    expect(events(runFile(b)).filter((e) => e.event === "telemetry")).toHaveLength(1);
  });

  test("a link that changed is recorded by a sync, with no new record of a run; said once", () => {
    const b = box(false);
    const other = /^the workspace ([0-9a-f]{8})/m.exec(cmd(["ws", "new", "--agents-dir", b.agents, "--description", "x"], {}, ["2b3c4d5e"]).out)?.[1] ?? "";
    expect(cmd(["ws", "relate", "--agents-dir", b.agents, "--id", b.ws, "--parent", other]).code).toBe(0);
    expect(sync(b).out).toContain("appended workspace-links");
    expect(cmd(["ws", "issue", "--agents-dir", b.agents, "--id", b.ws, "--issue", "412"]).code).toBe(0);
    expect(cmd(["ws", "issue", "--agents-dir", b.agents, "--id", b.ws, "--issue", "not a number"]).code).toBe(0);
    expect(sync(b).out).toContain("appended workspace-links");
    mkdirSync(join(b.cwd, "docs", "specs"), { recursive: true });
    writeFileSync(join(b.cwd, "docs", "specs", "SPEC-1-a.md"), "B\n");
    expect(cmd(["ws", "stamp", "--agents-dir", b.agents, "--id", b.ws, "--path", "docs/specs/SPEC-1-a.md", "--repo", b.cwd]).code).toBe(0);
    expect(sync(b).out).toContain("appended workspace-links");
    expect(sync(b).out).toContain("nothing to append");
    const all = events(wsFile(b));
    expect(all.map((e) => e.event)).toEqual(["workspace-links", "workspace-links", "workspace-links"]);
    expect(new Set(all.map((e) => e.adw.key)).size).toBe(3);
    const last = all.at(-1) as Record<string, any>;
    expect(last.adw).toMatchObject({ parents: [other], issues: ["412"], documents: [{ path: "docs/specs/SPEC-1-a.md", origin: true }] }); // an issue that is not a number is not copied
    // A child says its parent, and the parent says its child: once the parent is synced, it finds
    // the workspaces it drives in its own committed file, after their folders are gone.
    expect(cmd(["ledger", "sync", "--id", other, "--agents-dir", b.agents]).code).toBe(0);
    expect(events(join(b.ledger, `adw-${other}.jsonl`)).at(-1)?.adw).toMatchObject({ key: expect.any(String), parents: [], children: [b.ws], related: [] });
    const childOf = /^the workspace ([0-9a-f]{8})/m.exec(cmd(["ws", "new", "--agents-dir", b.agents, "--description", "a spec driven by the first", "--parent", b.ws], {}, ["3c4d5e6f"]).out)?.[1] ?? "";
    expect(sync(b).out).toContain("appended workspace-links");
    expect(events(wsFile(b)).at(-1)?.adw).toMatchObject({ parents: [other], children: [childOf] });
    canonical(wsFile(b));
  });

  test("a hold and a denial are escalations by the rule; the reason, which can hold a path of a machine, is not copied", () => {
    const heldBox = box();
    // The receipt names another model than the reserved one: the ledger refuses it, the reservation stays open.
    const held = job(heldBox, { route: "glm-auto", glmReports: "glm-other" });
    expect(held.code).toBe(6);
    expect(held.all).toContain("cannot be settled");
    const escalation = events(runFile(heldBox)).find((e) => e.event === "escalation") as Record<string, any>;
    expect(escalation).toMatchObject({ reason: "blocked", action: "held by the task controls: unknown-outcome" });
    expect(escalation.adw).toMatchObject({ rule: "unknown-outcome", result: "held", request: "record-1", route: "glm-auto", "route-outcome": "glm" });
    expect(heldBox.folder.length).toBeGreaterThan(10);
    expect(text(runFile(heldBox))).not.toContain(heldBox.folder);
    canonical(runFile(heldBox));
    // A request denied by a rule of the controls: a question assigned before.
    const deniedBox = box();
    expect(job(deniedBox).code).toBe(0);
    const denied = job(deniedBox, { request: "j9", sameQuestionAs: "j1" });
    expect([denied.code, denied.all]).toEqual([4, expect.stringContaining("duplicate-assignment")]);
    const refusal = events(runFile(deniedBox)).find((e) => e.event === "escalation") as Record<string, any>;
    expect(refusal).toMatchObject({ reason: "blocked", action: "denied by the task controls: duplicate-assignment" });
    expect(refusal.adw).toMatchObject({ rule: "duplicate-assignment", result: "denied", request: "record-3", stage: "", attempt: 0 });
    // No reservation was taken for it: nothing of a stage is in the file.
    expect(text(runFile(deniedBox))).not.toContain("unit-start  ");
    canonical(runFile(deniedBox));
  });

  test("a commit is linked by its full name after git says it is a commit; nothing of its message is copied; said once", () => {
    const b = box();
    expect(job(b).code).toBe(0);
    const sha = commit(b, "file.txt", "a private subject of the commit\n", "a private subject of the commit");
    const blob = spawnSync("git", ["-C", b.cwd, "hash-object", "-w", "--stdin"], { input: "x", encoding: "utf8", env: GIT_ID }).stdout.trim();
    const link = (more: string[]) => cmd(["ledger", "link", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--repo", b.cwd, ...more]);
    expect([link(["--sha", "abcdef"]).code, link(["--sha", (sha.startsWith("0") ? "1" : "0") + sha.slice(1)]).code, link(["--sha", blob]).code]).toEqual([2, 2, 2]);
    expect(kinds(runFile(b))).toEqual(["run-start", "unit-start", "telemetry"]);
    expect(link(["--sha", sha]).out).toContain(`linked the commit ${sha}`);
    expect(events(runFile(b)).at(-1)).toMatchObject({ event: "commit-link", sha, adw: { key: `link-${sha}`, result: "linked", run: b.run } });
    expect(events(runFile(b)).at(-1)!.subject).toBeUndefined();
    const before = text(runFile(b));
    expect(link(["--sha", sha]).out).toContain("already");
    expect(text(runFile(b))).toBe(before);
    canonical(runFile(b));
    privateNothing(b, runFile(b));
  });

  test("a run is accepted only by an outcome recorded as used; its end closes it for good", () => {
    const b = box();
    expect(job(b).code).toBe(0);
    // An exit code of 0 is not an acceptance: nobody recorded an outcome.
    const end = () => cmd(["ledger", "end", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--by", "coordinator"]);
    // First end happens on a second run, where the outcome IS recorded: this one ends unaccepted.
    expect(cmd(["task", "outcome", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", "j1", "--used", "used", "--by", "coordinator"]).code).toBe(0);
    expect(end().out).toContain("is ended");
    const ended = events(runFile(b)).at(-1) as Record<string, any>;
    expect(ended).toMatchObject({ event: "run-end", "units-accepted": 1, "units-blocked": 0, "units-unclassified": 0, totals: { calls: 1, tokens: 1200, "in-tokens": null, "out-tokens": null, credits: null } });
    expect(ended.adw).toMatchObject({ result: "ended", "ended-by": "coordinator" });
    // Not ended a second time; and closed: nothing more is written in it or dispatched in it.
    const before = [text(runFile(b)), text(wsFile(b))];
    expect([end().code, end().all]).toEqual([2, expect.stringContaining("was ended already")]);
    for (const args of [
      ["task", "ask", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", "s9", "--kind", "search", "--question", "q", "--target", "x", "--estimate-ms", "1000", "--estimate-tokens", "500", "--", "true"],
      ["task", "open", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--calls", "12", "--time-ms", "900000", "--tokens", "200000"],
      ["task", "outcome", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", "j1", "--used", "unused", "--by", "coordinator"],
      ["task", "report", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", "j1", "--input", "1", "--output", "1"],
    ]) {
      const r = cmd(args);
      expect([args[1], r.code, r.all]).toEqual([args[1], 2, expect.stringContaining("was ended")]);
    }
    expect(job(b, { request: "j5" }).all).toContain("was ended");
    expect(cmd(["task", "status", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents]).code).toBe(0); // the status is still read
    expect([text(runFile(b)), text(wsFile(b))]).toEqual(before);
    canonical(runFile(b));
    // A new run of the workspace starts with an empty ledger of its own.
    const second = /^the run ([0-9a-f]{8})/m.exec(cmd(["run", "new", "--agents-dir", b.agents, "--id", b.ws], {}, ["bbbbbbbb"]).out)?.[1];
    expect(opened({ ...b, run: second ?? "" }).out).toContain(`(run ${second})`);
    expect(kinds(join(b.ledger, `adw-${b.ws}-${second}.jsonl`))).toEqual(["run-start"]);
    expect(kinds(runFile(b))).toEqual(["run-start", "unit-start", "telemetry", "run-end"]);
  });

  test("a run with a reservation still open does not end, and an exit code of 0 alone claims nothing", () => {
    const b = box();
    // A receipt of another model leaves the reservation open.
    expect(job(b, { route: "glm-auto", glmReports: "glm-other" }).code).toBe(6);
    const end = cmd(["ledger", "end", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--by", "coordinator"]);
    expect([end.code, end.all]).toEqual([2, expect.stringContaining("does not end: 1 reservation(s)")]);
    expect(kinds(runFile(b))).toEqual(["run-start", "unit-start", "escalation"]); // the refused receipt wrote no settlement
    // Reconciled as abandoned, the run ends: nothing was accepted (no outcome was recorded).
    expect(cmd(["task", "reconcile", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", "j1"]).code).toBe(0);
    const ended = cmd(["ledger", "end", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--by", "coordinator"]);
    expect(ended.out).toContain("is ended");
    // The reservation was HELD by the task controls (its escalation is in the ledger): that is the one blocked.
    expect(events(runFile(b)).at(-1)).toMatchObject({ event: "run-end", "units-accepted": 0, "units-blocked": 1, "units-unclassified": 0, totals: expect.objectContaining({ calls: 1 }) });
  });

  test("a check that ended well is not blocked at the end of a run: it is unclassified, as is a job whose outcome nobody recorded (2026-12-13)", () => {
    const b = box();
    const check = cmd(["task", "ask", "--request", "c1", "--kind", "check", "--estimate-ms", "5000", "--estimate-tokens", "100", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--", "true"]);
    expect([check.code, check.all]).toEqual([0, expect.not.stringContaining("escalation")]);
    expect(cmd(["ledger", "end", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--by", "coordinator"]).out).toContain("is ended");
    const ended = events(runFile(b)).at(-1) as Record<string, any>;
    // An exit code of 0 is neither an acceptance nor a block: the reservation is counted as unclassified.
    expect(ended).toMatchObject({ event: "run-end", "units-accepted": 0, "units-blocked": 0, "units-unclassified": 1, totals: expect.objectContaining({ calls: 1 }) });
    expect(ended.adw).toMatchObject({ result: "ended" });
    expect(validateLedgerLine(lines(runFile(b)).at(-1) ?? "").ok).toBe(true);
  });

  test("interrupted or malformed evidence: a missed record is recovered; a file that cannot be read is refused and left as it is", 60000, async () => {
    const b = box();
    expect(job(b).code).toBe(0);
    const good = text(runFile(b));
    // A transition nobody mirrored (the file was lost): the sync writes every record again, once.
    rmSync(runFile(b));
    expect(sync(b).out).toContain("3 record(s) appended");
    expect(text(runFile(b))).toBe(good);
    // A line that is not a record: nothing more is written into the file, and it is said where.
    const broken = `${good}not a record\n`;
    writeFileSync(runFile(b), broken);
    for (const r of [sync(b), search(b, ["--adw", b.ws]), cmd(["ledger", "show", "--adw", b.ws, "--ledger-dir", b.ledger])]) {
      expect([r.code, r.all]).toEqual([2, expect.stringContaining(`adw-${b.ws}-${b.run}.jsonl:4:`)]);
    }
    expect(text(runFile(b))).toBe(broken);
    // A record that is a record of the convention, but not of an ADW, is refused the same way.
    writeFileSync(runFile(b), `${good}{"event":"run-start","ts":"2026-12-12T09:03:11Z","label":"x","goal":"g","model":"m","order-file-ref":"x"}\n`);
    expect(sync(b).all).toContain(":4: no `adw` object");
    // The end of the run while that file cannot be read: the run ends in its own ledger, the
    // record of agents says why it took nothing, and the sync of a repaired file takes it.
    const endWhileBroken = cmd(["ledger", "end", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--by", "coordinator"]);
    expect([endWhileBroken.code, endWhileBroken.out, endWhileBroken.all]).toEqual([2, expect.stringContaining("is ended (record 3 of its ledger)"), expect.stringContaining(".jsonl:4:")]);
    expect(job(b, { request: "j7" }).all).toContain("was ended"); // the end holds although its record was not taken
    writeFileSync(runFile(b), good);
    expect(sync(b).out).toContain("appended run-end (record-3)");
    expect(kinds(runFile(b))).toEqual(["run-start", "unit-start", "telemetry", "run-end"]);
    // A lock a LIVE writer holds (this process): waited for, then refused, named, the file untouched.
    const ended = text(runFile(b));
    const lock = join(b.agents, b.ws, "ledger.lock");
    writeFileSync(lock, `${process.pid}\n`);
    const waitedFrom = performance.now();
    const locked = sync(b);
    expect([locked.code, locked.all, performance.now() - waitedFrom > 1500]).toEqual([2, expect.stringContaining("another writer holds the lock"), true]);
    expect(text(runFile(b))).toBe(ended);
    expect(statSync(lock).size).toBe(`${process.pid}\n`.length);
    // A lock a DEAD writer left (a pid that is not running): taken over, and the lock is gone after.
    rmSync(lock);
    const dead = spawnSync("sh", ["-c", "sleep 0.2"]).pid ?? 0;
    writeFileSync(lock, `${dead}\n`);
    await Bun.sleep(400);
    expect(sync(b).out).toContain("nothing to append");
    expect(existsSync(lock)).toBe(false);
    // The guard a takeover is made under is not left behind either.
    expect(existsSync(`${lock}.takeover`)).toBe(false);
    // A guard a dead writer left with it does not stop the next takeover: it is removed,
    // the lock is taken over, and neither file is left.
    writeFileSync(lock, `${dead}\n`);
    writeFileSync(`${lock}.takeover`, `${dead}\n`);
    expect(sync(b).out).toContain("nothing to append");
    expect([existsSync(lock), existsSync(`${lock}.takeover`)]).toEqual([false, false]);
    // The summary of an end that cannot be read: nothing of it is written.
    const record = join(b.agents, b.ws, "runs", b.run, "p2-task", "ledger");
    const summary = JSON.parse(text(join(record, "00000003")));
    writeFileSync(join(record, "00000003"), JSON.stringify({ ...summary, note: "{not json" }) + "\n");
    rmSync(runFile(b));
    expect([sync(b).code, sync(b).all]).toEqual([2, expect.stringContaining("run-ended): its summary cannot be read")]);
    expect(existsSync(runFile(b))).toBe(false);
  });

  test("two syncs at once write no record twice", async () => {
    const b = box();
    expect(job(b).code).toBe(0);
    const good = text(runFile(b));
    rmSync(runFile(b));
    const env = { ...process.env };
    const both = [1, 2].map(() => Bun.spawn(["bun", BUNDLE, "ledger", "sync", "--id", b.ws, "--agents-dir", b.agents], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env }));
    const codes = await Promise.all(both.map((p) => p.exited));
    const keys = events(runFile(b)).map((e) => e.adw.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual(["record-0", "record-1", "record-2"]);
    expect(text(runFile(b))).toBe(good);
    // One held the lock and wrote; the other either found nothing to do or refused to write under it.
    expect(codes.every((c) => c === 0 || c === 2)).toBe(true);
    expect(existsSync(join(b.agents, b.ws, "ledger.lock"))).toBe(false);
    // The same two, on the lock of a dead writer: both read it dead, and the lock of the
    // one that took it is not removed under it by the other. No record twice, no file left.
    rmSync(runFile(b));
    const lock = join(b.agents, b.ws, "ledger.lock");
    const dead = spawnSync("sh", ["-c", "sleep 0.2"]).pid ?? 0;
    writeFileSync(lock, `${dead}\n`);
    await Bun.sleep(400);
    const onDead = [1, 2, 3].map(() => Bun.spawn(["bun", BUNDLE, "ledger", "sync", "--id", b.ws, "--agents-dir", b.agents], { cwd: ROOT, stdout: "pipe", stderr: "pipe", env }));
    const codesToo = await Promise.all(onDead.map((p) => p.exited));
    const keysToo = events(runFile(b)).map((e) => e.adw.key);
    expect(new Set(keysToo).size).toBe(keysToo.length);
    expect(keysToo.sort()).toEqual(["record-0", "record-1", "record-2"]);
    expect(text(runFile(b))).toBe(good);
    expect(codesToo.every((c) => c === 0)).toBe(true);
    expect([existsSync(lock), existsSync(`${lock}.takeover`)]).toEqual([false, false]);
  });

  test("legacy compatibility: a task of the old layout and the ledgers of the convention are not touched", () => {
    const b = box(false);
    // A ledger of the convention that was there already.
    const old = join(b.ledger, "old-tab-2026-11-20.jsonl");
    mkdirSync(b.ledger, { recursive: true });
    const oldText = '{"event":"run-start","ts":"2026-11-20T09:03:11Z","label":"old-tab","goal":"g","model":"m","order-file-ref":"x"}\n';
    writeFileSync(old, oldText);
    // A task of the old layout: its records never reach the ledger of agents.
    const legacy = "01JZX8DRT2";
    mkdirSync(join(b.agents, legacy));
    expect(opened({ ...b, ws: legacy, run: "" }).code).toBe(0);
    expect(cmd(["task", "ask", "--id", legacy, "--agents-dir", b.agents, "--request", "s1", "--kind", "search", "--question", "q", "--target", "x", "--estimate-ms", "1000", "--estimate-tokens", "500", "--", "true"]).code).toBe(0);
    expect(job({ ...b, ws: legacy, run: "" }, { more: ["--out", join(b.folder, "private-old")] }).code).toBe(0);
    expect(readdirSync(b.ledger)).toEqual(["old-tab-2026-11-20.jsonl"]);
    expect(text(old)).toBe(oldText);
    // The search reads only the files of these ledgers: the old one is neither read nor changed.
    expect(cmd(["ledger", "show", "--adw", b.ws, "--ledger-dir", b.ledger]).code).toBe(1); // the new workspace has no run record yet
    writeFileSync(old, `${oldText}not json at all\n`);
    expect(search(b, ["--adw", b.ws]).out).toContain("no record");
    // The reader of the convention still reads its own ledger, and one of these.
    expect(opened(b).code).toBe(0);
    expect(job(b).code).toBe(0);
    rmSync(old);
    writeFileSync(old, oldText);
    for (const f of [old, runFile(b), wsFile(b)]) {
      const report = spawnSync("bun", [join(ROOT, "scripts", "ledger-report.ts"), f], { cwd: ROOT, encoding: "utf8" });
      expect([f.split("/").pop(), report.status, report.stdout + report.stderr]).toEqual([f.split("/").pop(), 0, expect.stringContaining("# Run scorecard")]);
      expect(report.stdout).toContain("0 invalid");
    }
  });

  test("the committed ledger alone: after the workspace is archived, show and search still answer; writers refuse", () => {
    const b = box();
    expect(job(b, { makes: "docs/specs/SPEC-9000-quota.md" }).code).toBe(0);
    const sha = commit(b, "file.txt", "x\n", "a private subject");
    cmd(["ledger", "link", "--id", b.ws, "--run", b.run, "--sha", sha, "--agents-dir", b.agents, "--repo", b.cwd]);
    cmd(["task", "outcome", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", "j1", "--used", "used", "--by", "coordinator"]);
    cmd(["ws", "issue", "--id", b.ws, "--issue", "412", "--agents-dir", b.agents]);
    cmd(["ledger", "end", "--id", b.ws, "--run", b.run, "--by", "coordinator", "--agents-dir", b.agents]);
    const kept = [text(runFile(b)), text(wsFile(b))];
    rmSync(join(b.agents, b.ws), { recursive: true, force: true });
    expect(existsSync(join(b.agents, b.ws))).toBe(false);
    const show = cmd(["ledger", "show", "--adw", b.ws, "--ledger-dir", b.ledger]);
    expect(show.code).toBe(0);
    expect(show.out).toContain(`run-end  adw=${b.ws} run=${b.run}  ended`);
    expect(show.out).toContain(`commit-link  adw=${b.ws} run=${b.run}  linked  ${sha}`);
    const asJson = JSON.parse(cmd(["ledger", "show", "--adw", b.ws, "--ledger-dir", b.ledger, "--json"]).out);
    // The records of the run and those of its workspace, together, in the order of their time
    // (the links were written when the run opened, when the job stamped its document, and when
    // the issue was kept), whatever file each was read from.
    expect([...asJson.map((e: Record<string, any>) => e.event)].sort()).toEqual(
      [...["run-start", "unit-start", "telemetry", "commit-link", "run-end", "workspace-links", "workspace-links", "workspace-links"]].sort(),
    );
    expect(asJson.map((e: Record<string, any>) => e.ts)).toEqual([...asJson.map((e: Record<string, any>) => e.ts)].sort());
    for (const [more, eventsOf] of [
      [["--issue", "412"], ["run-end", "workspace-links"]], // the issue was kept after the first records
      [["--doc", "docs/specs/SPEC-9000-quota.md"], ["unit-start", "telemetry", "workspace-links", "commit-link", "run-end", "workspace-links"]], // every record written after the stamping: the two records of links too, each where it was written in time
      [["--commit", sha.slice(0, 12)], ["commit-link"]],
      [["--result", "ended"], ["run-end"]],
      [["--result", "exit-0"], ["telemetry"]],
      [["--run", b.run, "--result", "reserved"], ["unit-start"]],
    ] as const) {
      const r = search(b, [...more]);
      expect([more.join(" "), r.code, r.out.split("\n").filter((l) => l.includes("adw=")).map((l) => l.split("  ")[1])]).toEqual([more.join(" "), 0, [...eventsOf]]);
    }
    // Nothing found: said for a reader, an empty list for a machine, and exit 1 both times.
    const none = search(b, ["--doc", "docs/notes.md"]);
    expect([none.code, none.out.trim()]).toEqual([1, "(no record matches)"]);
    const noneJson = search(b, ["--doc", "docs/notes.md", "--json"]);
    expect([noneJson.code, JSON.parse(noneJson.out)]).toEqual([1, []]);
    const noWorkspace = cmd(["ledger", "show", "--adw", "ffffffff", "--ledger-dir", b.ledger, "--json"]);
    expect([noWorkspace.code, JSON.parse(noWorkspace.out)]).toEqual([1, []]);
    expect(cmd(["ledger", "show", "--adw", "ffffffff", "--ledger-dir", b.ledger]).code).toBe(1);
    expect(search(b, []).code).toBe(2);
    // The writers need the workspace: they refuse, and write nothing.
    expect([sync(b).code, sync(b).all]).toEqual([1, expect.stringContaining("is not a workspace")]);
    expect(cmd(["ledger", "show", "--adw", "ffffffff", "--ledger-dir", b.ledger]).code).toBe(1);
    expect([text(runFile(b)), text(wsFile(b))]).toEqual(kept);
    privateNothing(b, runFile(b), wsFile(b));
  });

  test("status, shadow and the queries write nothing; --no-ledger and --ledger-dir are honoured", () => {
    const b = box(false);
    expect(existsSync(b.ledger)).toBe(false); // nothing before a transition
    const ask = (request: string, question: string, more: string[]) =>
      cmd(["task", "ask", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", request, "--kind", "search", "--question", question, "--target", "x", "--estimate-ms", "1000", "--estimate-tokens", "500", ...more, "--", "true"]);
    expect(opened(b).code).toBe(0);
    const before = [text(runFile(b)), text(wsFile(b))];
    expect(cmd(["task", "status", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents]).code).toBe(0);
    expect(cmd(["task", "shadow", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", "s1", "--kind", "search", "--question", "q", "--target", "x", "--estimate-ms", "1000", "--estimate-tokens", "500", "--", "true"]).code).toBe(0);
    expect(job(b, { shadow: true }).code).toBe(0);
    expect(cmd(["ledger", "show", "--adw", b.ws, "--ledger-dir", b.ledger]).code).toBe(0);
    expect(search(b, ["--adw", b.ws]).code).toBe(0);
    expect([text(runFile(b)), text(wsFile(b))]).toEqual(before); // a read never catches a transition up
    // --no-ledger defers: this command writes nothing to the ledger of agents. The next
    // command that mirrors (or a sync) takes every record of the run, these included.
    expect(ask("s1", "q", ["--no-ledger"]).code).toBe(0);
    expect([text(runFile(b)), text(wsFile(b))]).toEqual(before);
    // A usage given by hand is a record of usage too, and is written as one.
    expect(ask("s2", "q2", []).code).toBe(0);
    expect(cmd(["task", "report", "--id", b.ws, "--run", b.run, "--agents-dir", b.agents, "--request", "s2", "--input", "10", "--output", "5"]).code).toBe(0);
    expect(kinds(runFile(b))).toEqual(["run-start", "unit-start", "telemetry", "unit-start", "telemetry", "telemetry"]);
    expect(events(runFile(b)).at(-1)).toMatchObject({ event: "telemetry", source: "adw-report", adw: { key: "record-5", request: "record-3", tokens: 15, result: "reported" } });
    canonical(runFile(b));
    // A folder of the ledger given.
    const elsewhere = join(b.folder, "elsewhere");
    mkdirSync(elsewhere);
    expect(ask("s3", "q3", ["--ledger-dir", elsewhere]).code).toBe(0);
    expect(readdirSync(elsewhere).sort()).toEqual([`adw-${b.ws}-${b.run}.jsonl`, `adw-${b.ws}.jsonl`].sort());
    canonical(join(elsewhere, `adw-${b.ws}-${b.run}.jsonl`));
  });
});
