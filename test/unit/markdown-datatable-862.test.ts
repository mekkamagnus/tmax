/**
 * @file markdown-datatable-862.test.ts
 * @description #862 (RFC-063, sections 13.6 and 16): the datatable, piece 2c — the refile. `R` opens the minibuffer
 * for a destination: a file of the folder set, or `file :: heading`. Enter moves the heading WITH ITS WHOLE SUBTREE
 * — its notes and its subtasks — to the destination: at the end of the file, or at the end of that heading, where
 * its level becomes the destination's level plus one. Rows marked with `x` refile together. A file a buffer holds is
 * changed in its buffer (not saved); a file no buffer holds is written on the disk.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`). The expected
 * values are written HERE, from the TABLES of the fixture and never read from the code of the view. The measure on
 * the FILE OF THE USER (a copy) and the cost on files of 5,000 lines are the record's, not rows here: the file of
 * the user is living, and a row of the suite never reads it.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalIO } from "../../src/core/types.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createNil, createString } from "../../src/tlisp/values.ts";
import { createValidationError } from "../../src/error/types.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";

// ── the fixture ──────────────────────────────────────────────────────────────────────────────────────────────

/** The lines of `inbox.md`. */
const INBOX = [
  "# Inbox",
  "## fix the parser crash #todo #tmax",
  "notes on the crash",
  "### a subtask #todo",
  "- a note of the subtask",
  "## call the bank #next #errand",
  "## Notes",
  "nothing of a task",
  "## learn C# #doing",
];
/** The lines of `note.md`. */
const NOTE = [
  "# Journal",
  "## Work",
  "### Write the renderer spike #next #tmax",
  "## Done",
  "## read the chapter #todo #learning",
  "### a child of the chapter #todo",
];
/** The lines of `archive.md`: no task. */
const ARCHIVE = ["# Archive", "old text"];
/** The lines of `sub/deep.md`: a file under a folder of the set. */
const DEEP = ["## a task deep in a folder #todo"];

/** Every file of the fixture, as it is written: its lines and a final newline. */
const FILES: Record<string, string[]> = { "inbox.md": INBOX, "note.md": NOTE, "archive.md": ARCHIVE, "sub/deep.md": DEEP };
const text = (lines: string[]): string => lines.join("\n");
const file = (name: string): string => `${text(FILES[name]!)}\n`;

/** The subtree of `fix the parser crash`: from its line to the line before the next heading of the same level. */
const BLOCK = INBOX.slice(1, 5);
/** The same subtree under a heading of level 2: every heading of it one level deeper. */
const BLOCK3 = ["### fix the parser crash #todo #tmax", "notes on the crash", "#### a subtask #todo", "- a note of the subtask"];

/** The tasks of the fixture under the default list, in the order of the view, each as (its file, the line of its heading, its state, its scope tags), written by hand from the four tables. */
const VIEW: [string, number, string, string[]][] = [
  ["inbox.md", 1, "todo", ["tmax"]],
  ["inbox.md", 3, "todo", []],
  ["note.md", 4, "todo", ["learning"]],
  ["note.md", 5, "todo", []],
  ["sub/deep.md", 0, "todo", []],
  ["inbox.md", 5, "next", ["errand"]],
  ["note.md", 2, "next", ["tmax"]],
  ["inbox.md", 8, "doing", []],
];

const VIEW_BUFFER = "*Datatable*";
const M = "editor/commands/markdown/datatable";
const HISTORY = "markdown-datatable-refile-history";

let folder = "";
const inFolder = (...parts: string[]): string => join(folder, ...parts);
const removeFixture = (path: string): void => {
  if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-datatable862-"))) throw new Error(`refused to remove "${path}"`);
  rmSync(path, { recursive: true, force: true });
};

/** Writes files of raw texts into the fixture folder (its folder of a file made), nothing else there. */
const writeFiles = (files: Record<string, string>): void => {
  removeFixture(folder);
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(dirname(inFolder(name)), { recursive: true });
    writeFileSync(inFolder(name), body, "utf-8");
  }
};

// ── reading T-Lisp ─────────────────────────────────────────────────────────────────────────────────────────

type Flat = { type: string; value: unknown };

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
const lit = (value: string): string => `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")}"`;

const js = (ed: Editor, form: string): unknown => toJs(executeTlisp(ed, form));
const lines = (ed: Editor): string[] => (js(ed, "(buffer-text)") as string).split("\n");
const mode = (ed: Editor): string => js(ed, "(major-mode-get)") as string;
const editorState = (ed: Editor): string => js(ed, "(editor-mode)") as string;
const current = (ed: Editor): string => js(ed, "(buffer-current)") as string;
const prompt = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "prompt")') as string;
const input = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "input")') as string;
const promptOpen = (ed: Editor): boolean => js(ed, "(minibuffer-active)") === true;
const status = (ed: Editor): string => js(ed, "(editor-status)") as string;
const cursor = (ed: Editor): [number, number] => js(ed, "(list (cursor-line) (cursor-column))") as [number, number];
const diskLines = (name: string): string[] => readFileSync(inFolder(name), "utf-8").split("\n");
const history = (ed: Editor): unknown => js(ed, `(editor/completion/minibuffer/minibuffer-history-values "${HISTORY}")`);
type Row = [string, number, string, string[]];

const fixtures: EditorFixture[] = [];

/** A terminal of the size given. */
class SizedTerminal extends MockTerminal {
  constructor(
    private cols: number,
    public rows: number,
  ) {
    super();
  }
  override getSize(): { width: number; height: number } {
    return { width: this.cols, height: this.rows };
  }
}

/** One editor of the process on the terminal given (by default the one of the mock), the markdown commands loaded. */
const editor = async (terminal: TerminalIO = new MockTerminal() as TerminalIO): Promise<Editor> => {
  const fixture = await createEditorFixture({ terminal });
  fixtures.push(fixture);
  executeTlisp(fixture.editor, '(require-module "editor/commands/markdown")');
  return fixture.editor;
};

/** The datatable on the folder of the fixture. */
const open = (ed: Editor, dir: string = folder): void => {
  executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(dir)}))`);
  executeTlisp(ed, `(${M}/markdown-datatable)`);
};

/** The datatable on the four files of the fixture, written anew. */
const openFixture = (ed: Editor): void => {
  writeFiles(Object.fromEntries(Object.keys(FILES).map((name) => [name, file(name)])));
  open(ed);
};

/** The datatable on files of raw texts (no newline added by the test). */
const openRaw = (ed: Editor, files: Record<string, string>): void => {
  writeFiles(files);
  open(ed);
};

/** The tasks the view names, read from the rows it built: (its file from the folder of the fixture, the line of its heading, its state, its scope tags), in the order of the view. */
const rowsOf = (ed: Editor): Row[] =>
  (js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { file: string; line: number; state?: string; tags?: string[] }][])
    .map(([, , task]) => {
      return [task.file.slice(folder.length + 1), task.line, (task.state ?? "") as string, (task.tags ?? []) as string[]] as Row;
    });

/** The number of the first line of the row of the task (its file, the line of its heading), or -1 when the view holds no such row. */
const lineOfRow = (ed: Editor, file: string, line: number): number => {
  const found = (js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { file: string; line: number }][])
    .find(([, , task]) => task.file === inFolder(file) && task.line === line);
  return found ? found[0] : -1;
};

/** The cursor on the first line of the row of the task (its file, the line of its heading). */
const goto = (ed: Editor, file: string, line: number): void => {
  const at = lineOfRow(ed, file, line);
  if (at < 0) throw new Error(`no row for ${file}:${line}`);
  executeTlisp(ed, `(cursor-move ${at} 0)`);
};

/** Types a text into the prompt, one key by one (a char by the name the handler gives it). */
const type = async (ed: Editor, value: string): Promise<void> => {
  for (const char of value) await ed.handleKey(char);
};

/** Takes every character off the input of the prompt, by Backspace. */
const clear = async (ed: Editor): Promise<void> => {
  const count = input(ed).length; // read once: the input grows shorter at every Backspace
  for (let i = 0; i < count; i++) await ed.handleKey("Backspace");
  expect(input(ed)).toBe("");
};

/** Clears the input of the prompt, types a text and presses Enter. */
const answer = async (ed: Editor, value: string): Promise<void> => {
  await clear(ed);
  if (value.length > 0) await type(ed, value);
  await ed.handleKey("Enter");
};

/** `R` on the row of a task, then an answer. */
const refile = async (ed: Editor, file: string, line: number, value: string): Promise<void> => {
  goto(ed, file, line);
  await ed.handleKey("R");
  await answer(ed, value);
};

/** Opens the file of the fixture in a buffer and comes back to the view: the cursor stays where it was in the view. */
const withBuffer = (ed: Editor, file: string, more: string = "nil"): void => {
  executeTlisp(ed, `(progn (find-file-open ${lit(inFolder(file))}) ${more} (buffer-switch-silent ${lit(VIEW_BUFFER)}) nil)`);
};

/** In the buffer of the file, a form is run; the view is the buffer current after. */
const inBuffer = (ed: Editor, file: string, form: string): unknown => {
  const value = js(ed, `(progn (buffer-switch-silent ${lit(inFolder(file))}) ${form})`);
  executeTlisp(ed, `(buffer-switch-silent ${lit(VIEW_BUFFER)})`);
  return value;
};

/** The lines of the file as its BUFFER holds them. */
const bufferLines = (ed: Editor, file: string): string[] => (inBuffer(ed, file, "(buffer-text)") as string).split("\n");

/** Whether the buffer that holds the file keeps changes not saved: its flag in the list of the buffers (buffer-modified-p answers one flag of the editor). */
const modified = (ed: Editor, file: string): unknown =>
  js(ed, `(mapcar (lambda (b) (hashmap-get b "modified")) (filter (lambda (b) (string= (hashmap-get b "name") ${lit(inFolder(file))})) (buffer-list-details)))`);

const marksCount = (ed: Editor): number => (js(ed, `(${M}/markdown-datatable-marks)`) as unknown[]).length;
/** The marks as they stand: (the file, the line) of each, in the order they were marked. */
const marks = (ed: Editor): [string, number][] => js(ed, `(${M}/markdown-datatable-marks)`) as [string, number][];

/** The candidates of the prompt of the refile for an input, through the table the prompt asks by name. */
const candidates = (ed: Editor, value: string): { value: string; display: string }[] =>
  js(ed, `(${M}/markdown-datatable-refile-table ${lit(value)} "all-completions")`) as { value: string; display: string }[];

/** The rows the prompt SHOWS for the input it holds: (the value, the display, the annotation) of each, and the row under the cursor. */
const shownList = (ed: Editor): { rows: [string, string, string][]; selection: number; input: string } => ({
  rows: js(ed, '(mapcar (lambda (one) (list (hashmap-get one "value") (hashmap-get one "display") (hashmap-get one "annotation"))) (hashmap-get (minibuffer-state-get) "matches"))') as [string, string, string][],
  selection: js(ed, '(hashmap-get (minibuffer-state-get) "selection")') as number,
  input: input(ed),
});

/** On the interpreter of THIS editor, a primitive is replaced by one that records its calls and answers what is given (nothing is written by it). */
const record = (ed: Editor, name: string, calls: string[], ofCall: (args: TLispValue[]) => string = (args) => String(args[0]!.value)): void => {
  ed.getInterpreter().defineBuiltin(name, (args: TLispValue[]) => {
    calls.push(`${name}:${ofCall(args)}`);
    return Either.right(createNil());
  });
};

beforeAll(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-datatable862-")));
});
beforeEach(() => {
  writeFiles(Object.fromEntries(Object.keys(FILES).map((name) => [name, file(name)])));
});
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.dispose();
});
afterAll(() => removeFixture(folder));

// ── the key (C-1) ──────────────────────────────────────────────────────────────────────────────────────────

describe("#862: the key R joins the view (C-1)", () => {
  test("the fixture proves its view: the eight tasks in the order of the view", async () => {
    const ed = await editor();
    openFixture(ed);
    expect(rowsOf(ed)).toEqual(VIEW);
  });

  test("the keymap of the view holds the twenty-four keys of its own, R among them, each a name a press gives and to ONE command of the module", async () => {
    const ed = await editor();
    openFixture(ed);
    const own = (js(ed, `(${M}/markdown-datatable-keys)`) as string[][]).map(([key]) => key!);
    expect(own.length).toBe(24);
    expect(new Set(own).size).toBe(24);
    expect(own).toContain("R");
    const bound = js(ed, '(mapcar (lambda (entry) (nth 0 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap "*Datatable*")))') as string[];
    const ofTheView = bound.filter((key) => {
      const command = String((js(ed, `(key-binding-resolve ${lit(key)})`) as string[])[3]);
      return command.startsWith("(editor/commands/markdown/datatable/markdown-datatable-") && !command.includes("not-a-key");
    });
    expect(ofTheView.length).toBe(24);
    for (const [key, command] of [["R", "refile"], ["t", "edit-tags"], ["x", "mark"]] as const) {
      const found = js(ed, `(key-binding-resolve ${lit(key)})`) as string[];
      expect(found, key).not.toBe(null);
      expect(found[0], key).toBe("buffer"); // the keymap of the view
      expect(found[3], key).toBe(`(editor/commands/markdown/datatable/markdown-datatable-${command})`);
    }
    // the keymap is built once
    executeTlisp(ed, `(${M}/markdown-datatable-refresh)`);
    expect((js(ed, '(mapcar (lambda (entry) (nth 0 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap "*Datatable*")))') as string[]).length).toBe(bound.length);
  });

  test("R pressed in the view opens the prompt; a key that is no key of the view still says so, and r is no key of the view", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 1);
    await ed.handleKey("r");
    expect(status(ed)).toBe("Not a key of the datatable: ? shows its keys");
    expect(promptOpen(ed)).toBe(false);
    await ed.handleKey("R");
    expect(promptOpen(ed)).toBe(true);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]); // nothing was written by the key
  });

  test("the page of the help has one line by key, R among them; the doc of the mode names the refile", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 1);
    await ed.handleKey("?");
    expect(current(ed)).toBe("*Help*");
    const page = lines(ed);
    expect(page[0]).toBe("The datatable: every key of the view");
    expect(page.some((line) => line.startsWith("R".padEnd(13)) && line.includes("file"))).toBe(true);
    expect(page.filter((line) => /^.{13}\S/.test(line)).length).toBe(24 + 3);
    await ed.handleKey("q");
    const doc = js(ed, '(major-mode-description "datatable")') as string;
    expect(doc).toContain("R asks for a destination in the minibuffer");
    expect(doc).toContain("Enter moves the task under the cursor, with everything under it, to that file");
  });

  test("outside the view, R says so and opens nothing; on a line that is no task, with nothing marked, R says so and opens nothing", async () => {
    const ed = await editor();
    openFixture(ed);
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("R");
    expect(promptOpen(ed)).toBe(false);
    expect(status(ed)).toBe("No task on this line");
    await ed.handleKey("q");
    executeTlisp(ed, `(${M}/markdown-datatable-refile)`);
    expect(promptOpen(ed)).toBe(false);
    expect(status(ed)).toBe("Not in the datatable");
  });
});

// ── the prompt and its list (C-2) ────────────────────────────────────────────────────────────────────────

describe("#862: the prompt of the destination (C-2)", () => {
  test("R opens the prompt: the editor to mx, the focus command, the view shown behind with its mode; the input is empty; no row is under the cursor", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "note.md", 4);
    const before = cursor(ed);
    await ed.handleKey("R");
    expect(editorState(ed)).toBe("mx");
    expect(js(ed, "(editor-cursor-focus)")).toBe("command");
    expect(current(ed)).toBe(VIEW_BUFFER);
    expect(mode(ed)).toBe("datatable");
    expect(input(ed)).toBe("");
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "selection")')).toBe(-1);
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
    expect(cursor(ed)).toEqual(before);
  });

  test("BEFORE any key the list holds every file of the set, each once, in the order of the folders and of their files, spelled from the folder of the set; a file a buffer holds is shown alone and a file no buffer holds carries not open: no undo", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "inbox.md");
    goto(ed, "inbox.md", 5);
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile: "); // the file of the row is open: nothing is said
    expect(shownList(ed)).toEqual({
      input: "",
      selection: -1,
      rows: [
        ["archive.md", "archive.md", "not open: no undo"],
        ["inbox.md", "inbox.md", ""],
        ["note.md", "note.md", "not open: no undo"],
        ["sub/deep.md", "sub/deep.md", "not open: no undo"],
      ],
    });
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "max-visible")')).toBe(10);
    await ed.handleKey("C-g");
  });

  test("the prompt says, before the move, how many of the files of the rows are not open in the editor: one file; none; two files over rows marked", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 1);
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile (1 file not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    withBuffer(ed, "inbox.md");
    goto(ed, "inbox.md", 1);
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile: ");
    await ed.handleKey("Escape");
    goto(ed, "inbox.md", 5);
    await ed.handleKey("x");
    goto(ed, "note.md", 4);
    await ed.handleKey("x");
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile 2 rows (1 file not open in the editor: no undo): "); // note.md is open, inbox.md is not
    await ed.handleKey("Escape");
  });

  test("the list is cut to the room: the same cut as the list of the tags on a terminal of few rows", async () => {
    const small = await editor(new SizedTerminal(80, 6) as TerminalIO);
    openFixture(small);
    goto(small, "inbox.md", 1);
    await small.handleKey("R");
    expect(js(small, '(hashmap-get (minibuffer-state-get) "max-visible")')).toBe(4); // 6 rows, less the input line and the status line
    await small.handleKey("Escape");
  });

  test("C-g cancels and nothing changes: the rows, the marks, the cursor, the files and the buffer are read after; Escape cancels and the marks are read after", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "note.md");
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    const before = rowsOf(ed);
    const at = cursor(ed);
    await ed.handleKey("R");
    expect(promptOpen(ed)).toBe(true); // the prompt is open before it is cancelled: the row proves the cancel, not the absence of a prompt
    await type(ed, "arc");
    expect(input(ed)).toBe("arc");
    await ed.handleKey("C-g");
    expect(promptOpen(ed)).toBe(false);
    expect(rowsOf(ed)).toEqual(before);
    expect(marksCount(ed)).toBe(1);
    expect(cursor(ed)).toEqual(at);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
    expect(bufferLines(ed, "note.md")).toEqual([...NOTE, ""]);
    expect(status(ed)).not.toContain("Refiled");
    await ed.handleKey("R");
    await ed.handleKey("Escape");
    expect(marksCount(ed)).toBe(1);
  });
});

// ── the completion (C-3) ──────────────────────────────────────────────────────────────────────────────────

describe("#862: the completion of the destination (C-3)", () => {
  test("the table answers the two keys of the door, and a category that takes no style of the editor", async () => {
    const ed = await editor();
    openFixture(ed);
    const metadata = js(ed, `(${M}/markdown-datatable-refile-table "" "metadata")`) as Record<string, unknown>;
    expect(metadata["category"]).toBe("markdown-datatable-refile");
    expect(metadata["list-from-start"]).toBe(true);
    expect(metadata["whole-list"]).toBe(true);
    expect(metadata["preview"]).toBeUndefined();
  });

  test("a text narrows the files, fuzzy and case-insensitive over the spelling; the value is the spelling; the matched part is named", async () => {
    const ed = await editor();
    openFixture(ed);
    expect(candidates(ed, "").map((one) => one.value)).toEqual(["archive.md", "inbox.md", "note.md", "sub/deep.md"]);
    expect(candidates(ed, "nte").map((one) => one.value)).toEqual(["note.md"]);
    expect(candidates(ed, "E.M").map((one) => one.value)).toEqual(["archive.md", "note.md", "sub/deep.md"]); // sub/deep.md holds e, a dot and an m, in that order
    expect(candidates(ed, "deep").map((one) => one.value)).toEqual(["sub/deep.md"]);
    expect(candidates(ed, "zzz")).toEqual([]);
    const narrowed = js(ed, `(${M}/markdown-datatable-refile-table "oe" "all-completions")`) as { value: string; spans: unknown }[];
    expect(narrowed.map((one) => one.value)).toEqual(["note.md"]);
    expect(narrowed[0]!.spans).toEqual([[1, 2], [3, 4]]); // o at 1, e at 3: the matched part is named by its place
  });

  test("after :: the list is that of the headings of the file, whole while nothing is named: every heading outside a fenced block, each name once, in the order of the file, a heading with a state and one without alike; the value is file :: name", async () => {
    const ed = await editor();
    openFixture(ed);
    const names = ["Journal", "Work", "Write the renderer spike #next #tmax", "Done", "read the chapter #todo #learning", "a child of the chapter #todo"];
    expect(candidates(ed, "note.md ::").map((one) => one.display)).toEqual(names);
    expect(candidates(ed, "note.md ::").map((one) => one.value)).toEqual(names.map((name) => `note.md :: ${name}`));
    // the file is read by the blanks around it as they are typed; the list is whole: no row under the cursor
    expect(candidates(ed, "note.md::").map((one) => one.display)).toEqual(names);
    await refileOpen(ed, "inbox.md", 1);
    await type(ed, "note.md :: ");
    expect(shownList(ed).selection).toBe(-1);
    expect(shownList(ed).rows.map(([value]) => value)).toEqual(names.map((name) => `note.md :: ${name}`));
    await ed.handleKey("Escape");
  });

  test("a name typed after :: narrows the list of the headings, fuzzy and case-insensitive over the name; a file that names no file of the set offers none", async () => {
    const ed = await editor();
    openFixture(ed);
    expect(candidates(ed, "note.md :: wo").map((one) => one.display)).toEqual(["Work"]);
    expect(candidates(ed, "note.md :: T").map((one) => one.display)).toEqual(["Write the renderer spike #next #tmax", "read the chapter #todo #learning", "a child of the chapter #todo"]);
    expect(candidates(ed, "note.md :: no such heading")).toEqual([]);
    expect(candidates(ed, "daily.md :: ")).toEqual([]);
    expect(candidates(ed, "daily.md :: Work")).toEqual([]);
    // a line of hashes inside a fenced block is no heading
    openRaw(ed, { "a.md": "## a #todo\n", "fenced.md": "## real\n```md\n## not a heading\n```\n## also real\n" });
    expect(candidates(ed, "fenced.md ::").map((one) => one.display)).toEqual(["real", "also real"]);
  });

  test("the headings of a file are read ONCE for a file while the prompt is open, from the buffer that holds it else from the disk; never at each key", async () => {
    const ed = await editor();
    openFixture(ed);
    const reads: string[] = [];
    ed.getInterpreter().defineBuiltin("read-file-content", (args: TLispValue[]) => {
      reads.push(String(args[0]!.value));
      return Either.right(createString(readFileSync(String(args[0]!.value), "utf-8")));
    });
    executeTlisp(ed, `(${M}/markdown-datatable-refresh)`);
    reads.length = 0; // the view is built; the prompt reads nothing from here for a single row
    goto(ed, "inbox.md", 1);
    await ed.handleKey("R");
    expect(reads).toEqual([]); // the opening of the prompt reads no file when one row is to refile
    await type(ed, "note.md :: Work and more");
    expect(reads.filter((path) => path === inFolder("note.md")).length).toBe(1);
    // the cache is one entry by file: a file the input names twice is read once
    const clearInput = async (): Promise<void> => {
      for (let i = 0; i < 40; i += 1) await ed.handleKey("Backspace");
      expect(input(ed)).toBe(""); // the input is empty: the next naming begins from nothing
    };
    await clearInput();
    await type(ed, "inbox.md :: Notes");
    expect(reads.filter((path) => path === inFolder("inbox.md")).length).toBe(1);
    await clearInput();
    await type(ed, "note.md :: Done");
    expect(reads.filter((path) => path === inFolder("note.md")).length).toBe(1); // read once, at its first naming; the second naming reads the cache
    expect(reads).toEqual([inFolder("note.md"), inFolder("inbox.md")]); // no other file, and none of them twice
    await ed.handleKey("Escape");
    // a file a buffer holds is read in its buffer, with its changes not saved: nothing is read from the disk for it
    withBuffer(ed, "archive.md", '(progn (buffer-replace-range 0 0 0 0 "# Archive changed in the buffer\\n") nil)');
    reads.length = 0;
    goto(ed, "inbox.md", 1);
    await ed.handleKey("R");
    await type(ed, "archive.md :: ");
    expect(reads).toEqual([]);
    expect(candidates(ed, "archive.md :: Archive").map((one) => one.display)).toEqual(["Archive changed in the buffer", "Archive"]); // the heading typed above the one of the file matches too
  });

  test("Tab puts the value under the cursor into the input and the prompt stays open; Enter then files to it", async () => {
    const ed = await editor();
    openFixture(ed);
    await refileOpen(ed, "inbox.md", 1);
    await ed.handleKey("Down");
    await ed.handleKey("Down");
    await ed.handleKey("Down"); // note.md
    expect(shownList(ed).selection).toBe(2);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("note.md");
    expect(promptOpen(ed)).toBe(true);
    await type(ed, " :: Jo");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("note.md :: Journal");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(status(ed)).toBe("Refiled: 1 heading to note.md (under Journal)");
  });
});

/** `R` on the row of a task: the prompt is open after. */
const refileOpen = async (ed: Editor, file: string, line: number): Promise<void> => {
  goto(ed, file, line);
  await ed.handleKey("R");
  expect(promptOpen(ed)).toBe(true);
};

// ── the answer, read (C-4) ────────────────────────────────────────────────────────────────────────────────

describe("#862: the answer, read (C-4)", () => {
  test("markdown-datatable-parse-refile answers the path of the file and the name of the heading, or nil; blanks around them are not read", async () => {
    const ed = await editor();
    openFixture(ed);
    const parse = (value: string): unknown => js(ed, `(${M}/markdown-datatable-parse-refile ${lit(value)})`);
    expect(parse("note.md")).toEqual(["ok", inFolder("note.md"), null]);
    expect(parse(" sub/deep.md ")).toEqual(["ok", inFolder("sub/deep.md"), null]);
    expect(parse("note.md :: Work")).toEqual(["ok", inFolder("note.md"), "Work"]);
    expect(parse("note.md::Work")).toEqual(["ok", inFolder("note.md"), "Work"]);
    expect(parse(" note.md : : ")).toEqual(["no", 'no file of the folder set is spelled "note.md : :"']); // a colon on each side of a blank is no separator
  });

  test("an answer is refused with why naming the cause: empty; a file that names no file of the set; a spelling two files share; file :: with no name; a name no heading has", async () => {
    const ed = await editor();
    openFixture(ed);
    const parse = (value: string): unknown => js(ed, `(${M}/markdown-datatable-parse-refile ${lit(value)})`);
    expect(parse("")).toEqual(["no", "the answer is empty: name a file of the folder set"]);
    expect(parse("   ")).toEqual(["no", "the answer is empty: name a file of the folder set"]);
    expect(parse("daily.md")).toEqual(["no", 'no file of the folder set is spelled "daily.md"']);
    expect(parse("note.md ::")).toEqual(["no", '"note.md ::" names no heading after the two colons (erase them to refile to the end of the file)']);
    expect(parse("note.md :: Nosuch")).toEqual(["no", 'no heading of note.md is named "Nosuch"']);
    openRaw(ed, { "one/a.md": "## x #todo\n", "two/a.md": "## y #todo\n" });
    executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(inFolder("one"))} ${lit(inFolder("two"))}))`);
    executeTlisp(ed, `(${M}/markdown-datatable-refresh)`);
    expect(candidates(ed, "").map((one) => one.value)).toEqual(["a.md"]); // the spelling is offered once
    expect(parse("a.md")).toEqual(["no", `two files of the folder set are spelled "a.md": ${inFolder("one/a.md")} and ${inFolder("two/a.md")}`]);
  });

  test("a refused answer opens the prompt again with the answer as the input and why on its first line; nothing moves; the marks stay; the refused answer is not kept in the history", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 5);
    await ed.handleKey("x");
    await refileOpen(ed, "inbox.md", 1);
    await answer(ed, "daily.md");
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toBe('Refused: no file of the folder set is spelled "daily.md" — Refile 1 row (1 file not open in the editor: no undo): ');
    expect(input(ed)).toBe("daily.md");
    expect(history(ed)).toEqual([]);
    await answer(ed, "note.md :: Nosuch");
    expect(prompt(ed)).toBe('Refused: no heading of note.md is named "Nosuch" — Refile 1 row (1 file not open in the editor: no undo): ');
    expect(history(ed)).toEqual([]);
    await answer(ed, "");
    expect(prompt(ed)).toBe("Refused: the answer is empty: name a file of the folder set — Refile 1 row (1 file not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
    expect(diskLines("note.md")).toEqual([...NOTE, ""]);
    expect(marksCount(ed)).toBe(1); // the row marked before stays marked
  });

  test("the destination that is the file of the row is refused: nothing moves, the marks stay, the view keeps its rows", async () => {
    const ed = await editor();
    openFixture(ed);
    const before = rowsOf(ed);
    await refile(ed, "inbox.md", 1, "inbox.md"); // no row is marked: the row under the cursor
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toBe("Refused: the destination is the file of the row (a heading is not filed into the file it stands in: inbox.md) — Refile (1 file not open in the editor: no undo): ");
    await answer(ed, "inbox.md :: Notes");
    expect(prompt(ed)).toContain("Refused: the destination is the file of the row");
    await ed.handleKey("Escape");
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
    expect(rowsOf(ed)).toEqual(before);
    expect(marksCount(ed)).toBe(0);
    expect(history(ed)).toEqual([]);
    // with rows marked, the destination is refused when it is the file of ANY of them
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    goto(ed, "note.md", 4);
    await ed.handleKey("x");
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile 2 rows (2 files not open in the editor: no undo): ");
    await answer(ed, "note.md");
    expect(prompt(ed)).toBe("Refused: the destination is the file of the row (a heading is not filed into the file it stands in: note.md) — Refile 2 rows (2 files not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
    expect(diskLines("note.md")).toEqual([...NOTE, ""]);
    expect(marksCount(ed)).toBe(2);
  });

  test("a destination that cannot be read refuses the whole refile and nothing moves", async () => {
    const ed = await editor();
    openRaw(ed, { "inbox.md": `${text(INBOX)}\n`, "note.md": `${text(NOTE)}\n`, "gone.md": "## x #todo\n" });
    rmSync(inFolder("gone.md")); // a file the view scanned that is not there any more
    await refile(ed, "inbox.md", 1, "gone.md");
    expect(prompt(ed)).toBe("Refused: the file gone.md cannot be read — Refile (1 file not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
  });

  test("the parse called from a buffer that is not the view: the buffer that was current is current after, with the named file in a buffer and on the disk alone", async () => {
    const ed = await editor();
    openFixture(ed);
    executeTlisp(ed, `(progn (find-file-open ${lit(inFolder("archive.md"))}) (find-file-open ${lit(inFolder("note.md"))}) nil)`);
    const other = js(ed, "(buffer-current)") as string; // the buffer of note.md, opened last: it survives the kill of the archive buffer
    expect(other).not.toBe(VIEW_BUFFER); // the buffer of the file is current
    const read = (where: string): void => {
      executeTlisp(ed, `(progn (buffer-switch-silent ${lit(other)}) nil)`);
      const answer = js(ed, `(${M}/markdown-datatable-parse-refile "archive.md")`) as unknown[];
      expect(answer, where).toEqual(["ok", inFolder("archive.md"), null]);
      expect(js(ed, "(buffer-current)") as string, where).toBe(other); // the buffer of the caller is current after
    };
    read("with the named file in a buffer"); // the file is read in its buffer
    executeTlisp(ed, `(buffer-kill ${lit(inFolder("archive.md"))})`);
    read("with the named file on the disk alone"); // the file is read from the disk
  });
});

// ── what moves, and the source after the move (C-5, C-8) ───────────────────────────────────────────────────

describe("#862: what moves, and what becomes of the source (C-5, C-8)", () => {
  test("the whole subtree moves: the heading, its notes, a subtask and the lines under it, byte for byte; every other line of the source is as it was", async () => {
    const ed = await editor();
    openFixture(ed);
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", ...BLOCK, ""]);
    expect(diskLines("inbox.md")).toEqual([INBOX[0]!, ...INBOX.slice(5), ""]);
  });

  test("a heading WITHOUT a state and a level deeper than the task is part of its subtree, with what is under it; a task under an organising heading of the SAME level as the task does not move", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## task #todo\n### organise\n#### deep #todo\n## other\n### not inside #todo\n", "d.md": "# D\n" });
    await refile(ed, "s.md", 0, "d.md");
    expect(diskLines("s.md")).toEqual(["## other", "### not inside #todo", ""]);
    expect(diskLines("d.md")).toEqual(["# D", "", "## task #todo", "### organise", "#### deep #todo", ""]);
    expect(status(ed)).toBe("Refiled: 1 heading to d.md");
  });

  test("a line of hashes inside a fenced block is no heading: it moves as text, it ends nothing, and it is not shifted", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## task #todo\n```\n## not a heading\n```\nafter the fence\n## next #next\n", "d.md": "# D\n## Work\n" });
    await refile(ed, "s.md", 0, "d.md :: Work");
    expect(diskLines("s.md")).toEqual(["## next #next", ""]);
    // Work is the last heading of the file: the block lands at the end of its subtree, before the line of the final newline
    expect(diskLines("d.md")).toEqual(["# D", "## Work", "", "### task #todo", "```", "## not a heading", "```", "after the fence", ""]);
  });

  test("a heading that is the last of the file moves to the end of the file; the file ends as it ended: with its final newline, or without", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## a #todo\n### child #todo\n", "d.md": "# D\n" });
    await refile(ed, "s.md", 0, "d.md");
    expect(diskLines("s.md")).toEqual([""]); // the file is empty: it held the subtree alone
    expect(diskLines("d.md")).toEqual(["# D", "", "## a #todo", "### child #todo", ""]);
    openRaw(ed, { "s.md": "## a #todo\nits note", "d.md": "# D\n" });
    await refile(ed, "s.md", 0, "d.md");
    expect(diskLines("s.md")).toEqual([""]); // no final newline before: none after, and nothing else
    expect(readFileSync(inFolder("s.md"), "utf-8")).toBe("");
    expect(diskLines("d.md")).toEqual(["# D", "", "## a #todo", "its note", ""]);
  });

  test("a file that is left without a task is left as it is: never deleted, never emptied of its other text", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "# Title\n\nintro\n\n## a #todo\nnote\n\n## After\nmore text\n", "d.md": "# D\n" });
    await refile(ed, "s.md", 4, "d.md"); // the heading is the fifth line of the file
    expect(diskLines("s.md")).toEqual(["# Title", "", "intro", "", "## After", "more text", ""]);
    expect(exists(inFolder("s.md"))).toBe(true);
  });

  test("the blank lines before the heading go with it and the blank lines after it stay: one blank line parts what stood before from what stood after; at the end of the file every blank line after it goes", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "# Top\ntext\n\n## a #todo\na note\n\n## b #next\n\n## c #todo\n", "d.md": "# D\n" });
    await refile(ed, "s.md", 3, "d.md"); // the heading is the fourth line of the file
    expect(diskLines("s.md")).toEqual(["# Top", "text", "", "## b #next", "", "## c #todo", ""]);
    expect(diskLines("d.md")).toEqual(["# D", "", "## a #todo", "a note", ""]); // the subtree lands without the blank line that ended it
    openRaw(ed, { "s.md": "# Top\ntext\n\n## a #todo\na note\n\n## b #next\n\n## c #todo\n", "d.md": "# D\n" });
    await refile(ed, "s.md", 8, "d.md");
    expect(diskLines("s.md")).toEqual(["# Top", "text", "", "## a #todo", "a note", "", "## b #next", ""]);
    // a heading that stands directly after the line before it, with no blank between
    openRaw(ed, { "s.md": "intro\n## a #todo\nnote\n## b #next\n", "d.md": "# D\n" });
    await refile(ed, "s.md", 1, "d.md");
    expect(diskLines("s.md")).toEqual(["intro", "## b #next", ""]);
  });

  test("a heading between two others of its file: the source loses its lines alone", async () => {
    const ed = await editor();
    openFixture(ed);
    await refile(ed, "inbox.md", 5, "archive.md");
    expect(diskLines("inbox.md")).toEqual([...INBOX.slice(0, 5), ...INBOX.slice(6), ""]);
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", INBOX[5]!, ""]);
    await refile(ed, "inbox.md", 7, "archive.md"); // learn C# is now at line 7 and is the last of the file
    expect(diskLines("inbox.md")).toEqual([...INBOX.slice(0, 5), INBOX[6]!, INBOX[7]!, ""]);
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", INBOX[5]!, "", INBOX[8]!, ""]);
  });
});

/** Whether a path is there (lstat: a link that leads nowhere is an entry too). */
const exists = (path: string): boolean => {
  try {
    realpathSync(path);
    return true;
  } catch {
    return false;
  }
};

// ── where it lands (C-6, C-7) ─────────────────────────────────────────────────────────────────────────────

describe("#862: where the subtree lands (C-6, C-7)", () => {
  test("at the end of the file: after its last line, before the empty line that is its final newline; a blank line parts it from a last line that is not blank; its level is unchanged", async () => {
    const ed = await editor();
    openFixture(ed);
    await refile(ed, "inbox.md", 1, "note.md");
    expect(diskLines("note.md")).toEqual([...NOTE, "", ...BLOCK, ""]);
    expect(diskLines("note.md")[7]).toBe(INBOX[1]!); // the heading as it was: two marks
  });

  test("at the end of a file that does not end with a newline; an empty file; a file that ends with blank lines", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## a #todo\nnote\n", "noeol.md": "# T\nlast line", "empty.md": "", "blanks.md": "# T\n\n" });
    await refile(ed, "s.md", 0, "noeol.md");
    expect(readFileSync(inFolder("noeol.md"), "utf-8")).toBe("# T\nlast line\n\n## a #todo\nnote"); // no final newline before: none after
    // the source is left empty: it holds no task; R on the first row (the task of noeol.md now) with noeol.md is refused
    await ed.handleKey("Home");
    await ed.handleKey("R");
    await answer(ed, "noeol.md");
    expect(prompt(ed)).toBe("Refused: the destination is the file of the row (a heading is not filed into the file it stands in: noeol.md) — Refile (1 file not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    expect(readFileSync(inFolder("s.md"), "utf-8")).toBe("");
    openRaw(ed, { "s.md": "## a #todo\nnote\n", "empty.md": "" });
    await refile(ed, "s.md", 0, "empty.md");
    expect(diskLines("empty.md")).toEqual(["## a #todo", "note", ""]);
    openRaw(ed, { "s.md": "## a #todo\nnote\n", "blanks.md": "# T\n\n" });
    await refile(ed, "s.md", 0, "blanks.md");
    expect(diskLines("blanks.md")).toEqual(["# T", "", "## a #todo", "note", ""]); // the blank line that ended the file parts the block from T
  });

  test("under a heading: at the end of THAT heading's subtree, a blank line parting it from the line before and from the line after", async () => {
    const ed = await editor();
    openFixture(ed);
    await refile(ed, "inbox.md", 1, "note.md :: Work");
    expect(diskLines("note.md")).toEqual([...NOTE.slice(0, 3), "", ...BLOCK3, "", ...NOTE.slice(3), ""]);
    expect(status(ed)).toBe("Refiled: 1 heading to note.md (under Work)");
  });

  test("under a heading that is the last of the file: the subtree lands at the end of the file; under a heading whose subtree ends with a blank line: no second blank is added before", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## a #todo\nnote\n", "tail.md": "# T\n## Work\nits note\n", "blank.md": "## Work\nnote of work\n\n## Done\n" });
    await refile(ed, "s.md", 0, "tail.md :: Work");
    expect(diskLines("tail.md")).toEqual(["# T", "## Work", "its note", "", "### a #todo", "note", ""]);
    openRaw(ed, { "s.md": "## a #todo\nnote\n", "blank.md": "## Work\nnote of work\n\n## Done\n" });
    await refile(ed, "s.md", 0, "blank.md :: Work");
    expect(diskLines("blank.md")).toEqual(["## Work", "note of work", "", "### a #todo", "note", "", "## Done", ""]);
  });

  test("the level of the heading becomes the destination's level plus one, and every heading under it keeps its distance from it: none past six marks and none under one; the indent and what follows the marks stay", async () => {
    const ed = await editor();
    // a task of level 5 under a heading of level 1: the task to 2, its child of level 6 to 3; the organising heading that
    // follows it in the source is of the level of the task: it is its brother there, and it stays
    openRaw(ed, {
      "s.md": "#### four\n##### five #todo\n###### six #todo\n##### organise\n###### under organise\n",
      "d.md": "# Top\n## Part\n",
    });
    await refile(ed, "s.md", 1, "d.md :: Top");
    // Part is of level 2: it is inside the subtree of Top, and the block lands at the end of the file
    expect(diskLines("d.md")).toEqual(["# Top", "## Part", "", "## five #todo", "### six #todo", ""]);
    expect(diskLines("s.md")).toEqual(["#### four", "##### organise", "###### under organise", ""]);
    // an organising heading UNDER the task, with what is under it, is shifted with it
    openRaw(ed, { "s.md": "#### four\n##### five #todo\n###### organise\n####### a line of text\n", "d.md": "# Top\n" }); // the line of seven hashes is text: it is not shifted
    await refile(ed, "s.md", 1, "d.md :: Top");
    expect(diskLines("d.md")).toEqual(["# Top", "", "## five #todo", "### organise", "####### a line of text", ""]);
    // a task of level 2 under a heading of level 4: the task to 5, its child to 6, its grandchild stays at 6
    openRaw(ed, { "s.md": "## two #todo\n### three #todo\n#### four #todo\n", "d.md": "#### four\n" });
    await refile(ed, "s.md", 0, "d.md :: four");
    expect(diskLines("d.md")).toEqual(["#### four", "", "##### two #todo", "###### three #todo", "###### four #todo", ""]);
    // at the end of the file the levels are those they were; the indent and the closing marks stay
    openRaw(ed, { "s.md": "  ##  indented title ### #todo\nnote\n", "d.md": "# D\n## W\n" });
    await refile(ed, "s.md", 0, "d.md :: W");
    expect(diskLines("d.md")).toEqual(["# D", "## W", "", "  ###  indented title ### #todo", "note", ""]); // the indent of two spaces as it was
  });

  test("the first heading of the file with that name is the destination; the list offers the name once; a heading is named by its name or by its text without its tags", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## a #todo\n", "d.md": "# D\n## Twin\nfirst\n## Twin\nsecond\n## tagged #next\n" });
    expect(candidates(ed, "d.md ::").map((one) => one.display)).toEqual(["D", "Twin", "tagged #next"]);
    await refile(ed, "s.md", 0, "d.md :: Twin");
    expect(diskLines("d.md")).toEqual(["# D", "## Twin", "first", "", "### a #todo", "", "## Twin", "second", "## tagged #next", ""]); // one level under Twin
    openRaw(ed, { "s.md": "## a #todo\n", "d.md": "# D\n## tagged #next\n" });
    await refile(ed, "s.md", 0, "d.md :: tagged");
    expect(diskLines("d.md")).toEqual(["# D", "## tagged #next", "", "### a #todo", ""]); // one level under a heading of level 2
  });

  test("a file written with a carriage return at the end of its lines: the subtree lands with the line ends of the destination", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## cr task #todo\r\na note\r\n", "d.md": "# D\n## W\n" });
    await refile(ed, "s.md", 0, "d.md");
    expect(diskLines("d.md")).toEqual(["# D", "## W", "", "## cr task #todo", "a note", ""]);
    openRaw(ed, { "s.md": "## lf task #todo\na note\n", "d.md": "# D\r\n## W\r\n" });
    await refile(ed, "s.md", 0, "d.md");
    expect(diskLines("d.md")).toEqual(["# D\r", "## W\r", "\r", "## lf task #todo\r", "a note\r", ""]);
    expect(diskLines("s.md")).toEqual([""]); // the source was the subtree alone: written back empty, as it ended
    openRaw(ed, { "s.md": "## cr task #todo\r\na note\r\n## stays #next\r\n", "d.md": "# D\n" });
    await refile(ed, "s.md", 0, "d.md");
    expect(diskLines("s.md")).toEqual(["## stays #next\r", ""]); // a line that stays keeps its carriage return
  });

  test("a source IN A BUFFER left with the subtree alone holds the text the disk would hold: one empty line, no text", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## alone #todo\nits note\n", "archive.md": "# Archive\nold text\n" });
    withBuffer(ed, "s.md");
    await refile(ed, "s.md", 0, "archive.md");
    expect(bufferLines(ed, "s.md")).toEqual(["", ""]); // the buffer keeps the final newline the file ended with
    expect(inBuffer(ed, "s.md", "(buffer-text)")).toBe("\n");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", "## alone #todo", "its note", ""]);
  });

  test("a destination IN A BUFFER written with carriage returns: the subtree lands with the line ends of the destination, in the buffer too", async () => {
    const ed = await editor();
    openRaw(ed, { "s.md": "## lf task #todo\na note\n", "d.md": "# D\r\n## W\r\n" });
    withBuffer(ed, "d.md");
    await refile(ed, "s.md", 0, "d.md");
    expect(bufferLines(ed, "d.md")).toEqual(["# D\r", "## W\r", "\r", "## lf task #todo\r", "a note\r", ""]); // every line of the subtree takes the carriage return of the destination
    expect(diskLines("s.md")).toEqual([""]); // the source, in no buffer, is written on the disk
  });
});

// ── where the move goes, and the undo (C-9, C-10) ─────────────────────────────────────────────────────────

describe("#862: where the move goes (C-9)", () => {
  test("the destination at the end of a file no buffer holds is APPENDED: the primitive of the append is asked and the whole file is not rewritten; the source no buffer holds is written whole", async () => {
    const ed = await editor();
    openFixture(ed);
    const calls: string[] = [];
    record(ed, "append-file", calls);
    record(ed, "write-file-content", calls);
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(calls).toEqual([`append-file:${inFolder("archive.md")}`, `write-file-content:${inFolder("inbox.md")}`]); // the destination first, the source after
  });

  test("the destination is an EMPTY file a buffer holds: the subtree lands in the buffer, not saved; the disk is still empty; one step of undo gives the empty buffer back", async () => {
    const ed = await editor();
    openRaw(ed, { ...Object.fromEntries(Object.keys(FILES).map((name) => [name, file(name)])), "empty.md": "" });
    withBuffer(ed, "empty.md");
    await refile(ed, "inbox.md", 1, "empty.md");
    expect(bufferLines(ed, "empty.md")).toEqual([...INBOX.slice(1, 5)]); // the subtree, and no final newline: the empty file did not end with one, and still does not
    expect(modified(ed, "empty.md")).toEqual([true]);
    expect(diskLines("empty.md")).toEqual([""]); // the disk is not written
    expect(inBuffer(ed, "empty.md", "(undo-history-count)")).toBe(1);
    inBuffer(ed, "empty.md", "(undo)");
    expect(bufferLines(ed, "empty.md")).toEqual([""]); // the buffer is empty again
  });

  test("a destination under a heading, in a file no buffer holds, is written whole; a source in a buffer is not written on the disk", async () => {
    const ed = await editor();
    openFixture(ed);
    const calls: string[] = [];
    record(ed, "append-file", calls);
    record(ed, "write-file-content", calls);
    withBuffer(ed, "inbox.md");
    await refile(ed, "inbox.md", 1, "note.md :: Work");
    expect(calls).toEqual([`write-file-content:${inFolder("note.md")}`]); // the source is in a buffer: the disk under it is not written
    expect(bufferLines(ed, "inbox.md")).toEqual([INBOX[0]!, ...INBOX.slice(5), ""]);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
  });

  test("a source in a buffer: the buffer holds the move and keeps its changes NOT SAVED; the disk under it is as it was", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "inbox.md");
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(bufferLines(ed, "inbox.md")).toEqual([INBOX[0]!, ...INBOX.slice(5), ""]);
    expect(modified(ed, "inbox.md")).toEqual([true]);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
    expect(readFileSync(inFolder("archive.md"), "utf-8")).toBe(`${text([...ARCHIVE, "", ...BLOCK])}\n`); // the destination, on the disk
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md (in 1 buffer not saved: save it, then g reads the files again)");
  });

  test("a destination in a buffer: the move goes into the buffer, which stays not saved; the disk under it is as it was", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "archive.md");
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(bufferLines(ed, "archive.md")).toEqual([...ARCHIVE, "", ...BLOCK, ""]);
    expect(modified(ed, "archive.md")).toEqual([true]);
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, ""]);
    expect(diskLines("inbox.md")).toEqual([INBOX[0]!, ...INBOX.slice(5), ""]); // the source, on the disk
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md (in 1 buffer not saved: save it, then g reads the files again)");
  });

  test("the two files in a buffer: neither is written on the disk; the status line names the two buffers not saved; the view is the buffer current after, with its cursor on the row", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "inbox.md");
    withBuffer(ed, "note.md");
    const calls: string[] = [];
    record(ed, "append-file", calls);
    record(ed, "write-file-content", calls);
    await refile(ed, "inbox.md", 1, "note.md :: Work");
    expect(calls).toEqual([]);
    expect(bufferLines(ed, "inbox.md")).toEqual([INBOX[0]!, ...INBOX.slice(5), ""]);
    expect(bufferLines(ed, "note.md")).toEqual([...NOTE.slice(0, 3), "", ...BLOCK3, "", ...NOTE.slice(3), ""]);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
    expect(diskLines("note.md")).toEqual([...NOTE, ""]);
    expect(status(ed)).toBe("Refiled: 1 heading to note.md (under Work; in 2 buffers not saved: save them, then g reads the files again)");
    expect(current(ed)).toBe(VIEW_BUFFER);
    expect(cursor(ed)[0]).toBe(lineOfRow(ed, "note.md", 4));
  });

  test("a source open with changes not saved ABOVE the task: the heading is not where the view scanned it, and the refile is refused with the word for the buffer", async () => {
    const ed = await editor();
    openFixture(ed);
    // a line typed in the buffer of the source ABOVE the task: the task is at another line in the buffer than in the scan
    withBuffer(ed, "inbox.md", '(progn (buffer-replace-range 0 0 0 0 "typed, not saved\n") nil)');
    await refile(ed, "inbox.md", 1, "archive.md");
    // the view scanned the disk: on the disk the heading of the task is at line 1, where the buffer now holds `# Inbox`
    expect(prompt(ed)).toBe("Refused: inbox.md: the heading at line 2 is not the one the view scanned (the buffer holds changes the view has not read: save it, then g reads the files again) — Refile: ");
    await ed.handleKey("Escape");
    expect(bufferLines(ed, "inbox.md").slice(0, 3)).toEqual(["typed, not saved", "# Inbox", INBOX[1]!]);
  });

  test("a source whose buffer holds changes not saved BELOW the task asks nothing: the heading is where the view scanned it, and the move is made in the buffer", async () => {
    const ed = await editor();
    openFixture(ed);
    // two lines typed after the last task of the buffer: the view reads the disk, and the heading of the task is at the line the view scanned
    withBuffer(ed, "inbox.md", '(progn (buffer-replace-range 8 (length (buffer-line 8)) 8 (length (buffer-line 8)) "\\n\\ntyped after the tasks") (cursor-move 0 0) nil)');
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(bufferLines(ed, "inbox.md")).toEqual([INBOX[0]!, ...INBOX.slice(5), "", "typed after the tasks", ""]);
    expect(modified(ed, "inbox.md")).toEqual([true]);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md (in 1 buffer not saved: save it, then g reads the files again)");
  });
});

describe("#862: the undo of the move (C-10)", () => {
  test("the source and the destination in a buffer are TWO steps, one in each buffer; u gives the lines back at once and redo makes the move again", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "inbox.md");
    withBuffer(ed, "archive.md");
    const count = (file: string): number => inBuffer(ed, file, "(undo-history-count)") as number;
    expect(count("inbox.md")).toBe(0);
    expect(count("archive.md")).toBe(0);
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(count("inbox.md")).toBe(1);
    expect(count("archive.md")).toBe(1);
    // u in the buffer of the destination, by the key: its lines are as they were
    executeTlisp(ed, `(progn (buffer-switch-silent ${lit(inFolder("archive.md"))}) (cursor-move 0 0) nil)`);
    await ed.handleKey("u");
    expect((js(ed, "(buffer-text)") as string).split("\n")).toEqual([...ARCHIVE, ""]);
    // u in the buffer of the source: its lines are back
    executeTlisp(ed, `(progn (buffer-switch-silent ${lit(inFolder("inbox.md"))}) (cursor-move 0 0) nil)`);
    await ed.handleKey("u");
    expect((js(ed, "(buffer-text)") as string).split("\n")).toEqual([...INBOX, ""]);
    // redo in each: the move is made again
    await ed.handleKey("C-r");
    expect((js(ed, "(buffer-text)") as string).split("\n")).toEqual([INBOX[0]!, ...INBOX.slice(5), ""]);
    executeTlisp(ed, `(progn (buffer-switch-silent ${lit(inFolder("archive.md"))}) (cursor-move 0 0) nil)`);
    await ed.handleKey("C-r");
    expect((js(ed, "(buffer-text)") as string).split("\n")).toEqual([...ARCHIVE, "", ...BLOCK, ""]);
    executeTlisp(ed, `(buffer-switch-silent ${lit(VIEW_BUFFER)})`);
  });

  test("two rows of ONE buffer are one edit of that buffer: one step, and u gives every line back at once", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "inbox.md");
    goto(ed, "inbox.md", 5);
    await ed.handleKey("x");
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    expect(lines(ed)[0]).toBe("Marked: 2 rows"); // the setup proves its two marks
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(inBuffer(ed, "inbox.md", "(undo-history-count)")).toBe(1);
    expect(bufferLines(ed, "inbox.md")).toEqual([INBOX[0]!, INBOX[6]!, INBOX[7]!, INBOX[8]!, ""]);
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", INBOX[5]!, "", ...BLOCK, ""]); // in the order they were marked
    inBuffer(ed, "inbox.md", "(undo)");
    expect(bufferLines(ed, "inbox.md")).toEqual([...INBOX, ""]);
  });

  test("a file no buffer holds has no undo: its history stays empty and the prompt said so before the move", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 1);
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile (1 file not open in the editor: no undo): ");
    await answer(ed, "archive.md");
    withBuffer(ed, "inbox.md");
    expect(inBuffer(ed, "inbox.md", "(undo-history-count)")).toBe(0);
  });
});

// ── the view after the move (C-11) ────────────────────────────────────────────────────────────────────────

describe("#862: the view after the move (C-11)", () => {
  test("the row stands under its new file at its new line, its subtask under it; the rows of the source after the cut stand at their new lines; every other row is as it was; the cursor is on the row", async () => {
    const ed = await editor();
    openFixture(ed);
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(rowsOf(ed)).toEqual([
      ["archive.md", 3, "todo", ["tmax"]],
      ["archive.md", 5, "todo", []], // the subtask went with its parent
      ["note.md", 4, "todo", ["learning"]],
      ["note.md", 5, "todo", []],
      ["sub/deep.md", 0, "todo", []],
      ["inbox.md", 1, "next", ["errand"]], // the rows after the cut, at their new lines
      ["note.md", 2, "next", ["tmax"]],
      ["inbox.md", 4, "doing", []],
    ]);
    expect(cursor(ed)).toEqual([lineOfRow(ed, "archive.md", 3), 0]);
    expect(lines(ed)[0]).toBe("Datatable: " + folder + " (8 tasks)"); // the task moved is a task still
  });

  test("under a heading: the levels the scan reads are those written; the rows after the place in the destination stand at their new lines", async () => {
    const ed = await editor();
    openFixture(ed);
    await refile(ed, "inbox.md", 1, "note.md :: Work");
    expect(rowsOf(ed)).toEqual([
      ["note.md", 4, "todo", ["tmax"]],
      ["note.md", 6, "todo", []],
      ["note.md", 10, "todo", ["learning"]],
      ["note.md", 11, "todo", []],
      ["sub/deep.md", 0, "todo", []],
      ["inbox.md", 1, "next", ["errand"]], // the rows of the source after the cut, at their new lines
      ["note.md", 2, "next", ["tmax"]],
      ["inbox.md", 4, "doing", []],
    ]);
    expect(cursor(ed)).toEqual([lineOfRow(ed, "note.md", 4), 0]); // the heading moved: line 4 of note.md (one under Work, which is of level 2)
  });

  test("into a buffer not saved: the second line of the view names the buffer; the row is in the view, read from the buffer", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "archive.md");
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(lines(ed)[1]).toBe("Not saved, so not in the datatable (the view reads the disk): " + inFolder("archive.md")); // under the title of the view
    expect(rowsOf(ed)[0]).toEqual(["archive.md", 3, "todo", ["tmax"]]);
  });

  test("a filter that keeps the row no more hides it, as after any change; the filter stands", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 5);
    await ed.handleKey("/");
    await answer(ed, "next");
    expect(rowsOf(ed).map(([file, line]) => `${file}:${line}`)).toEqual(["inbox.md:5", "note.md:2"]);
    await refile(ed, "inbox.md", 5, "archive.md");
    expect(rowsOf(ed).map(([file, line]) => `${file}:${line}`)).toEqual(["archive.md:3", "note.md:2"]); // the task refiled is a next one: it stands under archive.md, before note.md
    expect(lines(ed)[0]).toBe("Filter: next (2 of 8 tasks)");
    openFixture(ed);
    await ed.handleKey("\\"); // the filter of the first part stands: cleared
    expect(rowsOf(ed)).toEqual(VIEW); // the setup proves its view
    goto(ed, "inbox.md", 1);
    await ed.handleKey("/");
    await answer(ed, "todo");
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(rowsOf(ed).map(([file, line]) => `${file}:${line}`)).toEqual(["archive.md:3", "archive.md:5", "note.md:4", "note.md:5", "sub/deep.md:0"]); // the subtask went with its parent
  });
});

// ── marked rows refile together (C-12) ────────────────────────────────────────────────────────────────────

describe("#862: marked rows refile together (C-12)", () => {
  test("two rows marked in two files move to the destination, in the order they were marked; the marks are cleared", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "note.md", 2);
    await ed.handleKey("x");
    goto(ed, "inbox.md", 5);
    await ed.handleKey("x");
    expect(lines(ed)[0]).toBe("Marked: 2 rows");
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile 2 rows (2 files not open in the editor: no undo): ");
    await answer(ed, "archive.md");
    expect(promptOpen(ed)).toBe(false);
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", NOTE[2]!, "", INBOX[5]!, ""]); // in the order they were marked
    expect(diskLines("inbox.md")).toEqual([...INBOX.slice(0, 5), INBOX[6]!, INBOX[7]!, INBOX[8]!, ""]);
    expect(diskLines("note.md")).toEqual([NOTE[0]!, NOTE[1]!, NOTE[3]!, NOTE[4]!, NOTE[5]!, ""]);
    expect(marksCount(ed)).toBe(0);
    expect(lines(ed)[0]).not.toContain("Marked");
    expect(status(ed)).toBe("Refiled: 2 headings to archive.md");
    expect(cursor(ed)).toEqual([lineOfRow(ed, "archive.md", 3), 0]); // the first task refiled: note.md:2, marked first, lands on the third line of archive.md
  });

  test("two rows of ONE file: one edit of that file; they land in the order they were marked; the file loses both subtrees", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "inbox.md");
    goto(ed, "inbox.md", 5);
    await ed.handleKey("x");
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    await ed.handleKey("R");
    await answer(ed, "archive.md");
    expect(inBuffer(ed, "inbox.md", "(undo-history-count)")).toBe(1);
    expect(bufferLines(ed, "inbox.md")).toEqual([INBOX[0]!, INBOX[6]!, INBOX[7]!, INBOX[8]!, ""]);
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", INBOX[5]!, "", ...BLOCK, ""]);
    expect(status(ed)).toBe("Refiled: 2 headings to archive.md (in 1 buffer not saved: save it, then g reads the files again)");
  });

  test("a row marked that stands UNDER another marked row moves once, with the outer row: the prompt says how many go along, the status line says it after, and the subtree lands once", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    goto(ed, "inbox.md", 3);
    await ed.handleKey("x");
    expect(lines(ed)[0]).toBe("Marked: 2 rows");
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile 1 row (1 row under it goes along; 1 file not open in the editor: no undo): ");
    await answer(ed, "archive.md");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", ...BLOCK, ""]);
    expect(diskLines("inbox.md")).toEqual([INBOX[0]!, ...INBOX.slice(5), ""]);
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md (1 row under it went along)");
    expect(marksCount(ed)).toBe(0);
    expect(rowsOf(ed).filter(([file, line]) => file === "archive.md")).toEqual([["archive.md", 3, "todo", ["tmax"]], ["archive.md", 5, "todo", []]]);
  });

  test("two rows marked and one under them: the prompt counts the outer rows and says how many go along", async () => {
    const ed = await editor();
    openFixture(ed);
    for (const [file, line] of [["inbox.md", 1], ["inbox.md", 3], ["inbox.md", 5]] as const) {
      goto(ed, file, line);
      await ed.handleKey("x");
    }
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile 2 rows (1 row under them goes along; 1 file not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    expect(marksCount(ed)).toBe(3); // a cancel keeps every mark
  });

  test("with rows marked, R on a row that is NOT marked refiles the marked rows alone", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 5);
    await ed.handleKey("x");
    goto(ed, "note.md", 4);
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile 1 row (1 file not open in the editor: no undo): ");
    await answer(ed, "archive.md");
    expect(diskLines("note.md")).toEqual([...NOTE, ""]);
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", INBOX[5]!, ""]);
    expect(cursor(ed)).toEqual([lineOfRow(ed, "archive.md", 3), 0]);
  });

  test("rows marked that the filter keeps out of the view are refiled too", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    goto(ed, "inbox.md", 5);
    await ed.handleKey("/");
    await answer(ed, "next");
    expect(lines(ed)[0]).toBe("Marked: 1 row (1 not shown)");
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile 1 row (1 file not open in the editor: no undo): ");
    await answer(ed, "archive.md");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", ...BLOCK, ""]);
    expect(marksCount(ed)).toBe(0);
    expect(rowsOf(ed).map(([file, line]) => `${file}:${line}`)).toEqual(["inbox.md:1", "note.md:2"]); // the next of inbox.md stands at its new line
  });
});

// ── nothing moves on a refusal; a failure loses nothing (C-13) ─────────────────────────────────────────────

describe("#862: nothing moves on a refusal; a failure loses nothing (C-13)", () => {
  test("a heading changed on the disk since the view was built refuses the WHOLE refile: another heading on the line; a line that is no heading; why names the file and the line", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    goto(ed, "note.md", 4);
    await ed.handleKey("x");
    writeFileSync(inFolder("inbox.md"), `${text([INBOX[0]!, "## another heading #todo", ...INBOX.slice(2)])}\n`);
    await ed.handleKey("R");
    await answer(ed, "archive.md");
    expect(prompt(ed)).toBe("Refused: inbox.md: the heading at line 2 is not the one the view scanned (the file changed since the view was built: g reads it again) — Refile 2 rows (2 files not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, ""]); // nothing moved in the destination
    expect(diskLines("note.md")).toEqual([...NOTE, ""]); // nor in the other source
    expect(marksCount(ed)).toBe(2);
    openFixture(ed);
    writeFileSync(inFolder("inbox.md"), `${text([INBOX[0]!, "not a heading any more", ...INBOX.slice(2)])}\n`);
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(prompt(ed)).toBe("Refused: inbox.md: the heading at line 2 is not the one the view scanned (the file changed since the view was built: g reads it again) — Refile 2 rows (2 files not open in the editor: no undo): "); // the two rows marked above are marked still
    await ed.handleKey("Escape");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, ""]);
  });

  test("the destination first and the sources after: when the write of a source fails after the destination took the block, the text is in both places and in none lost", async () => {
    const ed = await editor();
    openFixture(ed);
    const calls: string[] = [];
    ed.getInterpreter().defineBuiltin("write-file-content", (args: TLispValue[]) => {
      calls.push(`write-file-content:${String(args[0]!.value)}`);
      return Either.left(createValidationError("FormatError", "the disk is full"));
    });
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(calls).toEqual([`write-file-content:${inFolder("inbox.md")}`]); // asked for the source after the destination was appended
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", ...BLOCK, ""]);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]); // the source still holds the subtree
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md; inbox.md not written: the disk is full (the heading is in both files)");
  });

  test("the write into the destination's BUFFER fails: the word names the file that did not take the text, and nothing is lost", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "archive.md");
    let edits = 0;
    ed.getInterpreter().defineBuiltin("buffer-replace-range", (args: TLispValue[]) => {
      edits += 1;
      return Either.left(createValidationError("FormatError", "the buffer is gone"));
    });
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md (in 1 buffer not saved: save it, then g reads the files again); archive.md not written: the buffer is gone (the heading is in both files)");
    expect(bufferLines(ed, "archive.md")).toEqual([...ARCHIVE, ""]); // the buffer of the destination took nothing
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]); // the sources are not begun
  });

  test("the append of the destination fails: the word names the file, and the sources are not begun", async () => {
    const ed = await editor();
    openFixture(ed);
    ed.getInterpreter().defineBuiltin("append-file", () => Either.left(createValidationError("FormatError", "the disk is full")));
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md; archive.md not written: the disk is full (the heading is in both files)");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, ""]);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
  });

  test("the edit of a source's BUFFER fails after the destination took the block: the text is in both places, and the word says so", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "inbox.md");
    let edits = 0;
    ed.getInterpreter().defineBuiltin("buffer-replace-range", (args: TLispValue[]) => {
      edits += 1;
      return Either.left(createValidationError("FormatError", "the buffer is gone"));
    });
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md (in 1 buffer not saved: save it, then g reads the files again); inbox.md not written: the buffer is gone (the heading is in both files)");
    expect(bufferLines(ed, "inbox.md")).toEqual([...INBOX, ""]); // the source's buffer still holds the subtree
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, "", ...BLOCK, ""]); // the destination, on the disk, took the block before the failure
  });

  test("after a failed write the marks of the rows still at their lines stay; a second refile files them and the marks are cleared", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 5);
    await ed.handleKey("x");
    ed.getInterpreter().defineBuiltin("write-file-content", () => Either.left(createValidationError("FormatError", "the disk is full")));
    await refile(ed, "inbox.md", 5, "archive.md");
    expect(status(ed)).toBe("Refiled: 1 heading to archive.md; inbox.md not written: the disk is full (the heading is in both files)");
    expect(marksCount(ed)).toBe(1); // the row is still at its line in the file that was not written
    expect(rowsOf(ed).some(([f, l]) => f === "inbox.md" && l === 5)).toBe(true); // the view read the files again: the row stands, and its mark stands
    ed.getInterpreter().defineBuiltin("write-file-content", (args: TLispValue[]) => Either.right(createNil()));
    await refile(ed, "inbox.md", 5, "archive.md");
    expect(diskLines("archive.md").filter((line) => line === INBOX[5]!).length).toBe(2); // the second refile files the row again: the text was in both files, and now the destination holds two copies
    expect(marksCount(ed)).toBe(0); // the marks are cleared after a move
  });

  test("when the destination took a marked row and the write of another source fails, the mark of the row that moved is gone and the mark of the row still at its line stays", async () => {
    const ed = await editor();
    openRaw(ed, { ...Object.fromEntries(Object.keys(FILES).map((name) => [name, file(name)])), "second.md": "## a task of a second file #todo\n" });
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    goto(ed, "second.md", 0);
    await ed.handleKey("x");
    // the sources are written in the order the rows were marked: inbox.md first (its write stands), second.md after (it fails)
    ed.getInterpreter().defineBuiltin("write-file-content", (args: TLispValue[]) => {
      if (String(args[0]!.value).endsWith("second.md")) return Either.left(createValidationError("FormatError", "the disk is full"));
      writeFileSync(String(args[0]!.value), String(args[1]!.value), "utf-8"); // the write that stands is made for real
      return Either.right(createNil());
    });
    await refile(ed, "inbox.md", 5, "archive.md"); // R on a row that is not marked refiles the marked rows
    expect(status(ed)).toBe("Refiled: 2 headings to archive.md; second.md not written: the disk is full (the heading is in both files)");
    expect(diskLines("inbox.md")).toEqual([INBOX[0]!, ...INBOX.slice(5), ""]); // the first source was written: its marked row moved (the row at line 5, not marked, stays)
    expect(diskLines("second.md")).toEqual(["## a task of a second file #todo", ""]); // the second source was not written
    expect(diskLines("archive.md").filter((line) => line === INBOX[1]).length).toBe(1); // the destination took the first row; the second never reached it
    expect(marks(ed)).toEqual([[inFolder("second.md"), 0]]); // the mark of the row that moved is gone; the mark of the row still at its line stays
  });

  test("the order of the writes with the edit of a buffer: the destination's buffer first, the source's file after; no append and no insert on this move", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "archive.md");
    const calls: string[] = [];
    record(ed, "append-file", calls);
    record(ed, "write-file-content", calls);
    record(ed, "buffer-replace-range", calls, () => "buffer-replace-range");
    record(ed, "buffer-insert", calls, () => "buffer-insert");
    await refile(ed, "inbox.md", 1, "archive.md");
    const firstBufferCall = calls.findIndex((name) => name.startsWith("buffer-"));
    const sourceWrite = calls.indexOf(`write-file-content:${inFolder("inbox.md")}`);
    expect(firstBufferCall).toBeGreaterThanOrEqual(0);
    expect(sourceWrite).toBeGreaterThan(firstBufferCall); // the edit of the destination's buffer first, the source's file after
  });

  test("a refusal asks no primitive of a write: everything is checked before the first write", async () => {
    const ed = await editor();
    openFixture(ed);
    const calls: string[] = [];
    record(ed, "append-file", calls);
    record(ed, "write-file-content", calls);
    record(ed, "buffer-replace-range", calls, () => "buffer-replace-range");
    record(ed, "buffer-insert", calls, () => "buffer-insert");
    await refile(ed, "inbox.md", 1, "note.md :: No such heading");
    expect(prompt(ed)).toContain("Refused:");
    await ed.handleKey("Escape");
    await refile(ed, "inbox.md", 1, "inbox.md"); // the file of the row
    expect(prompt(ed)).toContain("Refused:");
    await ed.handleKey("Escape");
    expect(calls).toEqual([]); // nothing was written on the way to either refusal
  });

  test("the file of a marked ROW that cannot be read refuses the whole refile: nothing moves, the marks stay, the answer is not kept", async () => {
    const ed = await editor();
    openFixture(ed);
    goto(ed, "inbox.md", 1);
    await ed.handleKey("x");
    const { unlinkSync } = await import("node:fs");
    unlinkSync(inFolder("inbox.md")); // a file of a row that is not there any more
    await refile(ed, "note.md", 2, "archive.md");
    expect(prompt(ed)).toBe("Refused: the file inbox.md cannot be read — Refile 1 row (1 file not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, ""]);
    expect(diskLines("note.md")).toEqual([...NOTE, ""]); // the files of the view are read from the disk: the refusal moved nothing
    expect(marksCount(ed)).toBe(1);
    expect(history(ed)).toEqual([]); // the answer was refused: not kept
  });

  test("a read-only buffer that holds the source, or the destination, refuses the whole refile; nothing moves", async () => {
    const ed = await editor();
    openFixture(ed);
    withBuffer(ed, "inbox.md", "(buffer-set-read-only t)");
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(prompt(ed)).toBe("Refused: inbox.md: the buffer is read-only — Refile: ");
    await ed.handleKey("Escape");
    expect(diskLines("archive.md")).toEqual([...ARCHIVE, ""]);
    expect(bufferLines(ed, "inbox.md")).toEqual([...INBOX, ""]);
    openFixture(ed);
    withBuffer(ed, "archive.md", "(buffer-set-read-only t)");
    await refile(ed, "inbox.md", 1, "archive.md");
    expect(prompt(ed)).toBe("Refused: archive.md: the buffer is read-only — Refile: "); // the file of the row is open (the buffer of the first part): nothing is said of a file not open
    await ed.handleKey("Escape");
    expect(bufferLines(ed, "archive.md")).toEqual([...ARCHIVE, ""]);
    expect(diskLines("inbox.md")).toEqual([...INBOX, ""]);
  });
});

// ── the status line and the history (C-14, C-15) ──────────────────────────────────────────────────────────

describe("#862: the status line and the history (C-14, C-15)", () => {
  test("the destination that moved something is kept in the history; M-p walks it in a later prompt; a refused answer is not kept", async () => {
    const ed = await editor();
    openFixture(ed);
    await refile(ed, "inbox.md", 5, "archive.md");
    expect(history(ed)).toEqual(["archive.md"]);
    await refile(ed, "inbox.md", 1, "daily.md");
    expect(history(ed)).toEqual(["archive.md"]); // refused: not kept
    await ed.handleKey("Escape");
    await refile(ed, "inbox.md", 1, "note.md :: Work");
    expect(history(ed)).toEqual(["archive.md", "note.md :: Work"]);
    goto(ed, "note.md", 10);
    await ed.handleKey("R");
    expect(prompt(ed)).toBe("Refile (1 file not open in the editor: no undo): ");
    await ed.handleKey("M-p");
    expect(input(ed)).toBe("note.md :: Work");
    await ed.handleKey("M-p");
    expect(input(ed)).toBe("archive.md");
    await ed.handleKey("M-n");
    expect(input(ed)).toBe("note.md :: Work");
    await ed.handleKey("Escape");
  });
});

// ── the manual (C-17) ───────────────────────────────────────────────────────────────────────────────────────

describe("#862: the manual (C-17)", () => {
  test("the chapter of the datatable has a section on the refile whose phrases the row reads; the built Info file holds them; no example names a path of a user's journal", () => {
    const root = join(import.meta.dir, "../..");
    const source = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf-8");
    const built = readFileSync(join(root, "docs/tmax/tmax.info"), "utf-8");
    const start = source.indexOf("@node The refile");
    expect(start).toBeGreaterThan(source.indexOf("@chapter The Markdown Datatable"));
    // the manual breaks its lines at about seventy columns: the phrases are matched with its blanks folded
    const section = source.slice(start, source.indexOf("The folders are set in the init file", start)).replace(/\s+/g, " ");
    for (const phrase of [
      "@section The refile",
      "@kbd{R} moves a task to another file of the folder set",
      "(@code{markdown-datatable-refile})",
      "Enter moves the heading @emph{with everything under it}",
      "it becomes one level deeper than that heading",
      "the blank lines that stood above the heading go with it",
      "a file no buffer holds is written on the disk",
      "is appended: the other lines of the file are not rewritten",
      "carries @code{not open: no undo}",
      "one step of the undo history",
      "The file the task stands in is refused as a destination",
      "A text typed narrows the list, fuzzy and without regard to",
      "@kbd{Tab} puts the file, or the file and the heading, under the",
    ]) {
      expect(section, phrase).toContain(phrase);
    }
    // the words that said that no key moves a heading are gone or still true: the section says that the view edits and moves, and never deletes or saves
    expect(source).toContain("Two keys change a file from the view"); // the sentence the refile made true
    expect(source).not.toContain("The view edits tags only");
    for (const word of ["The refile", "not open: no undo", "markdown-datatable-refile"]) expect(built).toContain(word);
    for (const file of ["src/tlisp/core/commands/markdown/datatable.tlisp", "docs/tmax/tmax.texinfo", "docs/tmax/tmax.info"]) {
      expect(readFileSync(join(root, file), "utf-8"), file).not.toContain("md-journal");
    }
  });
});
