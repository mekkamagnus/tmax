import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";

/**
 * @file comint-buffer-name-528.test.ts
 * @description Two files with one name in two folders get two buffers (the issue of the name shared by two files, piece 3 of
 * SPEC-523). `run-node a/x.js` and `run-node b/x.js` open `*node:x.js*` and `*node:x.js*<2>`: the name says the file without its
 * folder (the decision of the user), and a buffer of another file of that name takes the first numbered name that no buffer has, as
 * the views of a terminal are named. A buffer belongs to its file: the same file takes the buffer it had, as before the piece.
 *
 * Every row runs in the editor of the process, with the bindings of the editor loaded; the files are written in folders of the
 * private HOME of the row. The rows of Node are skipped where `node` is not installed, and each row that needs Python says so.
 * The row through the REAL client is in `comint-prompt-client-908.test.ts` (`C-25 (#528)`).
 */

const NODE = Bun.which("node");
const PYTHON = Bun.which("python3");
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const PRIVATE_HOME = "c528-home-";
const previousHome = process.env.HOME;
const FIRST = "*node:x.js*";
const SECOND = "*node:x.js*<2>";
const THIRD = "*node:x.js*<3>";

/** The literal of T-Lisp that holds the string VALUE: a backslash and a quote are escaped. */
const q = (value: string): string => value.replace(/\\/g, "\\\\\\\\").replace(/"/g, '\\"');

/** A folder of this file under the temp folder of the run, removed after its operand was READ (docs/learnings.md). */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

describe("Two files with one name in two folders get two buffers", () => {
  let fixture: EditorFixture;
  let editor: Editor;
  let home: string | undefined;

  const plain = (value: TLispValue | undefined): unknown => {
    if (value === undefined || value === null) return value;
    const v = value as { type?: string; value?: unknown };
    if (v.type === "list" && Array.isArray(v.value)) return v.value.map((one) => plain(one as TLispValue));
    if (v.type === "nil") return null;
    return v.value;
  };
  /** A form run in the editor; an error of T-Lisp fails the row with its message. */
  const evalTlisp = (code: string): unknown => plain(fixture.executeTlisp(code));
  /** The text of the buffer NAME, read without changing the buffer shown. */
  const linesOf = (name: string): string[] => evalTlisp(`(let ((cb (buffer-name)) (line (cursor-line)) (column (cursor-column))) (unwind-protect (progn (buffer-switch-silent "${q(name)}") (buffer-lines)) (progn (buffer-switch-silent cb) (cursor-move line column))))`) as string[];
  const processOf = (name: string): string | null => (evalTlisp(`(comint-process-status "${q(name)}")`) as string | null) ?? null;
  /** The buffers of comint, in the order of their names. */
  const comintList = (): string[] => ((evalTlisp("(comint-list)") ?? []) as string[]).sort();
  /** Waits until PREDICATE holds of the lines of the buffer NAME; fails the row with what it holds when it never does. */
  const until = async (name: string, predicate: (lines: string[]) => boolean, what: string, deadlineMs = 15_000): Promise<string[]> => {
    const startAt = Date.now();
    for (;;) {
      const now = linesOf(name);
      if (predicate(now)) return now;
      if (Date.now() - startAt > deadlineMs) throw new Error(`timed out waiting for ${what}: the buffer ${name} holds ${JSON.stringify(now)}; its process is ${JSON.stringify(processOf(name))}; comint-list is ${JSON.stringify(comintList())}`);
      await sleep(25);
    }
  };
  /** Waits until the program of the buffer NAME has exited; answers what the status says. */
  const untilExited = async (name: string): Promise<string> => {
    const startAt = Date.now();
    for (;;) {
      const now = processOf(name);
      if (now !== null && now.startsWith("exited:")) return now;
      if (Date.now() - startAt > 15_000) throw new Error(`timed out waiting for the exit of the program of ${name}: it is ${JSON.stringify(now)}`);
      await sleep(25);
    }
  };
  /** A file NAME in the folder FOLDER of the private HOME: it writes who it is, then answers each line it reads (Node), and says so when its input ends. */
  const echoFile = (folder: string, name = "x.js"): string => {
    mkdirSync(join(home!, folder), { recursive: true });
    const path = join(home!, folder, name);
    const who = `${folder}/${name}`;
    writeFileSync(path, [
      `process.stdout.write(${JSON.stringify(`started ${who}\n`)});`,
      'process.stdin.setEncoding("utf8");',
      `process.stdin.on("data", (d) => process.stdout.write(${JSON.stringify(`${who} got `)} + d));`,
      `process.stdin.on("end", () => process.stdout.write(${JSON.stringify(`${who} saw the end of its input\n`)}));`,
      "",
    ].join("\n"));
    return path;
  };
  /** A file that writes one line and exits, in the folder FOLDER of the private HOME. */
  const shortFile = (folder: string, name = "short.js"): { path: string; line: string } => {
    mkdirSync(join(home!, folder), { recursive: true });
    const path = join(home!, folder, name);
    const line = `${folder}/${name} wrote its line`;
    writeFileSync(path, `console.log(${JSON.stringify(line)});\n`);
    return { path, line };
  };
  /** `run-node FILE`: answers what the command says on the status line. */
  const runNode = (file: string): string => String(evalTlisp(`(run-node "${q(file)}")`));
  /** The pids of the programs of this process (the editor is in it) whose command holds PATH: a program of comint is a child of this process. */
  const pidsOf = (path: string): string[] => Bun.spawnSync(["ps", "-axo", "pid=,ppid=,command="]).stdout.toString()
    .split("\n").map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/))
    .filter((fields): fields is RegExpMatchArray => fields !== null && fields[2] === String(process.pid) && (fields[3] ?? "").includes(realpathSync(path)))
    .map((fields) => fields[1] ?? "");
  const pidRuns = (pid: string): boolean => Bun.spawnSync(["ps", "-p", pid, "-o", "pid="]).stdout.toString().trim() === pid;

  beforeEach(async () => {
    // a private HOME, made BEFORE the editor: nothing under the HOME of the account is read or written
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    process.env.HOME = home;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    fixture = await createEditorFixture({ initialContent: "first\nsecond\nthird\n" });
    editor = fixture.editor;
    evalTlisp('(progn (buffer-switch "test") (cursor-move 1 3) t)');
  }, 60_000);

  afterEach(async () => {
    try {
      // the programs the rows started are ended by name, before the editor goes
      for (const name of (evalTlisp("(comint-list)") ?? []) as string[]) evalTlisp(`(comint-kill "${q(name)}")`);
    } finally {
      fixture.dispose();
      if (previousHome === undefined) delete process.env.HOME; else process.env.HOME = previousHome;
      delete process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
      removePrivate(home, PRIVATE_HOME);
      home = undefined;
    }
  }, 60_000);

  // ── C-22: two files, two buffers, two programs ───────────────────────────

  test.skipIf(!NODE)("C-22: run-node a/x.js, then run-node b/x.js: two buffers and two programs — the second opens *node:x.js*<2>, shown, holding what b writes; *node:x.js* keeps what a wrote and its program answers a line sent to it; comint-list names the two", { timeout: 60_000 }, async () => {
    const a = echoFile("a");
    const b = echoFile("b");
    expect(runNode(a)).toBe("node: " + FIRST);
    await until(FIRST, (ls) => ls.includes("started a/x.js"), "the line of a/x.js");
    expect(runNode(b)).toBe("node: " + SECOND);
    await until(SECOND, (ls) => ls.includes("started b/x.js"), "the line of b/x.js");
    // the second buffer is the one shown, in the insert state, the cursor on its input line
    expect(evalTlisp("(list (buffer-name) (editor-mode) (cursor-line) (cursor-column) (major-mode-get))")).toEqual([SECOND, "insert", 1, 0, "comint-mode"]);
    expect(linesOf(SECOND)).toEqual(["started b/x.js", ""]);
    // the first keeps its line, and its program is the one of its buffer: it answers a line sent to it
    expect(linesOf(FIRST)).toEqual(["started a/x.js", ""]);
    expect(processOf(FIRST)).toBe("running");
    expect(processOf(SECOND)).toBe("running");
    expect(comintList()).toEqual([FIRST, SECOND]);
    evalTlisp(`(comint-send "${FIRST}" "one\\n")`);
    expect(await until(FIRST, (ls) => ls.includes("a/x.js got one"), "the answer of the program of a/x.js")).toEqual(["started a/x.js", "a/x.js got one", ""]);
    expect(linesOf(SECOND)).toEqual(["started b/x.js", ""]);
    evalTlisp(`(comint-send "${SECOND}" "two\\n")`);
    await until(SECOND, (ls) => ls.includes("b/x.js got two"), "the answer of the program of b/x.js");
    expect(linesOf(FIRST).includes("b/x.js got two")).toBe(false);
  });

  // ── C-23: the numbers, and the two commands ──────────────────────────────

  test.skipIf(!NODE)("C-23: a third file of that name gets *node:x.js*<3>, and the two before keep their buffers and their lines", { timeout: 60_000 }, async () => {
    const files = ["a", "b", "c"].map((folder) => echoFile(folder));
    for (const [i, file] of files.entries()) {
      const name = [FIRST, SECOND, THIRD][i]!;
      expect(runNode(file)).toBe("node: " + name);
      await until(name, (ls) => ls.includes(`started ${"abc"[i]}/x.js`), `the line of ${"abc"[i]}/x.js`);
    }
    expect(comintList()).toEqual([FIRST, SECOND, THIRD]);
    expect(linesOf(FIRST)).toEqual(["started a/x.js", ""]);
    expect(linesOf(SECOND)).toEqual(["started b/x.js", ""]);
    expect(linesOf(THIRD)).toEqual(["started c/x.js", ""]);
  });

  test.skipIf(!NODE)("C-23: the first name that no buffer has is taken: after the buffer <2> is gone, the next file of that name gets <2>, and the one after it <3>", { timeout: 60_000 }, async () => {
    const a = echoFile("a");
    const b = shortFile("b", "x.js");
    expect(runNode(a)).toBe("node: " + FIRST);
    await until(FIRST, (ls) => ls.includes("started a/x.js"), "the line of a/x.js");
    expect(runNode(b.path)).toBe("node: " + SECOND);
    await until(SECOND, (ls) => ls.includes(b.line), "the line of b/x.js");
    await untilExited(SECOND);
    // the buffer of a file whose program ended goes: no buffer has the name then. (The list of comint still
    // names the buffer of a program that ended after its buffer was killed: that is the affair of #651.)
    evalTlisp(`(buffer-kill "${SECOND}")`);
    expect(evalTlisp(`(member "${SECOND}" (buffer-list))`)).toBeNull();
    const c = shortFile("c", "x.js");
    expect(runNode(c.path)).toBe("node: " + SECOND);
    await until(SECOND, (ls) => ls.includes(c.line), "the line of c/x.js");
    const d = shortFile("d", "x.js");
    expect(runNode(d.path)).toBe("node: " + THIRD);
    await until(THIRD, (ls) => ls.includes(d.line), "the line of d/x.js");
    expect(comintList()).toEqual([FIRST, SECOND, THIRD]);
    expect(processOf(FIRST)).toBe("running");
    expect(linesOf(FIRST)).toEqual(["started a/x.js", ""]);
  });

  test.skipIf(!PYTHON)("C-23: run-python a/x.py, then run-python b/x.py: *python:x.py* and *python:x.py*<2>, each holding what its file writes", { timeout: 60_000 }, async () => {
    const write = (folder: string): { path: string; line: string } => {
      mkdirSync(join(home!, folder), { recursive: true });
      const path = join(home!, folder, "x.py");
      const line = `started ${folder}/x.py`;
      writeFileSync(path, `import sys\nprint("${line}", flush=True)\nfor l in sys.stdin: print("${folder}/x.py got " + l.strip(), flush=True)\n`);
      return { path, line };
    };
    const a = write("a");
    const b = write("b");
    const first = "*python:x.py*";
    const second = "*python:x.py*<2>";
    expect(String(evalTlisp(`(run-python "${a.path}")`))).toBe("python: " + first);
    await until(first, (ls) => ls.includes(a.line), "the line of a/x.py");
    expect(String(evalTlisp(`(run-python "${b.path}")`))).toBe("python: " + second);
    await until(second, (ls) => ls.includes(b.line), "the line of b/x.py");
    expect(evalTlisp("(buffer-name)")).toBe(second);
    expect(comintList()).toEqual([first, second]);
    expect(processOf(first)).toBe("running");
    expect(linesOf(first)).toEqual([a.line, ""]);
  });

  test.skipIf(!NODE)("C-23: after the buffer of a file is gone its name is free for the next file: a and b, the buffer of a killed, c takes the first name; a, run again, takes <3>; b, run again, takes <2>, the buffer it had; no name is held by a buffer that is not there", { timeout: 60_000 }, async () => {
    const a = shortFile("a");
    const b = shortFile("b");
    const first = "*node:short.js*";
    const second = "*node:short.js*<2>";
    const third = "*node:short.js*<3>";
    expect(runNode(a.path)).toBe("node: " + first);
    await until(first, (ls) => ls.includes(a.line), "the line of a/short.js");
    await untilExited(first);
    expect(runNode(b.path)).toBe("node: " + second);
    await until(second, (ls) => ls.includes(b.line), "the line of b/short.js");
    await untilExited(second);
    evalTlisp(`(buffer-kill "${first}")`);
    const c = shortFile("c");
    expect(runNode(c.path)).toBe("node: " + first);
    await until(first, (ls) => ls.includes(c.line), "the line of c/short.js");
    await untilExited(first);
    expect(runNode(a.path)).toBe("node: " + third);
    await until(third, (ls) => ls.includes(a.line), "the line of a/short.js again");
    await untilExited(third);
    // b takes the buffer it had, among names that are taken: its record is read under ITS name
    expect(runNode(b.path)).toBe("node: " + second);
    await until(second, (ls) => ls.length === 2 && ls.includes(b.line), "the line of b/short.js again");
    await untilExited(second);
    expect(evalTlisp(`(member "${first}" (buffer-list))`)).not.toBeNull();
    expect(linesOf(first)).toEqual([c.line, ""]);
    expect(linesOf(second)).toEqual([b.line, ""]);
    expect(linesOf(third)).toEqual([a.line, ""]);
  });

  test.skipIf(!NODE)("C-23: a file whose name holds a quote: the numbered name of another file of that name is made the same way", { timeout: 60_000 }, async () => {
    const a = echoFile("a", 'a"b.js');
    const b = echoFile("b", 'a"b.js');
    const first = '*node:a"b.js*';
    const second = '*node:a"b.js*<2>';
    expect(runNode(a)).toBe(`node: ${first}`);
    await until(first, (ls) => ls.includes('started a/a"b.js'), "the line of the first file");
    expect(runNode(b)).toBe(`node: ${second}`);
    await until(second, (ls) => ls.includes('started b/a"b.js'), "the line of the second file");
    expect(comintList()).toEqual([first, second]);
    expect(evalTlisp("(buffer-name)")).toBe(second);
  });

  test.skipIf(!NODE)("C-23: a file of another name has its own buffer under the first name, as before the piece (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    const a = echoFile("a");
    const y = echoFile("b", "y.js");
    expect(runNode(a)).toBe("node: " + FIRST);
    await until(FIRST, (ls) => ls.includes("started a/x.js"), "the line of a/x.js");
    expect(runNode(y)).toBe("node: *node:y.js*");
    await until("*node:y.js*", (ls) => ls.includes("started b/y.js"), "the line of b/y.js");
    expect(comintList()).toEqual([FIRST, "*node:y.js*"]);
    expect(processOf(FIRST)).toBe("running");
  });

  // ── C-24: a buffer belongs to its file ───────────────────────────────────

  test.skipIf(!NODE)("C-24: the same file run again while its program runs takes the buffer it had: the program before is ended, the buffer is new and holds the second run alone, and no numbered buffer is made (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    const a = echoFile("a");
    expect(runNode(a)).toBe("node: " + FIRST);
    await until(FIRST, (ls) => ls.includes("started a/x.js"), "the line of a/x.js");
    evalTlisp(`(comint-send "${FIRST}" "first\\n")`);
    await until(FIRST, (ls) => ls.includes("a/x.js got first"), "the answer of the first run");
    const before = pidsOf(a);
    expect(before.length).toBe(1);
    expect(runNode(a)).toBe("node: " + FIRST);
    // a new, empty buffer: it holds the line of the second run alone
    expect(await until(FIRST, (ls) => ls[0] === "started a/x.js" && ls.length === 2, "the buffer of the second run")).toEqual(["started a/x.js", ""]);
    const deadline = Date.now() + 10_000;
    while (before.some(pidRuns) && Date.now() < deadline) await sleep(50);
    expect(before.some(pidRuns)).toBe(false);
    const after = pidsOf(a);
    expect(after.length).toBe(1);
    expect(after).not.toEqual(before);
    expect(comintList()).toEqual([FIRST]);
    expect(evalTlisp("(list (buffer-name) (comint-buffer-p \"*node:x.js*<2>\"))")).toEqual([FIRST, false]);
  });

  test.skipIf(!NODE)("C-24: the same file run again after its program exited takes the buffer it had: new and empty, and it holds the second run alone (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    const short = shortFile("a");
    expect(runNode(short.path)).toBe("node: *node:short.js*");
    await until("*node:short.js*", (ls) => ls.includes(short.line), "the line of the first run");
    await untilExited("*node:short.js*");
    expect(runNode(short.path)).toBe("node: *node:short.js*");
    await until("*node:short.js*", (ls) => ls.includes(short.line), "the line of the second run");
    expect(linesOf("*node:short.js*")).toEqual([short.line, ""]);
    expect(comintList()).toEqual(["*node:short.js*"]);
  });

  test.skipIf(!NODE)("C-24: the same file by another path takes the buffer it had: ~/a/short.js, then its absolute path — one buffer, no numbered one (the path is made absolute before it is kept)", { timeout: 60_000 }, async () => {
    const a = shortFile("a");
    const first = "*node:short.js*";
    expect(runNode("~/a/short.js")).toBe("node: " + first);
    await until(first, (ls) => ls.includes(a.line), "the line of the first run");
    await untilExited(first);
    // on macOS the temp folder is under a link (`/var` is `/private/var`): the absolute path is that of the file as it is on the disk
    const absolute = realpathSync(a.path);
    expect(absolute.startsWith(realpathSync(home!) + "/")).toBe(true);
    expect(runNode(absolute)).toBe("node: " + first);
    await until(first, (ls) => ls.includes(a.line), "the line of the second run");
    await untilExited(first);
    expect(linesOf(first)).toEqual([a.line, ""]);
    expect(comintList()).toEqual([first]);
    expect(evalTlisp(`(member "*node:short.js*<2>" (buffer-list))`)).toBeNull();
  });

  test.skipIf(!NODE)("C-24: a file whose program exited keeps its buffer and what it wrote when another file of that name is run: the second opens *node:short.js*<2>, and the first keeps its line", { timeout: 60_000 }, async () => {
    const a = shortFile("a");
    const b = shortFile("b");
    const first = "*node:short.js*";
    const second = "*node:short.js*<2>";
    expect(runNode(a.path)).toBe("node: " + first);
    await until(first, (ls) => ls.includes(a.line), "the line of a/short.js");
    await untilExited(first);
    expect(runNode(b.path)).toBe("node: " + second);
    await until(second, (ls) => ls.includes(b.line), "the line of b/short.js");
    await untilExited(second);
    expect(evalTlisp("(buffer-name)")).toBe(second);
    expect(comintList()).toEqual([first, second]);
    expect(linesOf(first)).toEqual([a.line, ""]);
    expect(linesOf(second)).toEqual([b.line, ""]);
  });

  /** A buffer NAME that names no run, made by hand and holding one line (the text is put there by the primitive, not by keys). */
  const handMade = (name: string, line: string): void => {
    evalTlisp(`(let ((cb (buffer-name))) (buffer-create "${q(name)}") (buffer-switch-silent "${q(name)}") (buffer-insert-at-position 0 0 ${JSON.stringify(line)}) (buffer-switch-silent cb) t)`);
  };

  // Round 1, finding 2: the record of a buffer that was killed stays in the table; a buffer made anew under the name is
  // another buffer, and the run of the file must not take it for the file's.
  test.skipIf(!NODE)("C-24: a buffer made by hand under the name of a buffer that was killed is not the file's: a/short.js run, its buffer killed, a buffer of that name made by hand with a line in it; a/short.js run again opens *node:short.js*<2>, and the first keeps its line", { timeout: 60_000 }, async () => {
    const a = shortFile("a");
    const first = "*node:short.js*";
    const second = "*node:short.js*<2>";
    expect(runNode(a.path)).toBe("node: " + first);
    await until(first, (ls) => ls.includes(a.line), "the line of the first run");
    await untilExited(first);
    evalTlisp(`(buffer-kill "${first}")`);
    handMade(first, "a line written by a person");
    expect(linesOf(first)).toEqual(["a line written by a person"]);
    expect(runNode(a.path)).toBe("node: " + second);
    await until(second, (ls) => ls.includes(a.line), "the line of the second run");
    await untilExited(second);
    expect(linesOf(first)).toEqual(["a line written by a person"]);
    expect(linesOf(second)).toEqual([a.line, ""]);
    expect(evalTlisp("(buffer-name)")).toBe(second);
  });

  test.skipIf(!NODE)("C-24: a buffer of the name that names no run keeps its text: a buffer of *node:short.js* made by hand with a line in it, before any run; a/short.js run opens *node:short.js*<2>, and the first keeps its line (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    const a = shortFile("a");
    const first = "*node:short.js*";
    const second = "*node:short.js*<2>";
    handMade(first, "a line written by a person");
    expect(runNode(a.path)).toBe("node: " + second);
    await until(second, (ls) => ls.includes(a.line), "the line of the run");
    await untilExited(second);
    expect(linesOf(first)).toEqual(["a line written by a person"]);
    expect(comintList()).toEqual([second]);
    expect(evalTlisp(`(member "${first}" (buffer-list))`)).not.toBeNull();
  });

  test.skipIf(!NODE)("C-24: the buffer of a file that was renamed is not the buffer of its old name: a/short.js run, its buffer renamed *mine-528*, a buffer of the old name made by hand with a line in it; a/short.js run again opens *node:short.js*<2>, the renamed buffer keeps its line and so does the one made by hand", { timeout: 60_000 }, async () => {
    const a = shortFile("a");
    const first = "*node:short.js*";
    const second = "*node:short.js*<2>";
    expect(runNode(a.path)).toBe("node: " + first);
    await until(first, (ls) => ls.includes(a.line), "the line of the first run");
    await untilExited(first);
    // buffer-rename names the buffer that is current: it is the buffer of the run, which the command showed
    expect(evalTlisp("(buffer-name)")).toBe(first);
    expect(evalTlisp('(buffer-rename "*mine-528*")')).not.toBeNull();
    expect(linesOf("*mine-528*")).toEqual([a.line, ""]);
    handMade(first, "a line written by a person");
    expect(runNode(a.path)).toBe("node: " + second);
    await until(second, (ls) => ls.includes(a.line), "the line of the second run");
    await untilExited(second);
    expect(linesOf("*mine-528*")).toEqual([a.line, ""]);
    expect(linesOf(first)).toEqual(["a line written by a person"]);
  });

  test.skipIf(!PYTHON)("C-24: without a file the two commands open *node-repl* and *python-repl*, as before the piece, beside the buffers of files (a row that guards what must not change)", { timeout: 60_000 }, async () => {
    const a = echoFile("a");
    const y = echoFile("b", "y.js");
    runNode(a);
    runNode(y);
    expect(String(evalTlisp("(run-node)"))).toBe("node: *node-repl*");
    expect(String(evalTlisp("(run-python)"))).toBe("python: *python-repl*");
    await until("*python-repl*", (ls) => ls.some((l) => l.includes("copyright")), "the banner of Python");
    expect(comintList()).toEqual(["*node-repl*", "*python-repl*", FIRST, "*node:y.js*"].sort());
  });

  // ── C-26: the papers say what the code does ──────────────────────────────

  test("C-26: the comment of the command and the comment of the function that names the buffer say the rule; the entry of comint-run of the reference, the manual and SPEC-500 say the name of the buffer of a file, the numbered names and that a buffer belongs to its file", () => {
    const text = (file: string): string => readFileSync(join(import.meta.dir, "../..", file), "utf8");
    const flat = (s: string): string => s.replace(/\s+/g, " ");
    const module = text("src/tlisp/core/commands/comint.tlisp");
    const comment = module.slice(module.indexOf(";; #500: the two commands share this."), module.indexOf("(defun comint-run-program"));
    expect(comment.length).toBeGreaterThan(0);
    expect(flat(comment)).not.toContain("have ONE buffer");
    expect(flat(comment)).toContain("*LABEL:NAME*<N>");
    const named = module.slice(module.indexOf(";; THE NAME OF THE BUFFER OF A FILE (#528)"), module.indexOf("(defun run-node"));
    expect(named.length).toBeGreaterThan(0);
    expect(flat(named)).toContain("A buffer belongs to its file");
    expect(flat(named)).toContain("*LABEL:NAME*<N>");
    const reference = text("docs/tmax/tlisp.texinfo");
    const c = reference.indexOf("@deffn Function comint-run command");
    const d = reference.indexOf("@deffn", c + 1);
    expect([c > 0, d > c]).toEqual([true, true]);
    const entry = flat(reference.slice(c, d));
    expect(entry).toContain("@code{*LABEL:NAME*<N>}");
    expect(entry).toContain("belongs to its file");
    const manual = text("docs/tmax/tmax.texinfo");
    const a = manual.indexOf("@node The Prompt Buffer of a Program");
    const b = manual.indexOf("@node", a + 1);
    expect([a > 0, b > a]).toEqual([true, true]);
    const section = flat(manual.slice(a, b));
    expect(section).toContain("@code{*node:x.js*<2>}");
    expect(section).toContain("@kbd{M-:}");
    expect(section).toContain("belongs to its file");
    expect(section).toContain("@code{(run-node \"~/a/x.js\")}");
    const spec500 = flat(text("docs/specs/SPEC-500-run-node-run-python.md"));
    expect(spec500).toContain("AMENDED by piece 3 of SPEC-523");
  });
});
