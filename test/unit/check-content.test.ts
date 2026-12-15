/**
 * check-content.test.ts — the check behind the pre-commit hook and the CI job
 * (scripts/git-hooks/check-content.ts, RFC-057).
 *
 * The pure rules are tested through their exports. The command line is tested
 * as CI and git call it. The hook is tested through REAL `git commit`s, each in a
 * private repository that holds a copy of the hook folder (so its file of
 * exceptions is the test's to write). Every folder is removed by its exact name.
 */
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { accessSync, chmodSync, constants, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { applyExceptions, isBinaryPath, parseExceptions, scanText } from "../../scripts/git-hooks/check-content.ts";

const HOOKS = join(import.meta.dir, "..", "..", "scripts", "git-hooks");
const SCRIPT = join(HOOKS, "check-content.ts");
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
  test("a file that cannot be read is an error of the check itself (exit 2), never a silent pass", () => {
    const result = run(["no-such-file.txt"]);
    expect(result.code).toBe(2);
    expect(result.out).toContain("CHECK COULD NOT RUN");
    expect(result.out).toContain("no-such-file.txt");
  });
});

/* ------------------------------------------------------------------ */
/* Through git: the hook at a commit, the range form, what is read     */
/* ------------------------------------------------------------------ */

/** What a command answered: its exit code and everything it printed on either stream (as a commit shows it). */
interface Ran { readonly code: number | null; readonly out: string }
/** A PATH with no bun on it (what a GUI client or cron gives git): sh, dirname and git only. */
const NO_BUN_PATH = "/usr/bin:/bin";
/** The four lines of a conflict hunk, on their own lines. */
const MARKERS = "one\n<<<<<<< HEAD\nmine\n=======\ntheirs\n>>>>>>> other\n";
/** Only the start of a hunk, on a line of its own, behind a clean line (the marker is on line 2). */
const MARKER_ON_LINE_2 = "clean\n<<<<<<< HEAD\nx\n";

/** Run a command in a folder. The global git config is not read, so a machine's own hooks or signing never enter. */
const inFolder = (cwd: string, command: string, args: readonly string[], env: Record<string, string> = {}): Ran => {
  const result = Bun.spawnSync([command, ...args], {
    cwd, env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", ...env } as Record<string, string>, stdout: "pipe", stderr: "pipe",
  });
  return { code: result.exitCode, out: result.stdout.toString() + result.stderr.toString() };
};

/**
 * ONE copy of the hook folder, for every private repository (each reaches it through its own
 * `scripts/git-hooks` link, the path the installer sets). One copy on purpose: the system
 * looks at an executable file the first time it runs (about a second on macOS, more under
 * load), so a copy for each test made every hooked commit slow (measured 2026-12-16).
 * A test that changes the file of exceptions gets the original back after it.
 */
const hooks = join(folder, "hooks");
let EXCEPTIONS = "";
try {
  mkdirSync(hooks);
  for (const file of ["check-content.ts", "exceptions.txt", "install.ts", "pre-commit"]) copyFileSync(join(HOOKS, file), join(hooks, file));
  EXCEPTIONS = readFileSync(join(hooks, "exceptions.txt"), "utf8");
} catch (error) {
  // A file that fails to load runs no afterAll: the folder would stay in the temp area.
  rmSync(folder, { recursive: true, force: true });
  throw error;
}
/** Write one line as the whole file of exceptions of the shared copy; after the test the original is put back. */
const except = (line: string): void => { writeFileSync(join(hooks, "exceptions.txt"), line + "\n"); };
afterEach(() => { writeFileSync(join(hooks, "exceptions.txt"), EXCEPTIONS); });
// git runs a hook only when its file is executable, and says nothing when it is not.
accessSync(join(hooks, "pre-commit"), constants.X_OK);

/** A private repository with one commit in it (made before any hook is on). */
const repository = (name: string) => {
  const dir = join(folder, name);
  mkdirSync(join(dir, "scripts"), { recursive: true });
  symlinkSync(hooks, join(dir, "scripts", "git-hooks"));
  /** Write a file of the repository, its folder made when it is not there yet. */
  const write = (file: string, content: string | Uint8Array): void => {
    const target = join(dir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  };
  const git = (args: readonly string[], env: Record<string, string> = {}): Ran => inFolder(dir, "git", args, env);
  /** A git call the setup needs: when it fails, the test fails there and says why (a setup that did not happen proves nothing). */
  const must = (args: readonly string[], env: Record<string, string> = {}): string => {
    const ran = git(args, env);
    if (ran.code !== 0) throw new Error(`the setup failed: git ${args.join(" ")} answered ${ran.code}: ${ran.out}`);
    return ran.out.trim();
  };
  must(["init", "-q"]);
  must(["config", "user.email", "test@local"]);
  must(["config", "user.name", "test"]);
  write("base.txt", "base\n");
  must(["add", "."]);
  must(["commit", "-q", "-m", "first"]);
  return {
    dir, write, git, must,
    /** Switch the hook on in this private repository alone. */
    hookOn: (): void => { must(["config", "core.hooksPath", "scripts/git-hooks"]); },
    commit: (message: string, env: Record<string, string> = {}): Ran => git(["commit", "-q", "-m", message], env),
    /** The command as CI calls it, in this repository. */
    check: (args: readonly string[]): Ran => inFolder(dir, process.execPath, [join(hooks, "check-content.ts"), ...args]),
    /** The first commit: the start of every range. */
    root: must(["rev-list", "--max-parents=0", "HEAD"]),
  };
};

describe("the hook, through real commits", () => {
  test("install.ts switches the check on, and proves through git that it runs", () => {
    const r = repository("install");
    const installed = inFolder(r.dir, process.execPath, [join(hooks, "install.ts")]);
    expect(installed.code).toBe(0);
    expect(installed.out).toContain("The commit check is ON in this clone");
    expect(inFolder(r.dir, "git", ["config", "--get", "core.hooksPath"]).out.trim()).toBe("scripts/git-hooks");
  });
  test("install.ts proves it through git: a hook file that is not executable is reported, with the fix", () => {
    const r = repository("install-not-executable");
    // The file of the one shared copy: made runnable again whatever this test answers.
    chmodSync(join(hooks, "pre-commit"), 0o644);
    try {
      const installed = inFolder(r.dir, process.execPath, [join(hooks, "install.ts")]);
      expect(installed.code).toBe(2);
      expect(installed.out).toContain("git does not run the hook");
      expect(installed.out).toContain("not set as executable");
      expect(installed.out).toContain("chmod +x scripts/git-hooks/pre-commit");
    } finally { chmodSync(join(hooks, "pre-commit"), 0o755); }
  });
  test("a commit with conflict markers is refused by the check with file and line, and no commit is made", () => {
    const r = repository("refused");
    r.hookOn();
    r.write("b.txt", MARKERS);
    r.must(["add", "."]);
    const before = r.must(["rev-list", "--count", "HEAD"]);
    const commit = r.commit("with markers");
    expect(commit.code).not.toBe(0);
    // Said by the CHECK, with the place: a hook that merely crashed refuses a commit too.
    for (const line of [2, 4, 6]) expect(commit.out).toContain(`b.txt:${line}: conflict marker committed`);
    expect(r.must(["rev-list", "--count", "HEAD"])).toBe(before);
  });
  test("an exception with a reason and a date lets intentional markers through, under its prefix", () => {
    const r = repository("excepted");
    r.hookOn();
    except("test/fixtures/merge/ | until 2099-12-31 | a real merge kept as a fixture");
    r.write("test/fixtures/merge/conflict.txt", MARKERS);
    r.must(["add", "-A"]);
    expect(r.commit("a fixture under an exception").code).toBe(0);
    expect(r.must(["show", "HEAD:test/fixtures/merge/conflict.txt"])).toContain("<<<<<<< HEAD");
  });
  test("the same exception with its date passed is refused, and the expired line is named", () => {
    const r = repository("expired");
    r.hookOn();
    except("test/fixtures/merge/ | until 2026-01-01 | old");
    r.write("test/fixtures/merge/conflict.txt", MARKERS);
    r.must(["add", "-A"]);
    const commit = r.commit("under an expired exception");
    expect(commit.code).not.toBe(0);
    expect(commit.out).toContain("ended on 2026-01-01");
    expect(commit.out).toContain("test/fixtures/merge/conflict.txt:2: conflict marker committed");
  });
  test("a raw NUL byte is refused with the escape named, and no exception covers it", () => {
    const r = repository("nul");
    r.hookOn();
    except("src/ | until 2099-12-31 | a reason that cannot cover a raw byte");
    r.write("src/n.ts", new Uint8Array([0x61, 0x00, 0x62, 0x0a]));
    r.must(["add", "-A"]);
    const commit = r.commit("a raw NUL byte");
    expect(commit.code).not.toBe(0);
    expect(commit.out).toContain("src/n.ts: contains a RAW NUL byte");
    expect(commit.out).toContain("String.fromCharCode(0)");
  });
  test("a file of a binary type with NUL bytes passes", () => {
    const r = repository("binary");
    r.hookOn();
    r.write("test/fixtures/thing.bin", new Uint8Array([0, 1, 0, 2]));
    r.must(["add", "-A"]);
    expect(r.commit("a binary file").code).toBe(0);
  });
  test("the hook without bun on the PATH refuses the commit and names the fix (no bare 'not found')", () => {
    const r = repository("no-bun");
    r.hookOn();
    const home = join(r.dir, "a-home-without-bun");
    mkdirSync(home);
    r.write("ok.txt", "ok\n");
    r.must(["add", "."]);
    const commit = r.commit("no bun anywhere", { PATH: NO_BUN_PATH, HOME: home });
    expect(commit.code).not.toBe(0);
    expect(commit.out).toContain("CHECK COULD NOT RUN: bun was not found on the PATH");
    expect(commit.out).toContain("Fix: install bun");
  });
  test("bun where its installer puts it and nowhere on the PATH: the commit passes", () => {
    const r = repository("bun-in-home");
    r.hookOn();
    const home = join(r.dir, "a-home-with-bun");
    mkdirSync(join(home, ".bun", "bin"), { recursive: true });
    symlinkSync(process.execPath, join(home, ".bun", "bin", "bun"));
    r.write("ok.txt", "ok\n");
    r.must(["add", "."]);
    expect(r.commit("bun in the HOME only", { PATH: NO_BUN_PATH, HOME: home }).code).toBe(0);
  });
});

describe("what is read: git for the files git names, the disk for a name", () => {
  test("--staged reads the index: a marker staged and repaired on the disk afterwards is still refused", () => {
    const r = repository("staged-repaired");
    r.hookOn();
    r.write("b.txt", MARKER_ON_LINE_2);
    r.must(["add", "b.txt"]);
    r.write("b.txt", "repaired\n");
    expect(r.commit("repaired on the disk only").out).toContain("b.txt:2: conflict marker committed");
  });
  test("--staged reads the index: a marker staged and its file removed from the disk is still refused", () => {
    const r = repository("staged-removed");
    r.hookOn();
    r.write("c.txt", MARKER_ON_LINE_2);
    r.must(["add", "c.txt"]);
    unlinkSync(join(r.dir, "c.txt"));
    expect(r.commit("the file is gone from the disk").out).toContain("c.txt:2: conflict marker committed");
  });
  test("--staged reads the index: a marker on the disk alone does not refuse a clean commit", () => {
    const r = repository("staged-clean");
    r.hookOn();
    r.write("d.txt", "clean\n");
    r.must(["add", "d.txt"]);
    r.write("d.txt", MARKER_ON_LINE_2);
    expect(r.commit("a marker on the disk only").code).toBe(0);
    expect(r.must(["show", "HEAD:d.txt"])).toBe("clean");
  });
  test("a range reads the commit --to names: a marker on the disk alone changes nothing", () => {
    const r = repository("range-clean");
    r.hookOn();
    r.write("c.txt", "clean\n");
    r.must(["add", "c.txt"]);
    r.must(["commit", "-q", "-m", "clean"]);
    r.write("c.txt", MARKER_ON_LINE_2);
    const range = r.check(["--from", r.root, "--to", "HEAD"]);
    expect(range.code).toBe(0);
    expect(range.out).toBe("");
  });
  test("a range names what a commit holds when no hook was on (the job of CI)", () => {
    const r = repository("range-marker");
    r.write("c.txt", MARKER_ON_LINE_2);
    r.must(["add", "c.txt"]);
    r.must(["commit", "-q", "-m", "committed with no hook on"]);
    const range = r.check(["--from", r.root, "--to", "HEAD"]);
    expect(range.code).toBe(1);
    expect(range.out).toContain("c.txt:2: conflict marker committed");
    expect(range.out).not.toContain("ended on");
  });
  test("a range applies the exceptions like the hook does: an active one passes, an expired one is named", () => {
    const r = repository("range-exception");
    r.write("c.txt", MARKER_ON_LINE_2);
    r.must(["add", "c.txt"]);
    r.must(["commit", "-q", "-m", "committed with no hook on"]);
    except("c.txt | until 2099-12-31 | a fixture");
    const active = r.check(["--from", r.root, "--to", "HEAD"]);
    expect(active.code).toBe(0);
    expect(active.out).toBe("");
    except("c.txt | until 2026-01-01 | old");
    const expired = r.check(["--from", r.root, "--to", "HEAD"]);
    expect(expired.code).toBe(1);
    expect(expired.out).toContain("ended on 2026-01-01");
    expect(expired.out).toContain("c.txt:2: conflict marker committed");
  });
  test("a revision that names nothing on a clean tip: exit 0, and the note says what was checked", () => {
    const r = repository("tip-clean");
    r.write("c.txt", "clean\n");
    r.must(["add", "c.txt"]);
    r.must(["commit", "-q", "-m", "a clean tip"]);
    const alone = r.check(["--from", "0".repeat(40), "--to", "HEAD"]);
    expect(alone.code).toBe(0);
    expect(alone.out).toContain("names nothing here; the tip commit alone is checked");
  });
  test("a merge commit checked alone is read against its first parent", () => {
    const r = repository("merge");
    r.must(["checkout", "-q", "-b", "side"]);
    r.write("side.txt", MARKERS);
    r.must(["add", "."]);
    r.must(["commit", "-q", "-m", "side"]);
    r.must(["checkout", "-q", "-"]);
    r.write("main.txt", "main\n");
    r.must(["add", "."]);
    r.must(["commit", "-q", "-m", "main"]);
    r.must(["merge", "--no-ff", "-q", "-m", "merge", "side"]);
    // The witness of the setup: the tip is a merge commit.
    expect(r.must(["rev-parse", "HEAD^2"])).toHaveLength(40);
    const alone = r.check(["--from", "0".repeat(40), "--to", "HEAD"]);
    expect(alone.code).toBe(1);
    expect(alone.out).toContain("the tip commit alone is checked");
    expect(alone.out).toContain("side.txt:2: conflict marker committed");
  });
  test("a revision that names nothing: a plain tip commit is checked alone, and the note says so", () => {
    const r = repository("tip-alone");
    r.write("c.txt", MARKER_ON_LINE_2);
    r.must(["add", "c.txt"]);
    r.must(["commit", "-q", "-m", "the tip"]);
    const alone = r.check(["--from", "0".repeat(40), "--to", "HEAD"]);
    expect(alone.code).toBe(1);
    expect(alone.out).toContain("names nothing here");
    expect(alone.out).toContain("c.txt:2: conflict marker committed");
  });
  test("a path with a newline in its name makes the check say it cannot run (exit 2)", () => {
    const r = repository("newline");
    r.write("a\nb.txt", MARKER_ON_LINE_2);
    r.must(["add", "-A"]);
    const staged = r.check(["--staged"]);
    expect(staged.code).toBe(2);
    expect(staged.out).toContain("newline in its name");
  });
  test("a file given by its absolute path inside a repository is read", () => {
    const r = repository("absolute");
    r.write("bad.txt", MARKER_ON_LINE_2);
    const named = r.check([join(r.dir, "bad.txt")]);
    expect(named.code).toBe(1);
    expect(named.out).toContain("bad.txt:2: conflict marker committed");
  });
});
