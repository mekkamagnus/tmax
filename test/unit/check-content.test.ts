/**
 * check-content.test.ts — the check behind the pre-commit hook and the CI job
 * (scripts/git-hooks/check-content.ts, RFC-057).
 *
 * The pure rules are tested through their exports; the command line is tested
 * as CI and git call it, in a private folder that the test removes by its exact name.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyExceptions, isBinaryPath, parseExceptions, scanText } from "../../scripts/git-hooks/check-content.ts";

const SCRIPT = join(import.meta.dir, "..", "..", "scripts", "git-hooks", "check-content.ts");
const text = (s: string): Uint8Array => new TextEncoder().encode(s);

/** One private folder for the files of the command-line tests; removed by its exact name. */
const folder = mkdtempSync(join(tmpdir(), "check-content-test-"));
afterAll(() => { rmSync(folder, { recursive: true, force: true }); });

const file = (name: string, content: string): string => {
  const path = join(folder, name);
  writeFileSync(path, content);
  return path;
};
const run = (args: readonly string[]) => {
  const result = Bun.spawnSync([process.execPath, SCRIPT, ...args], { cwd: folder, stdout: "pipe", stderr: "pipe" });
  return { code: result.exitCode, out: result.stderr.toString() + result.stdout.toString() };
};

describe("scanText", () => {
  test("finds the three kinds of conflict marker with their line numbers", () => {
    const found = scanText(text("one\n<<<<<<< HEAD\nmine\n=======\ntheirs\n>>>>>>> other\nlast\n"), "f.txt");
    expect(found.map((p) => p.line)).toEqual([2, 4, 6]);
    expect(found.every((p) => p.text.includes("conflict marker") && p.text.includes("exceptions.txt"))).toBe(true);
  });
  test("a line of seven equals alone is a heading underline in Markdown: not flagged", () => {
    expect(scanText(text("Title\n=======\n\nSection\n=======\n"), "doc.md")).toEqual([]);
  });
  test("the same line is a divider when the file also has the start or the end of a hunk", () => {
    expect(scanText(text("Title\n=======\na\n<<<<<<< HEAD\n"), "doc.md").map((p) => p.line)).toEqual([2, 4]);
    expect(scanText(text("a\n=======\nb\n>>>>>>> other\n"), "doc.md").map((p) => p.line)).toEqual([2, 4]);
  });
  test("does not flag a longer line of equals, an arrow, or a line that only contains the word", () => {
    expect(scanText(text("=============\nsee >>>>>>> docs\n"), "f.txt")).toEqual([]);
    expect(scanText(text("x ======= y\n<<< a\n>>> b\n"), "f.txt")).toEqual([]);
  });
  test("flags a raw NUL byte once, naming the escape", () => {
    const bytes = new Uint8Array([0x61, 0x00, 0x62]);
    const found = scanText(bytes, "f.ts");
    expect(found.length).toBe(1);
    expect(found[0]?.text).toContain("RAW NUL byte");
    expect(found[0]?.text).toContain("String.fromCharCode(0)");
  });
  test("a clean file gives nothing", () => {
    expect(scanText(text("const a = 1;\n// >>>>>>> not at the start\n"), "f.ts")).toEqual([]);
  });
});

describe("isBinaryPath", () => {
  test("a binary type is not read as text; anything else is", () => {
    expect(isBinaryPath("test/fixtures/claude-welcome-35x108.bin")).toBe(true);
    expect(isBinaryPath("docs/a.PNG")).toBe(true);
    expect(isBinaryPath("docs/tmax/tlisp.info")).toBe(true);
    expect(isBinaryPath("src/a.ts")).toBe(false);
    expect(isBinaryPath("Makefile")).toBe(false);
    expect(isBinaryPath("docs/name.bin.md")).toBe(false);
  });
});

describe("parseExceptions", () => {
  test("reads a rule with its date and reason; comments and blank lines are skipped", () => {
    const parsed = parseExceptions("# a comment\n\ntest/fixtures/merge/ | until 2027-01-31 | a real merge kept as a fixture\n");
    expect(parsed._tag).toBe("Right");
    if (parsed._tag !== "Right") return;
    expect(parsed.right.length).toBe(1);
    expect(parsed.right[0]?.prefix).toBe("test/fixtures/merge/");
    expect(parsed.right[0]?.until).toBe("2027-01-31");
    // The day is read as a calendar day, not by the clock of the machine: its end is the next day at midnight UTC.
    expect(parsed.right[0]?.end).toBe(Date.UTC(2027, 1, 1));
    expect(parsed.right[0]?.reason).toBe("a real merge kept as a fixture");
  });
  test("a day that is not on the calendar is an error", () => {
    for (const bad of ["x/ | until 2027-02-30 | why", "x/ | until 2027-13-01 | why", "x/ | until 31-01-2027 | why"]) {
      const parsed = parseExceptions(bad + "\n");
      expect(parsed._tag).toBe("Left");
      if (parsed._tag === "Left") expect(parsed.left).toContain(bad);
    }
  });
  test("a line without a date, a prefix or a reason is an error that quotes the line", () => {
    for (const bad of ["test/fixtures/ | soon | why", "test/fixtures/ | until 2027-01-31", "| until 2027-01-31 | why"]) {
      const parsed = parseExceptions(bad + "\n");
      expect(parsed._tag).toBe("Left");
      if (parsed._tag === "Left") expect(parsed.left).toContain(bad);
    }
  });
});

describe("applyExceptions", () => {
  const marker = (path: string, line: number) => ({ path, line, text: `conflict marker in ${path}` });
  const now = Date.UTC(2026, 11, 16, 12);
  const rule = (prefix: string, until: string, end: number) => ({ prefix, until, end, reason: "fixture" });
  test("an active exception covers the markers under its prefix and nothing else", () => {
    const rules = [rule("test/fixtures/merge/", "2027-01-31", Date.UTC(2027, 1, 1))];
    const kept = applyExceptions([marker("test/fixtures/merge/a.txt", 2), marker("src/b.ts", 7)], rules, now);
    expect(kept.map((p) => p.path)).toEqual(["src/b.ts"]);
  });
  test("an exception holds through the whole of its last day", () => {
    const rules = [rule("x/", "2026-12-16", Date.UTC(2026, 11, 17))];
    expect(applyExceptions([marker("x/a.txt", 2)], rules, Date.UTC(2026, 11, 16, 23, 59))).toEqual([]);
    expect(applyExceptions([marker("x/a.txt", 2)], rules, Date.UTC(2026, 11, 17, 0, 0)).length).toBe(2);
  });
  test("an expired exception is reported with the day as written, and covers nothing", () => {
    const rules = [rule("test/fixtures/merge/", "2026-12-01", Date.UTC(2026, 11, 2))];
    const kept = applyExceptions([marker("test/fixtures/merge/a.txt", 2)], rules, now);
    expect(kept.map((p) => p.path)).toEqual(["scripts/git-hooks/exceptions.txt", "test/fixtures/merge/a.txt"]);
    expect(kept[0]?.text).toContain("ended on 2026-12-01");
  });
  test("no exception covers a raw NUL byte", () => {
    const rules = [rule("src/", "2027-01-31", Date.UTC(2027, 1, 1))];
    const nul = { path: "src/a.ts", line: null, text: "raw NUL" };
    expect(applyExceptions([nul], rules, now)).toEqual([nul]);
  });
});

describe("the command line", () => {
  test("a file with conflict markers makes it exit 1 and name the file and the line", () => {
    const bad = file("bad.txt", "one\n<<<<<<< HEAD\nmine\n");
    const result = run([bad]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("bad.txt:2: conflict marker committed");
  });
  test("a clean file makes it exit 0 and print nothing", () => {
    const result = run([file("good.txt", "one\ntwo\n")]);
    expect(result.code).toBe(0);
    expect(result.out).toBe("");
  });
  test("a file of a binary type with NUL bytes is not read", () => {
    const bin = join(folder, "fixture.bin");
    writeFileSync(bin, new Uint8Array([0, 1, 0, 2]));
    expect(run([bin]).code).toBe(0);
  });
  test("an unknown way of asking is an error of the check itself (exit 2)", () => {
    const result = run(["--from", "no-such-revision-anywhere", "--to", "no-such-revision-either"]);
    expect(result.code).toBe(2);
    expect(result.out).toContain("CHECK COULD NOT RUN");
  });
});
