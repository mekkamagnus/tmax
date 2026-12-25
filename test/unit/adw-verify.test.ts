// adw-verify.test.ts — the check of a round of a graded run of the engine (RFC-056; SPEC-885): scripts/adw-verify.ts.
//
// The real script, started in a small repository of the test with a private HOME, TMPDIR and TMAX_SOCKET given to
// it as an environment object. The repository has its own four `typecheck:*` scripts (one small script that
// says whether `node_modules` is there and fails when a test asks it to): the real typechecks of THIS repository
// take minutes, and what the check does around them is what is proven here. No daemon, no model, no socket is
// started.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { canonicalSocketPath } from "../../src/core/socket-path.ts";
import { failNamesOf, notEndedSaid, planOf, witnessOf } from "../../scripts/adw-verify.ts";

const ROOT = join(import.meta.dir, "..", "..");
const SCRIPT = join(ROOT, "scripts", "adw-verify.ts");
const BUN = process.execPath;

const privateFolders: string[] = [];
afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

type Repo = { dir: string; base: string; env: Record<string, string | undefined> };

/** A small repository with one commit, a source file whose count is zero, the four scripts of the typechecks
 *  (each `bun scripts/tc.ts <name>`), and no test. The environment of the check: a private HOME, TMPDIR and
 *  TMAX_SOCKET, and the dependencies of THIS checkout for the link. */
function repo(): Repo {
  const folder = mkdtempSync(join(tmpdir(), "adw-verify."));
  privateFolders.push(folder);
  const dir = join(folder, "repo");
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, "scripts"), { recursive: true });
  mkdirSync(join(dir, "test"), { recursive: true });
  mkdirSync(join(folder, "home"), { recursive: true });
  mkdirSync(join(folder, "tmp"), { recursive: true });
  const GIT = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", GIT_CONFIG_NOSYSTEM: "1" };
  const git = (args: string[], env: Record<string, string | undefined> = { ...process.env, ...GIT }): { code: number | null; out: string; err: string } => {
    const r = Bun.spawnSync(["git", "-C", dir, ...args], { env, stdout: "pipe", stderr: "pipe" });
    return { code: r.exitCode, out: r.stdout.toString(), err: r.stderr.toString() };
  };
  git(["init", "-q", "-b", "main", "."]);
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({ name: "adw-verify-fixture", scripts: { "typecheck:src": "bun scripts/tc.ts src", "typecheck:test": "bun scripts/tc.ts test", "typecheck:tmax-use": "bun scripts/tc.ts tmax-use", "typecheck:bench": "bun scripts/tc.ts bench" } }, null, 2) + "\n",
  );
  // The stand-in of a typecheck: it needs `node_modules` (the link the check makes) and fails when ADW_VERIFY_TC_FAIL is set.
  writeFileSync(
    join(dir, "scripts", "tc.ts"),
    [
      'import { existsSync } from "node:fs";',
      'if (!existsSync("node_modules")) { console.log("error TS9999: node_modules is not there: the typecheck cannot run"); process.exit(1); }',
      'if (process.env.ADW_VERIFY_TC_FAIL === process.argv[2]) { console.log("error TS2322: Type \\"string\\" is not assignable to type \\"number\\"."); process.exit(1); }',
      'console.log(`typecheck ${process.argv[2]}: node_modules is there, 0 errors`);',
      "",
    ].join("\n"),
  );
  writeFileSync(join(dir, "src", "count.ts"), "export const count = (): number => 0;\n");
  git(["add", "-A"]);
  git(["commit", "-q", "-m", "first"]);
  return {
    dir,
    base: git(["rev-parse", "HEAD"]).out.trim(),
    env: { ...process.env, ...GIT, HOME: join(folder, "home"), TMPDIR: join(folder, "tmp"), TMAX_SOCKET: join(folder, "s.sock"), ADW_NODE_MODULES: join(ROOT, "node_modules") },
  };
}

const COUNT_ONE = "export const count = (): number => 1;\n";
const TEST_ONE = 'import { describe, expect, test } from "bun:test";\nimport { count } from "../src/count.ts";\n\ndescribe("the count", () => {\n  test("starts at one", () => {\n    expect(count()).toBe(1);\n  });\n});\n';

type Run = { code: number | null; out: string; err: string; all: string };

/** The check, in the repository of the test. `more` is added to its environment (a name set to `undefined` is taken out). */
function verify(r: Repo, args: string[] = [], more: Record<string, string | undefined> = {}): Run {
  const result = Bun.spawnSync([BUN, SCRIPT, ...args], { cwd: r.dir, env: { ...r.env, ...more }, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  const out = result.stdout.toString();
  const err = result.stderr.toString();
  return { code: result.exitCode, out, err, all: out + err };
}

/** What git lists in the repository of the test, untracked files apart. */
const tracked = (r: Repo): string[] =>
  Bun.spawnSync(["git", "-C", r.dir, "status", "--porcelain", "--untracked-files=all"], { env: r.env, stdout: "pipe" }).stdout.toString().split("\n").filter((l) => l !== "");

describe("adw-verify: the check of a round of a graded run", () => {
  test("a fix with a test that is red on the code before it passes: its tests are run each alone, then the four typechecks, then the red witness; the link of the dependencies is gone after it", () => {
    const r = repo();
    writeFileSync(join(r.dir, "src", "count.ts"), COUNT_ONE);
    writeFileSync(join(r.dir, "test", "count.test.ts"), TEST_ONE);
    const v = verify(r);
    expect([v.code, v.all.slice(-900)]).toEqual([0, v.all.slice(-900)]);
    expect(v.all).toContain("1 file(s) to run: test/count.test.ts");
    expect(v.all).toContain("test/count.test.ts: exit 0");
    for (const script of ["typecheck:src", "typecheck:test", "typecheck:tmax-use", "typecheck:bench"]) {
      expect([script, v.all.includes(`${script}: exit 0`)]).toEqual([script, true]);
    }
    expect(v.all).toContain(`red-witness: on ${r.base.slice(0, 8)} 1 row(s) are RED and 0 are green`);
    expect(v.all).toContain("red on the code before the fix: the count > starts at one");
    // The worktree of the witness is gone, and the link with it: git lists the fix and nothing else.
    expect(existsSync(join(r.dir, "node_modules"))).toBe(false);
    expect(existsSync(join(r.env.TMPDIR!, "adw-verify-witness"))).toBe(false);
    expect(tracked(r).sort()).toEqual([" M src/count.ts", "?? test/count.test.ts"]);
  }, 120_000);

  test("a fix with no test file fails the check and says so; nothing else runs", () => {
    const r = repo();
    writeFileSync(join(r.dir, "src", "count.ts"), COUNT_ONE);
    const v = verify(r);
    expect([v.code, v.all.includes("(fail) adw-verify: no test file of the fix was found under test/"), v.all.includes("typecheck")]).toEqual([1, true, false]);
  }, 120_000);

  test("a test of the fix that is red on the candidate fails the check, by its name", () => {
    const r = repo();
    writeFileSync(join(r.dir, "src", "count.ts"), COUNT_ONE);
    writeFileSync(join(r.dir, "test", "count.test.ts"), TEST_ONE.replace("toBe(1)", "toBe(2)"));
    const v = verify(r);
    expect([v.code, failNamesOf(v.all).includes("the count > starts at one")]).toEqual([1, true]);
  }, 120_000);

  test("a new test that is green on the code before the fix is no witness: the check fails", () => {
    const r = repo();
    writeFileSync(join(r.dir, "src", "count.ts"), COUNT_ONE);
    writeFileSync(join(r.dir, "test", "always.test.ts"), 'import { expect, test } from "bun:test";\n\ntest("one is one", () => {\n  expect(1).toBe(1);\n});\n');
    const v = verify(r);
    expect([v.code, v.all.includes("no row of the tests of the fix is red on the code before it"), v.all.includes("0 row(s) are RED and 1 are green")]).toEqual([1, true, true]);
  }, 120_000);

  test("a typecheck that fails fails the check, and its errors are named as failures", () => {
    const r = repo();
    writeFileSync(join(r.dir, "src", "count.ts"), COUNT_ONE);
    writeFileSync(join(r.dir, "test", "count.test.ts"), TEST_ONE);
    const v = verify(r, [], { ADW_VERIFY_TC_FAIL: "test" });
    expect([v.code, v.all.includes("(fail) typecheck:test: error TS2322"), v.all.includes("typecheck:src: exit 0")]).toEqual([1, true, true]);
    expect(existsSync(join(r.dir, "node_modules"))).toBe(false);
  }, 120_000);

  test("a link a killed check left behind is taken away; without any dependencies to link the typechecks fail and say why", () => {
    const r = repo();
    writeFileSync(join(r.dir, "src", "count.ts"), COUNT_ONE);
    writeFileSync(join(r.dir, "test", "count.test.ts"), TEST_ONE);
    const elsewhere = join(r.dir, "..", "elsewhere");
    mkdirSync(elsewhere, { recursive: true });
    symlinkSync(elsewhere, join(r.dir, "node_modules"), "dir");
    const v = verify(r);
    expect([v.code, existsSync(join(r.dir, "node_modules")), existsSync(elsewhere)]).toEqual([0, false, true]);
    // A repository of its own, where no dependency can be found: its main checkout has no node_modules.
    const bare = repo();
    writeFileSync(join(bare.dir, "src", "count.ts"), COUNT_ONE);
    writeFileSync(join(bare.dir, "test", "count.test.ts"), TEST_ONE);
    const none = verify(bare, [], { ADW_NODE_MODULES: undefined });
    expect([none.code, none.all.includes("no node_modules: ADW_NODE_MODULES names none, and the main checkout has none"), none.all.slice(-500)]).toEqual([1, true, none.all.slice(-500)]);
  }, 120_000);

  test("a test file given as an argument is run beside the changed ones; one that is not there is said and not run", () => {
    const r = repo();
    writeFileSync(join(r.dir, "test", "count.test.ts"), TEST_ONE);
    writeFileSync(join(r.dir, "test", "other.test.ts"), 'import { expect, test } from "bun:test";\n\ntest("one is one", () => {\n  expect(1).toBe(1);\n});\n');
    const v = verify(r, ["test/count.test.ts", "test/unit/nope.test.ts"]);
    // The file given and the file the fix changed: two; the one that is not there is said.
    expect([v.all.includes("2 file(s) to run: test/count.test.ts test/other.test.ts"), v.all.includes("NOT THERE (not run): test/unit/nope.test.ts")]).toEqual([true, true]);
    // The count was not fixed: the test given is red on the candidate, and the check fails.
    expect([v.code, v.all.includes("test/other.test.ts: exit 0"), v.all.includes("test/count.test.ts: exit 1")]).toEqual([1, true, true]);
  }, 120_000);

  test("a link named node_modules is ignored by git: what a killed check leaves stays out of a candidate", () => {
    const r = repo();
    // The rule of THIS checkout, copied: the pattern has no slash.
    writeFileSync(join(r.dir, ".gitignore"), readFileSync(join(ROOT, ".gitignore")));
    symlinkSync(r.dir, join(r.dir, "node_modules"), "dir");
    const tree = Bun.spawnSync(["sh", "-c", "git add -A && git write-tree"], { cwd: r.dir, env: r.env, stdout: "pipe", stderr: "pipe" });
    expect(tree.exitCode).toBe(0);
    const listed = Bun.spawnSync(["git", "-C", r.dir, "ls-tree", "--name-only", tree.stdout.toString().trim()], { env: r.env, stdout: "pipe" }).stdout.toString().split("\n").filter((l) => l !== "");
    // The file of the rule itself is what git lists; the link is not.
    expect([listed.includes("node_modules"), tracked(r)]).toEqual([false, ["A  .gitignore"]]);
  }, 120_000);

  test("by hand: a TMAX_SOCKET that is not set, or that names the default socket, is refused before anything runs", () => {
    const r = repo();
    writeFileSync(join(r.dir, "src", "count.ts"), COUNT_ONE);
    writeFileSync(join(r.dir, "test", "count.test.ts"), TEST_ONE);
    const unset = verify(r, [], { TMAX_SOCKET: undefined });
    expect([unset.code, unset.all.includes("TMAX_SOCKET is not set"), unset.all.includes("Nothing was run"), unset.all.includes("file(s) to run")]).toEqual([2, true, true, false]);
    // The canonical path is the socket of the user's editor, whatever TMAX_SOCKET says; the check only READS the
    // name and refuses: no test is started, and the socket is not touched.
    const theDefault = verify(r, [], { TMAX_SOCKET: canonicalSocketPath() });
    expect([theDefault.code, theDefault.all.includes("the default socket"), theDefault.all.includes("file(s) to run")]).toEqual([2, true, false]);
  }, 120_000);

  test("the readings: the names of the failures, the tests of a fix, and what a witness says", () => {
    expect(failNamesOf("(fail) a > b [3ms]\n(fail) a > b [4ms]\nok\n(fail) #201 x > y [1ms]:\n")).toEqual(["#201 x > y", "a > b"]);
    expect(planOf(" M test/unit/a.test.ts\n?? test/unit/b.test.ts\n M src/x.ts\n", ["test/unit/c.test.ts", "nope.test.ts"], (p) => !p.includes("nope"))).toEqual({
      changed: ["test/unit/a.test.ts", "test/unit/b.test.ts", "src/x.ts"],
      tests: ["test/unit/c.test.ts", "test/unit/a.test.ts", "test/unit/b.test.ts"],
      given: ["test/unit/c.test.ts", "nope.test.ts"],
      missing: ["nope.test.ts"],
    });
    expect(planOf("", []).tests).toEqual([]);
    expect(witnessOf("x\n1 pass\n1 fail\n(fail) t > u\nRan 2 tests across 1 file.", 1)).toEqual({ verdict: "seen", red: ["t > u"], green: 1 });
    expect(witnessOf("1 pass\nRan 1 tests across 1 file.", 0)).toEqual({ verdict: "none-red", red: [], green: 1 });
    expect(witnessOf("1 pass\n", null).verdict).toBe("not-ended");
    expect(witnessOf("1 pass\n", 137).verdict).toBe("not-ended");
  });

  test("a witness that did not end says WHAT ended it, how long it ran and how many rows had answered (#911)", () => {
    const w = { verdict: "not-ended" as const, red: ["#448 a row"], green: 13 };
    // Ended by the bound of this check: the timer of the check fired.
    expect(notEndedSaid({ capped: true, ms: 15 * 60_000 + 2_000 }, w)).toBe(
      "the tests of the fix did not end on the code before it: THIS CHECK ended them at its bound (15 min 2 s); 1 row(s) were red and 13 green when they stopped",
    );
    // A 137 this check did not send: said as not its own.
    expect(notEndedSaid({ capped: false, ms: 90_000 }, w)).toBe(
      "the tests of the fix did not end on the code before it: something else ended them by a kill (exit 137), after 1 min 30 s; this check did not; 1 row(s) were red and 13 green when they stopped",
    );
    expect(notEndedSaid({ capped: false, ms: 61_000 }, { verdict: "not-ended", red: [], green: 0 })).toBe(
      "the tests of the fix did not end on the code before it: something else ended them by a kill (exit 137), after 1 min 1 s; this check did not; no row had answered",
    );
  });
});
