/**
 * @file markdown-datatable-853.test.ts
 * @description #853 (RFC-063, section 13.4 part 2, 13.6 piece 3, section 15): the datatable, piece 3 — saved views
 * with blocks. A view is defined in the init file as a list of blocks (a header and a match string of the filter);
 * `M-x markdown-datatable` asks the view with completion and opens it in its own buffer; a view of two or more
 * blocks draws the header and the count of every block that selects a task; a block that selects nothing is not
 * drawn; one block draws no header; the default view is the view `tasks` of one block; several views keep their own
 * state.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`). The expected
 * values are written HERE, from the TABLES of the fixture and never read from the code of the view. The measure on the
 * FILE OF THE USER (a copy) is the record's, not a row here: the file of the user is living, and a row of the suite
 * never reads it.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalIO } from "../../src/core/types.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";

// ── the fixture ──────────────────────────────────────────────────────────────────────────────────────────────

/** The lines of `daily.md`. A row reads the line of a heading from this table (`DAILY.indexOf(…)`). */
const DAILY = [
  "## fix the parser crash #todo #tmax",
  "## call the bank #next #errand",
  "## write the RFC #completed #tmax",
  "## learn C# #doing",
];
/** The lines of `note.md`. */
const NOTE = [
  "## Write the renderer spike #next #tmax",
  "## file the issue #cancelled",
  "## read the chapter #todo #learning",
];
const STATES = "todo next doing completed cancelled";

/** A row of the view at 80 columns, by `file:line` of its task, written by hand from the line format: two cells, the state in its band of 9, a blank, the file and its colon in its band of 15, a blank, the title from column 28, the tags two cells before the last column. */
const ROW = {
  "daily.md:0": "  TODO      daily.md:       fix the parser crash                        :tmax:",
  "daily.md:1": "  NEXT      daily.md:       call the bank                             :errand:",
  "daily.md:2": "  COMPLETED daily.md:       write the RFC                               :tmax:",
  "daily.md:3": "  DOING     daily.md:       learn C#",
  "note.md:0": "  NEXT      note.md:        Write the renderer spike                    :tmax:",
  "note.md:1": "  CANCELLED note.md:        file the issue",
  "note.md:2": "  TODO      note.md:        read the chapter                        :learning:",
};
/** The key of a row of ROW: `file:line` of its task. */
type RowKey = keyof typeof ROW;
/** Every row of the default view, in its order: by state, then by file, then by line. */
const DEFAULT_ORDER: RowKey[] = ["daily.md:0", "note.md:2", "daily.md:1", "note.md:0", "daily.md:3", "daily.md:2", "note.md:1"];
const pairs = (keys: string[]): [string, number][] => keys.map((key) => { const [file, line] = key.split(":") as [string, string]; return [file, Number(line)]; });

/** The views the rows define, as the init file defines them: a block is (its header, its match string). */
type Block = [string, string];
const GTD: Block[] = [["To Refile", "todo"], ["Next", "next"], ["Done", "completed"]];
const INBOX: Block[] = [["Tasks", "todo"]];
const BOTH: Block[] = [["Todo", "todo"], ["Tmax", "tmax"], ["Waiting", "waiting"]];
const ONE_OF_THREE: Block[] = [["Waiting", "waiting"], ["Next", "next"], ["Never", "never"]];
/** What the blocks of the fixture keep, read by hand from its tables: a block's rows in the order of the view. */
const KEPT: Record<string, RowKey[]> = {
  todo: ["daily.md:0", "note.md:2"],
  next: ["daily.md:1", "note.md:0"],
  doing: ["daily.md:3"],
  completed: ["daily.md:2"],
  tmax: ["daily.md:0", "note.md:0", "daily.md:2"],
  waiting: [],
  never: [],
};
const GTD_BLOCKS: [string, RowKey[]][] = [["To Refile", KEPT.todo!], ["Next", KEPT.next!], ["Done", KEPT.completed!]];
const BOTH_BLOCKS: [string, RowKey[]][] = [["Todo", KEPT.todo!], ["Tmax", KEPT.tmax!], ["Waiting", KEPT.waiting!]];

const VIEW = "*Datatable*";
const GTD_VIEW = "*Datatable: gtd*";
const INBOX_VIEW = "*Datatable: inbox*";
const BOTH_VIEW = "*Datatable: both*";
const M = "editor/commands/markdown/datatable";
const MX = "editor/commands/execute-extended-command/execute-extended-command";
const SPEC = "editor/commands/execute-extended-command/interactive-spec-parse";
const TITLE_COLUMN = 28;

let folder = "";
const noTaskFolder = (): string => join(folder, "none");
const fixtures: EditorFixture[] = [];

const toJs = (value: TLispValue): unknown => {
  const flat = value as unknown as { type: string; value: unknown };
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
/** The lines of the buffer current, without the empty line that is the final newline. */
const shown = (ed: Editor): string[] => (js(ed, "(buffer-text)") as string).split("\n").slice(0, -1);
const mode = (ed: Editor): string => js(ed, "(major-mode-get)") as string;
const editorState = (ed: Editor): string => js(ed, "(editor-mode)") as string;
const status = (ed: Editor): string => String(ed.getState().statusMessage ?? "");
const prompt = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "prompt")') as string;
const input = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "input")') as string;
const promptOpen = (ed: Editor): boolean => js(ed, "(minibuffer-active)") === true;
const buffer = (ed: Editor): string => js(ed, "(buffer-current)") as string;
const cursorLine = (ed: Editor): number => js(ed, "(cursor-line)") as number;
const cursorText = (ed: Editor): string => js(ed, "(buffer-line (cursor-line))") as string;
const buffers = (ed: Editor): string[] => js(ed, "(buffer-list)") as string[];

type Task = { file: string; line: number };
const rowsOf = (ed: Editor): [number, number, Task][] => js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, Task][];
/** The tasks the view names, read from the rows it built: (its file, the line of its heading), in the order of the view. A task that two blocks select stands twice. */
const namedByView = (ed: Editor): [string, number][] => rowsOf(ed).map(([, , task]) => [task.file.slice(folder.length + 1), task.line] as [string, number]);
/** Where the rows stand: (the line of their first row, `file:line` of their task). */
const placed = (ed: Editor): [number, string][] => rowsOf(ed).map(([first, , task]) => [first, `${task.file.slice(folder.length + 1)}:${task.line}`] as [number, string]);
const firstLines = (ed: Editor): number[] => rowsOf(ed).map(([first]) => first);
/** The faces of the buffer current: (the line, the first cell, the last cell, the face). */
const faces = (ed: Editor): [number, number, number, string][] =>
  (js(ed, "(buffer-faces)") as [number, number, number, number, string][]).map(([line, from, , to, face]) => [line, from, to ?? -1, String(face)]);
const facesOn = (ed: Editor, line: number): [number, number, string][] => faces(ed).filter(([at]) => at === line).map(([, from, to, face]) => [from, to, face]);

/** One editor of the process on a terminal of 80 x 30 cells, the markdown commands loaded, the datatable on the folder of the fixture. */
const editor = async (): Promise<Editor> => {
  const fixture = await createEditorFixture({ terminal: new MockTerminal() as TerminalIO });
  fixtures.push(fixture);
  executeTlisp(fixture.editor, '(require-module "editor/commands/markdown")');
  executeTlisp(fixture.editor, `(${M}/markdown-datatable-folders-set (list ${lit(folder)}))`);
  return fixture.editor;
};

/** Define a view as the init file defines it; the answer of the door (an error of the interpreter is thrown to the row). */
const define = (ed: Editor, name: string, title: string, blocks: Block[]): unknown =>
  js(ed, `(${M}/markdown-datatable-define-view ${lit(name)} ${lit(title)} '(${blocks.map(([header, filter]) => `(${lit(header)} ${lit(filter)})`).join(" ")}))`);
/** The views of the rows: gtd (three blocks), inbox (one block), both (a task in two blocks, and a block that selects nothing). */
const defineAll = (ed: Editor): void => {
  define(ed, "gtd", "GTD", GTD);
  define(ed, "inbox", "Inbox", INBOX);
  define(ed, "both", "Both", BOTH);
};

/** Open a view by a call in code: the default view with no name. */
const openCode = (ed: Editor, name?: string): void => {
  executeTlisp(ed, `(${M}/markdown-datatable${name === undefined ? "" : ` ${lit(name)}`})`);
};

/** Press each key of KEYS, by its name. */
const press = async (ed: Editor, ...keys: string[]): Promise<void> => {
  for (const key of keys) await ed.handleKey(key);
};
/** Types a text, one char by one. */
const type = async (ed: Editor, text: string): Promise<void> => {
  for (const char of text) await ed.handleKey(char);
};
/** Drive M-x by keys: the name of the command, Enter; then each answer typed and Enter. */
const mx = async (ed: Editor, command: string, answers: string[] = []): Promise<void> => {
  executeTlisp(ed, `(${MX})`);
  await type(ed, command);
  await press(ed, "Enter");
  for (const answer of answers) {
    await type(ed, answer);
    await press(ed, "Enter");
  }
};
/** Types TAGS in the prompt of the tags in the place of its words (every character taken off by Backspace), then Enter. */
const retag = async (ed: Editor, tags: string): Promise<void> => {
  const count = input(ed).length; // read once: the input grows shorter at every Backspace
  for (let i = 0; i < count; i++) await ed.handleKey("Backspace");
  await type(ed, tags);
  await press(ed, "Enter");
};
/** The line of the first row of the task (its file, the line of its heading) in the view as it is drawn now. */
const lineOfTask = (ed: Editor, file: string, line: number): number => rowsOf(ed).find(([, , task]) => task.file === join(folder, file) && task.line === line)![0];
/** The first lines of the rows of the task (its file, the line of its heading) in the view as it is drawn now: two when two blocks select it. */
const linesOfTask = (ed: Editor, file: string, line: number): number[] => rowsOf(ed).filter(([, , task]) => task.file === join(folder, file) && task.line === line).map(([first]) => first);
/** The buffers the windows show, from the first window to the last. */
const windowsShow = (ed: Editor): string[] => js(ed, "(mapcar (lambda (w) (nth 2 w)) (window-list))") as string[];
/** The names the candidates of the prompt of the view answer for an input, through the table by its name. */
const offered = (ed: Editor, text: string): unknown[] =>
  js(ed, `(mapcar (lambda (c) (hashmap-get c "value")) (editor/completion/completion-all-completions ${lit(text)} "markdown-datatable-view-table" nil))`) as unknown[];
/** In the buffer NAME by buffer-switch ALONE, the cursor on LINE: no key of the view passed since the switch, so the state of the module is still that of the view before. */
const bare = (ed: Editor, name: string, line: number): void => {
  executeTlisp(ed, `(buffer-switch ${lit(name)})`);
  executeTlisp(ed, `(cursor-move ${line} 0)`);
};
/** A key of the view in ANOTHER buffer of a view: the state follows the buffer (C-l is a key of the view that changes no row). */
const turnTo = (ed: Editor, name: string): Promise<void> => {
  executeTlisp(ed, `(buffer-switch ${lit(name)})`);
  return press(ed, "C-l");
};

/** The lines a view of the fixture draws, written from its blocks and the row table: the title line, a blank line, then each block that draws a row (its header with its count when HEADERS is true, its rows), a blank line between two blocks. */
const viewLines = (title: string, blocks: [string, RowKey[]][], headers: boolean): string[] => {
  const out = [`${title}: ${folder} (${DEFAULT_ORDER.length} tasks)`, ""];
  blocks.filter(([, keys]) => keys.length > 0).forEach(([header, keys], at) => {
    if (at > 0 && headers) out.push("");
    if (headers) out.push(`${header} (${keys.length})`);
    out.push(...keys.map((key) => ROW[key]));
  });
  return out;
};
/** The lines of the fixture as a file holds them, one by one. */
const fileLines = (name: string): string[] => readFileSync(join(folder, name), "utf-8").split("\n").slice(0, -1);
/** A row whose tags take six cells more than one tag (two tags, `:tmax:extra:`): the title is padded six cells less than in a row of ROW. */
const ROW_LONG_TAGS = "  NEXT      note.md:        Write the renderer spike" + " ".repeat(14) + ":tmax:extra:";
/** The row of a task typed in a row of the tests: `a new task`, with one tag. */
const ROW_NEW_TASK = "  NEXT      daily.md:       a new task" + " ".repeat(34) + ":tmax:";

beforeAll(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-datatable853-")));
});
beforeEach(() => {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder);
  writeFileSync(join(folder, "daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
  writeFileSync(join(folder, "note.md"), `${NOTE.join("\n")}\n`, "utf-8");
  mkdirSync(noTaskFolder());
  writeFileSync(join(noTaskFolder(), "plain.md"), "No heading with a state in this file.\n", "utf-8");
});
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.dispose();
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

// ── the definition (C-1) ───────────────────────────────────────────────────────────────────────────────────

describe("#853: markdown-datatable-define-view keeps a view by its name (C-1)", () => {
  test("a view is kept by its name with its title and its blocks; the names are tasks first, then the views in the order they were defined; a view defined again under its name takes the place of the first", async () => {
    const ed = await editor();
    expect(define(ed, "gtd", "GTD", GTD)).toBe(true);
    expect(define(ed, "inbox", "Inbox", INBOX)).toBe(true);
    expect(js(ed, `(${M}/markdown-datatable-view-names)`)).toEqual(["tasks", "gtd", "inbox"]);
    expect(js(ed, `(${M}/markdown-datatable-view-of "gtd")`)).toEqual({ name: "gtd", title: "GTD", blocks: GTD });
    expect(js(ed, `(${M}/markdown-datatable-view-of "nosuch")`)).toBe(null);
    // defined again: the second takes the place of the first, where the first stood
    expect(define(ed, "gtd", "Getting Things Done", INBOX)).toBe(true);
    expect(js(ed, `(${M}/markdown-datatable-view-names)`)).toEqual(["tasks", "gtd", "inbox"]);
    expect(js(ed, `(${M}/markdown-datatable-view-of "gtd")`)).toEqual({ name: "gtd", title: "Getting Things Done", blocks: INBOX });
  });

  test("the default view is a view of one block: tasks, no title, the block Tasks over every state tag in force; it follows the list, and with no state tag it has no block", async () => {
    const ed = await editor();
    expect(js(ed, `(${M}/markdown-datatable-view-of "tasks")`)).toEqual({ name: "tasks", title: null, blocks: [["Tasks", STATES.split(" ").join("|")]] });
    executeTlisp(ed, `(${M}/markdown-datatable-state-tags-set (list "doing" "in-progress"))`);
    expect(js(ed, `(${M}/markdown-datatable-view-of "tasks")`)).toEqual({ name: "tasks", title: null, blocks: [["Tasks", "doing|in-progress"]] });
    executeTlisp(ed, `(${M}/markdown-datatable-state-tags-set (list))`);
    expect(js(ed, `(${M}/markdown-datatable-view-of "tasks")`)).toEqual({ name: "tasks", title: null, blocks: [] });
  });

  test("refused, with the part named: a name of another shape, a title that is not a string of one line, no block, a block that is not two strings, a header of another shape, a match string the grammar refuses; the views that stood stay", async () => {
    const ed = await editor();
    defineAll(ed);
    const before = js(ed, `(${M}/markdown-datatable-view-names)`);
    const refused = (args: string, parts: string[], what: string): void => {
      let message = "";
      try { executeTlisp(ed, `(${M}/markdown-datatable-define-view ${args})`); } catch (error) { message = String((error as Error).message); }
      expect(message, what).toContain("markdown-datatable-define-view");
      for (const part of parts) expect(message, `${what}: ${part}`).toContain(part);
    };
    refused(`12 "GTD" '(("Next" "next"))`, ["the name 12"], "a name that is not a string");
    refused(`"gt d" "GTD" '(("Next" "next"))`, ['"gt d"'], "a name with a blank");
    refused(`"" "GTD" '(("Next" "next"))`, ["no name"], "a name that is empty");
    refused(`"gtd" 7 '(("Next" "next"))`, ["the title 7"], "a title that is not a string");
    refused(`"gtd" "Two\\nlines" '(("Next" "next"))`, ["the title"], "a title of two lines");
    refused(`"gtd" "  " '(("Next" "next"))`, ["the title"], "a title that is blank");
    refused(`"gtd" "GTD" (list)`, ["no block"], "no block");
    refused(`"gtd" "GTD" nil`, ["no block"], "no list of blocks");
    refused(`"gtd" "GTD" "next"`, ["no block"], "a string where the blocks stand");
    refused(`"gtd" "GTD" '("Next")`, ["block 1 of the list"], "a block that is a string");
    refused(`"gtd" "GTD" '(("Next" "next" "more"))`, ["block 1 of the list"], "a block of three strings");
    refused(`"gtd" "GTD" '(("Next" 7))`, ["block 1 of the list"], "a block whose match string is not a string");
    refused(`"gtd" "GTD" '(("  " "next"))`, ["block 1 of the list"], "a header that is blank");
    refused(`"gtd" "GTD" '(("Two\\nlines" "next"))`, ["block 1 of the list", "header that is not one line"], "a header of two lines");
    refused(`"gtd" "GTD" '((7 "next"))`, ["block 1 of the list", "header that is not a string"], "a header that is not a string");
    refused(`"gtd" "GTD" '(("Next" "todo") ("Waiting" "|"))`, ["block 2 of the list", '"Waiting"', 'the mark "|" at 0'], "a match string the grammar refuses: the header named, and why");
    expect(js(ed, `(${M}/markdown-datatable-view-names)`)).toEqual(before);
    expect(js(ed, `(${M}/markdown-datatable-view-of "gtd")`)).toEqual({ name: "gtd", title: "GTD", blocks: GTD });
  });
});

// ── M-x asks the view (C-2) ──────────────────────────────────────────────────────────────────────────────

describe("#853: M-x markdown-datatable asks the view, with completion (C-2)", () => {
  test("after Enter on the command the prompt View: opens with the list of the views under the input from the start, tasks first; no row is under the cursor; the buffer behind is unchanged", async () => {
    const ed = await editor();
    defineAll(ed);
    await mx(ed, "markdown-datatable");
    expect(promptOpen(ed)).toBe(true);
    expect(editorState(ed)).toBe("mx");
    expect(prompt(ed)).toBe("View: ");
    expect(input(ed)).toBe("");
    expect(buffer(ed)).toBe("*scratch*");
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "table")')).toBe("markdown-datatable-view-table");
    expect(offered(ed, "")).toEqual(["tasks", "gtd", "inbox", "both"]);
    // no row is under the cursor: the list stands under an empty input, and the cursor is on no row (-1); the arrow down takes the first
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "selection")')).toBe(-1);
    expect(offered(ed, "gt")).toEqual(["gtd"]); // a name typed narrows the list, by the styles of the editor
    expect(offered(ed, "in")).toEqual(["inbox"]);
    expect(offered(ed, "zz")).toEqual([]);
    const metadata = (text: string): Record<string, unknown> => js(ed, `(${M}/markdown-datatable-view-table ${lit(text)} "metadata")`) as Record<string, unknown>;
    expect(metadata("")).toEqual({ category: "markdown-datatable-view", "list-from-start": true, "whole-list": true });
    expect(metadata("gt")?.["whole-list"]).toBe(false);
    await press(ed, "Down");
    expect(input(ed)).toBe("");
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "selection")')).toBe(0);
    expect(js(ed, '(hashmap-get (nth 0 (hashmap-get (minibuffer-state-get) "matches")) "value")')).toBe("tasks");
  });

  test("Enter on the empty prompt opens the default view in *Datatable*: M-x markdown-datatable alone opens the default view", async () => {
    const ed = await editor();
    defineAll(ed);
    await mx(ed, "markdown-datatable", [""]);
    expect(promptOpen(ed)).toBe(false);
    expect(buffer(ed)).toBe(VIEW);
    expect(namedByView(ed)).toEqual(pairs(DEFAULT_ORDER));
    expect(buffers(ed)).not.toContain(GTD_VIEW);
  });

  test("a name typed narrows the list and Enter opens the view under the cursor in its buffer; Tab puts that name into the input and the prompt stays open", async () => {
    const ed = await editor();
    defineAll(ed);
    await mx(ed, "markdown-datatable", ["gt"]);
    expect(promptOpen(ed)).toBe(false);
    expect(buffer(ed)).toBe(GTD_VIEW);
    expect(shown(ed)).toEqual(viewLines("GTD", GTD_BLOCKS, true));
    await press(ed, "q");
    await mx(ed, "markdown-datatable");
    await type(ed, "in");
    expect(prompt(ed)).toBe("View: ");
    expect(input(ed)).toBe("in");
    await press(ed, "Tab");
    expect(input(ed)).toBe("inbox");
    expect(promptOpen(ed)).toBe(true); // the prompt stays open: nothing is opened before Enter
    expect(buffers(ed)).not.toContain(INBOX_VIEW);
    await press(ed, "Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(buffer(ed)).toBe(INBOX_VIEW);
    expect(shown(ed)).toEqual(viewLines("Inbox", [["Tasks", KEPT.todo!]], false));
  });

  test("C-g and Escape on the prompt open nothing; a call in code opens the default view and asks nothing, and with a name opens that view", async () => {
    const ed = await editor();
    defineAll(ed);
    await mx(ed, "markdown-datatable");
    await press(ed, "C-g");
    expect(promptOpen(ed)).toBe(false);
    expect(buffer(ed)).toBe("*scratch*");
    expect(buffers(ed)).not.toContain(VIEW);
    await mx(ed, "markdown-datatable");
    await press(ed, "Escape");
    expect(promptOpen(ed)).toBe(false);
    expect(buffer(ed)).toBe("*scratch*");
    expect(buffers(ed)).not.toContain(VIEW);
    openCode(ed);
    expect(promptOpen(ed)).toBe(false);
    expect(buffer(ed)).toBe(VIEW);
    await press(ed, "q");
    openCode(ed, "gtd");
    expect(promptOpen(ed)).toBe(false);
    expect(buffer(ed)).toBe(GTD_VIEW);
  });
});

// ── the code t of the interactive spec (C-3) ─────────────────────────────────────────────────────────────

describe("#853: the code t of the interactive spec asks a completion table the command names (C-3)", () => {
  test("the parse reads t<table>:<prompt>: alone, after a string code, before a number; the four codes before are unchanged", async () => {
    const ed = await editor();
    const parse = (spec: string): unknown => js(ed, `(${SPEC} "the-command" ${lit(spec)})`);
    expect(parse("tmarkdown-datatable-view-table:View: ")).toEqual([["t", "View: ", "markdown-datatable-view-table"]]);
    expect(parse("sName: \ntmarkdown-datatable-view-table:View: ")).toEqual([["s", "Name: "], ["t", "View: ", "markdown-datatable-view-table"]]);
    // the prompt of a code t holds colons of its own: the table stands before the FIRST
    expect(parse("tmarkdown-datatable-view-table:File: a name: \nnCount: ")).toEqual([["t", "File: a name: ", "markdown-datatable-view-table"], ["n", "Count: "]]);
    expect(parse("sName: ")).toEqual([["s", "Name: "]]);
    expect(parse("bBuffer: ")).toEqual([["b", "Buffer: "]]);
    expect(parse("fFile: \nnCount: ")).toEqual([["f", "File: "], ["n", "Count: "]]);
  });

  test("a command with the code t is asked its table's list under the input from the start, with no require-match, and is given the answer as a string; an empty answer is the empty string", async () => {
    const ed = await editor();
    defineAll(ed);
    executeTlisp(ed, "(defvar mx-853-got nil)");
    executeTlisp(ed, '(defun mx-853-view (name) "A command of the rows: its spec asks a view." (interactive "tmarkdown-datatable-view-table:View: ") (setq mx-853-got name))');
    await mx(ed, "mx-853-view", ["gtd"]);
    expect(js(ed, "mx-853-got")).toBe("gtd");
    expect(promptOpen(ed)).toBe(false);
    await mx(ed, "mx-853-view", [""]);
    expect(js(ed, "mx-853-got")).toBe("");
    // the prompt is the table's: its list from the start, and a name that is no view is taken as typed
    await mx(ed, "mx-853-view");
    expect(prompt(ed)).toBe("View: ");
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "require-match")')).not.toBe(true); // no require-match: nil
    expect(offered(ed, "")).toEqual(["tasks", "gtd", "inbox", "both"]);
    await type(ed, "nosuch");
    await press(ed, "Enter");
    expect(js(ed, "mx-853-got")).toBe("nosuch");
  });

  test("a spec whose code t names no table is the error at the call: the message names the command and the table; no prompt opens; the command does not run; a code t with no colon is the same error", async () => {
    const ed = await editor();
    executeTlisp(ed, "(defvar mx-853-got nil)");
    // both commands are defined BEFORE the first M-x: the list of the commands of M-x is made once, at its first call
    executeTlisp(ed, '(defun mx-853-none (name) "A command of the rows." (interactive "tmx-853-no-such-table:View: ") (setq mx-853-got name))');
    executeTlisp(ed, '(defun mx-853-colon (name) "A command of the rows." (interactive "tno-colon-here") (setq mx-853-got name))');
    // a table NO MODULE exports, though a function is bound under the name: a builtin, and a table defined at the top level
    executeTlisp(ed, '(defun mx-853-builtin (name) "A command of the rows." (interactive "tcar:View: ") (setq mx-853-got name))');
    executeTlisp(ed, '(defun mx-853-own-table (input action) "A table of the rows: exported by no module." (list))');
    executeTlisp(ed, '(defun mx-853-own (name) "A command of the rows." (interactive "tmx-853-own-table:View: ") (setq mx-853-got name))');
    // a text that is no name of a function: a number, which fboundp refuses by an error of its own
    executeTlisp(ed, '(defun mx-853-number (name) "A command of the rows." (interactive "t123:View: ") (setq mx-853-got name))');
    // a text the READER refuses (a form not whole, a string not closed): its error is not thrown in the place of the refusal
    executeTlisp(ed, '(defun mx-853-form (name) "A command of the rows." (interactive "t(:View: ") (setq mx-853-got name))');
    executeTlisp(ed, `(defun mx-853-string (name) "A command of the rows." (interactive ${lit('t":View: ')}) (setq mx-853-got name))`); // its literal is made by lit: a quote inside a string of T-Lisp is escaped
    for (const [command, table] of [["mx-853-builtin", "car"], ["mx-853-own", "mx-853-own-table"], ["mx-853-number", "123"], ["mx-853-form", "("], ["mx-853-string", "\""]]) {
      await mx(ed, command!);
      expect(js(ed, "mx-853-got")).toBe(null);
      expect(status(ed), command).toContain(command!);
      expect(status(ed), command).toContain(`"${table}"`); // the table named, in quotes
      expect(promptOpen(ed), command).toBe(false);
      expect(editorState(ed), command).toBe("normal");
    }
    await mx(ed, "mx-853-none");
    expect(js(ed, "mx-853-got")).toBe(null);
    expect(status(ed)).toContain("mx-853-none");
    expect(status(ed)).toContain("mx-853-no-such-table");
    expect(promptOpen(ed)).toBe(false);
    expect(editorState(ed)).toBe("normal");
    await mx(ed, "mx-853-colon");
    expect(js(ed, "mx-853-got")).toBe(null);
    expect(status(ed)).toContain("mx-853-colon");
    expect(promptOpen(ed)).toBe(false);
  });
});

// ── a saved view opens in its own buffer (C-4) ───────────────────────────────────────────────────────────

describe("#853: a saved view opens in its own buffer (C-4)", () => {
  test("*Datatable: gtd*: the buffer before is kept, the mode is datatable, the keymap of the view is the keymap of this buffer, it is read-only; q closes this buffer alone and shows the buffer before", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "gtd");
    expect(buffer(ed)).toBe(GTD_VIEW);
    expect(mode(ed)).toBe("datatable");
    expect(js(ed, "(buffer-read-only-p)")).toBe(true);
    expect(js(ed, "(minor-mode-list-active)")).not.toContain("line-numbers"); // no numbers of lines in a view
    // the keymap of this buffer is the keymap of the view: its twenty-four keys are bound in it, each to its command
    const bound = (name: string): string[] => js(ed, `(mapcar (lambda (entry) (nth 1 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap ${lit(name)})))`) as string[];
    // the take-over binds every other key to the command that says it is no key: the keys of the view are the rest
    expect(bound(GTD_VIEW).filter((command) => String(command).includes(M) && !String(command).includes("not-a-key")).length).toBe(24);
    expect(bound(GTD_VIEW).some((command) => String(command).includes("markdown-datatable-jump"))).toBe(true);
    expect(cursorLine(ed)).toBe(3);
    await press(ed, "j");
    expect(cursorLine(ed)).toBe(4); // the keymap of the view takes over this buffer
    await press(ed, "q");
    expect(buffers(ed)).not.toContain(GTD_VIEW);
    expect(buffer(ed)).toBe("*scratch*");
    expect(js(ed, `(${M}/markdown-datatable-rows)`)).toEqual([]);
  });

  test("the lines of the view: the title line names the title of the view; each block in the order of its definition, its rows in the order of the view; the cursor on the first row", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "gtd");
    expect(shown(ed)).toEqual(viewLines("GTD", GTD_BLOCKS, true));
    expect(placed(ed)).toEqual([[3, "daily.md:0"], [4, "note.md:2"], [7, "daily.md:1"], [8, "note.md:0"], [11, "daily.md:2"]]);
    expect(cursorLine(ed)).toBe(3);
  });

  test("the first lines of a saved view are those of the default view: the line of the filter, the line of the marks, the title, the line of what is not saved, a blank line", async () => {
    const ed = await editor();
    defineAll(ed);
    // a file of the set is open in the editor with changes not saved
    executeTlisp(ed, `(find-file-open ${lit(join(folder, "note.md"))})`);
    executeTlisp(ed, "(buffer-insert \"typed and not saved\\n\")");
    executeTlisp(ed, '(buffer-switch "*scratch*")');
    openCode(ed, "gtd");
    await press(ed, "x"); // the first row is marked: the first line of the view says how many
    await press(ed, "/");
    await type(ed, "todo");
    await press(ed, "Enter");
    expect(shown(ed).slice(0, 5)).toEqual([
      "Marked: 1 row",
      `Filter: todo (2 of 5 tasks)`,
      `GTD: ${folder} (7 tasks)`,
      `Not saved, so not in the datatable (the view reads the disk): ${join(folder, "note.md")}`, // the buffer is named as the file was opened
      "",
    ]);
    expect(shown(ed).slice(5)).toEqual(["To Refile (2)", "* TODO      daily.md:       fix the parser crash                        :tmax:", ROW["note.md:2"]]);
  });

  test("the buffer of a view: *Datatable* for the default view, *Datatable: <name>* for a view named otherwise", async () => {
    const ed = await editor();
    expect(js(ed, `(${M}/markdown-datatable-buffer-name-of "tasks")`)).toBe(VIEW);
    expect(js(ed, `(${M}/markdown-datatable-buffer-name-of "gtd")`)).toBe(GTD_VIEW);
    define(ed, "inbox", "Inbox", INBOX);
    openCode(ed, "inbox");
    expect(buffer(ed)).toBe(INBOX_VIEW);
    expect(mode(ed)).toBe("datatable");
  });
});

// ── the header and the count, a block that selects nothing (C-5, C-6) ───────────────────────────────────

describe("#853: the header of a block with its count; a block that selects nothing is not drawn (C-5, C-6)", () => {
  test("a view of two or more blocks: every block that draws a row has one line over its rows, its header and the count of its rows, in the face help-heading; one blank line parts two blocks and none stands under a header", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "gtd");
    expect(shown(ed)).toEqual(viewLines("GTD", GTD_BLOCKS, true));
    expect(shown(ed)[1]).toBe("");
    expect(shown(ed)[5]).toBe("");
    expect(shown(ed)[9]).toBe("");
    expect(shown(ed)[3]).toBe(ROW["daily.md:0"]);
    expect(facesOn(ed, 2)).toEqual([[0, "To Refile (2)".length, "help-heading"]]);
    expect(facesOn(ed, 6)).toEqual([[0, "Next (2)".length, "help-heading"]]);
    expect(facesOn(ed, 10)).toEqual([[0, "Done (1)".length, "help-heading"]]);
    for (const blank of [1, 5, 9]) expect(facesOn(ed, blank), `the blank line ${blank}`).toEqual([]);
    // the rows keep the faces of their bands alone
    expect(faces(ed).filter(([, , , face]) => face === "help-heading").map(([line]) => line)).toEqual([2, 6, 10]);
    expect(faces(ed).length).toBe(3 + 2 * 5);
    // every face of a row begins in a band, never in a title: the rows are the rows of the line format
    expect(faces(ed).filter(([line]) => ![2, 6, 10].includes(line)).every(([, from]) => from < TITLE_COLUMN)).toBe(true);
  });

  test("a view with ONE block draws no header and no blank line: its rows stand under the first lines as the default view draws them, and the title line names its title", async () => {
    const ed = await editor();
    define(ed, "inbox", "Inbox", INBOX);
    openCode(ed, "inbox");
    expect(shown(ed)).toEqual(viewLines("Inbox", [["Tasks", KEPT.todo!]], false));
    expect(shown(ed)[2]).toBe(ROW["daily.md:0"]);
    expect(placed(ed)).toEqual([[2, "daily.md:0"], [3, "note.md:2"]]);
    expect(faces(ed).some(([, , , face]) => face === "help-heading")).toBe(false);
    expect(faces(ed).length).toBe(2 * 2);
  });

  test("the header rule counts the blocks DEFINED: a view of three blocks where two select nothing draws the third WITH its header, and no blank line of the others", async () => {
    const ed = await editor();
    define(ed, "one", "One of three", ONE_OF_THREE);
    openCode(ed, "one");
    expect(shown(ed)).toEqual(["One of three: " + folder + " (7 tasks)", "", "Next (2)", ROW["daily.md:1"], ROW["note.md:0"]]);
    expect(shown(ed).some((line) => line.includes("Waiting") || line.includes("Never"))).toBe(false);
  });

  test("a block that selects nothing is not drawn: no header, no blank line stands for it", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    expect(shown(ed)).toEqual(viewLines("Both", [["Todo", KEPT.todo!], ["Tmax", KEPT.tmax!]], true));
    expect(shown(ed).some((line) => line.includes("Waiting"))).toBe(false);
    expect(namedByView(ed)).toEqual([...pairs(["daily.md:0", "note.md:2"]), ...pairs(["daily.md:0", "note.md:0", "daily.md:2"])]);
  });

  test("no block draws a row: with no filter the view says that none of its blocks selects a task; with a filter that empties every block it says that no task matches the filter; a scan with no task keeps the line of pieces 1 and 2", async () => {
    const ed = await editor();
    define(ed, "waiting", "Waiting", [["Waiting", "waiting"]]);
    defineAll(ed);
    openCode(ed, "waiting");
    expect(shown(ed)).toEqual([`Waiting: ${folder} (7 tasks)`, "", "No task in this view: none of its blocks selects a task."]);
    await press(ed, "q");
    openCode(ed, "gtd");
    await press(ed, "/");
    await type(ed, "doing");
    await press(ed, "Enter");
    expect(shown(ed)).toEqual([`Filter: doing (0 of 5 tasks)`, `GTD: ${folder} (7 tasks)`, "", "No task matches the filter."]);
    await press(ed, "q");
    executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(noTaskFolder())}))`);
    openCode(ed, "gtd");
    expect(shown(ed)).toEqual([`GTD: ${noTaskFolder()} (0 tasks)`, "", `No task: no heading of these files carries a state tag (${STATES}).`]);
  });

  test("a filter on a view none of whose blocks selects a task keeps the line of the view: the first line counts the rows of the view (none), and the view says that none of its blocks selects a task", async () => {
    const ed = await editor();
    define(ed, "waiting", "Waiting", [["Waiting", "waiting"]]);
    openCode(ed, "waiting");
    await press(ed, "/");
    await type(ed, "doing");
    await press(ed, "Enter");
    expect(shown(ed)).toEqual([`Filter: doing (0 of 0 tasks)`, `Waiting: ${folder} (7 tasks)`, "", "No task in this view: none of its blocks selects a task."]);
    expect(cursorLine(ed)).toBe(0);
  });
});

// ── the default view is the view tasks (C-7) ─────────────────────────────────────────────────────────────

describe("#853: the default view is the view tasks of one block, drawn as before (C-7)", () => {
  test("THE GUARD: the default view draws the lines main drew on this fixture, with its cursor on the first row; under a filter its first line and its rows are those of pieces 1 and 2", async () => {
    const ed = await editor();
    defineAll(ed); // a view defined changes nothing in the default view
    openCode(ed);
    expect(buffer(ed)).toBe(VIEW);
    expect(shown(ed)).toEqual(viewLines("Datatable", [["Tasks", DEFAULT_ORDER]], false));
    expect(placed(ed)).toEqual(DEFAULT_ORDER.map((key, at) => [at + 2, key] as [number, string]));
    expect(cursorLine(ed)).toBe(2);
    expect(faces(ed).length).toBe(2 * DEFAULT_ORDER.length);
    await press(ed, "/");
    await type(ed, "todo");
    await press(ed, "Enter");
    expect(shown(ed)).toEqual([`Filter: todo (2 of 7 tasks)`, `Datatable: ${folder} (7 tasks)`, "", ROW["daily.md:0"], ROW["note.md:2"]]);
    expect(cursorLine(ed)).toBe(3);
    await press(ed, "\\");
    expect(shown(ed)).toEqual(viewLines("Datatable", [["Tasks", DEFAULT_ORDER]], false));
    expect(cursorLine(ed)).toBe(2);
    // and it follows the list of the state tags, as before: under other states its rows are theirs
    await press(ed, "q");
    executeTlisp(ed, `(${M}/markdown-datatable-state-tags-set (list "doing" "todo"))`);
    openCode(ed);
    expect(namedByView(ed)).toEqual(pairs(["daily.md:3", "daily.md:0", "note.md:2"]));
    expect(shown(ed).slice(0, 3)).toEqual([`Datatable: ${folder} (3 tasks)`, "", ROW["daily.md:3"]]);
    // and while the view stays open: the list changes, g builds again, the rows are theirs
    executeTlisp(ed, `(${M}/markdown-datatable-state-tags-set (list "next"))`);
    await press(ed, "g");
    expect(namedByView(ed)).toEqual(pairs(["daily.md:1", "note.md:0"]));
    expect(shown(ed)[0]).toBe(`Datatable: ${folder} (2 tasks)`);
    await press(ed, "q");
    executeTlisp(ed, `(${M}/markdown-datatable-state-tags-set (list "todo" "next" "doing" "completed" "cancelled"))`);
  });

  test("under no state tag at all the default view says that no heading carries a state tag", async () => {
    const ed = await editor();
    executeTlisp(ed, `(${M}/markdown-datatable-state-tags-set (list))`);
    openCode(ed, "tasks");
    executeTlisp(ed, `(${M}/markdown-datatable-state-tags-set (list))`);
    openCode(ed);
    expect(shown(ed)).toEqual([`Datatable: ${folder} (0 tasks)`, "", "No task: no heading of these files carries a state tag ()."]);
  });

  test("a view named tasks that the init file defines takes the place of the default view, in the buffer *Datatable*; M-x on the empty prompt opens it", async () => {
    const ed = await editor();
    define(ed, "tasks", "Mine", [["Doing", "doing"], ["Todo", "todo"]]);
    expect(js(ed, `(${M}/markdown-datatable-view-names)`)).toEqual(["tasks"]);
    await mx(ed, "markdown-datatable", [""]);
    expect(buffer(ed)).toBe(VIEW);
    expect(shown(ed)).toEqual(viewLines("Mine", [["Doing", KEPT.doing!], ["Todo", KEPT.todo!]], true));
  });
});

// ── a task in two blocks; the keys in every block (C-8, C-10) ────────────────────────────────────────────

describe("#853: a task in two blocks is two rows, and the keys act on the row under the cursor in every block (C-8, C-10)", () => {
  test("a task that two blocks select is drawn in both: its two rows are two rows to the keys, and Enter on the second opens its file on its heading", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    expect(placed(ed)).toEqual([[3, "daily.md:0"], [4, "note.md:2"], [7, "daily.md:0"], [8, "note.md:0"], [9, "daily.md:2"]]);
    await press(ed, "j", "j"); // over the blank line and the header: the second block
    expect(cursorLine(ed)).toBe(7);
    expect(cursorText(ed)).toBe(ROW["daily.md:0"]);
    await press(ed, "Enter");
    expect(buffer(ed)).toBe(join(folder, "daily.md"));
    expect(cursorText(ed)).toBe(DAILY[0]!);
  });

  test("j and k move from row to row and skip the headers: the cursor never rests on a header or on a blank line; Home, End, G, C-d and C-u land on a row", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    const rows = [3, 4, 7, 8, 9];
    await press(ed, "k");
    expect(cursorLine(ed)).toBe(3); // before the first row, the cursor stays
    for (const line of [4, 7, 8, 9]) {
      await press(ed, "j");
      expect(cursorLine(ed)).toBe(line);
    }
    await press(ed, "j");
    expect(cursorLine(ed)).toBe(9); // after the last row, the cursor stays
    for (const line of [8, 7, 4, 3]) {
      await press(ed, "k");
      expect(cursorLine(ed)).toBe(line);
    }
    await press(ed, "k");
    expect(cursorLine(ed)).toBe(3);
    await press(ed, "End");
    expect(cursorLine(ed)).toBe(9);
    await press(ed, "Home");
    expect(cursorLine(ed)).toBe(3);
    await press(ed, "G");
    expect(cursorLine(ed)).toBe(9);
    await press(ed, "C-u");
    expect(rows).toContain(cursorLine(ed));
    await press(ed, "C-d");
    expect(rows).toContain(cursorLine(ed));
    expect(firstLines(ed)).toEqual(rows);
  });

  test("Tab and Space on a row of the second block show the file of ITS task in the other window: Tab goes there and the view keeps its rows; Space keeps the cursor on its row", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "j", "j", "j"); // note.md:0 in the second block
    expect(cursorLine(ed)).toBe(8);
    expect(js(ed, "(window-count)")).toBe(1);
    // the space bar: the file of ITS task in the other window, and the cursor on that task in the view
    await press(ed, " ");
    expect(buffer(ed)).toBe(BOTH_VIEW);
    expect(js(ed, "(window-current)")).toBe(0);
    expect(windowsShow(ed)).toEqual([BOTH_VIEW, join(folder, "note.md")]);
    expect(cursorLine(ed)).toBe(lineOfTask(ed, "note.md", 0)); // as the view is drawn now, in the narrower window
    executeTlisp(ed, "(window-next)");
    expect(buffer(ed)).toBe(join(folder, "note.md"));
    expect(cursorText(ed)).toBe(NOTE[0]!);
    executeTlisp(ed, "(window-prev)");
    expect(buffer(ed)).toBe(BOTH_VIEW);
    // Tab: the same file in the other window, and the cursor of the editor goes there; the view keeps its rows
    await press(ed, "j", "k"); // the first line of the same row
    expect(cursorLine(ed)).toBe(lineOfTask(ed, "note.md", 0));
    await press(ed, "Tab");
    expect(buffer(ed)).toBe(join(folder, "note.md"));
    expect(cursorText(ed)).toBe(NOTE[0]!);
    expect(namedByView(ed)).toEqual([...pairs(["daily.md:0", "note.md:2"]), ...pairs(["daily.md:0", "note.md:0", "daily.md:2"])]);
  });

  test("on the header of a block or on the blank line between two blocks (where the cursor is put by code), j goes to the first row after and k to the last row before; over the rows, j goes to the first row", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both"); // line 2 and 6 are headers, 1 and 5 blank lines, 3 and 4 the rows of the first block, 7 to 9 those of the second
    for (const line of [6, 5]) {
      executeTlisp(ed, `(cursor-move ${line} 0)`);
      await press(ed, "j");
      expect(cursorLine(ed), `j from line ${line}`).toBe(7);
      executeTlisp(ed, `(cursor-move ${line} 0)`);
      await press(ed, "k");
      expect(cursorLine(ed), `k from line ${line}`).toBe(4);
    }
    executeTlisp(ed, "(cursor-move 1 0)"); // over the rows
    await press(ed, "j");
    expect(cursorLine(ed)).toBe(3);
    executeTlisp(ed, "(cursor-move 1 0)");
    await press(ed, "k");
    expect(cursorLine(ed)).toBe(1); // before the first row, the cursor stays
  });

  test("x in the second block marks the task under the cursor: its star stands on each of its rows, the first line says how many, and the cursor stays in its block; X unmarks it", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "j", "j", "x");
    expect(status(ed)).toBe("Marked: 1 row");
    expect(shown(ed)[0]).toBe("Marked: 1 row");
    expect(shown(ed)[4]).toBe("* TODO      daily.md:       fix the parser crash                        :tmax:"); // the blank line stood there: every line went one down
    expect(shown(ed)[8]).toBe("* TODO      daily.md:       fix the parser crash                        :tmax:");
    expect(shown(ed)[9]).toBe(ROW["note.md:0"]);
    expect(cursorLine(ed)).toBe(8);
    await press(ed, "X");
    expect(status(ed)).toBe("Unmarked: 0 rows marked");
    expect(shown(ed).some((line) => line.startsWith("*"))).toBe(false);
    expect(cursorLine(ed)).toBe(7);
  });

  test("t in the second block asks the tags of the task under the cursor, and Enter writes them to ITS heading; the row shows them and the cursor stays in its block", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "j", "j", "j"); // note.md:0 in the second block
    expect(cursorLine(ed)).toBe(8);
    await press(ed, "t");
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toBe("Tags (1 file not open in the editor: no undo): "); // the file of the task is open in no buffer
    expect(input(ed)).toBe("next tmax");
    await type(ed, " extra");
    await press(ed, "Enter");
    expect(status(ed)).toContain("Tags written to 1 heading");
    expect(fileLines("note.md")[0]).toBe("## Write the renderer spike #next #tmax #extra");
    expect(fileLines("daily.md")).toEqual(DAILY); // the task of the first block at the same column is not touched
    expect(shown(ed)[8]).toBe(ROW_LONG_TAGS);
    expect(cursorLine(ed)).toBe(8);
  });

  test("R in the second block moves the task under the cursor, with its tags: its rows are read again and the cursor is on a row of the task moved", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "End"); // daily.md:2 in the second block
    expect(cursorLine(ed)).toBe(9);
    await press(ed, "R");
    expect(prompt(ed)).toBe("Refile (1 file not open in the editor: no undo): ");
    await type(ed, "note.md");
    await press(ed, "Enter");
    expect(status(ed)).toContain("Refiled: 1 heading to note.md");
    expect(fileLines("daily.md")).toEqual(DAILY.slice(0, 2).concat(DAILY[3]!));
    expect(fileLines("note.md")).toEqual([...NOTE, "", DAILY[2]!]); // a blank line parts the block from the line before it
    expect(namedByView(ed)).toEqual(pairs(["daily.md:0", "note.md:2", "daily.md:0", "note.md:0", "note.md:4"]));
    expect(placed(ed)).toEqual([[3, "daily.md:0"], [4, "note.md:2"], [7, "daily.md:0"], [8, "note.md:0"], [9, "note.md:4"]]);
    expect(cursorLine(ed)).toBe(9);
  });

  test("after t the cursor finds its task again by the three ways back of the rule: its one row when it left a block; the row at the same place in the list when it left the view; else the first row", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "j", "j"); // daily.md:0 in the SECOND block: its second row
    expect(cursorLine(ed)).toBe(7);
    // the task takes a state that the first block does not keep: it is drawn once now, and the cursor is on its one row
    await press(ed, "t");
    await retag(ed, "next tmax");
    expect(status(ed)).toContain("Tags written to 1 heading");
    expect(fileLines("daily.md")[0]).toBe("## fix the parser crash #next #tmax");
    expect(placed(ed)).toEqual([[3, "note.md:2"], [6, "daily.md:0"], [7, "note.md:0"], [8, "daily.md:2"]]);
    expect(cursorLine(ed)).toBe(6);
    // the task leaves the view (no block keeps next with errand): the cursor is on the row that stands at the same place in the list
    await press(ed, "t");
    await retag(ed, "next errand");
    expect(status(ed)).toContain("Tags written to 1 heading");
    expect(fileLines("daily.md")[0]).toBe("## fix the parser crash #next #errand");
    expect(placed(ed)).toEqual([[3, "note.md:2"], [6, "note.md:0"], [7, "daily.md:2"]]);
    expect(cursorLine(ed)).toBe(6); // the second row of the list, where its row stood
    // the task of the LAST row leaves the view: no row stands at its place; the cursor is on the first row
    await press(ed, "End");
    expect(cursorLine(ed)).toBe(7);
    await press(ed, "t");
    await retag(ed, "next errand");
    expect(status(ed)).toContain("Tags written to 1 heading");
    expect(fileLines("daily.md")).toEqual(["## fix the parser crash #next #errand", DAILY[1]!, "## write the RFC #next #errand", DAILY[3]!]);
    expect(fileLines("note.md")).toEqual(NOTE); // the task of the row before it is not touched
    expect(placed(ed)).toEqual([[3, "note.md:2"], [6, "note.md:0"]]);
    expect(cursorLine(ed)).toBe(3);
  });

  test("a task that two blocks select, the cursor on its SECOND row: after the filter, after g under the filter and after R the cursor is on a row of the second block", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "j", "j"); // daily.md:0 in the second block
    expect(cursorLine(ed)).toBe(7);
    // the filter keeps the task in both blocks
    await press(ed, "/");
    await type(ed, "tmax");
    await press(ed, "Enter");
    expect(shown(ed)).toEqual([`Filter: tmax (4 of 5 tasks)`, `Both: ${folder} (7 tasks)`, "", "Todo (1)", ROW["daily.md:0"], "", "Tmax (3)", ROW["daily.md:0"], ROW["note.md:0"], ROW["daily.md:2"]]);
    expect(linesOfTask(ed, "daily.md", 0)).toEqual([4, 7]);
    expect(cursorLine(ed)).toBe(7); // its second row
    // g reads the files again and the filter stands: the cursor is on its second row still
    writeFileSync(join(folder, "note.md"), `${[NOTE[0], "## a new task #next #tmax", ...NOTE.slice(1)].join("\n")}\n`, "utf-8");
    await press(ed, "g");
    expect(shown(ed).slice(0, 4)).toEqual([`Filter: tmax (5 of 6 tasks)`, `Both: ${folder} (8 tasks)`, "", "Todo (1)"]);
    expect(linesOfTask(ed, "daily.md", 0)).toEqual([4, 7]);
    expect(cursorLine(ed)).toBe(7);
    await press(ed, "q");
    // R moves the task to another file: it is drawn in both blocks still, and the cursor is on its row of the SECOND block
    openCode(ed, "both");
    await press(ed, "j", "j");
    expect(cursorLine(ed)).toBe(7);
    await press(ed, "R");
    await type(ed, "note.md");
    await press(ed, "Enter");
    expect(status(ed)).toContain("Refiled: 1 heading to note.md");
    expect(fileLines("daily.md")).toEqual(DAILY.slice(1));
    expect(fileLines("note.md")).toEqual([NOTE[0]!, "## a new task #next #tmax", ...NOTE.slice(1), "", DAILY[0]!]); // the task g found is there still
    // the task moved is drawn in both blocks (its tags are todo and tmax): its rows are the second of Todo and the first of Tmax
    expect(placed(ed)).toEqual([[3, "note.md:3"], [4, "note.md:5"], [7, "note.md:5"], [8, "note.md:0"], [9, "note.md:1"], [10, "daily.md:1"]]);
    expect(cursorLine(ed)).toBe(7);
  });

  test("after g the cursor stays on its task in its block", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "j", "j"); // daily.md:0 in the second block
    expect(cursorLine(ed)).toBe(7);
    // a task is added to a file of the first block: every line under it goes one down
    writeFileSync(join(folder, "note.md"), `${[NOTE[0], "## a new task #todo", ...NOTE.slice(1)].join("\n")}\n`, "utf-8");
    await press(ed, "g");
    expect(firstLines(ed)).toEqual([3, 4, 5, 8, 9, 10]);
    expect(placed(ed).map(([, key]) => key)).toEqual(["daily.md:0", "note.md:1", "note.md:3", "daily.md:0", "note.md:0", "daily.md:2"]);
    expect(cursorLine(ed)).toBe(8); // the same task, in the second block: its row went one line down with those above it
  });
});

// ── the filter inside the blocks (C-9) ───────────────────────────────────────────────────────────────────

describe("#853: the filter applies inside every block (C-9)", () => {
  test("the filter keeps the header of each block that keeps a row, with its filtered count; a block left with no row is not drawn; the first line counts the rows of the view", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "j", "j", "j"); // note.md:0 in the second block
    await press(ed, "/");
    await type(ed, "next");
    await press(ed, "Enter");
    expect(shown(ed)).toEqual([`Filter: next (1 of 5 tasks)`, `Both: ${folder} (7 tasks)`, "", "Tmax (1)", ROW["note.md:0"]]);
    expect(namedByView(ed)).toEqual(pairs(["note.md:0"]));
    expect(cursorLine(ed)).toBe(4); // the same task, under the filter
    await press(ed, "\\");
    expect(shown(ed)).toEqual(viewLines("Both", [["Todo", KEPT.todo!], ["Tmax", KEPT.tmax!]], true));
    expect(cursorLine(ed)).toBe(8); // and back in its block    // a filter that keeps a row in each block: each header with its count
    await press(ed, "/");
    await type(ed, "tmax");
    await press(ed, "Enter");
    expect(shown(ed)).toEqual([`Filter: tmax (4 of 5 tasks)`, `Both: ${folder} (7 tasks)`, "", "Todo (1)", ROW["daily.md:0"], "", "Tmax (3)", ROW["daily.md:0"], ROW["note.md:0"], ROW["daily.md:2"]]);
    // a block that keeps tasks and is left with NO row by the filter: not drawn, while the other draws
    await press(ed, "\\"); // the prompt of the filter opens with the filter standing: clear it first
    await press(ed, "/");
    await type(ed, "completed");
    await press(ed, "Enter");
    expect(shown(ed)).toEqual([`Filter: completed (1 of 5 tasks)`, `Both: ${folder} (7 tasks)`, "", "Tmax (1)", ROW["daily.md:2"]]);
    expect(namedByView(ed)).toEqual(pairs(["daily.md:2"]));
  });

  test("g reads the files again and re-applies the filter inside the blocks; q clears the filter with its view", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "/");
    await type(ed, "next");
    await press(ed, "Enter");
    expect(namedByView(ed)).toEqual(pairs(["note.md:0"]));
    writeFileSync(join(folder, "daily.md"), `${[...DAILY, "## a new task #next #tmax"].join("\n")}\n`, "utf-8");
    expect(namedByView(ed)).toEqual(pairs(["note.md:0"])); // nothing is read before g
    await press(ed, "g");
    expect(shown(ed)).toEqual([`Filter: next (2 of 6 tasks)`, `Both: ${folder} (8 tasks)`, "", "Tmax (2)", ROW_NEW_TASK, ROW["note.md:0"]]);
    expect(cursorLine(ed)).toBe(5); // the same task, one line down
    await press(ed, "q");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe(null);
    openCode(ed, "both");
    expect(shown(ed)[0]).toBe(`Both: ${folder} (8 tasks)`);
  });
});

// ── several views, each with its state (C-11) ────────────────────────────────────────────────────────────

describe("#853: several views open at once, each with its own state (C-11)", () => {
  test("with both buffers open the keys act on the view of the buffer that is current: Enter opens the file of the row the buffer SHOWS", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed); // the default view: line 3 is note.md:2
    openCode(ed, "gtd"); // line 3 is daily.md:0
    expect(buffer(ed)).toBe(GTD_VIEW);
    expect(namedByView(ed)).toEqual(pairs(["daily.md:0", "note.md:2", "daily.md:1", "note.md:0", "daily.md:2"]));
    await turnTo(ed, VIEW); // the cursor is on the first line of the buffer
    expect(namedByView(ed)).toEqual(pairs(DEFAULT_ORDER));
    await press(ed, "j", "j"); // the first row, then line 3: note.md:2 in this view
    expect(cursorLine(ed)).toBe(3);
    await press(ed, "Enter");
    expect(buffer(ed)).toBe(join(folder, "note.md"));
    expect(cursorText(ed)).toBe(NOTE[2]!);
    await turnTo(ed, GTD_VIEW);
    expect(namedByView(ed)).toEqual(pairs(["daily.md:0", "note.md:2", "daily.md:1", "note.md:0", "daily.md:2"]));
    await press(ed, "Home");
    await press(ed, "j");
    await press(ed, "k");
    expect(cursorLine(ed)).toBe(3);
    await press(ed, "Enter");
    expect(buffer(ed)).toBe(join(folder, "daily.md"));
    expect(cursorText(ed)).toBe(DAILY[0]!);
  });

  test("a key that opens a file, pressed at once after a switch by code, opens the file of the row the buffer SHOWS: Enter, Tab and Space follow the buffer themselves", async () => {
    // one editor by key: after a split a turn redraws the view at the width of a half window and its rows wrap
    const ready = async (): Promise<Editor> => {
      const one = await editor();
      defineAll(one);
      openCode(one); // the default view: line 3 is note.md:2
      openCode(one, "gtd"); // line 3 is daily.md:0: the state of the module is gtd's
      return one;
    };
    const a = await ready();
    bare(a, VIEW, 3);
    await press(a, "Enter");
    expect(buffer(a)).toBe(join(folder, "note.md"));
    expect(cursorText(a)).toBe(NOTE[2]!);
    const b = await ready();
    bare(b, VIEW, 3);
    await press(b, "Tab");
    expect(windowsShow(b)).toEqual([VIEW, join(folder, "note.md")]);
    expect(cursorText(b)).toBe(NOTE[2]!);
    const c = await ready();
    bare(c, VIEW, 3);
    await press(c, " ");
    expect(buffer(c)).toBe(VIEW);
    expect(windowsShow(c)).toEqual([VIEW, join(folder, "note.md")]);
    executeTlisp(c, "(window-next)");
    expect(cursorText(c)).toBe(NOTE[2]!);
  }, 90_000); // three editors: the bound of five seconds of bun is for one

  test("the space bar on the SECOND row of a task that two blocks select: the other window holds its file, and the cursor is on its second row as the half window draws them", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed, "both");
    await press(ed, "j", "j"); // daily.md:0 in the second block
    expect(cursorLine(ed)).toBe(7);
    await press(ed, " ");
    expect(windowsShow(ed)).toEqual([BOTH_VIEW, join(folder, "daily.md")]);
    expect(namedByView(ed).length).toBe(5);
    expect(linesOfTask(ed, "daily.md", 0).length).toBe(2); // its two rows, as the half window draws them
    expect(cursorLine(ed)).toBe(linesOfTask(ed, "daily.md", 0)[1]!); // the second
  });

  test("a key that moves, pressed at once after a switch by code, moves among the rows the buffer SHOWS: j, k, Home and End follow the buffer themselves", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed); // its last row is on line 8
    openCode(ed, "gtd"); // its rows stand on lines 3, 4, 7, 8, 11: line 8 is a row here
    bare(ed, VIEW, 8);
    await press(ed, "j");
    expect(cursorLine(ed)).toBe(8); // after the last row, the cursor stays
    await press(ed, "k");
    expect(cursorLine(ed)).toBe(7);
    bare(ed, GTD_VIEW, 8); // and the other way: in gtd, line 8 is a row and j goes to 11
    await press(ed, "j");
    expect(cursorLine(ed)).toBe(11);
    await turnTo(ed, VIEW);
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 7);
    await press(ed, "k");
    expect(cursorLine(ed)).toBe(6); // in gtd, line 7 is the first line of a row: k would go to 4
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 5);
    await press(ed, "Home");
    expect(cursorLine(ed)).toBe(2);
    await press(ed, "End");
    expect(cursorLine(ed)).toBe(8);
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 5);
    await press(ed, "End");
    expect(cursorLine(ed)).toBe(8); // the last row of the view shown: in gtd it stands on line 11
  });

  test("a key that changes the state or draws, pressed at once after a switch by code, works on the view the buffer SHOWS: x, X, t, the filter, its backslash, g and q follow the buffer themselves", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed); // line 3 is note.md:2, of the tags todo and learning
    openCode(ed, "gtd");
    bare(ed, VIEW, 3);
    await press(ed, "x");
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([[join(folder, "note.md"), 2]]);
    expect(shown(ed)[0]).toBe("Marked: 1 row");
    bare(ed, GTD_VIEW, 3);
    await turnTo(ed, VIEW); // the cursor is on the first line of the buffer after the turn
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([[join(folder, "note.md"), 2]]); // the mark stayed in its view
    executeTlisp(ed, `(cursor-move ${lineOfTask(ed, "note.md", 2)} 0)`); // as the view is drawn with its line of the marks
    await press(ed, "X");
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([]);
    // X pressed at once after a switch by code unmarks in the view of the buffer shown
    executeTlisp(ed, "(cursor-move 3 0)");
    await press(ed, "x");
    expect(shown(ed)[0]).toBe("Marked: 1 row"); // as drawn then: its task is on line 4
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 4);
    await press(ed, "X");
    await turnTo(ed, VIEW);
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([]);
    expect(shown(ed)[0]).toBe(`Datatable: ${folder} (7 tasks)`);
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 3);
    await press(ed, "t");
    expect(promptOpen(ed)).toBe(true);
    expect(input(ed)).toBe("todo learning");
    await press(ed, "Escape");
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 3);
    await press(ed, "/");
    await type(ed, "todo");
    await press(ed, "Enter");
    expect(shown(ed)[0]).toBe("Filter: todo (2 of 7 tasks)");
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 3);
    await press(ed, "\\");
    expect(shown(ed)[0]).toBe(`Datatable: ${folder} (7 tasks)`); // the view of the buffer shown lost ITS filter
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 3);
    await press(ed, "g");
    expect(shown(ed)[0]).toBe(`Datatable: ${folder} (7 tasks)`);
    expect(namedByView(ed)).toEqual(pairs(DEFAULT_ORDER));
    await turnTo(ed, GTD_VIEW);
    bare(ed, VIEW, 3);
    await press(ed, "q");
    expect(buffers(ed)).not.toContain(VIEW);
    expect(buffer(ed)).toBe("*scratch*");
    expect(buffers(ed)).toContain(GTD_VIEW); // the other view stays, with its state
  });

  test("the filter of one view stands in that view alone", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed);
    await press(ed, "/");
    await type(ed, "todo");
    await press(ed, "Enter");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe("todo");
    openCode(ed, "gtd");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe(null);
    expect(shown(ed)).toEqual(viewLines("GTD", GTD_BLOCKS, true));
    await turnTo(ed, VIEW);
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe("todo");
    expect(shown(ed)[0]).toBe("Filter: todo (2 of 7 tasks)");
    await press(ed, "\\");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe(null);
    await turnTo(ed, GTD_VIEW);
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe(null);
    expect(shown(ed)).toEqual(viewLines("GTD", GTD_BLOCKS, true));
  });

  test("a mark is a mark of the view it was made in: the other view shows no star for it and edits no row for it", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed); // the default view first: its buffer is there for the turn
    openCode(ed, "gtd");
    await press(ed, "x");
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([[join(folder, "daily.md"), 0]]);
    await turnTo(ed, VIEW);
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([]);
    expect(shown(ed)[0]).toBe(`Datatable: ${folder} (7 tasks)`);
    expect(shown(ed)[2]).toBe(ROW["daily.md:0"]);
    await press(ed, "j", "x"); // the first row (the cursor is on the first line after the turn), marked in the default view
    expect(shown(ed)[0]).toBe("Marked: 1 row");
    await turnTo(ed, GTD_VIEW);
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([[join(folder, "daily.md"), 0]]);
    expect(shown(ed)[0]).toBe("Marked: 1 row");
    await press(ed, "j", "X"); // the first row again (the cursor is on the first line after the turn): unmarked in the view it was marked in
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([]);
    await turnTo(ed, VIEW);
    expect(js(ed, `(${M}/markdown-datatable-marks)`)).toEqual([[join(folder, "daily.md"), 0]]);
  });

  test("q closes the view of its buffer alone: the other view stays, with its state, and is the buffer shown when it was the buffer before", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed);
    await press(ed, "/");
    await type(ed, "todo");
    await press(ed, "Enter");
    openCode(ed, "gtd");
    await press(ed, "q");
    expect(buffers(ed)).not.toContain(GTD_VIEW);
    expect(buffer(ed)).toBe(VIEW);
    await press(ed, "C-l");
    expect(shown(ed)[0]).toBe("Filter: todo (2 of 7 tasks)");
    expect(namedByView(ed)).toEqual(pairs(["daily.md:0", "note.md:2"]));
    // and the buffer of the view closed can be opened again: a view of its own, with no state of the other
    openCode(ed, "gtd");
    expect(shown(ed)).toEqual(viewLines("GTD", GTD_BLOCKS, true));
  });

  test("a buffer of a view with no state behind it (one a saved workspace brought back) opens no file and writes nothing: its keys say that no task is on the line, g builds its view again and q closes it", async () => {
    const ed = await editor();
    defineAll(ed);
    // the keymap of the view is bound to the NAME of its buffer for the session: a view opened once, then closed
    openCode(ed, "gtd");
    await press(ed, "q");
    executeTlisp(ed, `(buffer-create ${lit(GTD_VIEW)})`);
    executeTlisp(ed, `(buffer-switch ${lit(GTD_VIEW)})`);
    executeTlisp(ed, "(buffer-set-read-only nil)");
    executeTlisp(ed, "(buffer-insert \"GTD: stale\\n\\nTo Refile (2)\\n  TODO      daily.md:       fix the parser crash\\n\")");
    const filesBefore = ["daily.md", "note.md"].map(fileLines);
    executeTlisp(ed, "(cursor-move 0 0)");
    // j and k move nothing: there is no row to go to, on the first line and on the stale header
    expect(cursorLine(ed)).toBe(0);
    await press(ed, "j");
    expect(cursorLine(ed)).toBe(0);
    executeTlisp(ed, "(cursor-move 2 0)"); // the stale header of a block
    await press(ed, "j");
    expect(cursorLine(ed)).toBe(2);
    await press(ed, "k");
    expect(cursorLine(ed)).toBe(2);
    executeTlisp(ed, "(cursor-move 0 0)");
    await press(ed, "Enter");
    expect(status(ed)).toBe("No task on this line");
    expect(buffer(ed)).toBe(GTD_VIEW);
    expect(buffers(ed).filter((name) => name.endsWith(".md"))).toEqual([]);
    for (const key of ["R", "Tab", " "]) {
      await press(ed, key);
      expect(status(ed), JSON.stringify(key)).toBe("No task on this line");
      expect(promptOpen(ed), JSON.stringify(key)).toBe(false);
      expect(js(ed, "(window-count)"), JSON.stringify(key)).toBe(1);
      expect(buffer(ed), JSON.stringify(key)).toBe(GTD_VIEW);
    }
    expect(["daily.md", "note.md"].map(fileLines)).toEqual(filesBefore); // nothing was written
    expect(buffers(ed).filter((name) => name.endsWith(".md"))).toEqual([]);
    await press(ed, "t");
    expect(promptOpen(ed)).toBe(false);
    expect(status(ed)).toBe("No task on this line");
    await press(ed, "x");
    expect(status(ed)).toBe("No task on this line");
    await press(ed, "g");
    expect(shown(ed)).toEqual(viewLines("GTD", GTD_BLOCKS, true));
    expect(cursorLine(ed)).toBe(3);
    await press(ed, "j", "j"); // the first row, then line 7: daily.md:1 in this view
    expect(cursorLine(ed)).toBe(7);
    await press(ed, "Enter");
    expect(buffer(ed)).toBe(join(folder, "daily.md"));
    expect(cursorText(ed)).toBe(DAILY[1]!);
    await turnTo(ed, GTD_VIEW);
    await press(ed, "q");
    expect(buffers(ed)).not.toContain(GTD_VIEW);
  });
});

// ── a name that is no view (C-12) ────────────────────────────────────────────────────────────────────────

describe("#853: a name that is no view opens nothing (C-12)", () => {
  test("a call in code with a name no view has says so, naming the views defined; the buffer current stays and the view open keeps its rows", async () => {
    const ed = await editor();
    defineAll(ed);
    openCode(ed);
    const before = shown(ed);
    openCode(ed, "nosuch");
    expect(status(ed)).toBe('No view named "nosuch": the views defined are tasks, gtd, inbox, both');
    expect(buffer(ed)).toBe(VIEW);
    expect(shown(ed)).toEqual(before);
    expect(namedByView(ed)).toEqual(pairs(DEFAULT_ORDER));
  });

  test("through the prompt: a name no view has closes the prompt, says so, and opens nothing", async () => {
    const ed = await editor();
    defineAll(ed);
    await mx(ed, "markdown-datatable", ["nosuch"]);
    expect(promptOpen(ed)).toBe(false);
    expect(status(ed)).toBe('No view named "nosuch": the views defined are tasks, gtd, inbox, both');
    expect(buffer(ed)).toBe("*scratch*");
    expect(buffers(ed)).not.toContain(VIEW);
    expect(buffers(ed)).not.toContain(GTD_VIEW);
  });
});

// ── the manual (C-14) ─────────────────────────────────────────────────────────────────────────────────────

describe("#853: the manual (C-14)", () => {
  test("the chapter of the datatable has a section on the saved views whose phrases the row reads; the built Info file holds them; no example names a path of a user's journal", () => {
    const root = join(import.meta.dir, "../..");
    const source = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf-8");
    const built = readFileSync(join(root, "docs/tmax/tmax.info"), "utf-8");
    const start = source.indexOf("@node Saved views");
    expect(start).toBeGreaterThan(source.indexOf("@chapter The Markdown Datatable"));
    expect(start).toBeLessThan(source.indexOf("@node The ADW View"));
    // the manual breaks its lines at about seventy columns: the phrases are matched with its blanks folded
    const section = source.slice(start, source.indexOf("@node The ADW View", start)).replace(/\s+/g, " ");
    for (const phrase of [
      "@section Saved views",
      "@code{markdown-datatable-define-view}",
      "A block is a list of two strings",
      "asks which view to open",
      "@code{*Datatable: gtd*}",
      "the header of the block and, in parentheses, how many rows it draws",
      "A block that selects no task is not drawn",
      "A view of one block draws no header",
      "The rule counts the blocks the view defines, not those that draw a row",
      "the filter applies inside every block",
      "Several views can be open at once",
    ]) {
      expect(section, phrase).toContain(phrase);
    }
    for (const word of ["Saved views", "markdown-datatable-define-view", "*Datatable: gtd*"]) expect(built).toContain(word);
    for (const file of ["src/tlisp/core/commands/markdown/datatable.tlisp", "src/tlisp/core/commands/execute-extended-command.tlisp", "docs/tmax/tmax.texinfo", "docs/tmax/tmax.info"]) {
      expect(readFileSync(join(root, file), "utf-8"), file).not.toContain("md-journal");
    }
  });
});
