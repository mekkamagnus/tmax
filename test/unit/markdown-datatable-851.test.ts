/**
 * @file markdown-datatable-851.test.ts
 * @description #851 (RFC-063, sections 13.2, 13.5, 13.6, 14.3, 15, 16): the datatable, piece 1 — the default view is
 * the flat list of tasks in the line format, the title wraps, the view is a mode whose keys take over the buffer, and
 * the rename from the agenda (#826).
 *
 * The rule of a heading and of a tag, the walk of the folders and the file of a task under Enter are the rows of
 * `test/unit/markdown-datatable-826.test.ts`. The rows here are what #851 adds: the rename (C-1), ONE settable list of
 * the state tags (C-3), the list and its order (C-4), the line format (C-5), the wrap (C-6), the ellipsis (C-7), a task
 * that wraps as one row to the keys (C-8), the proof of the list (C-9), the mode and its keys (C-10 to C-15), the faces
 * (C-17) and the manual (C-19). The numbers in parentheses are the criteria of SPEC-851. THE REAL PATH (part of
 * C-11 and C-16) is this file's last describe: the real terminal client in a pseudo-terminal; the measure in the
 * harness of tmax-use (`tmax-use/tests/datatable-851.tmax-use.ts`) presses every key but Home and End at the width
 * the daemon gives its window.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`): the name of
 * the return key is `Enter`, never `RET`.
 *
 * The expected values are written HERE, apart from the code of the editor:
 * - the TABLES of the fixture: every line of its files, so that a number of a line is read from its table;
 * - the list of the tasks of the fixture, each as (its file, the line of its heading), written by hand from the tables
 *   and never read from the scanner: the proof of the list is its rows (C-9);
 * - the layout: the numbers of RFC-063, 13.5 typed here (an indent of 2, a band of 9, a blank, a band of 15, a blank:
 *   the title on column 28; two cells free at the right), and three readers written apart from the module — `cells`
 *   (the width of a text), `pack` (a title in a room), `rowOf` (a row) — never read from it.
 *
 * The folder of the fixture is made under the private temp folder of the run and removed at the end by an operand that
 * is checked first.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalIO } from "../../src/core/types.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { getVisibleViewportTop } from "../../src/core/viewport.ts";
import { getWrappedViewportTop, wordWrapActive } from "../../src/frontend/render/buffer-lines.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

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

/** The tasks of the fixture, in the order of the default view: (its file from the folder of the fixture, the line of its heading), written by hand from the tables. */
const TASKS: [string, string][] = [
  ["daily.md", "## fix the parser crash on lambdas #todo #tmax"],
  ["daily.md", "### write the failing row first #todo"],
  ["daily.md", "#### a subtask two levels under a task #todo"],
  ["project/note.md", "### measure the gathering cost first #todo"],
  ["daily.md", "## call the bank #next"],
  ["project/note.md", "## Write the renderer spike #tmax #next"],
  ["project/note.md", "### learn C# #doing"],
  ["daily.md", "## write the agenda RFC #completed"],
  ["project/note.md", "## file the issue #tmax #completed"],
  ["project/note.md", "### fix issue#12 #cancelled"],
];
/** The text of a heading, without its marks and without its tags. */
const textOf = (heading: string): string => heading.replace(/^#+ /, "").replace(/ #[A-Za-z0-9_-]+/g, "");
/** The tags of a heading but its state: `:tag:tag:`, or nothing. */
const tagsOf = (heading: string, state: string): string => {
  // a tag is a whole word after a hash (`issue#12` holds no tag)
  const tags = [...heading.replace(/^#+ /, "").matchAll(/(?<![A-Za-z0-9_-])#([A-Za-z0-9_-]+)/g)].map((m) => m[1]!).filter((tag) => tag !== state);
  return tags.length > 0 ? `:${tags.join(":")}:` : "";
};

const VIEW = "*Datatable*";
const M = "editor/commands/markdown/datatable";
const MODULE = "src/tlisp/core/commands/markdown/datatable.tlisp";
const COLOURS = "src/tlisp/core/commands/markdown/tags.tlisp";

// The line format (RFC-063, 13.5), as the numbers of the RFC: typed here and nowhere read from the module.
const INDENT = 2;
const STATE = 9;
const FILE = 15;
const TITLE = INDENT + STATE + 1 + FILE + 1; // 28
const RIGHT = 2;
const WIDTH = 80;
const DEFAULTS = ["todo", "next", "doing", "completed", "cancelled"];
const setTags = (ed: Editor, tags: string[]) => executeTlisp(ed, `(${M}/markdown-datatable-state-tags-set (list ${tags.map((t) => `"${t}"`).join(" ")}))`);

/** The cells a text takes on the screen: a character of the wide ranges of Unicode and an emoji take two. A reader apart from `string-display-width`. */
const isWide = (ch: string): boolean => {
  const c = ch.codePointAt(0)!;
  return (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff)
    || (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1faff) || (c >= 0x20000 && c <= 0x3fffd);
};
const cells = (text: string): number => [...text].reduce((width, ch) => width + (isWide(ch) ? 2 : 1), 0);
/** The room of a title on the first line of its row, in cells, with tags of `tagsCells` cells (the blank that parts them counted). */
const roomOf = (width: number, tagsCells: number): number => width - RIGHT - TITLE - tagsCells - (tagsCells > 0 ? 1 : 0);
const blanks = (count: number): string => " ".repeat(Math.max(0, count));
const under = (line: string): string => blanks(TITLE) + line;
/** A word wider than ROOM in pieces of ROOM cells (whole characters); then the words on lines of ROOM cells, one blank between two. */
const pieces = (word: string, room: number): string[] => {
  if (cells(word) <= room) return [word];
  let head = "";
  for (const ch of word) {
    if (cells(head + ch) > room) break;
    head += ch;
  }
  return [head, ...pieces(word.slice(head.length), room)];
};
const pack = (title: string, room: number): string[] => {
  const out: string[] = [];
  let current = "";
  for (const piece of title.split(" ").filter((word) => word !== "").flatMap((word) => pieces(word, room))) {
    if (current === "") current = piece;
    else if (cells(`${current} ${piece}`) <= room) current = `${current} ${piece}`;
    else {
      out.push(current);
      current = piece;
    }
  }
  return current === "" ? [""] : [...out, current];
};
/** A row of one line at WIDTH cells: the bands (a file longer than its band cut to it), the first line of the title, the tags flush right. */
const rowOf = (width: number, state: string, file: string, title: string, tags: string): string => {
  const room = roomOf(width, cells(tags));
  const first = pack(title, room)[0] ?? "";
  let name = "";
  for (const ch of file) {
    if (cells(name + ch) > FILE - 1) break; // the band, less the cell of the colon
    name += ch;
  }
  const bands = blanks(INDENT) + state.toUpperCase().padEnd(STATE) + " " + `${name}:`.padEnd(FILE) + " ";
  return tags === "" ? bands + first : bands + first.padEnd(room + 1) + tags;
};

/** The cases of the wrap, by their name: the line of a heading. */
const FIFTY = "1234567890".repeat(5);
const LONG_TAGS = `#${"x".repeat(58)}`;
const CASES: Record<string, string> = {
  fits: `## ${FIFTY} #todo`,
  emoji: `## ${"e".repeat(49)}😀x #todo`,
  wide: `## ${"k".repeat(49)}日本 #todo`,
  tab: "## a\tb\t\tc #todo",
  withTags: "## a title with three tags that leaves less room for it here #todo #tmax #work #urgent",
  tagsTooLong: `## the title of a task whose tags alone are wider than its room #todo ${LONG_TAGS}`,
  atBlank: "## alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu #next",
  longWord: `## start ${"w".repeat(60)} end #doing`,
};
const wrapLine = (name: string): number => Object.keys(CASES).indexOf(name); // the cases are written one heading by line
/** The cases of the wrap whose row is never wider than the window. */
const NARROW = Object.keys(CASES).filter((name) => name !== "tagsTooLong");

/** The folder of the fixture, canonical (the path the system answers: on macOS `/var` is `/private/var`). */
let folder = "";
const inFolder = (...parts: string[]): string => join(folder, ...parts);

/** Removes the folder of the fixture. The operand is read and compared with what it is expected to be, first. */
const removeFixture = (path: string): void => {
  if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-datatable851-"))) throw new Error(`refused to remove "${path}"`);
  rmSync(path, { recursive: true, force: true });
};

const writeFixture = (): void => {
  removeFixture(folder);
  mkdirSync(folder);
  mkdirSync(inFolder("project"), { recursive: true });
  writeFileSync(inFolder("daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
  writeFileSync(join(folder, "project", "note.md"), `${NOTE.join("\n")}\n`, "utf-8");
  writeFileSync(inFolder("empty.md"), "No heading in this file.\n", "utf-8");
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

/** A text as a literal of T-Lisp. */
const lit = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")}"`;

const js = (ed: Editor, form: string): unknown => toJs(executeTlisp(ed, form));

/** A terminal of the size given, that follows a new size: the view draws its lines for the width of the window. */
class SizedTerminal extends MockTerminal {
  constructor(
    private cols: number,
    private height: number,
  ) {
    super();
  }
  override getSize(): { width: number; height: number } {
    return { width: this.cols, height: this.height };
  }
  updateSize(width: number, height: number): void {
    this.cols = width;
    this.height = height;
  }
}

const fixtures: EditorFixture[] = [];
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.dispose();
});

/** One editor of the process on a terminal of WIDTH x HEIGHT cells, the markdown commands loaded. */
const editor = async (width = WIDTH, height = 30): Promise<Editor> => {
  const fixture = await createEditorFixture({ terminal: new SizedTerminal(width, height) as TerminalIO });
  fixtures.push(fixture);
  executeTlisp(fixture.editor, '(require-module "editor/commands/markdown")');
  return fixture.editor;
};

/** The datatable on a folder of the fixture. */
const open = (ed: Editor, dir: string = folder): void => {
  executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(dir)}))`);
  executeTlisp(ed, `(${M}/markdown-datatable)`);
};

/** Writes `wrap.md` into the folder of the fixture: the cases of the wrap, in the order of the table. */
const writeWrap = (names: string[] = Object.keys(CASES)): string => {
  mkdirSync(inFolder("wrap"), { recursive: true });
  writeFileSync(inFolder("wrap", "wrap.md"), `${names.map((name) => CASES[name]).join("\n")}\n\n`, "utf-8");
  return inFolder("wrap");
};

const lines = (ed: Editor): string[] => (js(ed, "(buffer-text)") as string).split("\n");
const cursor = (ed: Editor): number => js(ed, "(cursor-line)") as number;
const mode = (ed: Editor): string => js(ed, "(major-mode-get)") as string;
const state = (ed: Editor): string => js(ed, "(editor-mode)") as string;
const status = (ed: Editor): string => js(ed, "(editor-status)") as string;

/** The first line of the view that holds TEXT after its bands: the line of a row, or the first line of a row whose title wraps. */
const lineOf = (ed: Editor, text: string): number => {
  const found = lines(ed).findIndex((line) => line.slice(INDENT).includes(text));
  if (found < 1) throw new Error(`no line of the datatable holds "${text}": ${JSON.stringify(lines(ed))}`);
  return found;
};

/** The first line of the row of a task by the TEXT of its heading, read from the rows the view keeps (a title that wraps at a narrow window is not whole on any line of the buffer). */
const lineOfTask = (ed: Editor, text: string): number => {
  const rows = js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { text: string }][];
  const found = rows.find(([, , task]) => task.text === text);
  if (!found) throw new Error(`no row of the view holds the task ${JSON.stringify(text)}: ${JSON.stringify(rows.map(([, , task]) => task.text))}`);
  return found[0];
};

/** The state word of every row of the view, in their order (a line of a wrap begins with the column of the title). */
const statesOf = (ed: Editor): string[] => lines(ed).filter((line) => /^ {2}\S/.test(line)).map((line) => line.slice(INDENT, INDENT + STATE).trim());

/** The tasks the view names, read from the rows it built: (its file from the folder of the fixture, the line of its heading), in the order of the view. */
const namedByView = (ed: Editor): [string, number][] =>
  (js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { file: string; line: number }][]).map(([, , task]) => [task.file.slice(folder.length + 1), task.line]);

const at = (table: readonly string[], text: string): number => {
  const found = table.indexOf(text);
  if (found < 0) throw new Error(`"${text}" is not a line of the table`);
  return found;
};

beforeAll(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-datatable851-")));
});

beforeEach(writeFixture);

afterAll(() => removeFixture(folder));

// ── the rename ─────────────────────────────────────────────────────────────────────────────────────────────

describe("#851: the rename (C-1)", () => {
  test("markdown-agenda is an alias: the old name opens the default view, the datatable", async () => {
    const ed = await editor();
    executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(folder)}))`);
    executeTlisp(ed, "(markdown-agenda)");
    expect(js(ed, "(buffer-current)")).toBe(VIEW);
    expect(mode(ed)).toBe("datatable");
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (10 tasks)`);
    expect(statesOf(ed).length).toBe(TASKS.length);
  });

  test("no file of the code, of the rows, of the measures or of the manual names the agenda, but the alias markdown-agenda", () => {
    const root = join(import.meta.dir, "../..");
    const files: string[] = [];
    const walk = (rel: string): void => {
      for (const entry of readdirSync(join(root, rel), { withFileTypes: true })) {
        if (entry.name === "node_modules") continue;
        const next = `${rel}/${entry.name}`;
        if (entry.isDirectory()) walk(next);
        else if (/\.(ts|tlisp|texinfo|info|txt|json|md|yaml|yml)$/.test(entry.name)) files.push(next);
      }
    };
    for (const rel of ["src", "test", "tmax-use", "docs/tmax", ".chore44-baseline"]) walk(rel);
    expect(files.length).toBeGreaterThan(500); // the walk read the tree: the row cannot pass on an empty list
    // the four patterns of the criterion C-1, and no other: a name that begins with `agenda-` (a defun, a variable,
    // the module of the agenda as it was written after its prefix), the buffer, the mode. The word `agenda` in a
    // sentence is history (#826), not a name; the alias is read apart, before the patterns are asked.
    const names = /agenda-|\*agenda\*|"agenda"/i;
    const offenders: string[] = [];
    let alias = 0;
    for (const file of files) {
      if (file.endsWith("markdown-datatable-851.test.ts")) continue; // this row writes the names it forbids
      if (file.endsWith("command-docstrings-429.test.ts")) continue; // its row S-3 names the eight names of #826 as history (the alias among them), in a comment
      readFileSync(join(root, file), "utf-8").split("\n").forEach((line, i) => {
        alias += line.split("markdown-agenda").length - 1;
        if (names.test(line.replaceAll("markdown-agenda", ""))) offenders.push(`${file}:${i + 1}: ${line.trim().slice(0, 80)}`);
      });
    }
    expect(offenders).toEqual([]);
    expect(alias).toBeGreaterThan(0); // the alias is named (the module, the inventories, the manual): the row cannot pass on nothing
  });

  test("the module is editor/commands/markdown/datatable, under datatable.tlisp; every defun of it is markdown-datatable or markdown-datatable-* but the alias; the file of the agenda is gone", () => {
    const source = readFileSync(join(import.meta.dir, "../..", MODULE), "utf-8");
    expect(source).toContain("(defmodule editor/commands/markdown/datatable");
    const names = [...source.matchAll(/^\(defun ([A-Za-z0-9-]+)/gm)].map((m) => m[1]!);
    expect(names.length).toBeGreaterThan(80);
    expect(names.filter((name) => !name.startsWith("markdown-datatable-") && name !== "markdown-datatable" && name !== "markdown-agenda")).toEqual([]);
    expect(names.filter((name) => name === "markdown-agenda").length).toBe(1);
    expect((source.match(/\(\s*key-bind\s/g) ?? []).length).toBe(0); // no key of another buffer opens the view
    expect(source).not.toContain("md-journal"); // the literal path of a user's journal is typed nowhere in the module
    expect(existsSync(join(import.meta.dir, "../..", "src/tlisp/core/commands/markdown/agenda.tlisp"))).toBe(false);
  });

  test("the module of the colours reads the word rule of a tag under its new name, never a copy", () => {
    const colours = readFileSync(join(import.meta.dir, "../..", COLOURS), "utf-8");
    expect(colours).toContain("editor/commands/markdown/datatable/markdown-datatable-spans-of");
    expect(colours).not.toMatch(/\(defun [a-z-]*spans-of/); // no second reader of the word of a tag
    expect(colours).not.toContain("#[A-Za-z0-9_-]+"); // the pattern of a tag is written in the datatable alone
  });
});

// ── ONE settable list ──────────────────────────────────────────────────────────────────────────────────────

describe("#851: ONE settable list of the state tags (C-3)", () => {
  test("the default is todo next doing completed cancelled; a tag outside the list is a scope tag, never a state, until the list names it", async () => {
    const ed = await editor();
    expect(js(ed, `${M}/markdown-datatable-state-tags`)).toEqual(DEFAULTS);
    expect(js(ed, `(${M}/markdown-datatable-states)`)).toEqual(DEFAULTS);
    appendFileSync(inFolder("daily.md"), "\n## ship it #landed #todo-old\n", "utf-8");
    open(ed);
    expect(lines(ed).some((line) => line.includes("ship it"))).toBe(false);
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (10 tasks)`);
    // the list of the user names `landed`: the heading is a task, where the list puts it
    setTags(ed, ["todo", "next", "doing", "landed"]);
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(statesOf(ed)).toEqual(["TODO", "TODO", "TODO", "TODO", "NEXT", "NEXT", "DOING", "LANDED"]); // eight: the two completed and the cancelled are no tasks now
    expect(lines(ed)[lineOf(ed, "ship it")]).toBe(rowOf(WIDTH, "landed", "daily.md", "ship it", ":todo-old:"));
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (8 tasks)`);
    expect(statesOf(ed).some((word) => word === "COMPLETED")).toBe(false); // `completed` is no state now
  });

  test("the list is a variable, read by its name; the setter sets it under its bare name too (the way an init file does), and the next build reads it in the order written", async () => {
    const ed = await editor();
    expect(js(ed, "markdown-datatable-state-tags")).toEqual(DEFAULTS); // the bare name reaches the exported variable
    executeTlisp(ed, '(markdown-datatable-state-tags-set (list "doing" "next" "todo" "completed" "cancelled"))');
    expect(js(ed, `${M}/markdown-datatable-state-tags`)).toEqual(["doing", "next", "todo", "completed", "cancelled"]);
    open(ed);
    expect(statesOf(ed).slice(0, 3)).toEqual(["DOING", "NEXT", "NEXT"]);
    executeTlisp(ed, '(markdown-datatable-state-tags-set (list "todo" "landed"))');
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(statesOf(ed)).toEqual(["TODO", "TODO", "TODO", "TODO"]);
    expect(js(ed, "(buffer-line-count)")).toBe(2 + 4 + 1); // the title, a blank, four rows, the last empty line of the buffer
  });

  test("a heading with two state tags has the first of the list as its state and shows the other as a tag", async () => {
    const ed = await editor();
    writeFileSync(inFolder("two.md"), "## both #next #todo\n## both again #todo #next\n", "utf-8");
    open(ed);
    expect(lines(ed)[lineOf(ed, "both")]).toBe(rowOf(WIDTH, "todo", "two.md", "both", ":next:"));
    expect(lines(ed)[lineOf(ed, "both again")]).toBe(rowOf(WIDTH, "todo", "two.md", "both again", ":next:"));
    setTags(ed, ["next", "todo"]);
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(lines(ed)[lineOf(ed, "both")]).toBe(rowOf(WIDTH, "next", "two.md", "both", ":todo:"));
    expect(lines(ed)[lineOf(ed, "both again")]).toBe(rowOf(WIDTH, "next", "two.md", "both again", ":todo:"));
  });

  test("the empty list is a set: no heading is a task, and the view says so with the list", async () => {
    const ed = await editor();
    setTags(ed, []);
    open(ed);
    expect(lines(ed).slice(0, 3)).toEqual([`Datatable: ${folder} (0 tasks)`, "", "No task: no heading of these files carries a state tag ()."]);
    expect(js(ed, "(buffer-line-count)")).toBe(4);
  });

  test("the setter refuses a list that is not names a tag can spell, a name twice, or no list, and keeps what stood", async () => {
    const ed = await editor();
    for (const form of [
      `(${M}/markdown-datatable-state-tags-set (list "#todo"))`,
      `(${M}/markdown-datatable-state-tags-set "todo")`,
      `(${M}/markdown-datatable-state-tags-set (list "todo" ""))`,
      `(${M}/markdown-datatable-state-tags-set (list "to do"))`,
      `(${M}/markdown-datatable-state-tags-set (list "terminé"))`,
      `(${M}/markdown-datatable-state-tags-set (list "todo" "todo"))`,
    ]) {
      expect(() => executeTlisp(ed, form), form).toThrow();
    }
    expect(js(ed, `(${M}/markdown-datatable-states)`)).toEqual(DEFAULTS);
  });

  test("the setter is the one door of the list: a setq of the variable is refused by the evaluator, by its bare name and by the name of its module, and the view is not touched", async () => {
    const ed = await editor();
    open(ed);
    const before = lines(ed);
    for (const name of ["markdown-datatable-state-tags", `${M}/markdown-datatable-state-tags`]) {
      expect(() => executeTlisp(ed, `(setq ${name} (list "landed"))`), name).toThrow();
      expect(js(ed, `(${M}/markdown-datatable-states)`)).toEqual(DEFAULTS);
    }
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(lines(ed)).toEqual(before);
  });
});

// ── the list and its order ─────────────────────────────────────────────────────────────────────────────────

describe("#851: the default view is ONE list (C-4, C-9)", () => {
  test("the proof of the list: the tasks the view names are exactly the tasks of the fixture, written by hand from its tables", async () => {
    const ed = await editor();
    open(ed);
    const expected = TASKS.map(([file, heading]) => [file, (file === "daily.md" ? DAILY : NOTE).indexOf(heading)] as [string, number]);
    expect(new Set(expected.map(([file, line]) => `${file}:${line}`)).size).toBe(expected.length); // the setup proves its list: ten tasks, no two on a line
    // only the ORDER and the LAYOUT may differ from the agenda as landed: every task is named, none twice, none other
    expect([...namedByView(ed)].sort()).toEqual([...expected].sort());
    expect(statesOf(ed).length).toBe(expected.length);
    expect(namedByView(ed)).toEqual(expected); // … and the order is the order of the view: state, file, line
  });

  test("the proof of the pairing: the title on each row is the text of the heading that stands at the line the row names, in that file (paired by the file, never by the view)", async () => {
    const ed = await editor();
    open(ed);
    const rows = js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { file: string; line: number }][];
    const seen = new Set<string>();
    for (const [first, , task] of rows) {
      // the reader apart from the view: the line of the file at the number the row names, read from the disk
      const onDisk = readFileSync(task.file, "utf-8").split("\n")[task.line] ?? "";
      expect(onDisk, `${task.file}:${task.line}`).toMatch(/^#{1,6} /);
      expect((lines(ed)[first] ?? "").slice(TITLE).startsWith(textOf(onDisk)), `${task.file}:${task.line}`).toBe(true);
      seen.add(`${task.file}:${task.line}`);
    }
    expect([...seen].sort()).toEqual(TASKS.map(([file, heading]) => `${inFolder(file)}:${(file === "daily.md" ? DAILY : NOTE).indexOf(heading)}`).sort());
  });

  test("the rows stand by state in the order of the list, then by file, then by the line of the heading; no header over them", async () => {
    const ed = await editor();
    open(ed);
    expect(statesOf(ed)).toEqual(["TODO", "TODO", "TODO", "TODO", "NEXT", "NEXT", "DOING", "COMPLETED", "COMPLETED", "CANCELLED"]);
    expect(TASKS.map(([, heading]) => lineOf(ed, textOf(heading)))).toEqual(TASKS.map((_, i) => i + 2));
    expect(lines(ed).slice(0, 2)).toEqual([`Datatable: ${folder} (10 tasks)`, ""]);
    expect(lines(ed).slice(2).filter((line) => /^[A-Z][a-z]+ \(\d+\)$/.test(line))).toEqual([]);
  });

  test("the order of the list of the user is the order of the states in the view; a state no heading carries stands nowhere", async () => {
    const ed = await editor();
    setTags(ed, ["cancelled", "completed", "doing", "next", "todo", "waiting"]);
    open(ed);
    expect(statesOf(ed)).toEqual(["CANCELLED", "COMPLETED", "COMPLETED", "DOING", "NEXT", "NEXT", "TODO", "TODO", "TODO", "TODO"]);
  });

  test("the title of the view names the folders in the order they were given", async () => {
    const ed = await editor();
    mkdirSync(inFolder("one"), { recursive: true });
    mkdirSync(inFolder("two"), { recursive: true });
    writeFileSync(inFolder("one", "a.md"), "## in one #todo\n", "utf-8");
    writeFileSync(inFolder("two", "b.md"), "## in two #todo\n", "utf-8");
    executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(inFolder("two"))} ${lit(inFolder("one"))}))`);
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(lines(ed)[0]).toBe(`Datatable: ${inFolder("two")} (1 tasks), ${inFolder("one")} (1 tasks)`);
    executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(inFolder("one"))} ${lit(inFolder("two"))}))`);
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(lines(ed)[0]).toBe(`Datatable: ${inFolder("one")} (1 tasks), ${inFolder("two")} (1 tasks)`);
    expect(statesOf(ed)).toEqual(["TODO", "TODO"]);
  });
});

// ── the line format ────────────────────────────────────────────────────────────────────────────────────────

describe("#851: the line format (C-5)", () => {
  test("a row: two blank cells, the state as a word in capitals in nine cells, a blank, the file with its colon in fifteen cells, a blank, the title on column 28", async () => {
    const ed = await editor();
    open(ed);
    // the literals were read on the screen of the view, not written from its code
    expect(lines(ed)[lineOf(ed, "fix the parser crash on lambdas")]).toBe("  TODO      daily.md:       fix the parser crash on lambdas             :tmax:");
    expect(lines(ed)[lineOf(ed, "call the bank")]).toBe("  NEXT      daily.md:       call the bank");
    expect(lines(ed)[lineOf(ed, "learn C#")]).toBe("  DOING     project/note.m: learn C#");
    for (const [file, heading] of TASKS) {
      const stateWord = heading.match(/#(todo|next|doing|completed|cancelled)\b/)![1]!;
      expect(lines(ed)[lineOf(ed, textOf(heading))], heading).toBe(rowOf(WIDTH, stateWord, file, textOf(heading), tagsOf(heading, stateWord)));
    }
  });

  test("every title begins on column 28, whatever its state or its file; the band of the state is nine cells and the band of the file fifteen", async () => {
    const ed = await editor();
    open(ed);
    const rows = lines(ed).slice(2, -1).filter((row) => /^ {2}\S/.test(row));
    expect(rows.length).toBe(TASKS.length); // the setup proves its rows
    for (const line of rows) {
      // the first line of a row: the indent, the band of the state, a blank, the band of the file, a blank, the title
      expect(line.slice(0, INDENT)).toBe(blanks(INDENT));
      expect(cells(line.slice(0, TITLE))).toBe(TITLE);
      expect(cells(line.slice(INDENT, INDENT + STATE))).toBe(STATE);
      expect(line.slice(INDENT, INDENT + STATE).trimEnd()).toMatch(/^[A-Z][A-Z0-9-]*$/);
      expect(line.slice(INDENT + STATE, INDENT + STATE + 1)).toBe(" ");
      expect(cells(line.slice(TITLE - FILE - 1, TITLE - 1))).toBe(FILE);
      expect(line.slice(TITLE - 1, TITLE)).toBe(" ");
      expect(line.slice(TITLE).trim()).not.toBe("");
    }
  });

  test("the other tags stand flush right, the group ending two cells before the last column; a row without tags ends with its title", async () => {
    const ed = await editor();
    writeFileSync(inFolder("three.md"), "## three tags here #next #a #b #c\n", "utf-8");
    open(ed);
    for (const line of lines(ed).slice(2, -1)) expect(line.length).toBeLessThanOrEqual(WIDTH - RIGHT);
    expect(lines(ed)[lineOf(ed, "fix the parser crash on lambdas")]).toMatch(/ {1,}:tmax:$/);
    expect(lines(ed)[lineOf(ed, "fix the parser crash on lambdas")]!.length).toBe(WIDTH - RIGHT);
    expect(lines(ed)[lineOf(ed, "file the issue")]!.length).toBe(WIDTH - RIGHT);
    expect(lines(ed)[lineOf(ed, "three tags here")]).toBe(rowOf(WIDTH, "next", "three.md", "three tags here", ":a:b:c:"));
    expect(lines(ed)[lineOf(ed, "three tags here")]!.length).toBe(WIDTH - RIGHT);
    for (const text of ["write the failing row first", "call the bank", "learn C#"]) {
      expect(lines(ed)[lineOf(ed, text)]!.trimEnd().endsWith(text), text).toBe(true);
    }
  });

  test("a file longer than its band is cut at a character boundary, with its colon; a state longer than its band too", async () => {
    const ed = await editor();
    const wideFile = "日本語のとても長い名前のファイル名です.md";
    writeFileSync(inFolder("a-very-long-name-of-a-note.md"), "## in a long file #todo\n", "utf-8");
    writeFileSync(inFolder(wideFile), "## in a file with wide characters #todo\n", "utf-8");
    writeFileSync(inFolder("states.md"), "## a state longer than the band #in-progress\n", "utf-8");
    setTags(ed, ["in-progress", "todo"]);
    open(ed);
    const row = (text: string): string => { const found = lines(ed).find((line) => line.includes(text)); if (found === undefined) throw new Error(`no row holds "${text}"`); return found; };
    // fourteen characters and the colon: a fifteenth character would pass the band
    expect(row("in a long file").slice(TITLE - FILE - 1, TITLE - 1)).toBe("a-very-long-na:");
    // seven characters of two cells (fourteen) and the colon: an eighth would pass the band of fifteen cells
    expect(row("in a file with wide characters").slice(TITLE - FILE - 1, TITLE - FILE - 1 + 8)).toBe("日本語のとても:");
    expect(row("a state longer than the band").slice(INDENT, INDENT + STATE)).toBe("IN-PROGRE");
    for (const [text, band] of [["in a long file", "a-very-long-na:"], ["in a file with wide characters", "日本語のとても:"], ["a state longer than the band", "states.md:"]] as const) {
      const line = row(text);
      expect(cells(line.slice(0, line.indexOf(text))), text).toBe(TITLE); // the title on column 28, in cells
      expect(line.slice(TITLE - FILE - 1, line.indexOf(text) - 1).trimEnd(), text).toBe(band);
      expect(cells(line.slice(TITLE - FILE - 1, line.indexOf(text) - 1)), text).toBe(FILE); // the band, the name and its blanks: fifteen cells
      expect(cells(line.slice(INDENT, INDENT + STATE)), text).toBe(STATE);
    }
  });
});

// ── the wrap ───────────────────────────────────────────────────────────────────────────────────────────────

describe("#851: the title wraps by default (C-6)", () => {
  test("a title that fits is one line; a longer one wraps at a blank, each line after indented under the title column; no line of a row is wider than the text of the window", async () => {
    const ed = await editor();
    open(ed, writeWrap(NARROW));
    expect(roomOf(WIDTH, 0)).toBe(50);
    expect(lines(ed)[lineOf(ed, FIFTY)]).toBe(`  TODO      wrap.md:        ${FIFTY}`); // fifty cells: exactly the room at eighty columns
    const atBlank = lineOf(ed, "alpha beta");
    expect(lines(ed).slice(atBlank, atBlank + 2)).toEqual([rowOf(WIDTH, "next", "wrap.md", textOf(CASES.atBlank!), ""), under("kappa lambda mu")]);
    for (const line of lines(ed).slice(2, -1)) {
      expect(line.length, JSON.stringify(line)).toBeLessThanOrEqual(WIDTH);
      expect(cells(line.slice(TITLE)), JSON.stringify(line)).toBeLessThanOrEqual(WIDTH - RIGHT - TITLE);
    }
  });

  test("a word wider than the room is cut at a character boundary, on the lines after; a tab in a title is one space", async () => {
    const ed = await editor();
    open(ed, writeWrap(NARROW));
    const title = textOf(CASES.longWord!);
    expect(pack(title, 50)).toEqual(["start", "w".repeat(50), `${"w".repeat(10)} end`]);
    expect(lines(ed).slice(lineOf(ed, "start"), lineOf(ed, "start") + 3)).toEqual([rowOf(WIDTH, "doing", "wrap.md", title, ""), under("w".repeat(50)), under(`${"w".repeat(10)} end`)]);
    expect(lines(ed)[lineOf(ed, "a b c")]).toBe(rowOf(WIDTH, "todo", "wrap.md", "a b c", ""));
  });

  test("a character two cells wide is never cut in two at the edge of the room", async () => {
    const ed = await editor();
    open(ed, writeWrap(NARROW));
    expect(lines(ed).slice(lineOf(ed, "eeeeeeeeee"), lineOf(ed, "eeeeeeeeee") + 2)).toEqual([`  TODO      wrap.md:        ${"e".repeat(49)}`, under("😀x")]);
    expect(lines(ed).slice(lineOf(ed, "kkkkkkkkkk"), lineOf(ed, "kkkkkkkkkk") + 2)).toEqual([`  TODO      wrap.md:        ${"k".repeat(49)}`, under("日本")]);
  });

  test("with tags the title wraps in the room they leave; when the tags alone leave no cell for the title, they stand from the title column and the whole title wraps under them", async () => {
    const ed = await editor();
    open(ed, writeWrap());
    const tags = tagsOf(CASES.withTags!, "todo");
    expect(tags).toBe(":tmax:work:urgent:");
    expect(roomOf(WIDTH, cells(tags))).toBe(31);
    const title = textOf(CASES.withTags!);
    expect(pack(title, 31)).toEqual(["a title with three tags that", "leaves less room for it here"]);
    const first = lineOf(ed, "a title with three");
    expect(lines(ed).slice(first, first + 2)).toEqual([rowOf(WIDTH, "todo", "wrap.md", title, tags), under("leaves less room for it here")]);
    expect(lines(ed)[first]?.length).toBe(WIDTH - RIGHT);
    const long = tagsOf(CASES.tagsTooLong!, "todo");
    expect(roomOf(WIDTH, cells(long)) < 1).toBe(true); // the setup proves its case: the tags leave no cell
    const second = lineOf(ed, "the title of a task") - 1; // the line before holds the bands and the tags alone
    const whole = textOf(CASES.tagsTooLong!);
    expect(pack(whole, roomOf(WIDTH, 0))).toEqual(["the title of a task whose tags alone are wider", "than its room"]);
    expect(lines(ed).slice(second, second + 3)).toEqual([
      blanks(INDENT) + "TODO".padEnd(STATE) + " " + "wrap.md:".padEnd(FILE) + " " + long,
      under(pack(whole, roomOf(WIDTH, 0))[0]!),
      under(pack(whole, roomOf(WIDTH, 0))[1]!),
    ]);
    for (const line of lines(ed).slice(second + 1, second + 3)) expect(line.length).toBeLessThanOrEqual(WIDTH);
  });

  test("at a hundred columns the rows are drawn for a hundred: the tags end two cells before the hundredth, a title that wrapped at eighty is one line; a window made narrower draws nothing again, g does", async () => {
    const wide = await editor(100, 30);
    open(wide, writeWrap(NARROW));
    expect(js(wide, `${M}/markdown-datatable-width`)).toBe(100);
    const title = textOf(CASES.atBlank!);
    expect(pack(title, 70)).toEqual([title]);
    expect(lines(wide)[lineOf(wide, "alpha beta")]).toBe(rowOf(100, "next", "wrap.md", title, ""));
    const tagged = lineOf(wide, "a title with three");
    expect(lines(wide)[tagged]?.length).toBe(100 - RIGHT);
    wide.updateTerminalSize(80, 30);
    expect(lines(wide)[tagged]?.length).toBe(100 - RIGHT); // the rows keep the width they were drawn for
    await wide.handleKey("g");
    expect(js(wide, `${M}/markdown-datatable-width`)).toBe(80);
    expect(lines(wide)[lineOf(wide, "alpha beta")]).toBe(rowOf(80, "next", "wrap.md", title, ""));
    expect(lines(wide)[lineOf(wide, "a title with three")]?.length).toBe(80 - RIGHT);
  });
});

// ── the ellipsis ────────────────────────────────────────────────────────────────────────────────────────────

describe("#851: the ellipsis is the toggle, off by default (C-7)", () => {
  test("off by default; M-x markdown-datatable-ellipsis-toggle puts every title on one line, cut with an ellipsis; off again the wrap is back; the setting holds across a build", async () => {
    const ed = await editor();
    open(ed, writeWrap(NARROW));
    const wrapped = lines(ed);
    expect(wrapped.filter((line) => line.startsWith(blanks(TITLE))).length).toBe(6); // the setup proves the wrap: six lines of a wrap
    executeTlisp(ed, `(${M}/markdown-datatable-ellipsis-toggle)`);
    const title = textOf(CASES.atBlank!);
    expect(lines(ed)[lineOf(ed, "alpha beta")]).toBe(`${blanks(INDENT)}NEXT      wrap.md:        ${[...title].slice(0, 49).join("")}…`);
    expect(lines(ed)[lineOf(ed, FIFTY)]).toBe(`  TODO      wrap.md:        ${FIFTY}`); // a title that fits has no ellipsis
    expect(lines(ed)[lineOf(ed, "eeeeeeeeee")]).toBe(`  TODO      wrap.md:        ${"e".repeat(49)}…`); // cut one cell sooner: the emoji is not cut in two
    expect(lines(ed).some((line) => line.startsWith(blanks(TITLE)))).toBe(false); // no line of a wrap
    expect(lines(ed).slice(2).every((line) => line.length <= WIDTH - RIGHT)).toBe(true); // the rows: the title of the view names a long path, and is no row
    expect(js(ed, "(buffer-line-count)")).toBe(2 + NARROW.length + 1);
    executeTlisp(ed, `(${M}/markdown-datatable)`); // a build: the setting holds
    expect(lines(ed).some((line) => line.startsWith(blanks(TITLE)))).toBe(false);
    executeTlisp(ed, `(${M}/markdown-datatable-ellipsis-toggle)`);
    expect(lines(ed)).toEqual(wrapped);
  });

  test("the toggle outside the view changes the setting and draws nothing there; the next build draws with it", async () => {
    const ed = await editor();
    open(ed, writeWrap(NARROW));
    executeTlisp(ed, '(switch-to-buffer "*scratch*")');
    executeTlisp(ed, `(${M}/markdown-datatable-ellipsis-toggle)`);
    expect(js(ed, "(buffer-current)")).toBe("*scratch*");
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(js(ed, "(buffer-line-count)")).toBe(2 + NARROW.length + 1);
  });

  test("a tab in a title is drawn as one space, under the ellipsis too: the cut holds no tab", async () => {
    const ed = await editor();
    open(ed, writeWrap(["tab"]));
    executeTlisp(ed, `(${M}/markdown-datatable-ellipsis-toggle)`); // the cut of the ellipsis reads the title as it is: only the fields make the tab a space
    const row = lines(ed).find((line) => line.includes("wrap.md:")) ?? "";
    expect(row.includes("\t"), JSON.stringify(row)).toBe(false); // the tab of the heading is never drawn
    expect(row).toBe(`  TODO      wrap.md:        a b  c`);
  });
});

// ── one row to the keys ────────────────────────────────────────────────────────────────────────────────────

describe("#851: a task that wraps is ONE row to the keys (C-8)", () => {
  // the rows of `wrap.md` in the view: by state (todo, next, doing), each on the lines its title takes
  const ROWS: [string, number, number][] = [["fits", 2, 2], ["emoji", 3, 4], ["wide", 5, 6], ["tab", 7, 7], ["withTags", 8, 9], ["tagsTooLong", 10, 12], ["atBlank", 13, 14], ["longWord", 15, 17]];

  test("from a line of the wrap of a task: k goes to the first line of that task, j to the task after, Enter opens that task", async () => {
    const ed = await editor();
    open(ed, writeWrap());
    // the setup proves its lines: each case on the lines the table says (written by hand: by state, then by file line)
    // (the first ten characters of the first line of a title as the view draws it — its blanks made one, a title
    // that wraps not whole on the first line of its row)
    const shown = (name: string): string => (pack(textOf(CASES[name]!).replace(/\t/g, " "), roomOf(WIDTH, 0))[0] ?? "").slice(0, 10);
    // (the row whose tags leave no room holds its tags alone on its first line: its title begins on the line after)
    expect(ROWS.map(([name]) => lineOf(ed, shown(name)))).toEqual(ROWS.map(([name, first]) => first + (name === "tagsTooLong" ? 1 : 0)));
    expect(js(ed, "(buffer-line-count)")).toBe(18 + 1);
    executeTlisp(ed, "(cursor-move 14 3)"); // the line of the wrap of the seventh task
    await ed.handleKey("k");
    expect([cursor(ed), js(ed, "(cursor-column)")]).toEqual([13, 0]);
    executeTlisp(ed, "(cursor-move 14 3)");
    await ed.handleKey("j");
    expect(cursor(ed)).toBe(15);
    executeTlisp(ed, "(cursor-move 16 3)"); // a line of the wrap of the last task
    await ed.handleKey("Enter");
    expect(js(ed, "(buffer-current)")).toBe(inFolder("wrap", "wrap.md"));
    expect(cursor(ed)).toBe(wrapLine("longWord"));
  });

  test("j skips the lines of a wrap; on the last task j keeps the cursor; k on the first keeps it; over the rows j goes to the first task; after the last row k goes to the last", async () => {
    const ed = await editor();
    open(ed, writeWrap());
    expect(cursor(ed)).toBe(2);
    await ed.handleKey("k");
    expect(cursor(ed)).toBe(2);
    for (const expected of [3, 5, 7, 8, 10, 13, 15]) {
      await ed.handleKey("j");
      expect(cursor(ed)).toBe(expected);
    }
    await ed.handleKey("j");
    expect(cursor(ed)).toBe(15);
    await ed.handleKey("Home");
    expect(cursor(ed)).toBe(2);
    await ed.handleKey("End");
    expect(cursor(ed)).toBe(15);
    executeTlisp(ed, "(cursor-move 0 0)"); // the title of the view
    await ed.handleKey("j");
    expect(cursor(ed)).toBe(2);
    executeTlisp(ed, "(cursor-move 1 0)"); // the blank line over the rows: before the first task, k keeps the cursor
    await ed.handleKey("k");
    expect(cursor(ed)).toBe(1);
    executeTlisp(ed, `(cursor-move ${(js(ed, "(buffer-line-count)") as number) - 1} 0)`); // the empty line after the last row
    await ed.handleKey("k");
    expect(cursor(ed)).toBe(15);
  });
});

// ── the mode and its keys ──────────────────────────────────────────────────────────────────────────────────

describe("#851: the view is a mode (C-10, C-11)", () => {
  test("the major mode datatable is registered with its doc, and the mode agenda is no more; the buffer is read-only, not modified, in the normal state, without the numbers of its lines", async () => {
    const ed = await editor();
    expect(js(ed, "(member \"datatable\" (major-mode-list))")).not.toBe(null);
    expect(String(js(ed, '(major-mode-description "datatable")'))).toContain("one list");
    expect(js(ed, "(member \"agenda\" (major-mode-list))")).toBe(null);
    open(ed);
    expect(js(ed, "(buffer-current)")).toBe(VIEW);
    expect(mode(ed)).toBe("datatable");
    expect(js(ed, "(buffer-read-only-p)")).toBe(true);
    expect(js(ed, "(buffer-modified-p)")).toBe(false);
    expect(state(ed)).toBe("normal");
    expect(js(ed, "(minor-mode-list-active)")).not.toContain("line-numbers");
    expect(js(ed, "(window-text-width)")).toBe(WIDTH); // the whole window: no gutter
  });

  test("the keymap of the buffer holds the twenty-four keys of the view (the two of the filter of #852, the three of the edit of the tags of #860 and the one of the refile among them), each under a name a press gives; it is built once", async () => {
    const ed = await editor();
    open(ed);
    const own = ["?", "/", "\\", "C-b", "C-d", "C-f", "C-l", "C-u", "End", "Enter", "G", "H", "Home", "L", "SPC", "Tab", "X", "R", "g", "j", "k", "q", "t", "x"]; // R since the refile
    expect(own.length).toBe(24); // twenty-four since the refile
    expect(own.filter((key) => js(ed, `(key-binding-resolve ${lit(key)})`) === null)).toEqual([]); // each is a name the handler gives
    const bound = js(ed, '(mapcar (lambda (entry) (nth 0 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap "*Datatable*")))') as string[];
    // the space bar is bound in the keymap under the name of ONE space: measured (M-2), that is the name the handler
    // asks a press of it by; a binding under `SPC` in the keymap of a buffer is not reached by the press
    expect(own.filter((key) => !bound.includes(key === "SPC" ? " " : key))).toEqual([]);
    expect(bound).not.toContain("SPC");
    expect(bound).toContain(" ");
    const withoutTakeOver = bound.filter((key) => js(ed, `(key-binding-resolve ${lit(key)})`) !== null && String((js(ed, `(key-binding-resolve ${lit(key)})`) as string[])[3]).includes("markdown/datatable/") && !String((js(ed, `(key-binding-resolve ${lit(key)})`) as string[])[3]).includes("not-a-key"));
    expect(withoutTakeOver.length).toBe(24); // twenty-four keys of the view since the refile, and no more
    for (const spelling of ["RET", "TAB", "<Tab>"]) {
      // a second spelling is no key to bind: it answers for the name of the handler, which the keymap of the buffer holds
      const answer = js(ed, `(key-binding-resolve ${lit(spelling)})`) as string[] | null;
      expect(answer?.[0], spelling).toBe("buffer");
    }
    expect(bound).not.toContain("RET");
    expect(bound).not.toContain("gg");
    const before = js(ed, '(editor/keymaps/buffer-keymap "*Datatable*")');
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(js(ed, '(editor/keymaps/buffer-keymap "*Datatable*")')).toEqual(before);
  });

  test("g rebuilds at once: gg is not bound (a prefix never fires alone)", async () => {
    const ed = await editor();
    open(ed);
    expect((js(ed, '(key-binding-resolve "g")') as string[])[2]).toBe("command");
    appendFileSync(inFolder("daily.md"), "\n## read the paper #todo\n", "utf-8");
    await ed.handleKey("g");
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (11 tasks)`);
    writeFileSync(inFolder("daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
    await ed.handleKey("g");
    await ed.handleKey("g");
    expect(lines(ed)[0]).toBe(`Datatable: ${folder} (10 tasks)`);
  });
});

describe("#851: no key of the normal state fires inside the view (C-12)", () => {
  /** The keys the lookup holds where the view is not, read BEFORE the view opens, in the buffer the editor starts in. */
  const heldEverywhere = (ed: Editor): string[] => js(ed, "(editor/keymaps/keymap-all-keys)") as string[];

  test("every key of one press the lookup holds is bound in the keymap of the buffer to a command of the datatable: a key of the view, or the one command that says it is no key; a sequence can no longer be typed", async () => {
    const ed = await editor();
    const held = heldEverywhere(ed);
    expect(held.length).toBeGreaterThan(200); // the setup proves its list
    open(ed);
    const own = new Set((js(ed, `(${M}/markdown-datatable-keys)`) as string[][]).map(([key]) => (key === "SPC" ? " " : key)));
    const handlers = ["C-g", "Escape"]; // the keys of the handler itself: the take-over leaves them to it
    const digits = /^[1-9]$/; // a digit is never a binding: the handler reads it as a count
    const wrong: string[] = [];
    let takenOver = 0;
    for (const key of held) {
      if (key.includes(" ")) {
        // a sequence, or the beginning of one: its FIRST key is bound alone, so the sequence answers nothing
        const first = key.split(" ")[0]!;
        const answer = js(ed, `(key-binding-resolve ${lit(key)})`) as string[] | null;
        if (answer && answer[0] === "buffer" && !own.has(first === "SPC" ? " " : first)) wrong.push(`${key}: still answers ${JSON.stringify(answer)}`);
        continue;
      }
      if (handlers.includes(key) || digits.test(key)) continue;
      const answer = js(ed, `(key-binding-resolve ${lit(key)})`) as string[] | null;
      // the level that answers is the keymap of the buffer (the minor modes are asked after it), and what it runs is of the datatable
      if (!answer || answer[0] !== "buffer" || answer[2] !== "command" || !String(answer[3]).includes("markdown/datatable/")) wrong.push(`${key}: ${JSON.stringify(answer)}`);
      else if (own.has(key === "SPC" ? " " : key)) continue;
      else if (!String(answer[3]).includes("markdown-datatable-not-a-key")) wrong.push(`${key}: ${answer[3]}`);
      else takenOver += 1;
    }
    expect(wrong).toEqual([]);
    // the normal state holds 99 keys of one press (the record of #851, M-5): less the 20 of the view, the rest is taken over
    expect(takenOver).toBeGreaterThan(99 - 20 - 10);
    // the keys of the handler stay the handler's: the take-over binds them nowhere (a press of C-g in the view quits
    // the prompt or the pending prefix, as it does everywhere; Escape cancels what is pending)
    const bindings = js(ed, '(hashmap-get (editor/keymaps/buffer-keymap "*Datatable*") "bindings")') as Record<string, string>;
    for (const key of ["C-g", "Escape"]) expect(bindings[key] ?? null, key).toBe(null);
  });

  test("i, a, d, v, R, s, :, n, C-w, z, C-o and 0 change no buffer, no mode and no cursor: the editor stays in its normal state; the leader SPC x is unreachable: its first key is a key of the view (/ is a key of the view since #852: the filter is asked by it)", async () => {
    const ed = await editor();
    const held = new Set(heldEverywhere(ed));
    open(ed);
    const snapshot = (): unknown[] => [js(ed, "(buffer-current)"), mode(ed), cursor(ed), state(ed), js(ed, "(window-count)"), js(ed, "(buffer-count)"), lines(ed)];
    const before = snapshot();
    // x and t left the list with #860 (the mark and the edit of the tags), and R with the refile: they are keys of the view
    const candidates: string[][] = [["i"], ["a"], ["d"], ["v"], ["s"], [":"], ["n"], ["C-w"], ["z"], ["C-o"], ["0"], ["C-e"], ["C-y"], ["e"], ["w"], ["b"], ["f", "d"], ["C-r"], ["U"], ["%"]]; // a sequence too (f d): its first key fires at once
    const presses = candidates.filter((press) => press.every((key) => held.has(key)));
    expect(candidates.filter((press) => !press.every((key) => held.has(key)))).toEqual([]); // a candidate dropped is a red row
    expect(presses.length).toBeGreaterThan(15); // the setup proves its list: the candidates are keys of the normal state
    for (const press of presses) {
      for (const key of press) await ed.handleKey(key);
      expect(snapshot(), press.join(" ")).toEqual(before);
      expect(state(ed), press.join(" ")).toBe("normal");
      expect(status(ed), press.join(" ")).toContain("Not a key of the datatable");
    }
    // the leader of the normal state is unreachable in the view: its first key (the space bar) is a key of the view
    // (show), bound under the name of ONE space — the spelling the handler asks a press of it by. Asked for the whole
    // sequence under SPC, the levels answer the leader of the state (the buffer binds the space bar, not SPC); a
    // press of the space bar runs the view's key all the same, so the sequence cannot be typed.
    const space = js(ed, `(key-binding-resolve " ")`) as string[] | null;
    expect(space?.[0], JSON.stringify(space)).toBe("buffer");
    expect(String(space?.[3])).toContain("markdown-datatable-show");
  });

  test("a digit is no key of the view in this piece: every key of the view drops the count it fed, so it leaks into no buffer", async () => {
    const ed = await editor();
    open(ed);
    const first = cursor(ed);
    await ed.handleKey("5");
    await ed.handleKey("j");
    expect(cursor(ed)).toBe(first + 1); // one row, not five
    await ed.handleKey("5");
    await ed.handleKey("Enter");
    expect(js(ed, "(buffer-current)")).toBe(inFolder("daily.md"));
    const line = cursor(ed);
    await ed.handleKey("j");
    expect(cursor(ed)).toBe(line + 1); // the count did not follow into the file
  });
});

// ── Tab, the space bar, q ──────────────────────────────────────────────────────────────────────────────────

describe("#851: Tab, the space bar, q (C-13)", () => {
  test("Tab shows the file of the task in the OTHER window, splitting the window on the right when there is one; the cursor goes there and the list stays, in its mode, on its row", async () => {
    const ed = await editor();
    const start = inFolder("start.txt");
    writeFileSync(start, "the buffer the user is in\n", "utf-8");
    executeTlisp(ed, `(find-file-open ${lit(start)})`);
    open(ed);
    expect(js(ed, "(window-count)")).toBe(1);
    const row = lineOf(ed, "call the bank");
    executeTlisp(ed, `(cursor-move ${row} 0)`);
    const linesBefore = lines(ed).length;
    await ed.handleKey("Tab");
    expect(js(ed, "(window-count)")).toBe(2);
    expect(js(ed, "(buffer-current)")).toBe(inFolder("daily.md"));
    expect(cursor(ed)).toBe(at(DAILY, "## call the bank #next"));
    expect(js(ed, "(window-current)")).toBe(1);
    // the view drew itself again for the narrower window (Q-19): the window of the list is narrower, no line of the
    // view is wider than it, and the cursor is on ITS task again (which the redraw may have moved down the buffer)
    executeTlisp(ed, "(window-prev)");
    expect(js(ed, "(buffer-current)")).toBe(VIEW);
    expect(mode(ed)).toBe("datatable");
    const narrowed = js(ed, "(window-text-width)") as number;
    expect(narrowed).toBeLessThan(80); // the list has one window beside it now
    // drawn again for the narrower window: every ROW fits it (the title of the view names the folders, and is no row)
    expect(lines(ed).filter((line) => /^ {2}\S/.test(line)).every((line) => cells(line) <= narrowed)).toBe(true);
    expect(cursor(ed)).toBe(lineOfTask(ed, "call the bank"));
  });

  test("the space bar shows the file of the task in the other window and keeps the cursor in the list, so j and k glance at each task in turn", async () => {
    const ed = await editor();
    open(ed);
    const row = lineOf(ed, "call the bank");
    executeTlisp(ed, `(cursor-move ${row} 0)`);
    await ed.handleKey(" ");
    expect(js(ed, "(window-count)")).toBe(2);
    expect(js(ed, "(buffer-current)")).toBe(VIEW);
    expect(js(ed, "(window-current)")).toBe(0);
    expect(cursor(ed)).toBe(lineOfTask(ed, "call the bank")); // its task, in the view as drawn now
    expect(js(ed, "(mapcar (lambda (w) (nth 2 w)) (window-list))")).toEqual([VIEW, inFolder("daily.md")]);
    await ed.handleKey("k");
    await ed.handleKey(" ");
    expect(cursor(ed)).toBe(lineOfTask(ed, "measure the gathering cost first")); // the task before, as drawn now
    expect(js(ed, "(mapcar (lambda (w) (nth 2 w)) (window-list))")).toEqual([VIEW, inFolder("project", "note.md")]);
    executeTlisp(ed, "(window-next)");
    expect(cursor(ed)).toBe(at(NOTE, "### measure the gathering cost first #todo"));
  });

  test("Enter keeps the mode of the view for when the user comes back to it", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("Enter");
    expect(js(ed, "(buffer-current)")).toBe(inFolder("daily.md"));
    expect(mode(ed)).not.toBe("datatable");
    executeTlisp(ed, `(switch-to-buffer ${lit(VIEW)})`);
    expect(mode(ed)).toBe("datatable");
    expect((js(ed, '(mapcar (lambda (entry) (nth 0 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap "*Datatable*")))') as string[]).length).toBeGreaterThan(18);
    expect((js(ed, '(key-binding-resolve "i")') as string[])[3]).toContain("not-a-key");
  });

  test("q closes the view and the window shows the buffer the user was in when it opened; a split that Tab made stays", async () => {
    const ed = await editor();
    const start = inFolder("start.txt");
    writeFileSync(start, "the buffer the user is in\n", "utf-8");
    executeTlisp(ed, `(find-file-open ${lit(start)})`);
    open(ed);
    await ed.handleKey("Tab");
    executeTlisp(ed, "(window-prev)");
    expect(js(ed, "(buffer-current)")).toBe(VIEW);
    await ed.handleKey("q");
    expect((js(ed, "(buffer-list)") as string[]).includes(VIEW)).toBe(false);
    expect(js(ed, "(buffer-current)")).toBe(start);
    expect(js(ed, "(window-count)")).toBe(2);
    expect(mode(ed)).not.toBe("datatable");
    expect(state(ed)).toBe("normal");
  });

  test("q outside the view says so and closes nothing", async () => {
    const ed = await editor();
    open(ed);
    executeTlisp(ed, '(switch-to-buffer "*scratch*")');
    executeTlisp(ed, `(${M}/markdown-datatable-quit)`);
    expect((js(ed, "(buffer-list)") as string[]).includes(VIEW)).toBe(true);
    expect(status(ed)).toContain("Not in the datatable");
  });
});

// ── the keys of the scroll ─────────────────────────────────────────────────────────────────────────────────

describe("#851: the keys of the scroll (C-14)", () => {
  test("Home and End go to the first and the last task; C-l puts the row under the cursor in the middle of the window", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("End");
    expect(cursor(ed)).toBe(lineOf(ed, "fix issue#12"));
    await ed.handleKey("Home");
    expect(cursor(ed)).toBe(lineOf(ed, "fix the parser crash on lambdas"));
    await ed.handleKey("End");
    expect(cursor(ed)).toBe(lineOf(ed, "fix issue#12"));
    await ed.handleKey("k");
    await ed.handleKey("C-l");
    expect(js(ed, "(viewport-top-get)")).toBe(Math.max(0, cursor(ed) - 15)); // thirty rows: the middle
    // on a view taller than its window the recentre is seen: the top of the view read before and after
    mkdirSync(inFolder("tall"), { recursive: true });
    writeFileSync(inFolder("tall", "many.md"), `${Array.from({ length: 40 }, (_, i) => `## tall task number ${i} of forty #todo`).join("\n")}\n`, "utf-8");
    const tallEd = await editor(WIDTH, 12);
    open(tallEd, inFolder("tall"));
    await tallEd.handleKey("End");
    // #912: after a key the editor holds the top a renderer draws from (eleven rows on a terminal of twelve), not 0.
    // The top as drawn is found from the FIRST line (a state whose top is 0): the last task on the last row
    const tallState = tallEd.getState();
    const fromTheFirstLine = { ...tallState, viewportTop: 0 };
    const atTheEnd = wordWrapActive(tallState) ? getWrappedViewportTop(fromTheFirstLine, 11, WIDTH) : getVisibleViewportTop(fromTheFirstLine, 11);
    expect(atTheEnd).toBeGreaterThan(0); // the witness: the view followed to the last task
    expect(js(tallEd, "(viewport-top-get)")).toBe(atTheEnd);
    await tallEd.handleKey("C-l");
    const recentred = js(tallEd, "(viewport-top-get)") as number;
    expect(recentred).toBe(Math.max(0, cursor(tallEd) - 6)); // twelve rows: the middle
    expect(recentred).not.toBe(atTheEnd); // the recentre was seen: the top is no longer the one End left
  });

  test("C-d and C-u move the cursor by half a page and leave it on the first line of a task", async () => {
    const ed = await editor(WIDTH, 12);
    mkdirSync(inFolder("many"), { recursive: true });
    writeFileSync(inFolder("many", "many.md"), `${Array.from({ length: 40 }, (_, i) => `## task number ${i} of forty #todo`).join("\n")}\n`, "utf-8");
    open(ed, inFolder("many"));
    expect(js(ed, "(buffer-line-count)")).toBeGreaterThan(12); // the setup proves its view: taller than its window
    expect(cursor(ed)).toBe(2);
    await ed.handleKey("C-d");
    const after = cursor(ed);
    expect(after).toBeGreaterThan(2);
    expect(after).toBeLessThan(22);
    expect(lines(ed)[after]?.slice(TITLE, TITLE + 5)).toBe("task "); // the first line of a task
    await ed.handleKey("C-u");
    expect(cursor(ed)).toBeLessThan(after);
    expect(lines(ed)[cursor(ed)]?.slice(TITLE, TITLE + 5)).toBe("task ");
    // half pages to the end of the view and back: the cursor rests on a task — on the nearest one when the line the
    // page lands on is past the last row or over the rows (measured in a real client: the record, M-7)
    await ed.handleKey("G");
    const lastRow = cursor(ed);
    expect(lines(ed)[lastRow + 1]).toBe(""); // the setup proves its view: an empty line after the last row
    await ed.handleKey("C-d");
    expect(cursor(ed)).toBe(lastRow);
    for (let i = 0; i < 8 && cursor(ed) > 2; i++) await ed.handleKey("C-u");
    expect(cursor(ed)).toBe(2);
    await ed.handleKey("C-u");
    expect(cursor(ed)).toBe(2);
  });

  test("H, L, C-f and C-b move the view by its columns: from the first to the last columns of the widest row and back, never left of the first", async () => {
    const ed = await editor();
    mkdirSync(inFolder("wide"), { recursive: true });
    writeFileSync(inFolder("wide", "wide.md"), `## a row wider than the window #todo ${LONG_TAGS}\n`, "utf-8");
    open(ed, inFolder("wide"));
    const widest = Math.max(...lines(ed).filter((line) => /^ {2}\S/.test(line)).map((line) => cells(line).valueOf())); // the widest ROW: the title of the view is no row
    expect(widest).toBeGreaterThan(WIDTH); // the setup proves its row
    const room = widest - WIDTH; // the cells to show to the right of the first column
    expect(js(ed, "(viewport-left-get)")).toBe(0);
    await ed.handleKey("C-f");
    const page = js(ed, "(viewport-left-get)") as number; // a page right: the width of the text, never past the last column of the widest row
    expect(page).toBe(Math.min(room, WIDTH));
    executeTlisp(ed, "(viewport-left-set 0)");
    await ed.handleKey("L");
    expect(js(ed, "(viewport-left-get)")).toBe(room); // the widest row ends on the last column of the window
    await ed.handleKey("H");
    expect([js(ed, "(viewport-left-get)"), js(ed, "(cursor-column)")]).toEqual([0, 0]);
    await ed.handleKey("C-b");
    expect(js(ed, "(viewport-left-get)")).toBe(0); // never left of the first column
    executeTlisp(ed, "(viewport-left-set 0)");
    await ed.handleKey("L");
    await ed.handleKey("C-b");
    expect(js(ed, "(viewport-left-get)")).toBe(0);
    executeTlisp(ed, "(viewport-left-set 0)");
    await ed.handleKey("C-f");
    await ed.handleKey("H");
    expect(js(ed, "(viewport-left-get)")).toBe(0);
  });

  test("no row wider than the window: C-f, C-b, H and L move nothing, and the cursor stays where the keys of the view leave it", async () => {
    const ed = await editor();
    open(ed);
    expect(lines(ed).filter((line) => /^ {2}\S/.test(line)).every((line) => cells(line) <= WIDTH)).toBe(true); // the setup proves its view: no row is wider than the window (the title of the view names a long path, and is no row)
    expect([js(ed, "(viewport-left-get)"), js(ed, "(cursor-column)")]).toEqual([0, 0]);
    for (const key of ["C-f", "L", "C-f", "C-b", "H"]) await ed.handleKey(key);
    expect([js(ed, "(viewport-left-get)"), js(ed, "(cursor-column)"), cursor(ed)]).toEqual([0, 0, 2]);
  });
});

// ── the help ───────────────────────────────────────────────────────────────────────────────────────────────

describe("#851: ? is the help of the view (C-15)", () => {
  test("? opens a page of the help with one line by key of the view; q on the page returns to the view, in its mode, on its row", async () => {
    const ed = await editor();
    open(ed);
    const row = lineOf(ed, "call the bank");
    executeTlisp(ed, `(cursor-move ${row} 0)`);
    await ed.handleKey("?");
    expect(js(ed, "(buffer-current)")).toBe("*Help*");
    expect(mode(ed)).toBe("help");
    const page = lines(ed);
    expect(page[0]).toBe("The datatable: every key of the view");
    const keys = (js(ed, `(${M}/markdown-datatable-keys)`) as string[][]).map(([key]) => key!);
    expect(keys.length).toBe(24); // the two keys of the filter of #852, the three of the edit of the tags of #860 and the one of the refile among them
    expect(new Set(keys).size).toBe(24);
    for (const key of keys) expect(page.some((line) => line.startsWith(key.padEnd(13))), key).toBe(true);
    expect(page.filter((line) => /^.{13}\S/.test(line)).length).toBe(keys.length + 3); // the title, the last line, and the line of the ellipsis
    expect(page.filter((line) => line === "Every other key answers that it is no key of the datatable.").length).toBe(1);
    expect(page.some((line) => line.includes("markdown-datatable-ellipsis-toggle") && line.includes("outside the view"))).toBe(true); // Q-18: the toggle is run outside the view
    await ed.handleKey("q");
    expect(js(ed, "(buffer-current)")).toBe(VIEW);
    expect(mode(ed)).toBe("datatable");
    expect(cursor(ed)).toBe(row);
  });
});

// ── the faces ───────────────────────────────────────────────────────────────────────────────────────────────

describe("#851: the faces (C-17)", () => {
  test("the word of the state has the face its tag has in markdown-tag-faces; the band of the file is grey; the title and the tags have no face of the view", async () => {
    const ed = await editor();
    open(ed);
    const facesOn = (line: number): [number, number, string][] => (js(ed, "(buffer-faces)") as [number, number, number, number, string][])
      .filter(([start]) => start === line)
      .map(([, from, , to, face]) => [from ?? -1, to ?? -1, String(face)] as [number, number, string]);
    expect(facesOn(lineOf(ed, "fix the parser crash on lambdas"))).toEqual([[INDENT, INDENT + 4, "help-key"], [TITLE - FILE - 1, TITLE - FILE - 1 + "daily.md:".length, "help-note"]]);
    expect(facesOn(lineOf(ed, "call the bank"))[0]).toEqual([INDENT, INDENT + 4, "help-link"]);
    expect(facesOn(lineOf(ed, "learn C#"))[0]).toEqual([INDENT, INDENT + 5, "help-mode-name"]);
    expect(facesOn(lineOf(ed, "write the agenda RFC"))[0]).toEqual([INDENT, INDENT + 9, "help-note"]);
    expect((js(ed, "(buffer-faces)") as unknown[][]).every((range) => (range[1] as number) < TITLE)).toBe(true); // a range begins in a band, never in a title or a tag
    // the one list of the colours of the tags (#840): a new list is followed at the next build
    executeTlisp(ed, '(editor/commands/markdown/tags/markdown-tag-faces-set (list (list "todo" "error") (list t "help-count")))');
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect(facesOn(lineOf(ed, "fix the parser crash on lambdas"))[0]).toEqual([INDENT, INDENT + 4, "error"]);
    expect((js(ed, "(buffer-faces)") as unknown[]).length).toBe(2 * TASKS.length); // a view built again has the faces of its lines alone
    // a build whose rows are fewer leaves the faces of the rows that went behind: the ranges of the view built
    // before are cleared at each build (the folder is narrowed to a file with one task)
    mkdirSync(inFolder("only"), { recursive: true });
    writeFileSync(inFolder("only", "solo.md"), "## the only task #todo\n", "utf-8");
    executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(inFolder("only"))}))`);
    executeTlisp(ed, `(${M}/markdown-datatable)`);
    expect((js(ed, "(buffer-faces)") as unknown[]).length).toBe(2); // the faces of the rows that went are gone
  });
});

// ── the manual ───────────────────────────────────────────────────────────────────────────────────────────────

describe("#851: the manual (C-19)", () => {
  test("the manual of the editor has the chapter of the datatable in the place of the chapter of the agenda, and its .info says the same", () => {
    const root = join(import.meta.dir, "../..");
    const source = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf-8");
    // the build may break a line of the source at another place: every run of blanks is made one blank, in the source
    // as in the built text, so that a sentence is looked for the same way in both
    const flat = (text: string): string => text.replace(/\s+/g, " ");
    const written = flat(source);
    const built = flat(readFileSync(join(root, "docs/tmax/tmax.info"), "utf-8"));
    // the chapter, its node and the entry of its menu; the chapter of the agenda is gone
    expect(source).toContain("@node The Markdown Datatable\n@chapter The Markdown Datatable\n");
    expect(source).toContain("* The Markdown Datatable::");
    expect(source).not.toContain("@chapter The Markdown Agenda");
    expect(built).toContain("14 The Markdown Datatable");
    expect(built).not.toContain("The Markdown Agenda");
    // the statement of the mode, as the section of a mode is found (test/unit/manual-mode-keys-470.test.ts)
    expect(source).toContain("major mode @code{datatable}");
    expect(source).not.toContain("major mode @code{agenda}");
    for (const sentence of [
      "A heading is a task for the datatable when one of the state tags is among its tags.",
      "The datatable reads headings only: a checkbox line is never a task, with a state tag or without.",
      "they take over the buffer",
      "in a band of nine cells",
      "in a band of fifteen cells",
      "Every title begins on the same column, whatever its state or its file",
      "A task that wraps is one row to the keys",
      "follows the journal of the editor",
      "The state tags are one list",
      "still opens the default view, for one release",
    ]) {
      expect(written, sentence).toContain(sentence);
      expect(built, sentence).toContain(sentence);
    }
    for (const word of ["markdown-datatable", "markdown-datatable-folders-set", "markdown-datatable-state-tags-set", "markdown-datatable-ellipsis-toggle", "markdown-agenda", "markdown-tag-faces-set"]) {
      expect(source).toContain(word);
      expect(built).toContain(word);
    }
    // the table of the keys of the chapter: one item by key of the view, each naming its command (the two of the filter of #852 among them)
    const chapter = source.slice(source.indexOf("@chapter The Markdown Datatable"), source.indexOf("@chapter The ADW View"));
    const keys = (["j", "k", "Enter", "Tab", "SPC", "/", "\\", "t", "x", "X", "R", "g", "Home", "End", "G", "C-d", "C-u", "C-f", "C-b", "H", "L", "C-l", "?", "q"] as const); // the three keys of the edit of the tags of #860 after those of the filter, then the one of the refile
    const items = [...chapter.matchAll(/^@item (\S+)\n([\s\S]*?)(?=^@item |^@end table)/gm)].map((m) => [m[1]!, m[2]!] as const);
    expect(items.map(([key]) => key)).toEqual([...keys]);
    for (const [key, body] of items) expect(body, key).toMatch(/\(@code\{markdown-datatable-[a-z-]+\}\)/);
    // the literal path of a user's journal is typed in no text file of the change: an example names a folder of its own
    for (const file of [MODULE, "docs/tmax/tmax.texinfo", "docs/tmax/tmax.info"]) {
      expect(readFileSync(join(root, file), "utf-8"), file).not.toContain("md-journal");
    }
  });
});

// ── the real path: the terminal client in a pseudo-terminal ───────────────────────────────────────────────

describe("#851 THE REAL PATH: the terminal client in a pseudo-terminal, at 100 columns and at 80", () => {
  const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
  /** The files of the fixture: a task with a tag, a title that wraps at 80 and fits at 100 (58 cells), a task of three tags, a task of another state. */
  const DAILY = ["# Daily", "## call the bank #next", "### a subtask of the bank #todo #tmax", "#### a title that is long enough to wrap at eighty columns only #todo #tmax"];
  const OTHER = ["# Other", "## a task with three tags #todo #a #b #c", "## learn C# #doing"];
  const LONG = DAILY[3]!.replace("#### ", "").replace(" #todo #tmax", "");
  /** The rows of the screen: the lines that begin a row (two blanks, then the capital of the state word). */
  const rowsOf = (frame: ScreenFrame): string[] => frame.text.split("\n").filter((line) => /^ {2}[A-Z]/.test(line));
  /** The wrongs of the line format on a screen of WIDTH columns, or an empty list when the screen keeps its laws. */
  const wrongsOf = (frame: ScreenFrame, width: number, what: string): string[] => {
    const wrong: string[] = [];
    const rows = rowsOf(frame);
    // by state in the order of the list of the init file (todo, doing, landed, next), then by file, then by the line
    const states = rows.map((row) => row.slice(INDENT, INDENT + STATE).trim());
    if (JSON.stringify(states) !== JSON.stringify(["TODO", "TODO", "TODO", "DOING", "NEXT"])) wrong.push(`${what}: the states of the rows on the screen, in their order: ${JSON.stringify(states)}`);
    for (const row of rows) {
      const line = row.trimEnd(); // the screen pads its rows to its width
      if (line.slice(0, INDENT) !== "  ") wrong.push(`${what}: a row does not begin with two blank cells: ${JSON.stringify(line)}`);
      if (line.slice(INDENT, INDENT + STATE).trim() === "" || line.slice(INDENT, INDENT + STATE).trimEnd() === "") wrong.push(`${what}: the band of the state is not nine cells: ${JSON.stringify(line)}`);
      const band = line.slice(TITLE - FILE - 1, TITLE - 1);
      if (band.trim() === "" || band.trimEnd() === "" || !band.trimEnd().endsWith(":")) wrong.push(`${what}: the band of the file is not fifteen cells with its colon: ${JSON.stringify(line)}`);
      if (line.length <= TITLE || line[TITLE] === " ") wrong.push(`${what}: the title does not begin on column ${TITLE}: ${JSON.stringify(line)}`);
      if (line.length > width - RIGHT) wrong.push(`${what}: the row passes the last column but two: ${JSON.stringify(line)}`);
      if (/:#?[a-z0-9_-]+(:#?[a-z0-9_-]+)*:$/.test(line) && line.length !== width - RIGHT) wrong.push(`${what}: the tags do not end two cells before the last column: ${JSON.stringify(line)}`);
    }
    // the lines of a wrap: indented under the column of the title, within the room
    for (const line of frame.text.split("\n").filter((row) => row.startsWith(" ".repeat(TITLE)) && row.trim() !== "")) {
      if (line.trimEnd().length > width - RIGHT) wrong.push(`${what}: a line of a wrap passes the last column but two: ${JSON.stringify(line)}`);
    }
    return wrong;
  };
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let folder: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  /** Removes a private folder of the row. The operand is read and compared with what it is expected to be, first. */
  const removeUnder = (prefix: string) => (path: string): void => {
    if (!path.startsWith(join(realpathSync(tmpdir()), prefix))) throw new Error(`refused to remove "${path}"`);
    rmSync(path, { recursive: true, force: true });
  };

  beforeEach(async () => {
    isoHome = realpathSync(mkdtempSync(join(tmpdir(), "dt851-home-")));
    folder = realpathSync(mkdtempSync(join(tmpdir(), "dt851-real-")));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    // the init file of the private home: the list of the state tags of the user, with a state of their own
    mkdirSync(join(isoHome, ".config", "tmax"), { recursive: true });
    writeFileSync(join(isoHome, ".config", "tmax", "init.tlisp"), '(markdown-datatable-state-tags-set (list "todo" "doing" "landed" "next"))\n', "utf-8");
    mkdirSync(join(folder, "project"));
    writeFileSync(join(folder, "daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
    writeFileSync(join(folder, "project", "other.md"), `${OTHER.join("\n")}\n`, "utf-8");
    // a daemon of the process of the test, on a socket of its own (never the default socket of the machine)
    server = new TmaxServer(testSocketPath("dt851-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });

  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    removeUnder("dt851-home-")(isoHome);
    removeUnder("dt851-real-")(folder);
  });

  /** A fact of the editor of the daemon of the test. */
  const fact = (form: string): unknown => toJs(executeTlisp((server as unknown as { editor: Editor }).editor, form));
  /** The view opened by the keys a user presses for M-x, typed in the terminal; answers the screen that shows the view. */
  const openByKeys = async (what: string): Promise<ScreenFrame> => {
    await client!.waitForFrame((f) => f.text.includes("--NORMAL--"), "the first frame of the client", client!.mark());
    await client!.takeKeys(); // no key of the test is written before the client takes one
    client!.write(" ");
    client!.write(";");
    await sleep(200);
    client!.write("markdown-datatable");
    await sleep(400);
    const mark = client!.mark();
    client!.write("\r");
    // the command asks which view to open (the datatable of the saved views): the frame shows its prompt, and Enter
    // on the empty prompt opens the default view
    await client!.waitForFrame((f) => f.text.includes("View: "), "the prompt of the view", mark);
    const markOfTheAnswer = client!.mark();
    client!.write("\r");
    return client!.waitForFrame((f) => f.text.includes("[datatable]"), what, markOfTheAnswer);
  };
  /** Presses KEY (the bytes of the terminal) and answers the screen once the client drew what was looked for. */
  const press = async (key: string, what: string, shown: (frame: ScreenFrame) => boolean = () => true): Promise<ScreenFrame> => {
    const mark = client!.mark();
    client!.write(key);
    return client!.waitForFrame(shown, what, mark);
  };
  /** A command of T-Lisp asked of the daemon as a client asks it: a request `eval`, whose frame is the active one (the frame of the client). The state of the frame goes to the editor, the command runs, and the state of the editor returns to the frame — so the change holds for the next key of the client. (A form run straight in the editor of the process is undone at the next key: the daemon puts the state of the frame back before the key runs.) */
  const ask = async (code: string): Promise<void> => {
    await (server as unknown as { processRequest: (request: unknown) => Promise<unknown> }).processRequest({ jsonrpc: "2.0", id: 1, method: "eval", params: { code } });
  };
  /** The line of the cursor as the line of the mode shows it (from 1). */
  const lineShown = (frame: ScreenFrame): number => Number(/L(\d+) C/.exec(frame.text)?.[1] ?? -1);

  test("at 100 columns: M-x typed in the terminal opens one list in the line format; every key of the view arrives under its name; a key of the normal state changes nothing", { timeout: 120_000 }, async () => {
    // the folders of the view, and the buffer the client opens on: its cursor on line 1, column 1 (takeKeys reads it there)
    fact(`(progn (markdown-datatable-folders-set (list ${lit(folder)})) (find-file-open ${lit(join(folder, "daily.md"))}) (cursor-move 0 0) t)`);
    client = startTuiInPty(sockPath, isoHome, 100, 30);
    const opened = await openByKeys("the datatable on the screen");
    expect(fact("(buffer-current)")).toBe("*Datatable*");
    expect(fact(`${M}/markdown-datatable-width`)).toBe(100); // the width the view was drawn for: the list set in the init file is read too (the states in its order)
    expect(wrongsOf(opened, 100, "at 100 columns")).toEqual([]);
    // the long title (58 cells) is on one line: the room at 100, with a tag of six cells, is 63
    const tagged = opened.text.split("\n").find((line) => line.includes(LONG));
    expect(tagged?.trimEnd().endsWith(":tmax:")).toBe(true);
    expect(tagged?.trimEnd().length).toBe(100 - RIGHT);
    expect(lineShown(opened)).toBe(3); // the cursor on the first task: the third row of the screen

    // j and k go by task: the line of the cursor on the line of the mode
    expect(lineShown(await press("j", "the cursor on the second task", (f) => lineShown(f) === 4))).toBe(4);
    expect(lineShown(await press("k", "the cursor on the first task", (f) => lineShown(f) === 3))).toBe(3);
    // the keys of the scroll, by the bytes of the terminal: G, Home and End under their two sequences
    expect(lineShown(await press("G", "the cursor on the last task", (f) => lineShown(f) === 7))).toBe(7);
    expect(lineShown(await press("\x1b[H", "the first task after Home", (f) => lineShown(f) === 3))).toBe(3);
    expect(lineShown(await press("\x1b[F", "the last task after End", (f) => lineShown(f) === 7))).toBe(7);
    expect(lineShown(await press("\x1bOH", "the first task after Home (the other sequence)", (f) => lineShown(f) === 3))).toBe(3);
    expect(lineShown(await press("\x1bOF", "the last task after End (the other sequence)", (f) => lineShown(f) === 7))).toBe(7);
    // C-d and C-u: the cursor rests on a task. Home first (the line of the cursor 3), then C-d: on a view of seven
    // rows half a page lands past the last row, and the press waits for the line of the cursor to come back to 7
    expect(lineShown(await press("\x1b[H", "the first task before C-d", (f) => lineShown(f) === 3))).toBe(3);
    expect(lineShown(await press("\x04", "the last task after C-d", (f) => lineShown(f) === 7))).toBe(7);
    expect(lineShown(await press("\x15", "a task after C-u", (f) => lineShown(f) < 7))).toBe(3);
    // C-l, C-f, C-b, H and L: no row is wider than the window, the view moves from no column and the cursor stays
    for (const key of ["\x0c", "\x06", "\x02", "H", "L"]) await press(key, `the screen after ${JSON.stringify(key)}`);
    expect([fact("(viewport-left-get)"), fact("(cursor-column)")]).toEqual([0, 0]);
    // a key of the normal state: i, d and the colon are no keys of the datatable (x is the mark of a row since #860)
    const before = [fact("(editor-mode)"), fact("(cursor-line)"), fact("(window-count)")];
    for (const key of ["i", "d", ":"]) await press(key, `the status after ${JSON.stringify(key)}`, (f) => f.text.includes("Not a key of the datatable"));
    expect([fact("(editor-mode)"), fact("(cursor-line)"), fact("(window-count)")]).toEqual(before);
    expect(client!.frame().text.includes("--NORMAL--")).toBe(true);
    // a digit is no key of the view: 5 j moves one row
    await press("5", "the count on the line of the mode", (f) => /Count: 5/.test(f.text));
    expect(lineShown(await press("j", "one row down"))).toBe(4);
    // Enter on the first task (a subtask of the bank, the third line of its file): the file, in this window
    await press("k", "the first task", (f) => lineShown(f) === 3);
    const jumped = await press("\r", "the file of the task", (f) => f.text.includes("[markdown]"));
    expect(fact("(buffer-current)")).toBe(join(folder, "daily.md"));
    expect(lineShown(jumped)).toBe(DAILY.indexOf("### a subtask of the bank #todo #tmax") + 1);
    // back in the view by the buffer of a user; Tab shows the file in the OTHER window and the cursor of the terminal goes there
    await ask('(switch-to-buffer "*Datatable*")');
    await ask("(cursor-move 2 0)");
    const tabbed = await press("\t", "the other window", (f) => f.text.includes("[markdown]"));
    expect([fact("(window-count)"), fact("(window-current)")]).toEqual([2, 1]);
    expect(tabbed.text.split("\n")[0]?.includes("│")).toBe(true); // the two windows on the screen, parted by a rule
    // the cursor of the terminal is on the row of the heading (the cursor followed the task into the window of the
    // file). Its COLUMN is read and not asserted: the client draws it in the columns of the left window while the
    // right one is current — a defect of the terminal client with a split, outside this piece (the record, M-10)
    const cursor = client!.cursor();
    expect(cursor.row).toBe(DAILY.indexOf("### a subtask of the bank #todo #tmax") + 1);
    // the window of the list is the current one again (the keys of the windows are no keys of the view: the door of the windows is asked); the space bar keeps it
    await ask("(window-prev)");
    await press(" ", "the file of the task shown again");
    expect([fact("(buffer-current)"), fact("(window-current)")]).toEqual(["*Datatable*", 0]);
    expect(lineShown(client!.frame())).toBe(3);
    // ? opens the page of the help; q on it returns to the view, in its mode; q closes the view
    await press("?", "the page of the help", (f) => f.text.includes("[help]"));
    expect(fact("(buffer-current)")).toBe("*Help*");
    await press("q", "the view again", (f) => f.text.includes("[datatable]"));
    expect(fact("(major-mode-get)")).toBe("datatable");
    await press("q", "the view closed", (f) => !f.text.includes("*Datatable*"));
    expect(fact('(if (member "*Datatable*" (buffer-list)) "still there" "gone")')).toBe("gone");
  });

  test("at 80 columns the long title wraps under the column of the title; the tags end two cells before the last column; Enter on a line of the wrap opens that task", { timeout: 60_000 }, async () => {
    // the folders of the view, and the buffer the client opens on: its cursor on line 1, column 1 (takeKeys reads it there)
    fact(`(progn (markdown-datatable-folders-set (list ${lit(folder)})) (find-file-open ${lit(join(folder, "daily.md"))}) (cursor-move 0 0) t)`);
    client = startTuiInPty(sockPath, isoHome, 80, 24);
    const opened = await openByKeys("the datatable on the screen at 80 columns");
    expect(fact(`${M}/markdown-datatable-width`)).toBe(80);
    expect(wrongsOf(opened, 80, "at 80 columns")).toEqual([]);
    const lines = opened.text.split("\n");
    // the long title does not fit the room at 80 (43): its row is two lines, the second indented under the title
    const first = lines.findIndex((line) => line.includes(LONG.slice(0, 12)));
    expect(first).toBe(3); // the second row of the screen
    expect(lines[first]?.trimEnd().endsWith(":tmax:")).toBe(true);
    expect(lines[first]?.trimEnd().length).toBe(80 - RIGHT);
    expect(lines[first + 1]?.slice(0, TITLE)).toBe(" ".repeat(TITLE));
    expect(lines[first + 1]?.slice(TITLE).trim()).not.toBe("");
    // on the line of the wrap: k goes to the first line of the task, Enter opens the task
    // (the lines of the mode count from 1: the row of the long title is the line `first + 1`)
    await ask(`(cursor-move ${first + 1} 3)`);
    expect(lineShown(await press("k", "the first line of the task", (f) => lineShown(f) === first + 1))).toBe(first + 1);
    await ask(`(cursor-move ${first + 1} 3)`);
    const jumped = await press("\r", "the file of the task", (f) => f.text.includes("[markdown]"));
    expect(lineShown(jumped)).toBe(DAILY.indexOf(`#### ${LONG} #todo #tmax`) + 1);
  });
});
