/**
 * @file markdown-datatable-826.test.ts
 * @description #826 (RFC-063, piece 1): the datatable shows the headlines that carry a state tag — the scanner, the
 * folders, and the view as #851 made it (the rows of #826 renamed with the code).
 *
 * A heading is a task for the datatable when one of the STATE TAGS is among its tags (RFC-063, 10.1); a checkbox line
 * is never a task (11.1). The command `markdown-datatable` opens the special buffer `*Datatable*`: ONE list, every
 * task a row (the agenda as landed grouped the rows under state headers). The line format, the wrap, the keys of the
 * view and the rename are the rows of `test/unit/markdown-datatable-851.test.ts`; the rows here are the rule of a
 * heading and of a tag, the walk of the folders, what is not saved, and the file of a task under Enter.
 *
 * The rows drive an editor of the process. The folder of the fixture is made under the private temp folder of the
 * run and removed at the end by an operand that is checked first.
 *
 * Two readers are written HERE, apart from the code of the editor, and are the expected values of the rows:
 * - the TABLES below: every line of the two files of the fixture, so that a number of a line is read from its
 *   table and never typed by hand;
 * - `scanHeadings` (`src/editor/api/markdown-headings.ts`), the one scanner of the headings of a buffer: the
 *   headings the datatable reads in a text are those the buffer reads, at their line, their level and their name.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { appendFileSync, chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { scanHeadings } from "../../src/editor/api/markdown-headings.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createString } from "../../src/tlisp/values.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";

// ── the fixture ──────────────────────────────────────────────────────────────────────────────────────────────

/** The lines of `daily.md`. A row reads a number of a line from this table (`DAILY.indexOf(…)`). */
const DAILY = [
  "# 2026-12-21",
  "",
  "## Journal",
  "",
  "Tested the scrolling view today.",
  "",
  "## fix the parser crash on lambdas #todo #tmax",
  "Due: 2026-12-24",
  "",
  "### write the failing row first #todo",
  "",
  "- [ ] a checkbox with a state tag #next",
  "- [x] a checkbox that is done #completed",
  "",
  "## call the bank #next",
  "Sch: 2026-12-22",
  "",
  "### notes on the measure",
  "",
  "#### a subtask two levels under a task #todo",
  "",
  "## write the agenda RFC #completed",
  "",
];
/** The lines of `project/note.md`, a folder under the folder of the fixture. */
const NOTE = [
  "# Project: the completion prototype",
  "",
  "## Write the renderer spike #tmax #next",
  "Due: 2026-12-24",
  "",
  "### measure the gathering cost first #todo",
  "",
  "### notes on the measure",
  "",
  "## file the issue #tmax #completed",
  "Closed: 2026-12-21",
  "",
  "### learn C# #doing",
  "",
  "### fix issue#12 #cancelled",
];

const DATATABLE = "*Datatable*";
const MODULE = "src/tlisp/core/commands/markdown/datatable.tlisp";

/** The folder of the fixture, canonical (the path the system answers: on macOS `/var` is `/private/var`). */
let folder = "";
const inFolder = (...parts: string[]): string => join(folder, ...parts);

/** Removes the folder of the fixture. The operand is read and compared with what it is expected to be, first. */
const removeFixture = (path: string): void => {
  if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-datatable-"))) throw new Error(`refused to remove "${path}"`);
  rmSync(path, { recursive: true, force: true });
};

const writeFixture = (): void => {
  // every row finds the fixture as its tables say: a row that made a folder or a file of its own under the
  // fixture (a folder without the right to read, a file in another encoding) finds it gone
  removeFixture(folder);
  mkdirSync(folder);
  mkdirSync(inFolder("project"), { recursive: true });
  mkdirSync(inFolder(".git"), { recursive: true });
  writeFileSync(inFolder("daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
  writeFileSync(join(folder, "project", "note.md"), `${NOTE.join("\n")}\n`, "utf-8");
  writeFileSync(inFolder("empty.md"), "No heading in this file.\n", "utf-8");
  writeFileSync(inFolder("daily.md~"), "## a backup of the editor #todo\n", "utf-8");
  writeFileSync(inFolder("project", "notes.txt"), "## not a Markdown file #todo\n", "utf-8");
  writeFileSync(inFolder(".git", "hidden.md"), "## a file of the repository #todo\n", "utf-8");
};

// ── reading T-Lisp ─────────────────────────────────────────────────────────────────────────────────────────

type Flat = { type: string; value: unknown };

/** A value of T-Lisp as JavaScript: nil is null, a list an array, a hashmap an object. */
const toJs = (value: TLispValue): unknown => {
  const flat = value as unknown as Flat;
  switch (flat.type) {
    case "string":
    case "number":
    case "boolean":
      return flat.value;
    case "nil":
      return null;
    case "list":
      return (flat.value as TLispValue[]).map(toJs);
    case "hashmap":
      return Object.fromEntries([...(flat.value as Map<string, TLispValue>)].map(([key, held]) => [key, toJs(held)]));
    default:
      return flat.type;
  }
};

/** A text as a literal of T-Lisp (a text with a backslash is never sent through it: see the row of parity). */
const lit = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r")}"`;

const js = (ed: Editor, form: string): unknown => toJs(executeTlisp(ed, form));

/** One editor of the process, the markdown commands loaded (the aggregator loads the datatable with them). */
const editor = async (): Promise<EditorFixture> => {
  const fixture = await createEditorFixture();
  executeTlisp(fixture.editor, '(require-module "editor/commands/markdown")');
  return fixture;
};

/** The datatable on the folder of the fixture. */
const datatable = (ed: Editor, folders: string[] = [folder]): void => {
  executeTlisp(ed, `(markdown-datatable-folders-set (list ${folders.map(lit).join(" ")}))`);
  executeTlisp(ed, "(markdown-datatable)");
};

const lines = (ed: Editor): string[] => (js(ed, "(buffer-text)") as string).split("\n");

/** The column every title begins on (RFC-063, 13.5): the indent, the band of the state, the band of the file. */
const TITLE = 28;

/** The first line of the view that holds TEXT at its title column: the line of a row, or the first line of a row whose title wraps (since #851 a row ends with its tags, or with a line of its wrap). */
const lineOf = (ed: Editor, text: string): number => {
  const found = lines(ed).findIndex((line) => line.slice(TITLE).includes(text));
  if (found < 0) throw new Error(`no line of the datatable holds "${text}" at its title column: ${JSON.stringify(lines(ed))}`);
  return found;
};

/** The state word of every row of the view, in their order: what stands in the band of the state on a line that begins a row (a line of a wrap begins with the column of the title). */
const statesOf = (ed: Editor): string[] => lines(ed).filter((line) => /^  \S/.test(line)).map((line) => line.slice(2, 11).trim());

/** One heading as `markdown-datatable-scan-text` answers it. */
type Heading = { line: number; level: number; name: string; state: string | null; tags: string[]; text: string; depth: number };
/** One task as `markdown-datatable-scan-folders` answers it: a heading, its file and the folder of the set that holds it. */
type Task = Heading & { file: string; root: string };

const scanText = (ed: Editor, text: string): Heading[] => js(ed, `(markdown-datatable-scan-text ${lit(text)})`) as Heading[];
const scanFolders = (ed: Editor, folders: string[] = [folder]): Task[] =>
  js(ed, `(markdown-datatable-scan-folders (list ${folders.map(lit).join(" ")}))`) as Task[];

/** Runs BODY with the folder of the fixture as the working folder of the process, and gives the working folder back at every exit. */
const inFixtureFolder = async (body: () => Promise<void>): Promise<void> => {
  const before = process.cwd();
  try {
    process.chdir(folder);
    await body();
  } finally {
    process.chdir(before);
  }
};

const at = (table: readonly string[], text: string): number => {
  const found = table.indexOf(text);
  if (found < 0) throw new Error(`"${text}" is not a line of the table`);
  return found;
};

beforeAll(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-datatable-")));
});

beforeEach(writeFixture);

afterAll(() => removeFixture(folder));

// ── the scan of a text ─────────────────────────────────────────────────────────────────────────────────────

describe("#826: the scan of a text (markdown-datatable-scan-text)", () => {
  test("a heading is a task when a state tag stands anywhere in its tag list; its text is the heading without its tags", async () => {
    const ed = (await editor()).editor;
    const texts = [
      "## #todo write the renderer spike",
      "## write the renderer spike #todo",
      "## write the renderer spike #tmax #todo",
      "## write the renderer spike #todo #tmax",
    ];
    const scanned = texts.flatMap((text) => scanText(ed, text));
    expect(scanned.map((h) => [h.state, h.tags, h.text])).toEqual([
      ["todo", [], "write the renderer spike"],
      ["todo", [], "write the renderer spike"],
      ["todo", ["tmax"], "write the renderer spike"],
      ["todo", ["tmax"], "write the renderer spike"],
    ]);
    expect(scanned.every((h) => h.level === 2 && h.depth === 0)).toBe(true);
  });

  test("the five states are read: todo, next, doing, completed, cancelled", async () => {
    const ed = (await editor()).editor;
    const text = "## a #todo\n## b #next\n## c #doing\n## d #completed\n## e #cancelled\n";
    expect(scanText(ed, text).map((h) => h.state)).toEqual(["todo", "next", "doing", "completed", "cancelled"]);
  });

  test("#todolist is a tag of another name: not the state todo", async () => {
    const ed = (await editor()).editor;
    const [h] = scanText(ed, "## write the renderer spike #todolist");
    expect(h?.state).toBeNull();
    expect(h?.tags).toEqual(["todolist"]);
    expect(h?.text).toBe("write the renderer spike");
  });

  test("a # inside a word is no tag: C# and issue#12", async () => {
    const ed = (await editor()).editor;
    expect(scanText(ed, "## learn C#")[0]).toMatchObject({ state: null, tags: [], text: "learn C#" });
    expect(scanText(ed, "## fix issue#12")[0]).toMatchObject({ state: null, tags: [], text: "fix issue#12" });
    expect(scanText(ed, "## learn C# #doing")[0]).toMatchObject({ state: "doing", tags: [], text: "learn C#" });
  });

  test("the marks of a heading are not a tag: a heading named todo is not a task", async () => {
    const ed = (await editor()).editor;
    expect(scanText(ed, "## todo")[0]).toMatchObject({ level: 2, name: "todo", state: null, tags: [] });
    expect(scanText(ed, "#### next")[0]).toMatchObject({ level: 4, state: null, tags: [] });
    expect(scanText(ed, "## #next write")[0]).toMatchObject({ state: "next", tags: [], text: "write" });
  });

  test("a checkbox line is never a task, with a state tag or without", async () => {
    const ed = (await editor()).editor;
    expect(scanText(ed, "- [ ] call the bank #next\n- [x] a checkbox that is done #completed\n")).toEqual([]);
    // Under a task, between two of its headings: it is no task and no parent.
    const text = "## write the renderer spike #next\n- [ ] a checkbox under the task #todo\n### a subtask #todo\n";
    const scanned = scanText(ed, text);
    expect(scanned.map((h) => [h.line, h.state, h.depth])).toEqual([[0, "next", 0], [2, "todo", 1]]);
  });

  test("a tag is read as it is written: #TODO is not the state todo", async () => {
    const ed = (await editor()).editor;
    expect(scanText(ed, "## write the renderer spike #TODO")[0]).toMatchObject({ state: null, tags: ["TODO"] });
  });

  test("a character outside the BMP before a tag, beside it or right against it: the tag and the text are read by the units of the text", async () => {
    const ed = (await editor()).editor;
    const texts = ["## 🚀#todo ship it", "## 🚀 ship, #todo", "## 🚀 #tmax #next", "## a🚀b #todo", "## 𝐞#done #doing"];
    const scanned = texts.flatMap((text) => scanText(ed, text));
    expect(scanned.map((h) => [h.state, h.tags, h.text])).toEqual([
      ["todo", [], "🚀 ship it"],
      ["todo", [], "🚀 ship,"],
      ["next", ["tmax"], "🚀"],
      ["todo", [], "a🚀b"],
      ["doing", ["done"], "𝐞"],
    ]);
  });

  test("a file with the line endings of Windows (CRLF) is read: the carriage return at the end of a line is no part of the heading", async () => {
    const ed = (await editor()).editor;
    const text = "## one #todo\r\n\r\n### two #next\r\n";
    expect(scanText(ed, text).map((h) => [h.line, h.level, h.name, h.state, h.text])).toEqual([
      [0, 2, "one #todo", "todo", "one"],
      [2, 3, "two #next", "next", "two"],
    ]);
    // a carriage return in the middle of a line is a character of the line: no heading, as the buffer reads it
    expect(scanText(ed, "## one\r #todo\n")).toEqual([]);
  });

  test("a heading made of its marks alone is a heading with no name and no tag, and the scan goes on", async () => {
    const ed = (await editor()).editor;
    const LINES = ["## one #todo", "#", "## ", "###\t", "## two #next"];
    const scanned = scanText(ed, `${LINES.join("\n")}\n`);
    expect(scanned.map((h) => [h.line, h.level, h.name, h.state, h.text])).toEqual([
      [0, 2, "one #todo", "todo", "one"],
      [1, 1, "", null, ""],
      [2, 2, "", null, ""],
      [3, 3, "", null, ""],
      [4, 2, "two #next", "next", "two"],
    ]);
  });

  test("one blank goes with a tag where a blank stood on each side of it, and the blanks the heading itself holds stay as they were", async () => {
    const ed = (await editor()).editor;
    // the blank after a tag goes with it when a blank is kept before it
    expect(scanText(ed, "## a #t b #t2 c #todo")[0]?.text).toBe("a b c");
    expect(scanText(ed, "## a #todo #t b")[0]?.text).toBe("a b");
    // the blanks of the heading are not the blanks left by a tag
    expect(scanText(ed, "## a  b #todo")[0]?.text).toBe("a  b");
    expect(scanText(ed, "## Fix  the  parser #todo")[0]?.text).toBe("Fix  the  parser");
    expect(scanText(ed, "## a  #todo")[0]?.text).toBe("a");
    // a tab is a blank: the first after the tag goes with it, the others stay
    expect(scanText(ed, "## a\t#todo\t\tb")[0]?.text).toBe("a\t\tb");
    expect(scanText(ed, "## a\t#t\tb #todo")[0]?.text).toBe("a\tb");
  });

  test("a heading with two state tags takes the first of the list of the states", async () => {
    const ed = (await editor()).editor;
    expect(scanText(ed, "## write the renderer spike #next #todo")[0]).toMatchObject({ state: "todo", tags: ["next"], text: "write the renderer spike" });
  });

  test("a heading without a state tag is no task and does not break the tree: the parent of a task is the nearest task heading above it", async () => {
    const ed = (await editor()).editor;
    const text = "## call the bank #next\n### notes on the measure\n#### a subtask under the notes #todo\n";
    // The depth is counted for every heading (it is shown for a task alone): the notes are under one task.
    expect(scanText(ed, text).map((h) => [h.line, h.level, h.state, h.depth])).toEqual([[0, 2, "next", 0], [1, 3, null, 1], [2, 4, "todo", 1]]);
  });

  test("a subtask two levels under its parent is at depth 2; a heading of a level at or above the parent ends its family", async () => {
    const ed = (await editor()).editor;
    const text = [
      "# Project",
      "## write the spike #next",
      "### measure the cost #todo",
      "#### draft the overlay #doing",
      "### notes",
      "#### a second draft #todo",
      "## file the issue #completed",
    ].join("\n");
    expect(scanText(ed, text).map((h) => [h.line, h.state, h.depth])).toEqual([
      [0, null, 0],
      [1, "next", 0],
      [2, "todo", 1],
      [3, "doing", 2],
      // `### notes` has the level of the task above it: that family ends here, under a heading with no state.
      [4, null, 1],
      [5, "todo", 1],
      [6, "completed", 0],
    ]);
  });

  test("a text with no heading answers an empty list; a heading of the first line and a text with no newline at its end are read", async () => {
    const ed = (await editor()).editor;
    expect(scanText(ed, "No heading here.\n\n- [ ] not one either #todo\n")).toEqual([]);
    expect(scanText(ed, "# top #todo").map((h) => [h.line, h.level, h.state])).toEqual([[0, 1, "todo"]]);
  });

  test("a line inside a fenced block is not a heading; the heading after the fence is", async () => {
    const ed = (await editor()).editor;
    const FENCE = [
      "## before the fence #todo",
      "```md",
      "## inside the fence #next",
      "### deeper inside #todo",
      "```",
      "## after the fence #todo",
      "~~~",
      "## inside the tildes #todo",
      "~~~",
      "#### with more marks",
      "````",
      "```",
      "## still inside #todo",
      "````",
      "## the last #completed",
    ];
    const text = FENCE.join("\n");
    const taskOn = (line: string): [number, string] => [FENCE.indexOf(line), line.slice(line.lastIndexOf("#") + 1)];
    // Three backticks close neither a fence of four nor the tildes; the marks of the headings `####` open none.
    expect(scanText(ed, text).filter((h) => h.state !== null).map((h) => [h.line, h.state])).toEqual([
      taskOn("## before the fence #todo"),
      taskOn("## after the fence #todo"),
      taskOn("## the last #completed"),
    ]);
  });

  test("a line of backticks whose information holds a backtick opens no fence", async () => {
    const ed = (await editor()).editor;
    const WITH_BACKTICK = ["## a #todo", "```x`y", "## b #todo"];
    expect(scanText(ed, WITH_BACKTICK.join("\n")).filter((h) => h.state !== null).map((h) => h.line)).toEqual([
      WITH_BACKTICK.indexOf("## a #todo"),
      WITH_BACKTICK.indexOf("## b #todo"),
    ]);
  });

  test("a fence is closed by as many marks as opened it or more: a fence of three backticks by four, a fence of three tildes by five", async () => {
    const ed = (await editor()).editor;
    const MORE = ["## a #todo", "```", "## inside #next", "````", "## b #todo", "~~~", "## inside too #next", "~~~~~", "## c #completed"];
    expect(scanText(ed, MORE.join("\n")).filter((h) => h.state !== null).map((h) => [h.line, h.state])).toEqual([
      [MORE.indexOf("## a #todo"), "todo"],
      [MORE.indexOf("## b #todo"), "todo"],
      [MORE.indexOf("## c #completed"), "completed"],
    ]);
  });
});

describe("#826: one definition of a heading", () => {
  test("every heading the scanner of a buffer reads in the Markdown files of the repository is a heading of the datatable, at its line, its level and its name", async () => {
    const ed = (await editor()).editor;
    const root = join(import.meta.dir, "../..");
    const files = [
      "README.md",
      "CLAUDE.md",
      "CONTEXT.md",
      "docs/learnings.md",
      "docs/specs/SPEC-691-buffer-index.md",
      "docs/specs/RECORD-713-which-key-major-prefix.md",
      "src/tlisp/CLAUDE.md",
      "docs/templates/graded-spec-template.md",
      "docs/specs/SPEC-713-which-key-major-prefix.md",
    ].map((rel) => join(root, rel));
    expect(files.length).toBeGreaterThan(5);
    let headings = 0;
    for (const file of files) {
      const text = readFileSync(file, "utf-8");
      // The text reaches the scanner as the editor reads a file (never through a literal: the reader of T-Lisp
      // turns `\\n` in a literal into a newline, measured 2026-12-21 in GRADE/826/probe-4a.test.ts).
      const datatable = (js(ed, `(markdown-datatable-scan-text (read-file-content ${lit(file)}))`) as Heading[]).map((h) => [h.line, h.level, h.name]);
      const ofTheBuffer = scanHeadings(text.split("\n")).map((h) => [h.line, h.level, h.name]);
      expect(datatable, file).toEqual(ofTheBuffer);
      headings += datatable.length;
    }
    // What was compared is printed by the row (living files: a count names no number); nothing is pinned as a sum.
    console.log(`#826: ${headings} headings of ${files.length} files read alike by the two scanners`);
    expect(headings).toBeGreaterThan(3 * files.length); // every file holds headings: the row cannot pass on nothing
  });

  test("on lines written to catch the rule of a heading — the marks that close it after a blank that is not a space, a tab, blanks before the marks — the two scanners answer the same headings, each way", async () => {
    const ed = (await editor()).editor;
    const LINES = [
      "## Title ###",
      "## Title\u00a0###", // a no-break space before the closing marks: a blank for the rule of the buffer
      "## Title\u000c###", // a form feed
      "## Title\t ###",
      "## Title",
      "## Title #",
      "## #todo Title ##",
      "### Deep #next ###",
      "   ## Three blanks before ###",
      "    ## Four blanks before ###",
      "## Tab\tafter ###",
      "#\t",
      "####### Seven marks ###",
      "## Closed ### #todo",
    ];
    // the text reaches the scanner as the editor reads a file (never through a literal)
    writeFileSync(inFolder("crafted.md"), `${LINES.join("\n")}\n`, "utf-8");
    const ofTheBuffer = scanHeadings(LINES).map((h): [number, number, number, string] => [h.line, h.column, h.level, h.name]);
    // the column is of the buffer alone
    const ofTheDatatable = (js(ed, `(markdown-datatable-scan-text (read-file-content ${lit(inFolder("crafted.md"))}))`) as Heading[]).map((h): [number, string] => [h.line, h.name]);
    // line by line: a heading for one is a heading for the other, with the same name
    const byLine = new Map(ofTheBuffer.map((h) => [h[0], h[3]]));
    expect(ofTheDatatable.length).toBeGreaterThan(5); // the row cannot pass on nothing
    for (const [line, name] of byLine) expect(ofTheDatatable.find((h) => h[0] === line)?.[1], `line ${line}: ${JSON.stringify(LINES[line])}`).toBe(name);
    for (const [line, name] of ofTheDatatable) expect(byLine.get(line), `line ${line}: ${JSON.stringify(LINES[line])}`).toBe(name);
    expect(ofTheDatatable.map((h) => h[0])).toEqual([...byLine.keys()]);
    expect([...byLine.keys()].length).toBeGreaterThan(5);
  });
});

// ── the scan of folders ────────────────────────────────────────────────────────────────────────────────────

describe("#826: the scan of folders (markdown-datatable-scan-folders)", () => {
  /** The task on LINE of the table of its file under ROOT, as the scan answers it: its line, its level (the marks of the line), its name (the line without them), and what is given. */
  const taskIn = (table: readonly string[], root: string, relative: string, line: string, state: string, tags: string[], depth: number): Task => {
    const level = /^#+/.exec(line)![0]!.length;
    const name = line.slice(level + 1);
    return {
      line: at(table, line),
      level,
      name,
      state,
      tags,
      text: [state, ...tags].reduce((held, tag) => held.replace(` #${tag}`, ""), name),
      depth,
      file: join(root, relative),
      root,
    };
  };
  const daily = (line: string, state: string, tags: string[], depth: number): Task => taskIn(DAILY, folder, "daily.md", line, state, tags, depth);
  // the folder of a task is the folder of the set that was read (the row names the file from there), not the folder of the file
  const note = (line: string, state: string, tags: string[], depth: number): Task => taskIn(NOTE, folder, join("project", "note.md"), line, state, tags, depth);

  test("the tasks of the folder, in the order of its files: the .md files, the folders under it, not .git, not a backup, not another extension", async () => {
    const ed = (await editor()).editor;
    expect(scanFolders(ed)).toEqual([
      daily("## fix the parser crash on lambdas #todo #tmax", "todo", ["tmax"], 0),
      daily("### write the failing row first #todo", "todo", [], 1),
      daily("## call the bank #next", "next", [], 0),
      // two levels under its task, through a heading with no state tag of the level between
      daily("#### a subtask two levels under a task #todo", "todo", [], 1),
      daily("## write the agenda RFC #completed", "completed", [], 0),
      note("## Write the renderer spike #tmax #next", "next", ["tmax"], 0),
      note("### measure the gathering cost first #todo", "todo", [], 1),
      note("## file the issue #tmax #completed", "completed", ["tmax"], 0),
      note("### learn C# #doing", "doing", [], 1),
      note("### fix issue#12 #cancelled", "cancelled", [], 1),
    ]);
  });

  test("the files are read from the disk at each scan: a task typed after one scan is in the next", async () => {
    const ed = (await editor()).editor;
    expect(scanFolders(ed).length).toBe(10);
    appendFileSync(inFolder("daily.md"), "\n## read the paper #todo\n", "utf-8");
    const scanned = scanFolders(ed);
    expect(scanned.length).toBe(11);
    // the order is that of the files: the new task of daily.md comes before the tasks of the folder under it
    expect(scanned[5]).toMatchObject({ file: inFolder("daily.md"), state: "todo", text: "read the paper", depth: 0 });
    expect(scanned[6]).toMatchObject({ file: join(folder, "project", "note.md"), text: "Write the renderer spike" });
  });

  test("a folder that is not there answers no task; the folders are read in the order of the list", async () => {
    const ed = (await editor()).editor;
    mkdirSync(inFolder("plain"), { recursive: true });
    writeFileSync(inFolder("plain", "b.md"), "## in the plain folder #todo\n", "utf-8");
    expect(scanFolders(ed, [inFolder("nowhere")])).toEqual([]);
    expect(scanFolders(ed, [join(folder, "project"), inFolder("nowhere"), inFolder("plain")]).map((t) => t.text)).toEqual([
      "Write the renderer spike",
      "measure the gathering cost first",
      "file the issue",
      "learn C#",
      "fix issue#12",
      "in the plain folder",
    ]);
    expect(scanFolders(ed, [inFolder("plain"), join(folder, "project")]).map((t) => t.text).slice(0, 2)).toEqual([
      "in the plain folder",
      "Write the renderer spike",
    ]);
  });

  test("the state tags are the user's: with other tags, only those make a task", async () => {
    const ed = (await editor()).editor;
    executeTlisp(ed, '(markdown-datatable-state-tags-set (list "doing" "completed"))');
    try {
      // the order of the scan, not of the states
      expect(scanFolders(ed).map((t) => t.state)).toEqual(["completed", "completed", "doing"]);
    } finally {
      executeTlisp(ed, '(markdown-datatable-state-tags-set (list "todo" "next" "doing" "completed" "cancelled"))');
    }
    expect(scanFolders(ed).length).toBe(10);
  });

  test("a file with the line endings of Windows (CRLF) is read from the disk at its lines", async () => {
    const ed = (await editor()).editor;
    const CR = "\r";
    const LINES = ["# Daily", "", "## one #todo", "", "### two #next"];
    mkdirSync(inFolder("crlf"), { recursive: true });
    const windows = inFolder("crlf", "windows.md");
    writeFileSync(windows, `${LINES.map((line) => `${line}${CR}`).join("\n")}\n`, "utf-8");
    mkdirSync(inFolder("set"), { recursive: true });
    writeFileSync(inFolder("set", "a.md"), "## a #todo\n", "utf-8");
    const scanned = scanFolders(ed, [inFolder("crlf"), join(folder, "set")]).map((t) => [t.file, t.line, t.text, t.state]);
    expect(scanned).toEqual([
      [windows, LINES.indexOf("## one #todo"), "one", "todo"],
      [windows, LINES.indexOf("### two #next"), "two", "next"],
      [join(folder, "set", "a.md"), 0, "a", "todo"],
    ]);
  });

  test("the two setters refuse what is not theirs and keep what stood", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    const before = lines(ed)[0];
    for (const form of [
      '(markdown-datatable-state-tags-set (list "#todo"))',
      '(markdown-datatable-state-tags-set "todo")',
      '(markdown-datatable-state-tags-set (list "todo" ""))',
      '(markdown-datatable-folders-set "~/nowhere")',
      // a name no tag can spell: from then no heading would ever be a task
      '(markdown-datatable-state-tags-set (list "to do"))',
      '(markdown-datatable-state-tags-set (list "to.do"))',
      '(markdown-datatable-state-tags-set (list "terminé"))',
    ]) {
      expect(() => executeTlisp(ed, form), form).toThrow();
    }
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[0]).toBe(before);
    expect(() => executeTlisp(ed, '(markdown-datatable-state-tags-set (list))')).not.toThrow();
    expect(scanFolders(ed)).toEqual([]);
  });
});

// ── the view ───────────────────────────────────────────────────────────────────────────────────────────────

describe("#826: the view (*Datatable*)", () => {
  test("markdown-datatable opens the buffer *Datatable*: read-only, not modified, in the mode datatable and the normal state", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    expect(js(ed, "(buffer-current)")).toBe(DATATABLE);
    expect(js(ed, "(major-mode-get)")).toBe("datatable");
    expect(js(ed, "(buffer-read-only-p)")).toBe(true);
    expect(js(ed, "(buffer-modified-p)")).toBe(false);
    expect(js(ed, "(editor-mode)")).toBe("normal");
  });

  test("the scan reads the disk and opens no buffer: no file of the folder is in the list of the buffers", async () => {
    const ed = (await editor()).editor;
    const before = js(ed, "(buffer-list)") as string[];
    datatable(ed);
    const after = js(ed, "(buffer-list)") as string[];
    expect(after.filter((name) => !before.includes(name))).toEqual([DATATABLE]);
  });

  test("the first line names the folders and the number of the tasks", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (10 tasks)`);
  });

  test("the rows stand by state, in the order of the list of the state tags, with no header over them; a state with no task has no row", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    // one list: every row is a task, and the rows of a state stand together, in the order of the default list
    expect(statesOf(ed)).toEqual(["TODO", "TODO", "TODO", "TODO", "NEXT", "NEXT", "DOING", "COMPLETED", "COMPLETED", "CANCELLED"]);
    // no line over the rows but the title and a blank: the groups of the agenda as landed are gone
    expect(lines(ed).slice(0, 2)).toEqual([`Datatable: ${folder} (10 tasks)`, ""]);
    expect(lines(ed).some((line) => /^[A-Z][a-z]+ \(\d+\)$/.test(line))).toBe(false);
    // a state of the user's list that no heading carries stands nowhere in the view; next before todo: the
    // order of the rows shows that the list of the user's was taken
    executeTlisp(ed, '(markdown-datatable-state-tags-set (list "next" "waiting" "todo" "doing" "completed" "cancelled"))');
    executeTlisp(ed, "(markdown-datatable)");
    expect(statesOf(ed)).toEqual(["NEXT", "NEXT", "TODO", "TODO", "TODO", "TODO", "DOING", "COMPLETED", "COMPLETED", "CANCELLED"]);
  });

  test("a row names its state as a word, its file from the folder of the set, and the text of the heading without its tags; its other tags follow", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    const row = lines(ed)[lineOf(ed, "fix the parser crash on lambdas")];
    expect(row?.slice(2, 11).trim()).toBe("TODO");
    expect(row?.slice(12, 27)).toBe("daily.md:      "); // the band of the file: 15 cells, the name, its colon, the blanks
    expect(row?.includes("fix the parser crash on lambdas")).toBe(true);
    expect(row?.endsWith("fix the parser crash on lambdas")).toBe(false); // its tag tmax follows the title
    expect(lines(ed)[lineOf(ed, "call the bank")]?.endsWith("call the bank")).toBe(true);
    // the line of the heading is no more on the row (RFC-063, 13.5): the row names the file alone
    expect(lines(ed).some((line) => /:\d+\s/.test(line))).toBe(false);
  });

  test("a subtask is a row like its parent, on the column of every title; the tasks of a state stand by file, then by the line of their heading", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    // the four tasks todo: three of daily.md by their lines, then the one of the folder under it
    expect([lineOf(ed, "fix the parser crash on lambdas"), lineOf(ed, "write the failing row first"), lineOf(ed, "a subtask two levels under a task"), lineOf(ed, "measure the gathering cost first")])
      .toEqual([2, 3, 4, 5]);
    // A task under a heading with no state tag, two levels under its parent, is a row at the column of every title.
    expect(lines(ed)[4]?.startsWith("  TODO      ")).toBe(true);
    expect(lines(ed)[3]?.startsWith("  TODO      ")).toBe(true);
    expect(lines(ed).slice(2, -1).every((line) => line.startsWith("  ") && !line.startsWith("   "))).toBe(true); // every row but the last empty line of the buffer
  });

  test("the cursor stands on the first task when the view opens; a line that is no row is no task", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    const first = lineOf(ed, "fix the parser crash on lambdas");
    expect(js(ed, "(cursor-line)")).toBe(first);
    expect(lines(ed).slice(0, first).some((line) => line.endsWith("write the failing row first"))).toBe(false);
  });

  test("Enter on a row opens the file of the task and puts the cursor on its heading line; the datatable stays", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    const row = lineOf(ed, "a subtask two levels under a task");
    executeTlisp(ed, `(cursor-move ${row} 0)`);
    await ed.handleKey("Enter");
    expect(js(ed, "(buffer-current)")).toBe(inFolder("daily.md"));
    expect(js(ed, "(cursor-line)")).toBe(at(DAILY, "#### a subtask two levels under a task #todo"));
    expect(js(ed, "(cursor-column)")).toBe(0);
    expect(js(ed, "(editor-mode)")).toBe("normal");
    expect((js(ed, "(buffer-list)") as string[]).includes(DATATABLE)).toBe(true);
  });

  test("Enter on a file that is open already switches to its buffer; Enter on a line that is no row stays in the datatable", async () => {
    const ed = (await editor()).editor;
    executeTlisp(ed, `(find-file-open ${lit(join(folder, "project", "note.md"))})`);
    const before = js(ed, "(buffer-count)") as number;
    datatable(ed);
    const row = lineOf(ed, "file the issue");
    executeTlisp(ed, `(cursor-move ${row} 0)`);
    await ed.handleKey("Enter");
    expect(js(ed, "(buffer-current)")).toBe(join(folder, "project", "note.md"));
    expect(js(ed, "(cursor-line)")).toBe(at(NOTE, "## file the issue #tmax #completed"));
    expect(js(ed, "(buffer-count)")).toBe(before + 1); // the datatable alone was added

    executeTlisp(ed, `(switch-to-buffer ${lit(DATATABLE)})`);
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("Enter");
    expect(js(ed, "(buffer-current)")).toBe(DATATABLE);
    expect(js(ed, "(cursor-line)")).toBe(0);
    expect(String(js(ed, "(editor-status)"))).toContain("No task on this line"); // what the manual says the status line says
  });

  test("Enter on a file that is open under another spelling than the path of the walk shows that buffer: the file is never in two buffers (a relative path, as the daily note is opened)", async () => {
    const ed = (await editor()).editor;
    await inFixtureFolder(async () => {
      executeTlisp(ed, '(find-file-open "daily.md")');
      // the setup proves itself: the buffer is named by the path it was given, which is not the path of the walk
      expect(js(ed, "(buffer-current)")).toBe("daily.md");
      expect(js(ed, "(buffer-filename)")).not.toBe(inFolder("daily.md"));
      const count = js(ed, "(buffer-count)") as number;
      datatable(ed);
      executeTlisp(ed, `(cursor-move ${lineOf(ed, "call the bank")} 0)`);
      await ed.handleKey("Enter");
      expect(js(ed, "(buffer-current)")).toBe("daily.md");
      expect(js(ed, "(cursor-line)")).toBe(at(DAILY, "## call the bank #next"));
      expect(js(ed, "(buffer-count)")).toBe(count + 1); // the datatable alone was added
    });
  });

  test("Enter on a file that is open under another spelling with changes not saved shows that buffer with its text, as it is", async () => {
    const ed = (await editor()).editor;
    await inFixtureFolder(async () => {
      executeTlisp(ed, '(find-file-open "daily.md")');
      executeTlisp(ed, '(buffer-insert "x")');
      expect(js(ed, "(buffer-modified-p)")).toBe(true);
      const count = js(ed, "(buffer-count)") as number;
      datatable(ed);
      executeTlisp(ed, `(cursor-move ${lineOf(ed, "call the bank")} 0)`);
      await ed.handleKey("Enter");
      expect(js(ed, "(buffer-current)")).toBe("daily.md");
      // the typed text is there: the buffer is shown as it is. (The flag is not asked after the switch:
      // `buffer-modified-p` answers one flag of the editor, which a switch does not reload — #406.)
      expect(js(ed, "(buffer-text)") as string).toMatch(/^x#/);
      expect(js(ed, "(buffer-count)")).toBe(count + 1); // the datatable alone was added
    });
  });

  test("a scanned file that is open under another spelling than the path of the walk, with changes not saved, is named in the line of what is not saved", async () => {
    const ed = (await editor()).editor;
    await inFixtureFolder(async () => {
      executeTlisp(ed, '(find-file-open "daily.md")');
      executeTlisp(ed, '(buffer-insert "x")');
      expect(js(ed, "(buffer-current)")).toBe("daily.md");
      expect(js(ed, "(buffer-filename)")).not.toBe(inFolder("daily.md"));
      datatable(ed);
      expect(lines(ed)[1]).toMatch(/^Not saved.*\bdaily\.md$/);
    });
  });

  test("a set of folders made empty by the user is read as empty: the journal of the editor is not followed, and the view says there is no task", async () => {
    const ed = (await editor()).editor;
    executeTlisp(ed, "(markdown-datatable-folders-set (list))");
    executeTlisp(ed, `(markdown-journal-dir-set ${lit(folder)})`);
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[0]).toBe("Datatable: "); // no folder, so no count
    expect(lines(ed).some((line) => /^No task/.test(line))).toBe(true);
    expect((js(ed, "(buffer-list)") as string[]).filter((name) => name.endsWith(".md"))).toEqual([]);
  });

  test("Enter on a file that is open by a path through a link shows that buffer too: a file is one buffer", async () => {
    const ed = (await editor()).editor;
    // a link to the folder of the fixture, put under that folder (the walk does not enter a link)
    symlinkSync(folder, inFolder("link"));
    const byLink = inFolder("link", "daily.md");
    executeTlisp(ed, `(find-file-open ${lit(byLink)})`);
    const count = js(ed, "(buffer-count)") as number;
    datatable(ed);
    executeTlisp(ed, `(cursor-move ${lineOf(ed, "call the bank")} 0)`);
    await ed.handleKey("Enter");
    expect(js(ed, "(buffer-current)")).toBe(byLink);
    expect(js(ed, "(cursor-line)")).toBe(at(DAILY, "## call the bank #next"));
    expect(js(ed, "(buffer-count)")).toBe(count + 1); // the datatable alone was added
  });

  test("Enter on a file that is open by a path under ~ shows that buffer too: a file is one buffer", async () => {
    // ~ is expanded when the path is USED, each time from the HOME of the process: so the HOME of this row names the
    // folder of the fixture for the whole row, through a segment that the system folds, and is given back at every exit
    const home = process.env.HOME;
    const tilde = join(dirname(folder), ".", basename(folder));
    process.env.HOME = tilde;
    try {
      const ed = (await editor()).editor;
      executeTlisp(ed, '(find-file-open "~/daily.md")');
      expect(js(ed, "(buffer-current)")).toBe("~/daily.md");
      expect(inFolder("daily.md")).not.toBe("~/daily.md"); // the setup proves itself: another spelling than the walk's
      const count = js(ed, "(buffer-count)") as number;
      datatable(ed);
      executeTlisp(ed, `(cursor-move ${lineOf(ed, "call the bank")} 0)`);
      await ed.handleKey("Enter");
      expect(js(ed, "(buffer-current)")).toBe("~/daily.md");
      expect(js(ed, "(cursor-line)")).toBe(at(DAILY, "## call the bank #next"));
      expect(js(ed, "(buffer-count)")).toBe(count + 1); // the datatable alone was added
    } finally {
      process.env.HOME = home;
    }
  });

  test("g rebuilds the view from the disk: a task typed in a file is a row and a task gone is no row; the cursor stays on its task", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    const before = lineOf(ed, "call the bank");
    executeTlisp(ed, `(cursor-move ${before} 0)`);
    appendFileSync(inFolder("daily.md"), "\n## read the paper #todo\n", "utf-8");
    await ed.handleKey("g");
    expect(js(ed, "(buffer-current)")).toBe(DATATABLE);
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (11 tasks)`);
    const typed = lineOf(ed, "read the paper");
    // it stands with its state, before the rows of NEXT
    expect(lines(ed)[typed]?.slice(2, 11).trim()).toBe("TODO");
    expect(statesOf(ed).slice(0, 6)).toEqual(["TODO", "TODO", "TODO", "TODO", "TODO", "NEXT"]);
    // the cursor stays on its task: the new row above moved the row of the bank one line down
    const after = lineOf(ed, "call the bank");
    expect(after).toBe(before + 1);
    expect(js(ed, "(cursor-line)")).toBe(after);

    // the file is written again from its table, without the bank and without the task typed above: 9 tasks
    writeFileSync(inFolder("daily.md"), `${DAILY.filter((line) => !line.includes("call the bank")).join("\n")}\n`, "utf-8");
    await ed.handleKey("g");
    expect(lines(ed).some((line) => line.includes("call the bank"))).toBe(false);
    expect(lines(ed).some((line) => line.includes("read the paper"))).toBe(false);
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (9 tasks)`);
    // the task under the cursor is gone (the sixth row): the cursor stands on the sixth row of the new list
    expect(statesOf(ed).slice(4, 7)).toEqual(["NEXT", "DOING", "COMPLETED"]); // the setup proves its place: the row after the four todo
    expect(js(ed, "(cursor-line)")).toBe(lineOf(ed, "learn C#"));
    expect(js(ed, "(buffer-modified-p)")).toBe(false);
  });

  test("the rows are built once per rebuild, never per key: a press of j, k or Enter reads no file, g reads the files again", async () => {
    const ed = (await editor()).editor;
    let reads = 0;
    ed.getInterpreter().defineBuiltin("read-file-content", (args: TLispValue[]) => {
      reads += 1;
      return Either.right(createString(readFileSync(args[0]!.value as string, "utf-8")));
    });
    datatable(ed);
    // The setup proves itself: the counter saw the rebuild read the three .md files of the fixture
    // (daily.md, empty.md, project/note.md).
    expect(reads).toBe(3);
    const row = lineOf(ed, "call the bank");
    await ed.handleKey("k");
    await ed.handleKey("j");
    executeTlisp(ed, `(cursor-move ${row} 0)`);
    expect(reads).toBe(3); // j and k read nothing
    await ed.handleKey("Enter");
    // Enter reads ONE file: the file it opens (find-file-open reads it); the datatable reads none.
    expect(reads).toBe(4);
    expect(js(ed, "(buffer-current)")).toBe(inFolder("daily.md"));
    executeTlisp(ed, `(switch-to-buffer ${lit(DATATABLE)})`);
    await ed.handleKey("g");
    expect(reads).toBe(7); // g reads the three .md files again
  });

  test("the first line under the title says when a scanned file has a buffer with changes not saved, and says nothing when none has", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    expect(lines(ed)[1]).toBe("");
    executeTlisp(ed, `(find-file-open ${lit(inFolder("daily.md"))})`);
    executeTlisp(ed, '(buffer-insert "x")');
    expect(js(ed, "(buffer-modified-p)")).toBe(true);
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[1]).toContain("daily.md");
    expect(lines(ed)[1]).toMatch(/^Not saved.*daily\.md$/);
    expect(lines(ed)[lineOf(ed, "call the bank")]?.endsWith("call the bank")).toBe(true);
    // the buffer is saved: ITS flag is set in ITS buffer, and the line is gone at the next build
    executeTlisp(ed, `(switch-to-buffer ${lit(inFolder("daily.md"))})`);
    executeTlisp(ed, "(set-buffer-modified-p false)");
    executeTlisp(ed, `(switch-to-buffer ${lit(DATATABLE)})`);
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[1]).toBe("");
  });

  test("a scanned file that holds no task on the disk, open with changes not saved, is named too; a file the walk does not read is not named", async () => {
    const ed = (await editor()).editor;
    executeTlisp(ed, `(markdown-datatable-folders-set (list ${lit(folder)}))`);
    executeTlisp(ed, `(find-file-open ${lit(inFolder("empty.md"))})`);
    executeTlisp(ed, "(cursor-move 0 0)");
    executeTlisp(ed, '(buffer-insert "## new #todo\\n")');
    // a file under a folder the walk leaves out
    executeTlisp(ed, `(find-file-open ${lit(inFolder(".git", "hidden.md"))})`);
    executeTlisp(ed, '(buffer-insert "x")');
    expect(js(ed, "(buffer-modified-p)")).toBe(true); // the setup proves itself
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[1]).toMatch(/^Not saved.*empty\.md$/);
    expect(lines(ed)[1]).not.toContain("hidden.md");
    expect(lines(ed).some((line) => line.endsWith("new #todo"))).toBe(false); // the typed heading is not on the disk
  });

  test("the line of what is not saved asks each buffer for its own flag: a scanned file that is open and clean is not named while another has changes not saved", async () => {
    const ed = (await editor()).editor;
    executeTlisp(ed, `(find-file-open ${lit(inFolder("daily.md"))})`);
    executeTlisp(ed, `(find-file-open ${lit(inFolder("empty.md"))})`);
    executeTlisp(ed, '(buffer-insert "x")');
    datatable(ed);
    expect(lines(ed)[1]).toMatch(/^Not saved.*empty\.md$/);
    expect(lines(ed)[1]).not.toContain("daily.md");
  });

  test("a row names its file from the folder of the set, the start of the path cut once: a path that holds the path of the folder a second time keeps it", async () => {
    const ed = (await editor()).editor;
    const deep = inFolder(`deep${folder}`);
    mkdirSync(deep, { recursive: true });
    writeFileSync(join(deep, "c.md"), "## deep #todo\n", "utf-8");
    datatable(ed);
    // the band of the file is 15 cells with its colon (#851): the name from the folder of the set, cut at its
    // character boundary. It begins with `deep` and goes on with the path of the folder a SECOND time: the
    // start alone was cut (cut at every place, the name would be `deep/c.md`).
    const name = `deep${folder}/c.md`;
    expect(name.startsWith(`${folder}/`)).toBe(false); // the setup proves its case: the path of the folder is not at the start
    expect(lines(ed)[lineOf(ed, "deep")]).toBe(`  TODO      ${name.slice(0, 14)}: deep`);
  });

  test("what cannot be read is named in the first line beside the count — a path of the set that is a file, a folder under the set without the right to list it, a file in another encoding — and the rest is shown", async () => {
    const ed = (await editor()).editor;
    mkdirSync(inFolder("closed"));
    writeFileSync(inFolder("closed", "c.md"), "## in a closed folder #todo\n", "utf-8");
    // the bytes of a text in Latin-1: the reader of the editor refuses what is not UTF-8
    writeFileSync(inFolder("latin.md"), Buffer.from("## café #todo\n", "latin1"));
    writeFileSync(inFolder("a-file.md"), "## a file where a folder is named\n", "utf-8");
    chmodSync(inFolder("closed"), 0o000);
    try {
      expect(readFileSync(inFolder("latin.md"), "utf-8").includes("�")).toBe(true); // the setup proves its bytes
      datatable(ed, [inFolder("a-file.md"), folder]);
      expect(lines(ed)[0]).toBe(`Datatable: ${inFolder("a-file.md")} (cannot read), ${folder} (10 tasks; not read: closed, latin.md)`);
      expect(lines(ed).some((line) => line.endsWith("call the bank"))).toBe(true);
      // nothing of what could not be read is a row
      expect(lines(ed).slice(1).some((line) => line.includes("closed") || line.includes("caf"))).toBe(false);
    } finally {
      // the right is put back: the removal of the fixture at the next row needs it
      chmodSync(inFolder("closed"), 0o755);
    }
  });

  test("a folder that cannot be read is said in the first line, and the files that can be read are shown", async () => {
    const ed = (await editor()).editor;
    datatable(ed, [inFolder("nowhere"), join(folder, "project")]);
    expect(lines(ed)[0]).toBe(`Datatable: ${inFolder("nowhere")} (cannot read), ${join(folder, "project")} (5 tasks)`);
    expect(lineOf(ed, "file the issue")).toBeGreaterThan(0);
  });

  test("no task at all: the view says so and Enter moves nothing", async () => {
    const ed = (await editor()).editor;
    mkdirSync(inFolder("plain"), { recursive: true });
    writeFileSync(inFolder("plain", "a.md"), "## a heading with no state tag\n", "utf-8");
    datatable(ed, [inFolder("plain")]);
    expect(lines(ed)[0]).toBe(`Datatable: ${inFolder("plain")} (0 tasks)`);
    expect(lines(ed).some((line) => /^No task/.test(line))).toBe(true);
    await ed.handleKey("Enter");
    expect(js(ed, "(buffer-current)")).toBe(DATATABLE);
    expect(js(ed, "(cursor-line)")).toBe(0);
    expect(String(js(ed, "(editor-status)"))).toContain("No task on this line"); // what the manual says the status line says
  });

  test("q closes the datatable; the command called again rebuilds the one buffer", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    executeTlisp(ed, "(markdown-datatable)");
    expect((js(ed, "(buffer-list)") as string[]).filter((name) => name === DATATABLE).length).toBe(1);
    expect(lines(ed).filter((line) => line.startsWith("Datatable:")).length).toBe(1);
    await ed.handleKey("q");
    expect((js(ed, "(buffer-list)") as string[]).includes(DATATABLE)).toBe(false);
    expect(js(ed, "(buffer-current)")).not.toBe(DATATABLE);
    datatable(ed);
    expect(js(ed, "(buffer-current)")).toBe(DATATABLE);
    expect(js(ed, "(major-mode-get)")).toBe("datatable");
    expect(lines(ed).some((line) => line.endsWith("call the bank"))).toBe(true);
  });

  test("the keys of the view are in a keymap of the buffer (the 18 keys of the view, and the take-over of every other: #851 reads them); the rows follow the state tags the user set", async () => {
    const ed = (await editor()).editor;
    datatable(ed);
    const keys = js(ed, '(mapcar (lambda (entry) (nth 0 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap "*Datatable*")))') as string[];
    for (const key of ["Enter", "g", "q"]) expect(keys, key).toContain(key);
    executeTlisp(ed, '(markdown-datatable-state-tags-set (list "cancelled" "next"))');
    executeTlisp(ed, "(markdown-datatable)");
    expect(statesOf(ed)).toEqual(["CANCELLED", "NEXT", "NEXT"]);
  });

  test("with no folder set by the user, the datatable follows the journal of the editor (markdown-journal-dir) as it stands at each build; a set made by markdown-datatable-folders-set stands above it", async () => {
    const ed = (await editor()).editor;
    mkdirSync(inFolder("plain"), { recursive: true });
    writeFileSync(inFolder("plain", "b.md"), "## in the plain folder #todo\n", "utf-8");
    executeTlisp(ed, `(markdown-journal-dir-set ${lit(inFolder("plain"))})`);
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[0]).toBe(`Datatable: ${inFolder("plain")} (1 tasks)`);
    expect(lines(ed).some((line) => line.endsWith("in the plain folder"))).toBe(true);
    // the next build reads the journal where it stands now (the ten tasks of the fixture and the one this row made)
    executeTlisp(ed, `(markdown-journal-dir-set ${lit(folder)})`);
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (11 tasks)`);
    // the folders the user set for the datatable are read, whatever the journal of the editor names
    executeTlisp(ed, `(markdown-datatable-folders-set (list ${lit(inFolder("plain"))}))`);
    executeTlisp(ed, `(markdown-journal-dir-set ${lit(folder)})`);
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[0]).toBe(`Datatable: ${inFolder("plain")} (1 tasks)`);
  });

  test("a journal of the editor set to an empty path (a flat journal) is the working folder for the datatable", async () => {
    const ed = (await editor()).editor;
    await inFixtureFolder(async () => {
      executeTlisp(ed, '(markdown-journal-dir-set "")');
      executeTlisp(ed, "(markdown-datatable)");
      expect(lines(ed)[0]).toBe("Datatable: . (10 tasks)");
    });
  });

  test("no key opens the datatable in this piece: the module binds none, and with nothing set the datatable reads the journal of the editor, daily by default", async () => {
    const ed = (await editor()).editor;
    const source = readFileSync(join(import.meta.dir, "../..", MODULE), "utf-8");
    expect(source).toContain("(defmodule editor/commands/markdown/datatable");
    expect((source.match(/\(\s*key-bind\s/g) ?? []).length).toBe(0);
    // the literal path of a user's journal is typed nowhere in the module
    expect(source).not.toContain("md-journal");
    executeTlisp(ed, "(markdown-datatable)");
    expect(lines(ed)[0]?.startsWith("Datatable: daily (")).toBe(true);
    // the line M-x shows (the docstring of the command) and the comment of the file say where the datatable reads
    // until the user sets its folders
    // the command takes the name of a view, and none opens the default view (the saved views)
    expect(source).toMatch(/\(defun markdown-datatable \(&optional name\)\n  "[^"\n]*markdown-journal-dir/);
    expect(source.slice(0, source.indexOf("(defvar "))).toContain("markdown-journal-dir");
    // asked OUTSIDE the view: inside it every key is the datatable's (the take-over, #851)
    executeTlisp(ed, '(switch-to-buffer "*scratch*")');
    expect(js(ed, "(buffer-current)")).toBe("*scratch*"); // the setup proves its buffer
    for (const key of ["SPC a", "SPC m a", "SPC x a", "g a", "SPC t", "SPC d"]) {
      const binding = js(ed, `(key-binding-resolve ${lit(key)})`);
      expect(JSON.stringify(binding), key).not.toContain("markdown-datatable");
    }
  });
});

// The chapter of the manual (the mode `datatable`, its keys, its settings) is read by the rows of #851
// (`test/unit/markdown-datatable-851.test.ts`): the chapter changed with the view.
