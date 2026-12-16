// adw-view.test.ts — the ADW view inside tmax (#407, RFC-049; RFC-056, checkpoint 10).
//
// The real mode and its real commands, in editors of this process with private folders:
// M-x `adw`, *ADW* (the runs), the buffer of a run, the buffer of a file, Enter, g, r, q
// and Escape, the prompt of `adw-add-project-root`, and the follow of one second. The
// view is READ ONLY: after every step, what the folders of the PROJECTS OF THE TEST hold
// is compared with what they held — name by name, time by time, byte by byte. The projects
// are private folders; the archived data is a copy of three committed ledgers. No daemon, no socket,
// no process of a workflow is started.
import { afterAll, describe, expect, test } from "bun:test";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";

type Box = { folder: string; roots: string[]; a: string; b: string; c: string; ledgerA: string; openLedger: string; runDir: string };

const ROOT = join(import.meta.dir, "..", "..");
const privateFolders: string[] = [];
const fixtures: EditorFixture[] = [];
afterAll(() => {
  for (const f of fixtures) f.dispose();
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

const T0 = Date.UTC(2026, 11, 12, 19, 41, 8, 154); // 2026-12-12T19:41:08.154Z
const DAY = 86400000;

/** How long ago a time is, as the view writes it (the view reads the real clock). */
const ageOf = (ms: number): string => {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  return `${Math.floor(s / 86400)} d`;
};
const at = (offsetMs: number): string => new Date(T0 + offsetMs).toISOString();

const write = (path: string, text: string, time = T0): void => {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
  utimesSync(path, new Date(time), new Date(time));
};

/** Two ledgers as the PureScript ADW writes them, a ledger of a tab, and the private folder of one run. */
function box(): Box {
  const folder = mkdtempSync(join(tmpdir(), "adw-view-test."));
  privateFolders.push(folder);
  // A folder NAMED like the project, not a door of tmax: written so that the census of the doors
  // (daemon-call-guard-scripts.test.ts) does not read it as one.
  const a = join(folder, `tmax`);
  const b = join(folder, "other-project");
  const c = join(folder, "no-ledger");
  mkdirSync(c);
  const ledgerA = join(a, "agents", "ledger");
  mkdirSync(ledgerA, { recursive: true });
  const adw = (stage: string, kind: string, role: string, extra: Record<string, unknown> = {}) => ({ key: "record-n", workspace: "0f0e0d0c", run: "aaaaaaaa", request: "record-n", kind, stage, attempt: 1, role, provider: kind === "delegate" ? "glm" : "", model: kind === "delegate" ? "glm-5.4" : "", calls: 1, "tokens-reserved": 100000, ...extra });
  const ended = [
    { event: "run-start", ts: at(0), label: "adw-0f0e0d0c-aaaaaaaa", goal: "workspace 0f0e0d0c, run aaaaaaaa (number 1), of the PureScript ADW", model: "not known yet", adw: { key: "record-0", workspace: "0f0e0d0c", run: "aaaaaaaa", result: "opened", issues: ["402"], documents: [] } },
    { event: "unit-start", ts: at(14), unit: "adw-0f0e0d0c-aaaaaaaa/research/attempt-001", adw: adw("research", "delegate", "review", { "time-reserved-ms": 1200000, result: "reserved" }) },
    { event: "telemetry", ts: at(50296), "wall-minutes": 0.838, "in-tokens": null, "out-tokens": null, source: "adw-receipt", adw: adw("research", "delegate", "review", { "time-reserved-ms": 1200000, tokens: 293899, "tokens-reported": true, "cached-tokens": 242432, credits: null, "cost-source": "", "exit-code": 0, how: "receipt", result: "exit-0" }) },
    { event: "unit-start", ts: at(50348), unit: "adw-0f0e0d0c-aaaaaaaa/fix/attempt-001", adw: adw("fix", "delegate", "build", { "time-reserved-ms": 1200000, result: "reserved" }) },
    { event: "telemetry", ts: at(92636), "wall-minutes": 1.54, source: "adw-receipt", adw: adw("fix", "delegate", "build", { "time-reserved-ms": 1200000, tokens: 195471, "tokens-reported": true, "cached-tokens": 153536, credits: 1.25, "cost-source": "a receipt", "exit-code": 0, how: "receipt", result: "exit-0" }) },
    { event: "escalation", ts: at(284838), reason: "blocked", action: "held by the task controls: limit-tokens", adw: { key: "record-12", workspace: "0f0e0d0c", run: "aaaaaaaa", request: "record-12", kind: "check", stage: "verify", attempt: 1, role: "check", rule: "limit-tokens", result: "held", issues: ["402"] } },
    { event: "commit-link", ts: at(285000), sha: "e88489dc642232f4d65b58ed13f1281e953b1c2a", adw: { key: "record-13", workspace: "0f0e0d0c", run: "aaaaaaaa" } },
    { event: "run-end", ts: at(281951), "units-accepted": 2, "units-blocked": 1, totals: { calls: 3, "wall-minutes": 4.699, tokens: null, "credits": null }, adw: { key: "record-14", workspace: "0f0e0d0c", run: "aaaaaaaa", result: "ended", "ended-by": "coordinator", issues: ["402"] } },
  ];
  write(join(ledgerA, "adw-0f0e0d0c-aaaaaaaa.jsonl"), ended.map((e) => JSON.stringify(e)).join("\n") + "\n", T0 + 300000);
  // A run no end is recorded for: follow watches its ledger.
  const openLedger = join(ledgerA, "adw-11111111-bbbbbbbb.jsonl");
  write(openLedger, [
    { event: "run-start", ts: at(400000), label: "adw-11111111-bbbbbbbb", goal: "workspace 11111111, run bbbbbbbb (number 1), of the PureScript ADW \"quoted\" and\na new line", adw: { key: "record-0", workspace: "11111111", run: "bbbbbbbb", result: "opened", issues: ["7"], documents: [] } },
    { event: "unit-start", ts: at(400010), unit: "adw-11111111-bbbbbbbb/research/attempt-001", adw: { key: "record-1", workspace: "11111111", run: "bbbbbbbb", stage: "research", attempt: 1, role: "review", provider: "glm", model: "glm-5.4", result: "reserved" } },
  ].map((e) => JSON.stringify(e)).join("\n") + "\n", T0 + 400010);
  // The links of a workspace: not a run.
  write(join(ledgerA, "adw-0f0e0d0c.jsonl"), JSON.stringify({ event: "workspace-links", ts: at(0), parents: [], children: [] }) + "\n", T0);
  // A ledger of a tab, with lines that are not JSON and a time of its own zone.
  write(
    join(ledgerA, "issue-fix-2026-11-21.jsonl"),
    [
      JSON.stringify({ event: "run-start", ts: "2026-11-21T00:00:00+08:00", label: "issue-fix", goal: "work the board until codex 9+", model: "glm-5.3" }),
      JSON.stringify({ event: "unit-start", ts: "2026-11-21T00:10:00+08:00", unit: "#300" }),
      "not json at all",
      JSON.stringify({ event: "telemetry", ts: "2026-11-21T00:20:00+08:00", "in-tokens": 1200, "out-tokens": 300 }),
      JSON.stringify({ event: "landing", ts: "2026-11-21T00:30:00+08:00", action: "landed #300 on main", sha: "abc123" }),
      "{broken",
    ].join("\n") + "\n",
    Date.UTC(2026, 10, 20, 16, 30),
  );
  const ledgerB = join(b, "agents", "ledger");
  mkdirSync(ledgerB, { recursive: true });
  write(join(ledgerB, "agent-infra-2026-11-20.jsonl"), [JSON.stringify({ event: "run-start", ts: "2026-11-20T08:38:00Z", label: "agent-infra", goal: "land RFC-036" }), JSON.stringify({ event: "run-end", ts: "2026-11-20T09:34:00Z", "units-accepted": 5, "units-blocked": 0 })].join("\n") + "\n", Date.UTC(2026, 10, 20, 9, 34));
  // A run whose end was written since 2026-12-13: its record says what the controls held
  // (a check) and what is neither accepted nor held (a job whose outcome nobody recorded).
  const NEW = T0 - 3 * DAY;
  write(join(ledgerB, "adw-33333333-dddddddd.jsonl"), [
    { event: "run-start", ts: new Date(NEW).toISOString(), label: "adw-33333333-dddddddd", goal: "a run ended by the runner of today", adw: { key: "record-0", workspace: "33333333", run: "dddddddd", result: "opened", issues: [], documents: [] } },
    { event: "unit-start", ts: new Date(NEW + 1000).toISOString(), unit: "adw-33333333-dddddddd/research/attempt-001", adw: { key: "record-1", workspace: "33333333", run: "dddddddd", request: "record-1", kind: "delegate", stage: "research", attempt: 1, role: "review", provider: "glm", model: "glm-5.4", result: "reserved" } },
    { event: "telemetry", ts: new Date(NEW + 2000).toISOString(), "wall-minutes": 1, adw: { key: "record-2", workspace: "33333333", run: "dddddddd", request: "record-1", kind: "delegate", stage: "research", attempt: 1, role: "review", provider: "glm", model: "glm-5.4", tokens: 1000, "exit-code": 0, result: "exit-0" } },
    { event: "unit-start", ts: new Date(NEW + 3000).toISOString(), unit: "adw-33333333-dddddddd/verify/attempt-001", adw: { key: "record-3", workspace: "33333333", run: "dddddddd", request: "record-3", kind: "check", stage: "verify", attempt: 1, role: "check", result: "reserved" } },
    { event: "telemetry", ts: new Date(NEW + 4000).toISOString(), "wall-minutes": 0.1, adw: { key: "record-4", workspace: "33333333", run: "dddddddd", request: "record-3", kind: "check", stage: "verify", attempt: 1, role: "check", "exit-code": 0, result: "exit-0" } },
    { event: "unit-start", ts: new Date(NEW + 5000).toISOString(), unit: "adw-33333333-dddddddd/final/attempt-001", adw: { key: "record-5", workspace: "33333333", run: "dddddddd", request: "record-5", kind: "check", stage: "final", attempt: 1, role: "check", result: "reserved" } },
    { event: "escalation", ts: new Date(NEW + 6000).toISOString(), reason: "blocked", action: "held by the task controls: limit-tokens", adw: { key: "record-6", workspace: "33333333", run: "dddddddd", request: "record-5", kind: "check", stage: "final", attempt: 1, role: "check", rule: "limit-tokens", result: "held" } },
    { event: "run-end", ts: new Date(NEW + 7000).toISOString(), "units-accepted": 1, "units-blocked": 1, "units-unclassified": 1, totals: { calls: 3, "wall-minutes": 1.2, tokens: 1000, "credits": null }, adw: { key: "record-7", workspace: "33333333", run: "dddddddd", result: "ended", "ended-by": "coordinator" } },
  ].map((e) => JSON.stringify(e)).join("\n") + "\n", NEW + 7000);
  // The private folder of the run that ended.
  const runDir = join(a, "agents", "0f0e0d0c", "runs", "aaaaaaaa");
  write(join(runDir, "flow.json"), JSON.stringify({ v: 1, recipe: "bugfix", request: "Fix tmax #402: the hint says C- to return", spec: "", issues: ["402"], checks: [], base: "a0c3a7102d96971d4d1e30fcab25c07bc99767c8", by: "coordinator", route: "glm-auto", graded: true, docs: true, criteria: [{ id: "C1", text: "one backslash" }] }), T0);
  write(join(runDir, "worktree.json"), JSON.stringify({ v: 1, source: "/src", base: "a0c3a7102d96971d4d1e30fcab25c07bc99767c8", path: "/src.adw-aaaaaaaa", branch: "adw/0f0e0d0c-aaaaaaaa" }), T0);
  write(join(runDir, "loop.jsonl"), [
    { v: 1, seq: 0, at: 1797104561102, kind: "round", round: 1, request: "", exitCode: 0, candidate: "e88489dc642232f4d65b58ed13f1281e953b1c2a", score: 0, blocking: 0, major: 0, minor: 0, unmet: 0, findings: [], state: "", rule: "", why: "" },
    { v: 1, seq: 1, at: 1797104561755, kind: "verify", round: 1, request: "verify.1", exitCode: 0, candidate: "", score: 0, blocking: 0, major: 0, minor: 0, unmet: 0, findings: [], state: "", rule: "", why: "" },
    { v: 1, seq: 2, at: 1797104625973, kind: "verdict", round: 1, request: "review.1", exitCode: 0, candidate: "", score: 9, blocking: 0, major: 0, minor: 1, unmet: 0, findings: ["F1"], state: "", rule: "", why: "" },
    { v: 1, seq: 3, at: 1797104635557, kind: "final", round: 0, request: "final.1", exitCode: 0, candidate: "e88489dc642232f4d65b58ed13f1281e953b1c2a", score: 0, blocking: 0, major: 0, minor: 0, unmet: 0, findings: [], state: "recorded", rule: "", why: "score 9 at round 1" },
  ].map((e) => JSON.stringify(e)).join("\n") + "\n", T0 + 250000);
  write(join(runDir, "docs.jsonl"), JSON.stringify({ v: 1, seq: 0, at: 1797104640000, kind: "over", state: "verified", rule: "", why: "" }) + "\n", T0 + 260000);
  write(join(runDir, "p2-task", "receipts", "review.1.log"), "line one of the log\nline two\n", T0);
  write(join(runDir, "p2-task", "receipts", "review.1.pid"), "4242\n", T0);
  write(join(runDir, "flow", "review.1.prompt.md"), "# the prompt\n", T0);
  return { folder, roots: [a, b, c], a, b, c, ledgerA, openLedger, runDir };
}

/** Every file of the folders with its size, its time and its bytes: what read only is measured against. */
function snapshot(roots: string[]): string {
  const out: string[] = [];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const name of readdirSync(root, { recursive: true }).map(String).sort()) {
      const path = join(root, name);
      const s = statSync(path);
      out.push(name, String(s.size), String(s.mtimeMs), s.isDirectory() ? "" : readFileSync(path, "utf8"));
    }
  }
  return out.join("\n");
}

const str = (ed: EditorFixture["editor"], form: string): string => {
  const r = executeTlisp(ed, form);
  return r.type === "string" ? String(r.value) : r.type === "nil" ? "nil" : String(r.value);
};
const text = (ed: EditorFixture["editor"]): string => str(ed, "(buffer-text)");
const lines = (ed: EditorFixture["editor"]): string[] => text(ed).split("\n");
const row = (ed: EditorFixture["editor"]): number => Number(str(ed, "(cursor-line)"));
const names = (ed: EditorFixture["editor"], what: string): string[] => (executeTlisp(ed, what) as any).value.map((v: any) => v.value);
const status = (ed: EditorFixture["editor"]): string => ed.getState().statusMessage ?? "";
const readonly = (ed: EditorFixture["editor"]): boolean => str(ed, "(buffer-read-only-p)") === "true";
const ticks = (ed: EditorFixture["editor"]): number => Number(str(ed, "(adw-tick-count)"));
const adwBuffers = (ed: EditorFixture["editor"]): string[] => names(ed, "(buffer-list)").filter((n) => n.startsWith("*ADW"));

/** A value of a list that must be there: the type checker cannot know it. */
function need<T>(x: T | undefined, what: string): T {
  if (x === undefined) throw new Error(`missing ${what}`);
  return x;
}

/** A started editor that visits a file of its own, with PROJECTS as the projects of the view (none by default). */
async function opened(projects: string[] = []): Promise<EditorFixture> {
  const f = await createEditorFixture({ initialContent: "one\ntwo\nthree\n" });
  fixtures.push(f);
  if (projects.length > 0) executeTlisp(f.editor, `(adw-set-project-roots (list ${projects.map((r) => `"${r}"`).join(" ")}))`);
  return f;
}
/** Put the cursor on the first row that holds TEXT, then press Enter. */
const openRow = async (ed: EditorFixture["editor"], what: string): Promise<void> => {
  const atLine = lines(ed).findIndex((l) => l.includes(what));
  expect(atLine).toBeGreaterThan(0);
  executeTlisp(ed, `(cursor-move ${atLine} 0)`);
  await ed.handleKey("Enter");
};
/** A new record at the end of a ledger, with a time after the one before. */
const record = (path: string, line: string, time: number): void => { appendFileSync(path, line + "\n"); utimesSync(path, new Date(time), new Date(time)); };

describe("the ADW view (#407, RFC-049): read only, in buffers of its own mode", () => {
  test("M-x offers `adw` before the view is loaded; the view is loaded at its first opening, in *ADW*, read only", async () => {
    const b = box();
    const f = await opened(b.roots);
    const ed = f.editor;
    expect(str(ed, '(module-loaded? "editor/commands/adw-entry")')).toBe("true");
    expect(str(ed, '(module-loaded? "editor/adw/view")')).toBe("false");
    const offered = names(ed, '(mapcar (lambda (c) (hashmap-get c "name")) (callable-command-details t))');
    expect([offered.includes("adw"), offered.includes("adw-add-project-root"), offered.includes("adw-view")]).toEqual([true, true, false]); // the way in is offered; the commands of the view come with the view
    executeTlisp(ed, "(cursor-move 1 0)");
    const before = snapshot(b.roots);
    executeTlisp(ed, '(invoke-command "adw")');
    expect([str(ed, "(buffer-current)"), str(ed, "(major-mode-get)"), readonly(ed), str(ed, '(module-loaded? "editor/adw/view")'), ed.getState().mode]).toEqual(["*ADW*", "adw", true, "true", "normal"]);
    const view = lines(ed);
    expect(view[0]).toBe("ADW — the workflow history of the agents: read only");
    expect(view[1]).toBe("  3 project(s), named by you · 5 run(s): 3 ended, 2 with no end recorded · follow on");
    expect(view.slice(2, 4)).toEqual(["  " + b.c + ": no folder agents/ledger — nothing of this project is listed", "  2 line(s) of the ledgers are not JSON: counted, not read"]);
    expect(need(view[5], "the line of the columns").startsWith("STATE ")).toBe(true);
    // Newest first; a run of a tab among those of the PureScript ADW; the links of a workspace are not a run.
    expect(view.slice(6, 11).map((l) => l.slice(19, 56))).toEqual(["tmax              11111111/bbbbbbbb  ", "tmax              0f0e0d0c/aaaaaaaa  ", "other-project     33333333/dddddddd  ", "tmax              issue-fix-2026-11-…", "other-project     agent-infra-2026-1…"]);
    expect(text(ed)).not.toContain("adw-0f0e0d0c.jsonl");
    expect(view[6]).toContain("● no end recorded"); // what the file says: no end is recorded, never that it runs
    expect(view[6]).toContain("run  #7       1                  — tok"); // no end, no tokens reported: the dashes are honest
    // 293,899 + 195,471 tokens; the hold is the escalation record of the ledger. The age stands in a column of its own width: it is not pinned by its left.
    expect(view[7]).toMatch(new RegExp("^■ ended            tmax              0f0e0d0c/aaaaaaaa  run  #402     2 \\(2 ok · 1 held\\)  489,370 tok +1\\.25 +" + ageOf(T0 + 281951) + "  Fix tmax #402: the hint says C- to return$"));
    expect(view[9]).toContain("1,500 tok"); // 1,200 in + 300 out, of a tab
    expect(view[8]).toContain("■ ended            other-project     33333333/dddddddd  run           3 (1 ok · 1 held)  1,000 tok");
    expect(row(ed)).toBe(6); // the cursor is on the first row
    expect(snapshot(b.roots)).toEqual(before);
  });

  test("a run: its ledger, its review history, its files; a file opens read only; q goes back one step at a time and leaves where it was", async () => {
    const b = box();
    const f = await opened(b.roots);
    const ed = f.editor;
    executeTlisp(ed, "(cursor-move 1 0)");
    const before = snapshot(b.roots);
    executeTlisp(ed, '(invoke-command "adw")');
    await openRow(ed, "0f0e0d0c/aaaaaaaa");
    const run = "*ADW 0f0e0d0c/aaaaaaaa*";
    expect([str(ed, "(buffer-current)"), str(ed, "(major-mode-get)"), readonly(ed), ed.getState().mode]).toEqual([run, "adw", true, "normal"]);
    const view = lines(ed);
    const has = (what: string): string => { const l = view.find((x) => x.includes(what)); expect(l).toBeDefined(); return l ?? ""; };
    expect(view[0]).toBe("ADW run 0f0e0d0c/aaaaaaaa  ·  tmax  ·  " + b.ledgerA + "/adw-0f0e0d0c-aaaaaaaa.jsonl");
    expect(has("given    recipe")).toBe("  given    recipe bugfix, graded, with its documentation, route glm-auto, by coordinator");
    expect(has("worktree ")).toBe("  worktree /src.adw-aaaaaaaa  (adw/0f0e0d0c-aaaaaaaa, from a0c3a7102d9…)");
    expect(has("request  ")).toBe("  request  Fix tmax #402: the hint says C- to return   [#402]");
    // A record written before 2026-12-13 counted every unit without an outcome recorded as used as blocked: the view
    // does not call the verify check held. The hold it names is the escalation record of the ledger.
    expect(has("state    ")).toBe("  state    ended 2026-12-12 19:45 by coordinator; 2 unit(s) accepted; 1 without a recorded used outcome (1 of them held or denied)");
    expect(has("usage    ")).toBe("  usage    489,370 tokens (395,968 cached)  ·  cost 1.25 credits  ·  2 request(s)");
    const progress = view.slice(view.indexOf("PROGRESS — every request of the run, as its records came") + 1, view.indexOf("REVIEW HISTORY — the graded loop, as its journal says (loop.jsonl)") - 1).filter((l) => l !== "");
    expect(progress.length).toBe(6); // oldest first: two reservations, two settlements, one hold, one commit
    expect(progress[0]).toBe("  19:41:08  reserved  research      try 1  review   glm glm-5.4       1200 s  100,000 tok reserved");
    expect(progress[1]).toBe("  19:41:58  settled  research      try 1  review   glm glm-5.4       exit 0  293,899 tok  242,432 cached  —  0.838 min");
    expect(progress[5]).toBe("  19:45:53  commit  e88489dc642232f4d65b58ed13f1281e953b1c2a");
    expect(progress[4]).toContain("HELD  verify        try 1  blocked: held by the task controls: limit-tokens");
    const history = view.slice(view.indexOf("REVIEW HISTORY — the graded loop, as its journal says (loop.jsonl)") + 1, view.indexOf("DOCUMENTATION — the step after the verified candidate, as its journal says (docs.jsonl)") - 1).filter((l) => l !== "");
    expect(history.map((l) => l.slice(2, 12).trim())).toEqual(["round", "verify", "verdict", "final"]);
    expect(history[2]).toContain("verdict   round 1   review.1     exit 0   9/10");
    expect(history[0]).toContain("tree e88489dc6…"); // the tree the round began from
    expect(history[2]).toContain("minor 1 ·"); // what the verdict counted
    expect(history[3]).toContain("recorded");
    expect(history[3]).toContain("score 9 at round 1");
    expect(view.filter((l) => l.includes("over") && l.includes("verified")).length).toBe(1); // the documentation, as its journal says
    const files = view.slice(view.indexOf("FILES — Enter opens the file of a row, read only") + 1, view.indexOf("  Enter open the file of a row") - 1).filter((l) => l !== "");
    expect(files.map((l) => l.slice(2, 38).trim())).toEqual(["flow.json", "worktree.json", "loop.jsonl", "docs.jsonl", "flow/review.1.prompt.md", "p2-task/receipts/review.1.log"]); // never a .pid
    expect(files[5]).toContain("@file " + b.runDir + "/p2-task/receipts/review.1.log");
    expect(snapshot(b.roots)).toEqual(before);
    // A file opens read only in the buffer of a file; q returns to the run, on the same row.
    executeTlisp(ed, `(cursor-move ${view.indexOf(need(files[5], "the row of the log"))} 0)`);
    await ed.handleKey("Enter");
    expect([str(ed, "(buffer-current)"), readonly(ed), lines(ed).slice(0, 3)]).toEqual(["*ADW file*", true, ["line one of the log", "line two", ""]]);
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), row(ed), adwBuffers(ed).includes("*ADW file*")]).toEqual([run, view.indexOf(need(files[5], "the row of the log")), false]);
    expect(lines(ed)).toEqual(view);
    // Escape in the run goes back to the list, on the row of that run; then q leaves.
    await ed.handleKey("Escape");
    expect([str(ed, "(buffer-current)"), need(lines(ed)[row(ed)], "the row of the run").slice(19, 56), adwBuffers(ed)]).toEqual(["*ADW*", "tmax              0f0e0d0c/aaaaaaaa  ", ["*ADW*"]]);
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), str(ed, "(cursor-line)"), adwBuffers(ed), ed.getState().mode]).toEqual(["test", "1", [], "normal"]);
    expect(snapshot(b.roots)).toEqual(before);
  });

  test("a run of a tab: its last records and its ledger as the file to open; a buffer reached another way still knows its rows", async () => {
    const b = box();
    const f = await opened(b.roots);
    const ed = f.editor;
    const before = snapshot(b.roots);
    executeTlisp(ed, '(invoke-command "adw")');
    await openRow(ed, "issue-fix-2026-11");
    expect(str(ed, "(buffer-current)")).toBe("*ADW issue-fix-2026-11-21*");
    const view = lines(ed);
    expect(view.find((l) => l.includes("a run of a tab"))).toBeDefined();
    expect(view.find((l) => l.startsWith("EVENTS —"))).toBe("EVENTS — the last 4 records of the ledger, oldest first");
    expect(view.filter((l) => l.includes("  landing ")).length).toBe(1);
    expect(view.find((l) => l.includes("landed #300 on main"))).toBeDefined();
    expect(view.find((l) => l.includes("2 are not JSON"))).toContain("2 are not JSON and were not read");
    expect(view.find((l) => l.includes("@file " + b.ledgerA))).toContain("@file " + b.ledgerA + "/issue-fix-2026-11-21.jsonl");
    // Reached another way than by Enter: switched to the list, then back to the run by its name — its rows are its own.
    executeTlisp(ed, '(buffer-switch "*ADW*")');
    executeTlisp(ed, '(buffer-switch "*ADW issue-fix-2026-11-21*")');
    executeTlisp(ed, `(cursor-move ${view.findIndex((l) => l.includes("@file " + b.ledgerA))} 0)`);
    await ed.handleKey("Enter");
    expect([str(ed, "(buffer-current)"), readonly(ed), lines(ed)[0]]).toEqual(["*ADW file*", true, expect.stringContaining('"event":"run-start","ts":"2026-11-21T00:00:00+08:00"')]);
    expect(snapshot(b.roots)).toEqual(before);
  });

  test("a record of the end written since 2026-12-13 names what the controls held or denied and what is unclassified; a hold is an escalation record", async () => {
    const b = box();
    const f = await opened(b.roots);
    const ed = f.editor;
    const before = snapshot(b.roots);
    executeTlisp(ed, '(invoke-command "adw")');
    await openRow(ed, "33333333/dddddddd");
    const run = text(ed);
    expect(run).toContain("; 1 unit(s) accepted; 1 held or denied; 1 without a recorded used outcome");
    expect(run.split("\n").filter((l) => l.includes("HELD")).length).toBe(1);
    expect(run.split("\n").find((l) => l.includes("HELD"))).toMatch(/^  [0-9:]{8}  HELD  final {9}try 1  blocked: held by the task controls: limit-tokens$/);
    expect(run).toContain("settled  verify        try 1  check                      exit 0  — tok"); // the check that ended well is not called held
    expect(snapshot(b.roots)).toEqual(before);
  });

  test("g reads the files again and the cursor stays on its row", async () => {
    const b = box();
    const f = await opened(b.roots);
    const ed = f.editor;
    executeTlisp(ed, "(adw-set-follow nil)");
    executeTlisp(ed, '(invoke-command "adw")');
    executeTlisp(ed, `(cursor-move ${lines(ed).findIndex((l) => l.includes("11111111/bbbbbbbb"))} 0)`);
    const was = row(ed);
    expect(lines(ed)[was]).toContain("● no end recorded");
    record(b.openLedger, JSON.stringify({ event: "telemetry", ts: at(500000), "wall-minutes": 2, adw: { key: "record-2", workspace: "11111111", run: "bbbbbbbb", stage: "research", attempt: 1, role: "review", provider: "glm", model: "glm-5.4", tokens: 123456, "cached-tokens": 100000, credits: null, "exit-code": 0, result: "exit-0" } }), T0 + 500000);
    record(b.openLedger, JSON.stringify({ event: "run-end", ts: at(600000), "units-accepted": 1, "units-blocked": 0, adw: { key: "record-3", workspace: "11111111", run: "bbbbbbbb", result: "ended", "ended-by": "coordinator" } }), T0 + 600000);
    const after = snapshot(b.roots);
    await ed.handleKey("g");
    expect([row(ed), status(ed)]).toEqual([was, "ADW: read again"]);
    expect(lines(ed)[was]).toContain("■ ended");
    expect(lines(ed)[was]).toContain("123,456 tok");
    expect(lines(ed)[1]).toContain("5 run(s): 4 ended, 1 with no end recorded");
    expect(snapshot(b.roots)).toEqual(after); // reading again wrote nothing
  });

  test("follow: while a buffer of the view is open and follow is on, a change is shown within the second; closed, nothing is looked at", async () => {
    const b = box();
    const f = await opened(b.roots);
    const ed = f.editor;
    executeTlisp(ed, '(invoke-command "adw")');
    expect(lines(ed)[1]).toContain("follow on");
    const t0 = ticks(ed);
    await Bun.sleep(2300);
    expect(ticks(ed)).toBeGreaterThan(t0); // the timer looks, once a second
    expect(lines(ed)[lines(ed).findIndex((l) => l.includes("11111111/bbbbbbbb"))]).toContain("● no end recorded");
    record(b.openLedger, JSON.stringify({ event: "run-end", ts: at(600000), "units-accepted": 1, "units-blocked": 0, adw: { key: "record-3", workspace: "11111111", run: "bbbbbbbb", result: "ended", "ended-by": "coordinator" } }), T0 + 600000);
    await Bun.sleep(2300);
    expect(lines(ed)[lines(ed).findIndex((l) => l.includes("11111111/bbbbbbbb"))]).toContain("■ ended"); // no key was pressed
    await ed.handleKey("q");
    const closed = ticks(ed);
    expect(adwBuffers(ed)).toEqual([]);
    record(b.openLedger, JSON.stringify({ event: "landing", ts: at(700000), action: "landed" }), T0 + 700000);
    await Bun.sleep(2300);
    expect(ticks(ed)).toBe(closed); // closed: the timer is stopped, nothing is looked at
    executeTlisp(ed, '(invoke-command "adw")');
    await openRow(ed, "11111111/bbbbbbbb");
    expect(text(ed)).toContain("4 in the committed ledger"); // what changed while closed is there at the opening
  }, 30_000);

  test("r turns follow off (the timer stops; g still reads) and on again; a buffer closed another way stops the timer by itself; a stopped editor releases it", async () => {
    const b = box();
    const f = await opened(b.roots);
    const ed = f.editor;
    executeTlisp(ed, '(invoke-command "adw")');
    await ed.handleKey("r");
    expect([status(ed), lines(ed)[1]]).toEqual(["ADW: follow off", expect.stringContaining("follow off")]);
    const off = ticks(ed);
    await Bun.sleep(2300);
    expect(ticks(ed)).toBe(off);
    record(b.openLedger, JSON.stringify({ event: "landing", ts: at(700000), action: "landed" }), T0 + 700000);
    await Bun.sleep(1500);
    expect(lines(ed)[lines(ed).findIndex((l) => l.includes("11111111/bbbbbbbb"))]).toContain("● no end recorded"); // not followed: the record is not in the buffer
    await ed.handleKey("g");
    await openRow(ed, "11111111/bbbbbbbb");
    expect(text(ed)).toContain("3 in the committed ledger"); // read by g, not by follow
    await ed.handleKey("q");
    await ed.handleKey("r");
    const on = ticks(ed);
    await Bun.sleep(2300);
    expect(ticks(ed)).toBeGreaterThan(on);
    // Closed another way than by q: the next look finds no buffer of the view and stops the timer.
    executeTlisp(ed, '(buffer-kill "*ADW*")');
    for (const name of names(ed, "(buffer-list)").filter((n) => n.startsWith("*ADW"))) executeTlisp(ed, `(buffer-kill "${name}")`);
    await Bun.sleep(2300);
    const stopped = ticks(ed);
    await Bun.sleep(2300);
    expect(ticks(ed)).toBe(stopped);
    // A stopped editor releases its timer.
    executeTlisp(ed, '(invoke-command "adw")');
    const live = ticks(ed);
    f.dispose();
    await Bun.sleep(2300);
    expect(ticks(ed)).toBe(live);
  }, 40_000);

  test("with nothing set up, M-x adw shows the runs of the current project — its archived ledgers and the newest run alike; with none in sight, how to name one, with quoted paths", async () => {
    const b = box();
    const f = await opened();
    const ed = f.editor;
    // The project the editor runs in: a private folder that holds COPIES of the committed
    // ledgers of the pilot of #402 (archived data: no private folder of a run is there),
    // and one run written after them. The real `agents/` of this checkout is not read as
    // a tree and not compared: it grows with every run.
    const project = join(b.folder, "current-project");
    const committed = join(ROOT, "agents", "ledger");
    const pilot = ["adw-1966000a-3aec17fd.jsonl", "adw-1966000a-bdaef61e.jsonl", "adw-1966000a-e2aea41e.jsonl"];
    for (const name of pilot) {
      mkdirSync(join(project, "agents", "ledger"), { recursive: true });
      writeFileSync(join(project, "agents", "ledger", name), readFileSync(join(committed, name)));
    }
    const newest = Date.now() - 60000; // a minute ago: after the pilot
    const real = realpathSync(project); // the editor names the folder by its real path
    write(join(project, "agents", "ledger", "adw-22222222-cccccccc.jsonl"), [
      JSON.stringify({ event: "run-start", ts: new Date(newest).toISOString(), label: "adw-22222222-cccccccc", goal: "the run written after the pilot", adw: { key: "record-0", workspace: "22222222", run: "cccccccc", result: "opened", issues: ["407"], documents: [] } }),
      JSON.stringify({ event: "unit-start", ts: new Date(newest + 1000).toISOString(), unit: "adw-22222222-cccccccc/research/attempt-001", adw: { key: "record-1", workspace: "22222222", run: "cccccccc", stage: "research", attempt: 1, role: "review", provider: "glm", model: "glm-5.4", result: "reserved" } }),
    ].join("\n") + "\n", newest + 1000);
    const before = snapshot([project]);
    const was = process.cwd();
    try {
      process.chdir(project);
      // Nothing named: the current project is the one the editor runs in, as it holds agents/ledger/.
      expect(names(ed, "(adw-roots)")).toEqual([real]);
      expect(str(ed, "(adw-roots-named-p)")).toBe("nil");
      executeTlisp(ed, '(invoke-command "adw")');
      const view = lines(ed);
      expect(view[1]).toBe("  1 project(s), the current project, as none is named: " + real + " · 4 run(s): 3 ended, 1 with no end recorded · follow on");
      // Newest first: the run written after the pilot, then the three runs of #402 — their archived ledgers.
      // No note stands between the summary and the table here: the rows begin at the fourth line.
      expect(view.slice(4, 8).map((l) => l.slice(19, 56))).toEqual([
        "current-project   22222222/cccccccc  ",
        "current-project   1966000a/e2aea41e  ",
        "current-project   1966000a/bdaef61e  ",
        "current-project   1966000a/3aec17fd  ",
      ]);
      expect(view[4]).toContain("● no end recorded");
      expect(view[7]).toContain("■ ended            current-project   1966000a/3aec17fd  run  #402     5 (3 ok)           849,045 tok"); // its ledger holds no escalation: nothing was held
      expect(snapshot([project])).toEqual(before);
      // An archived run: its committed ledger says all the view shows; no private folder is there.
      await openRow(ed, "1966000a/3aec17fd");
      const run = text(ed);
      expect(str(ed, "(buffer-current)")).toBe("*ADW 1966000a/3aec17fd*");
      // The record says `units-blocked: 2` with no escalation in the ledger: two units without a recorded used outcome, the verify
      // check and the final check — not two holds. The view does not read that record as holds.
      expect(run).toContain("  state    ended 2026-12-12 19:45 by coordinator; 3 unit(s) accepted; 2 without a recorded used outcome");
      expect(run).not.toContain("held or denied");
      expect(run).toContain("849,045 tokens (703,744 cached)"); // 293,899 + 195,471 + 359,675: what the three receipts of the pilot reported
      // Five settlements: the research, the fix and the review of #402, and its two checks (`verify.1`, `final.1`), which
      // ended well. The three jobs were accepted; the two checks are the two "without a recorded used outcome".
      expect(run.split("\n").filter((l) => l.includes("settled")).length).toBe(5);
      expect(run).toContain("settled  verify        try 1  check                      exit 0");
      expect(run).toContain("settled  final         try 1  check                      exit 0");
      expect(run).toContain("the private folder of the run is not there: its journals are not to be read");
      expect(run).toContain("@file " + real + "/agents/ledger/adw-1966000a-3aec17fd.jsonl"); // the ledger is the file to open
      expect(readonly(ed)).toBe(true);
      expect(snapshot([project])).toEqual(before);
      await ed.handleKey("q");
      await ed.handleKey("q");
      expect([str(ed, "(buffer-current)"), adwBuffers(ed)]).toEqual(["test", []]);
      expect(snapshot([project])).toEqual(before);
      // No project in sight: the folder the editor runs in holds no ledger.
      process.chdir(b.c);
      expect(names(ed, "(adw-roots)")).toEqual([]);
      executeTlisp(ed, '(invoke-command "adw")');
      expect(lines(ed).slice(1, 4)).toEqual([
        "  No project is named. Name one with the command adw-add-project-root (this session), or in the init file:",
        '      (adw-set-project-roots (list "/path/to/project"))   a folder that holds agents/ledger/',
        "  No run is listed.",
      ]);
      expect(lines(ed).filter((l) => l.startsWith("  Enter open the run")).length).toBe(1);
      expect(row(ed)).toBe(0);
      await ed.handleKey("Enter"); // the list has no row: Enter has nothing to open
      expect([str(ed, "(buffer-current)"), adwBuffers(ed)]).toEqual(["*ADW*", ["*ADW*"]]);
    } finally {
      process.chdir(was);
    }
  });

  test("M-x adw-add-project-root, with no argument, asks for the folder; the answer names the project; an empty answer or Escape names nothing", async () => {
    const b = box();
    const f = await opened();
    const ed = f.editor;
    const before = snapshot(b.roots);
    executeTlisp(ed, '(invoke-command "adw-add-project-root")');
    expect([ed.getState().mode, ed.getState().minibufferView?.prompt === "Project folder (holding agents/ledger): "]).toEqual(["mx", true]);
    executeTlisp(ed, `(minibuffer-set-input "  ${b.a}  ")`);
    executeTlisp(ed, '(minibuffer-dispatch-key "Enter")');
    expect([names(ed, "(adw-roots)"), status(ed), ed.getState().mode]).toEqual([[b.a], "ADW: " + b.a + " named (1 project(s))", "normal"]);
    executeTlisp(ed, '(invoke-command "adw-add-project-root")');
    executeTlisp(ed, '(minibuffer-set-input "   ")');
    executeTlisp(ed, '(minibuffer-dispatch-key "Enter")');
    expect(names(ed, "(adw-roots)")).toEqual([b.a]); // an empty answer names nothing
    executeTlisp(ed, '(invoke-command "adw-add-project-root")');
    await ed.handleKey("Escape");
    expect([names(ed, "(adw-roots)"), ed.getState().mode]).toEqual([[b.a], "normal"]);
    executeTlisp(ed, `(adw-add-project-root "${b.b}")`); // with an argument: no prompt
    expect(names(ed, "(adw-roots)")).toEqual([b.b, b.a]);
    executeTlisp(ed, '(invoke-command "adw")');
    expect(lines(ed)[1]).toBe("  2 project(s), named by you · 5 run(s): 3 ended, 2 with no end recorded · follow on");
    // For every session, from the init file: quoted paths.
    executeTlisp(ed, `(adw-set-project-roots (list "${b.a}"))`);
    expect([names(ed, "(adw-roots)"), str(ed, "(adw-roots-named-p)")]).toEqual([[b.a], "true"]);
    expect(snapshot(b.roots)).toEqual(before);
  });
});
