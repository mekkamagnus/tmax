/**
 * @file markdown-datatable-860.test.ts
 * @description #860 (RFC-063, sections 13.6 and 16): the datatable, piece 2b — the tags of a row edited in the
 * minibuffer. `t` opens the tags of the row as words; the prompt completes over every tag the view scanned; Enter
 * writes them to the ONE line of the heading — through the buffer that holds the file, else to the file on the
 * disk; `x` and `X` mark and unmark rows, and `t` edits every marked row at once. The write undoes in one step
 * where there is a buffer; the row keeps its place.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`). The expected
 * values are written HERE, from the TABLES of the fixture and never read from the code of the view. The measure on
 * the FILE OF THE USER (a copy) is the record's, not a row here: the file of the user is living, and a row of the
 * suite never reads it.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalIO } from "../../src/core/types.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { MockTerminal } from "../mocks/terminal.ts";

// ── the fixture ──────────────────────────────────────────────────────────────────────────────────────────────

/** The lines of `daily.md`. */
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

/** The tasks of the fixture under the default list, in the order of the view, each as (its file, the line of its heading, its state, its scope tags), written by hand from the two tables. */
const VIEW_ROWS: [string, number, string, string[]][] = [
  ["daily.md", 0, "todo", ["tmax"]],
  ["note.md", 2, "todo", ["learning"]],
  ["daily.md", 1, "next", ["errand"]],
  ["note.md", 0, "next", ["tmax"]],
  ["daily.md", 3, "doing", []],
  ["daily.md", 2, "completed", ["tmax"]],
  ["note.md", 1, "cancelled", []],
];
/** The tags the prompt offers, in their order: the states as the list names them, then the scope tags in their order of first appearance over the tasks in the order of the files. */
const KNOWN = ["todo", "next", "doing", "completed", "cancelled", "tmax", "errand", "learning"];
const CONFIRM = "No state tag: the heading is no task any more and leaves the view. y writes it; anything else changes nothing: ";

const VIEW = "*Datatable*";
const M = "editor/commands/markdown/datatable";
const HISTORY = "markdown-datatable-tags-history";

let folder = "";
const inFolder = (...parts: string[]): string => join(folder, ...parts);
const removeFixture = (path: string): void => {
  if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-datatable860-"))) throw new Error(`refused to remove "${path}"`);
  rmSync(path, { recursive: true, force: true });
};

const writeFixture = (): void => {
  removeFixture(folder);
  mkdirSync(folder, { recursive: true });
  writeFileSync(inFolder("daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
  writeFileSync(inFolder("note.md"), `${NOTE.join("\n")}\n`, "utf-8");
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
const lit = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")}"`;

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
const disk = (name: string): string => readFileSync(inFolder(name), "utf-8");
const history = (ed: Editor): unknown => js(ed, `(editor/completion/minibuffer/minibuffer-history-values "${HISTORY}")`);

const fixtures: EditorFixture[] = [];

/** One editor of the process on a terminal of 80 x 30 cells, the markdown commands loaded. */
const editor = async (): Promise<Editor> => {
  const fixture = await createEditorFixture({ terminal: new MockTerminal() as TerminalIO });
  fixtures.push(fixture);
  executeTlisp(fixture.editor, '(require-module "editor/commands/markdown")');
  return fixture.editor;
};

/** The datatable on the folder of the fixture. */
const open = (ed: Editor, dir: string = folder): void => {
  executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(dir)}))`);
  executeTlisp(ed, `(${M}/markdown-datatable)`);
};

/** The datatable on a folder that holds ONE file, written as it is given (no newline added). */
const openRaw = (ed: Editor, name: string, text: string): void => {
  const dir = inFolder(`one-${name}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.md`), text, "utf-8");
  open(ed, dir);
};

/** The tasks the view names, read from the rows it built: (its file from the folder of the fixture, the line of its heading, its state, its scope tags), in the order of the view. */
const rowsOf = (ed: Editor): [string, number, string, string[]][] =>
  (js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { file: string; line: number; state?: string; tags?: string[] }][])
    .map(([first, , task]) => [task.file.slice(folder.length + 1), task.line, (task.state ?? "") as string, (task.tags ?? []) as string[]] as [string, number, string, string[]]);

/** The number of the first line of the row of the task (its file from the folder of the fixture, the line of its heading), or -1 when the view holds no such row. */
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

/** What the first line of a row shows: its star, the word of its state, the band of its file, its tags (as names), read from the text of the view. */
const shown = (ed: Editor, file: string, line: number): { star: boolean; state: string; file: string; tags: string[] } => {
  const text = lines(ed)[lineOfRow(ed, file, line)]!;
  const match = /^(\*| ) +([A-Z]+) +(\S+:) +(.*?)(?: +((?::[A-Za-z0-9_-]+)+:))?$/.exec(text);
  if (!match) throw new Error(`a row of the view has another shape: ${JSON.stringify(text)}`);
  return {
    star: match[1] === "*",
    state: match[2]!,
    file: match[3]!,
    tags: match[5] ? match[5].slice(1, -1).split(":") : [],
  };
};

/** Types a text into the prompt, one key by one (a char by the name the handler gives it). */
const type = async (ed: Editor, text: string): Promise<void> => {
  for (const char of text) await ed.handleKey(char);
};

/** Takes every character off the input of the prompt, by Backspace. */
const clear = async (ed: Editor): Promise<void> => {
  const count = input(ed).length; // read once: the input grows shorter at every Backspace
  for (let i = 0; i < count; i++) await ed.handleKey("Backspace");
  expect(input(ed)).toBe("");
};

/** Clears the input of the prompt, types a text and presses Enter. */
const answer = async (ed: Editor, text: string): Promise<void> => {
  await clear(ed);
  if (text.length > 0) await type(ed, text);
  await ed.handleKey("Enter");
};

/** The values (and the names shown) of the candidates of the prompt for an input, through the table the prompt asks by name. */
const candidates = (ed: Editor, text: string): { value: string; display: string }[] =>
  js(ed, `(${M}/markdown-datatable-tags-table ${lit(text)} "all-completions")`) as { value: string; display: string }[];

/** Opens the file of the fixture in a buffer and comes back to the view: the cursor stays where it was in the view. */
const withBuffer = (ed: Editor, file: string, more: string = "nil"): void => {
  executeTlisp(ed, `(progn (find-file-open ${lit(inFolder(file))}) ${more} (buffer-switch-silent ${lit(VIEW)}) nil)`);
};

/** In the buffer of the file, a form is run; the view is the buffer current after. */
const inBuffer = (ed: Editor, file: string, form: string): unknown => {
  const value = js(ed, `(progn (buffer-switch-silent ${lit(inFolder(file))}) ${form})`);
  executeTlisp(ed, `(buffer-switch-silent ${lit(VIEW)})`);
  return value;
};

const marks = (ed: Editor): unknown => js(ed, `(${M}/markdown-datatable-marks)`);
const marksCount = (ed: Editor): number => (marks(ed) as unknown[]).length;

beforeAll(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-datatable860-")));
});
beforeEach(writeFixture);
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.dispose();
});
afterAll(() => removeFixture(folder));

// ── the keys (C-1) ──────────────────────────────────────────────────────────────────────────────────────────

describe("#860: the keys t, x and X join the view (C-1)", () => {
  test("the keymap of the view holds the twenty-four keys of its own (the one of the refile since), t, x and X among them, each a name a press gives and to ONE command of the module", async () => {
    const ed = await editor();
    open(ed);
    const own = (js(ed, `(${M}/markdown-datatable-keys)`) as string[][]).map(([key]) => key!);
    expect(own.length).toBe(24); // twenty-four since the refile
    expect(new Set(own).size).toBe(24);
    for (const key of ["t", "x", "X"]) expect(own, key).toContain(key);
    const bound = js(ed, '(mapcar (lambda (entry) (nth 0 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap "*Datatable*")))') as string[];
    const ofTheView = bound.filter((key) => String((js(ed, `(key-binding-resolve ${lit(key)})`) as string[])[3]).startsWith("(editor/commands/markdown/datatable/markdown-datatable-") && !String((js(ed, `(key-binding-resolve ${lit(key)})`) as string[])[3]).includes("not-a-key"));
    expect(ofTheView.length).toBe(24);
    for (const [key, command] of [["t", "edit-tags"], ["x", "mark"], ["X", "unmark"]] as const) {
      const answer = js(ed, `(key-binding-resolve ${lit(key)})`) as string[];
      expect(answer, key).not.toBe(null);
      expect(answer[0], key).toBe("buffer"); // the keymap of the view
      expect(answer[3], key).toBe(`(editor/commands/markdown/datatable/markdown-datatable-${command})`);
    }
    // the keymap is built once
    executeTlisp(ed, `(${M}/markdown-datatable-refresh)`);
    expect((js(ed, '(mapcar (lambda (entry) (nth 0 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap "*Datatable*")))') as string[]).length).toBe(bound.length);
  });

  test("the take-over leaves the three: t opens the prompt, x marks the row under the cursor, X unmarks it; a key that is no key of the view still says so", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("d");
    expect(status(ed)).toContain("Not a key of the datatable");
    expect(marksCount(ed)).toBe(0);
    await ed.handleKey("t");
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toBe("Tags (1 file not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
    await ed.handleKey("x");
    expect(lines(ed)[0]).toBe("Marked: 1 row");
    expect(shown(ed, "daily.md", 0).star).toBe(true);
    await ed.handleKey("X");
    expect(lines(ed)[0]).not.toContain("Marked");
    expect(shown(ed, "daily.md", 0).star).toBe(false);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("the page of the help has one line by key, t, x and X among them; the doc of the mode names the edit and the marks", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("?");
    expect(current(ed)).toBe("*Help*");
    const page = lines(ed);
    expect(page[0]).toBe("The datatable: every key of the view");
    for (const key of ["t", "x", "X"]) expect(page.some((line) => line.startsWith(key.padEnd(13))), key).toBe(true);
    expect(page.filter((line) => /^.{13}\S/.test(line)).length).toBe(24 + 3); // twenty-four keys since the refile
    expect(page.some((line) => line.startsWith("t".padEnd(13)) && line.includes("Enter writes them to the heading"))).toBe(true);
    await ed.handleKey("q");
    const doc = js(ed, '(major-mode-description "datatable")') as string;
    expect(doc).toContain("t asks the tags of the task under the cursor in the minibuffer and Enter writes them");
    expect(doc).toContain("x marks a task and X unmarks it");
  });

  test("outside the view, t says so and opens nothing; on a line that is no task, t and x say so", async () => {
    const ed = await editor();
    open(ed);
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("t");
    expect(promptOpen(ed)).toBe(false);
    expect(status(ed)).toBe("No task on this line");
    await ed.handleKey("x");
    expect(status(ed)).toBe("No task on this line");
    expect(marksCount(ed)).toBe(0);
    await ed.handleKey("q");
    // the command run outside the view (in a buffer of text, t alone is a key of the normal state)
    executeTlisp(ed, `(${M}/markdown-datatable-edit-tags)`);
    expect(promptOpen(ed)).toBe(false);
    expect(status(ed)).toBe("Not in the datatable");
  });
});

// ── the prompt (C-2) ────────────────────────────────────────────────────────────────────────────────────────

describe("#860: the prompt of the tags (C-2)", () => {
  test("t opens the prompt: the editor to mx, the focus command, the view shown behind with its mode; the prompt reads Tags: and the input is the tags of the row as words, the state first", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "note.md", 2);
    const before = cursor(ed);
    await ed.handleKey("t");
    expect(editorState(ed)).toBe("mx");
    expect(js(ed, "(editor-cursor-focus)")).toBe("command");
    expect(current(ed)).toBe(VIEW);
    expect(mode(ed)).toBe("datatable");
    expect(prompt(ed)).toBe("Tags (1 file not open in the editor: no undo): ");
    expect(input(ed)).toBe("todo learning");
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "input-point")')).toBe("todo learning".length); // the point at the end of the tags
    await ed.handleKey("Escape");
    expect(cursor(ed)).toEqual(before);
    // a row with one tag: the state alone
    goto(ed, "daily.md", 3);
    await ed.handleKey("t");
    expect(input(ed)).toBe("doing");
    await ed.handleKey("C-g");
    expect(promptOpen(ed)).toBe(false);
  });

  test("on any line of a task that wraps, the input is the tags of THAT task", async () => {
    const ed = await editor();
    openRaw(ed, "long", `## ${"measure the cost of the rule of a heading in the files of the journal ".repeat(2)}#todo #tmax\n`);
    const first = lineOfRow(ed, "one-long/long.md", 0);
    expect(first).toBeGreaterThanOrEqual(2);
    expect(lines(ed)[first + 1]!.startsWith(" ".repeat(28))).toBe(true); // the task wraps: its second line is indented under the title column
    executeTlisp(ed, `(cursor-move ${first + 1} 3)`);
    await ed.handleKey("t");
    expect(input(ed)).toBe("todo tmax");
    await ed.handleKey("Escape");
  });

  test("C-g and Escape cancel: no file, no buffer, no mark and no row changes, and the editor is back in the state it came from", async () => {
    const ed = await editor();
    open(ed);
    const before = { daily: disk("daily.md"), note: disk("note.md"), rows: rowsOf(ed), lines: lines(ed) };
    goto(ed, "daily.md", 1);
    await ed.handleKey("t");
    await type(ed, " doing zzz");
    await ed.handleKey("C-g");
    expect(promptOpen(ed)).toBe(false);
    expect(editorState(ed)).toBe("normal");
    expect(current(ed)).toBe(VIEW);
    expect(cursor(ed)).toEqual([lineOfRow(ed, "daily.md", 1), 0]);
    await ed.handleKey("t");
    await clear(ed);
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(before.daily);
    expect(disk("note.md")).toBe(before.note);
    expect((js(ed, "(buffer-list)") as string[]).some((name) => name.startsWith(folder))).toBe(false); // no buffer was opened
    expect(rowsOf(ed)).toEqual(before.rows);
    expect(lines(ed)).toEqual(before.lines);
    expect(marksCount(ed)).toBe(0);
    expect(history(ed)).toEqual([]);
  });
});

// ── the completion (C-3) ────────────────────────────────────────────────────────────────────────────────────

describe("#860: the completion of the prompt (C-3)", () => {
  test("the candidates are the states in the order of the list, then the scope tags of the scan in their order of first appearance: an input that ends with a blank offers every one", async () => {
    const ed = await editor();
    open(ed);
    expect(candidates(ed, "todo ").map((one) => one.display)).toEqual(KNOWN.concat("none")); // and the row none, last
    expect(candidates(ed, "todo ").map((one) => one.value)).toEqual(KNOWN.map((tag) => `todo ${tag}`).concat("none"));
  });

  test("the LAST word alone is matched — the words before it are kept —, fuzzy and case-insensitive", async () => {
    const ed = await editor();
    open(ed);
    expect(candidates(ed, "todo ln").map((one) => one.value)).toEqual(["todo learning"]);
    expect(candidates(ed, "TM").map((one) => one.value)).toEqual(["tmax"]); // fuzzy: t, then m
    expect(candidates(ed, "do").map((one) => one.value)).toEqual(["todo", "doing"]); // the states in the order of the list
    expect(candidates(ed, "NEXT").map((one) => one.value)).toEqual(["next"]);
    expect(candidates(ed, "x").map((one) => one.value)).toEqual(["next", "tmax"]); // the x of next and of tmax
  });

  test("an EMPTY input offers every tag, the whole list with the row none: Enter on it writes nothing and asks nothing; a hash typed alone offers every tag; a hash before a word stays in the input", async () => {
    const ed = await editor();
    open(ed);
    expect(candidates(ed, "").map((one) => [one.value, one.display])).toEqual(KNOWN.map((tag) => [tag, tag]).concat([["none", "none"]]));
    expect(candidates(ed, "#").map((one) => one.value)).toEqual(KNOWN.map((tag) => `#${tag}`).concat("none"));
    expect(candidates(ed, "to#ne").map((one) => one.value)).toEqual(["to#next", "to#cancelled", "none"]); // the row none matches ne too, and is last
    // after any other character no tag is offered: Enter takes the input as typed, and its word is refused as typed
    expect(candidates(ed, "todo (later)")).toEqual([]);
    // (a run of name characters after another character is a word again: it is matched)
    expect(candidates(ed, "todo (la").map((one) => one.value)).toEqual(["todo (learning"]);
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    await clear(ed);
    expect(js(ed, '(length (hashmap-get (minibuffer-state-get) "matches"))')).toBe(9); // the whole list is under the empty input: the eight tags and the row none, no row under the cursor
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false); // the empty answer writes nothing: the prompt closes and no question opens
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("Tab inserts the candidate under the selection; Enter takes that candidate", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    for (let i = 0; i < "tmax".length; i++) await ed.handleKey("Backspace");
    await type(ed, "er");
    expect(input(ed)).toBe("todo er");
    expect(js(ed, '(mapcar (lambda (one) (hashmap-get one "value")) (hashmap-get (minibuffer-state-get) "matches"))')).toEqual(["todo errand", "todo learning"]); // fuzzy: e, then r
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo errand");
    await type(ed, " ne");
    expect(js(ed, '(mapcar (lambda (one) (hashmap-get one "value")) (hashmap-get (minibuffer-state-get) "matches"))')).toEqual(["todo errand next", "todo errand cancelled", "none"]); // and the row none, which matches ne, last
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #todo #errand #next");
    // Enter took the candidate under the selection: next after todo — a state tag too: with two state words the first
    // of the list is the state (C-4), and the other stands among the tags, as the scanner reads such a heading
    expect(rowsOf(ed)[0]).toEqual(["daily.md", 0, "todo", ["errand", "next"]]);
  });

  test("a new word is taken as typed: no file needs to carry it", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 3);
    await ed.handleKey("t");
    await answer(ed, "doing someday");
    expect(disk("daily.md").split("\n")[3]).toBe("## learn C# #doing #someday");
  });
});

// ── the answer, read (C-4) ─────────────────────────────────────────────────────────────────────────────────

describe("#860: the answer, read (C-4)", () => {
  test("(markdown-datatable-parse-tags …): each shape taken, as (ok (the words))", async () => {
    const ed = await editor();
    const parse = (text: string): unknown => js(ed, `(${M}/markdown-datatable-parse-tags ${lit(text)})`);
    expect(parse("todo tmax")).toEqual(["ok", ["todo", "tmax"]]);
    expect(parse("  next   errand ")).toEqual(["ok", ["next", "errand"]]);
    expect(parse("todo\ttmax")).toEqual(["ok", ["todo", "tmax"]]);
    expect(parse("#todo #tmax")).toEqual(["ok", ["todo", "tmax"]]); // one hash before a word is dropped
    expect(parse("tmax todo")).toEqual(["ok", ["todo", "tmax"]]); // the state stands first
    expect(parse("tmax tmax doing")).toEqual(["ok", ["doing", "tmax"]]); // a word twice is written once, where it was typed first
    expect(parse("next todo")).toEqual(["ok", ["todo", "next"]]); // two state words: the first of the LIST is the state
    expect(parse("well-being")).toEqual(["ok", ["well-being"]]);
    expect(parse("")).toEqual(["ok", []]);
  });

  test("each refusal, with the word named", async () => {
    const ed = await editor();
    const parse = (text: string): unknown => js(ed, `(${M}/markdown-datatable-parse-tags ${lit(text)})`);
    const why = "is no name a tag can spell (letters, digits, a hyphen or an underscore)";
    expect(parse("todo word!")).toEqual(["no", `the word "word!" ${why}`]);
    expect(parse("a#b")).toEqual(["no", `the word "a#b" ${why}`]);
    expect(parse("#")).toEqual(["no", `the word "#" ${why}`]);
    expect(parse("todo (x)")).toEqual(["no", `the word "(x)" ${why}`]);
  });
});

// ── the line written (C-5) ─────────────────────────────────────────────────────────────────────────────────

describe("#860: the line written (C-5)", () => {
  test("(markdown-datatable-heading-line …): the marks, the blanks, the text, the tags, the closing marks and a carriage return", async () => {
    const ed = await editor();
    const write = (line: string, tags: string[]): string | null => js(ed, `(${M}/markdown-datatable-heading-line ${lit(line)} (list ${tags.map(lit).join(" ")}))`) as string | null;
    expect(write("## fix the parser crash #todo #tmax", ["next", "tmax"])).toBe("## fix the parser crash #next #tmax");
    expect(write("## fix #todo #tmax", ["next"])).toBe("## fix #next"); // a tag taken off
    expect(write("  ###   Title #todo", ["next"])).toBe("  ###   Title #next"); // the indent and several blanks kept
    expect(write("##\tTitle #todo", ["next"])).toBe("##\tTitle #next");
    expect(write("## Title #todo ###", ["next", "a"])).toBe("## Title #next #a ###"); // the closing marks kept
    expect(write("## Title #todo ###\r", ["next"])).toBe("## Title #next ###\r"); // a carriage return kept
    expect(write("## learn C# #doing", ["todo"])).toBe("## learn C# #todo"); // a hash inside a word is no tag
    expect(write("## Title #todo [due:: 2026-12-24]", ["next"])).toBe("## Title [due:: 2026-12-24] #next"); // what stood after the tags ends after the text
    expect(write("## fix #tmax the crash #todo", ["next"])).toBe("## fix the crash #next"); // a tag that stood inside the name: the blank after it goes with it
    expect(write("## fix #tmax the crash #todo", ["next", "tmax"])).toBe("## fix the crash #next #tmax"); // …and comes back after the text
    expect(write("## Title #todo", [])).toBe("## Title"); // every tag off
    expect(write("## #todo", ["next"])).toBe("## #next"); // a heading of tags alone
    expect(write("no heading #todo", ["next"])).toBe(null);
  });
});

// ── the write to a file no buffer holds (C-6) ──────────────────────────────────────────────────────────────

describe("#860: the write to a file no buffer holds (C-6)", () => {
  test("the write changes the ONE line of the file and no other byte: the state stays first", async () => {
    const ed = await editor();
    open(ed);
    const before = readFileSync(inFolder("daily.md"));
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    await answer(ed, "next tmax");
    const after = readFileSync(inFolder("daily.md"));
    const beforeLines = before.toString("utf-8").split("\n");
    const afterLines = after.toString("utf-8").split("\n");
    expect(afterLines.length).toBe(beforeLines.length);
    expect(afterLines).toEqual(["## fix the parser crash #next #tmax", ...beforeLines.slice(1)]);
    expect(after.equals(Buffer.from(afterLines.join("\n"), "utf-8"))).toBe(true); // the bytes are the lines joined at their newlines
    expect(readFileSync(inFolder("note.md")).equals(Buffer.from(`${NOTE.join("\n")}\n`, "utf-8"))).toBe(true);
    expect(status(ed)).toBe("Tags written to 1 heading");
  });

  test("a file with a byte-order mark, a carriage return at the end of its lines and no newline at its end keeps all three; the line of a heading at the very end is written", async () => {
    const ed = await editor();
    const bytes = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("intro\r\n## a task #todo\r\n## another task #doing")]);
    mkdirSync(inFolder("one-odd"), { recursive: true });
    writeFileSync(inFolder("one-odd", "odd.md"), bytes);
    open(ed, inFolder("one-odd"));
    expect(rowsOf(ed).map(([, line]) => line)).toEqual([1, 2]);
    goto(ed, "one-odd/odd.md", 2);
    await ed.handleKey("t");
    expect(input(ed)).toBe("doing");
    await answer(ed, "next");
    expect(readFileSync(inFolder("one-odd", "odd.md")).equals(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("intro\r\n## a task #todo\r\n## another task #next")]))).toBe(true);
  });

  test("a file whose heading changed since the view was built is refused with a message that names it: nothing is written there", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    // the file changes on the disk after the view was built: a line stands before the heading now
    const changed = `A line typed in another editor.\n${DAILY.join("\n")}\n`;
    writeFileSync(inFolder("daily.md"), changed, "utf-8");
    await ed.handleKey("t");
    await answer(ed, "next");
    expect(disk("daily.md")).toBe(changed);
    expect(status(ed)).toContain("refused");
    expect(status(ed)).toContain("daily.md: the heading at line 1 is not the one the view scanned");
    expect(disk("note.md")).toBe(`${NOTE.join("\n")}\n`);
  });

  test("a heading INSERTED above since the view was built puts ANOTHER heading on the scanned line: the heading there is compared by its name, the write is refused and nothing is written", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "note.md", 0);
    const dailyBefore = readFileSync(inFolder("daily.md"));
    // the file changes on the disk after the view was built: a HEADING stands before the heading of the task now,
    // so the line the view scanned holds another task — a heading still, and not the one the view scanned
    const changed = `## a task typed in another editor #todo\n${NOTE.join("\n")}\n`;
    writeFileSync(inFolder("note.md"), changed, "utf-8");
    await ed.handleKey("t");
    expect(input(ed)).toBe("next tmax"); // the prompt still holds the tags of the task the view scanned
    await answer(ed, "doing");
    expect(status(ed)).toBe("refused: note.md: the heading at line 1 is not the one the view scanned (the file changed since the view was built: g reads it again)");
    expect(disk("note.md")).toBe(changed); // the other heading keeps its tags
    expect(readFileSync(inFolder("daily.md")).equals(dailyBefore)).toBe(true);
    expect(history(ed)).toEqual([]); // an answer that wrote nothing is not kept
  });

  test("with rows marked over two files, a file that refuses keeps the other file's write: each is named", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("x");
    goto(ed, "note.md", 0);
    await ed.handleKey("x");
    writeFileSync(inFolder("note.md"), `moved\n${NOTE.join("\n")}\n`, "utf-8");
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags of 2 rows (2 files not open in the editor: no undo): ");
    await answer(ed, "doing");
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #doing");
    expect(disk("note.md")).toBe(`moved\n${NOTE.join("\n")}\n`);
    expect(status(ed)).toBe("Tags written to 1 heading; refused: note.md: the heading at line 1 is not the one the view scanned (the file changed since the view was built: g reads it again)");
    // the task that was written lost its mark; the one whose file refused keeps it
    expect(marks(ed)).toEqual([[inFolder("note.md"), 0]]);
  });

  test("an answer that is already the tags of the heading writes nothing: the file is not touched", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 1);
    const before = statSync(inFolder("daily.md"));
    const bytes = readFileSync(inFolder("daily.md"));
    await ed.handleKey("t");
    await answer(ed, "next errand"); // the words in another order: the state first, as they stand
    await ed.handleKey("t");
    await answer(ed, "errand next");
    const after = statSync(inFolder("daily.md"));
    expect(readFileSync(inFolder("daily.md")).equals(bytes)).toBe(true);
    expect(after.mtimeMs).toBe(before.mtimeMs);
    expect(status(ed)).toBe("The tags are already those of the 1 heading: nothing was written");
  });
});

// ── the write through the buffer (C-7) ────────────────────────────────────────────────────────────────────

describe("#860: the write through the buffer (C-7)", () => {
  test("a file a buffer holds is changed in ITS buffer; the disk as it was; the buffer with changes not saved; the view current again, its cursor on its task", async () => {
    const ed = await editor();
    open(ed);
    withBuffer(ed, "note.md");
    goto(ed, "note.md", 2);
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags: "); // the file is open: the prompt says nothing of a write without undo
    await answer(ed, "next learning");
    expect(current(ed)).toBe(VIEW);
    expect(mode(ed)).toBe("datatable");
    expect(editorState(ed)).toBe("normal");
    expect(cursor(ed)).toEqual([lineOfRow(ed, "note.md", 2), 0]);
    expect(disk("note.md")).toBe(`${NOTE.join("\n")}\n`); // the disk as it was
    const inTheBuffer = (js(ed, `(buffer-switch-silent ${lit(inFolder("note.md"))}) (buffer-text)`) as string);
    executeTlisp(ed, `(buffer-switch-silent ${lit(VIEW)})`);
    expect(inTheBuffer.split("\n")).toEqual(["## Write the renderer spike #next #tmax", "## file the issue #cancelled", "## read the chapter #next #learning", ""]);
    expect(js(ed, `(mapcar (lambda (b) (hashmap-get b "modified")) (filter (lambda (b) (string= (hashmap-get b "name") ${lit(inFolder("note.md"))})) (buffer-list-details)))`)).toEqual([true]);
    expect(status(ed)).toBe("Tags written to 1 heading (in 1 buffer not saved: save it, then g reads the files again)");
    // the first line names the buffer not saved, as ever
    expect(lines(ed)[1]).toBe(`Not saved, so not in the datatable (the view reads the disk): ${inFolder("note.md")}`);
  });

  test("a read-only buffer refuses: nothing is written there nor on the disk, and the view is current again", async () => {
    const ed = await editor();
    open(ed);
    withBuffer(ed, "note.md", "(buffer-set-read-only t)");
    goto(ed, "note.md", 2);
    await ed.handleKey("t");
    await answer(ed, "next");
    expect(current(ed)).toBe(VIEW);
    expect(disk("note.md")).toBe(`${NOTE.join("\n")}\n`);
    expect(status(ed)).toBe("refused: note.md: the buffer is read-only");
    expect(inBuffer(ed, "note.md", "(buffer-line 2)")).toBe("## read the chapter #todo #learning");
  });

  test("a buffer whose line is not the heading the view scanned (it has changes that moved it) is refused: nothing is written", async () => {
    const ed = await editor();
    open(ed);
    // a line typed in the buffer and not saved: the heading is on the next line there
    withBuffer(ed, "note.md", '(progn (cursor-move 0 0) (buffer-insert "typed, not saved\\n") (cursor-move 0 0) nil)');
    goto(ed, "note.md", 0);
    await ed.handleKey("t");
    await answer(ed, "doing");
    // the refusal names what ends it: g reads the disk and cannot end this one — the buffer has to be saved
    expect(status(ed)).toBe("refused: note.md: the heading at line 1 is not the one the view scanned (the buffer holds changes the view has not read: save it, then g reads the files again)");
    expect(disk("note.md")).toBe(`${NOTE.join("\n")}\n`);
    expect(inBuffer(ed, "note.md", "(buffer-line 1)")).toBe("## Write the renderer spike #next #tmax");
    expect(history(ed)).toEqual([]); // an answer that wrote nothing is not kept
  });

  test("a buffer whose scanned line holds ANOTHER heading (a heading typed above it, not saved) is refused: the heading there is compared by its name, nothing is written in the buffer nor on the disk", async () => {
    const ed = await editor();
    open(ed);
    // a heading typed in the buffer above the task and not saved: the line the view scanned holds another task there
    withBuffer(ed, "note.md", '(progn (cursor-move 0 0) (buffer-insert "## a task typed in the buffer, not saved #todo\\n") (cursor-move 0 0) nil)');
    goto(ed, "note.md", 0);
    await ed.handleKey("t");
    await answer(ed, "doing");
    expect(status(ed)).toBe("refused: note.md: the heading at line 1 is not the one the view scanned (the buffer holds changes the view has not read: save it, then g reads the files again)");
    expect(inBuffer(ed, "note.md", "(buffer-line 0)")).toBe("## a task typed in the buffer, not saved #todo"); // the other heading keeps its tags
    expect(inBuffer(ed, "note.md", "(buffer-line 1)")).toBe("## Write the renderer spike #next #tmax");
    expect(disk("note.md")).toBe(`${NOTE.join("\n")}\n`);
    expect(history(ed)).toEqual([]); // an answer that wrote nothing is not kept
  });
});

// ── the undo (C-8) ─────────────────────────────────────────────────────────────────────────────────────────

describe("#860: the undo of the write (C-8)", () => {
  test("a write through a buffer is ONE step of the history of that buffer: u gives the line back and redo writes it again; the view stays the view", async () => {
    const ed = await editor();
    open(ed);
    withBuffer(ed, "note.md");
    const count = (): number => inBuffer(ed, "note.md", "(undo-history-count)") as number;
    expect(count()).toBe(0);
    goto(ed, "note.md", 2);
    await ed.handleKey("t");
    await answer(ed, "next");
    expect(count()).toBe(1);
    // u in the buffer of the file, by the key: the line is as it was, in one step
    executeTlisp(ed, `(progn (buffer-switch-silent ${lit(inFolder("note.md"))}) (cursor-move 2 0) nil)`);
    await ed.handleKey("u");
    expect(inBuffer(ed, "note.md", "(buffer-line 2)")).toBe("## read the chapter #todo #learning");
    // redo, by the key, in the buffer of the file (the read above came back to the view)
    executeTlisp(ed, `(progn (buffer-switch-silent ${lit(inFolder("note.md"))}) (cursor-move 2 0) nil)`);
    await ed.handleKey("C-r");
    expect(inBuffer(ed, "note.md", "(buffer-line 2)")).toBe("## read the chapter #next"); // the line as the answer wrote it: next alone
    executeTlisp(ed, `(buffer-switch-silent ${lit(VIEW)})`);
    // the view holds the line written again: next alone on that row, which stands among the next by file and by
    // line: daily.md:1, note.md:0, note.md:2
    expect(rowsOf(ed)[3]).toEqual(["note.md", 2, "next", []]);
  });

  test("three rows of one buffer are ONE step: u gives the three lines back at once", async () => {
    const ed = await editor();
    openRaw(ed, "three", `${DAILY.join("\n")}\n`);
    withBuffer(ed, "one-three/three.md");
    for (const line of [0, 1, 3]) {
      goto(ed, "one-three/three.md", line);
      await ed.handleKey("x");
    }
    expect(lines(ed)[0]).toBe("Marked: 3 rows");
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags of 3 rows: ");
    expect(input(ed)).toBe(""); // three states among them: nothing shared
    await answer(ed, "doing");
    expect(inBuffer(ed, "one-three/three.md", "(undo-history-count)")).toBe(1);
    expect(inBuffer(ed, "one-three/three.md", "(string-join \"|\" (list (buffer-line 0) (buffer-line 1) (buffer-line 3)))")).toBe("## fix the parser crash #doing|## call the bank #doing|## learn C# #doing");
    inBuffer(ed, "one-three/three.md", "(undo)");
    expect(inBuffer(ed, "one-three/three.md", "(string-join \"|\" (list (buffer-line 0) (buffer-line 1) (buffer-line 3)))")).toBe("## fix the parser crash #todo #tmax|## call the bank #next #errand|## learn C# #doing");
    expect(disk("one-three/three.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("the prompt says how many files are not open, before the write: none for a file that is open; two over an open file and a file that is not", async () => {
    const ed = await editor();
    open(ed);
    withBuffer(ed, "note.md");
    goto(ed, "note.md", 2);
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags: ");
    await ed.handleKey("Escape");
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags (1 file not open in the editor: no undo): ");
    await ed.handleKey("Escape");
    await ed.handleKey("x"); // daily.md, line 0
    goto(ed, "note.md", 0);
    await ed.handleKey("x");
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags of 2 rows (1 file not open in the editor: no undo): ");
    expect(input(ed)).toBe("tmax"); // todo tmax and next tmax share tmax
    await ed.handleKey("Escape");
  });
});

// ── the view after the write (C-9) ─────────────────────────────────────────────────────────────────────────

describe("#860: the view after the write (C-9)", () => {
  test("the row shows the tags written and the task does not move: the cursor on its task; every other row as it was", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 1);
    const before = lines(ed);
    await ed.handleKey("t");
    await answer(ed, "next errand home");
    expect(rowsOf(ed)).toEqual([["daily.md", 0, "todo", ["tmax"]], ["note.md", 2, "todo", ["learning"]], ["daily.md", 1, "next", ["errand", "home"]], ...VIEW_ROWS.slice(3)]);
    expect(shown(ed, "daily.md", 1)).toEqual({ star: false, state: "NEXT", file: "daily.md:", tags: ["errand", "home"] });
    expect(cursor(ed)).toEqual([lineOfRow(ed, "daily.md", 1), 0]);
    const after = lines(ed);
    expect(after.length).toBe(before.length);
    expect(after.filter((_, i) => i !== lineOfRow(ed, "daily.md", 1))).toEqual(before.filter((_, i) => i !== lineOfRow(ed, "daily.md", 1)));
  });

  test("a task whose state changed stands where the order of the view puts it, and the cursor follows it", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0); // the first row (todo)
    expect(cursor(ed)[0]).toBe(lineOfRow(ed, "daily.md", 0));
    await ed.handleKey("t");
    await answer(ed, "completed tmax");
    expect(rowsOf(ed)).toEqual([["note.md", 2, "todo", ["learning"]], ["daily.md", 1, "next", ["errand"]], ["note.md", 0, "next", ["tmax"]], ["daily.md", 3, "doing", []], ["daily.md", 0, "completed", ["tmax"]], ["daily.md", 2, "completed", ["tmax"]], ["note.md", 1, "cancelled", []]]);
    expect(cursor(ed)).toEqual([lineOfRow(ed, "daily.md", 0), 0]);
    expect(shown(ed, "daily.md", 0).state).toBe("COMPLETED");
  });

  test("a task that wraps is one row to the keys after the write: the cursor on its first line, its tags on its first line", async () => {
    const ed = await editor();
    openRaw(ed, "long", `## ${"measure the cost of the rule of a heading in the files of the journal ".repeat(2)}#todo #tmax\n`);
    const first = lineOfRow(ed, "one-long/long.md", 0);
    await ed.handleKey("t");
    await answer(ed, "next");
    expect(lineOfRow(ed, "one-long/long.md", 0)).toBe(first);
    // fewer tags leave more room to the title: the task wraps onto fewer lines, and is still ONE row
    const [from, to] = (js(ed, `(${M}/markdown-datatable-rows)`) as [number, number][])[0]!;
    expect(from).toBe(first);
    expect(to).toBeGreaterThan(first);
    expect(lines(ed).length).toBe(to + 2); // the last line of its wrap, then the empty line after
    expect(shown(ed, "one-long/long.md", 0).tags).toEqual([]);
    expect(cursor(ed)).toEqual([first, 0]);
    executeTlisp(ed, `(cursor-move ${first + 1} 0)`);
    await ed.handleKey("t");
    expect(input(ed)).toBe("next"); // read on the second line of the wrap
    await ed.handleKey("Escape");
  });

  test("with a filter standing, a row the filter keeps no more leaves the view; the cursor stays on the row at the same place", async () => {
    const ed = await editor();
    open(ed);
    executeTlisp(ed, `(${M}/markdown-datatable-filter-clear)`);
    await ed.handleKey("/");
    await answer(ed, "todo");
    expect(rowsOf(ed).map(([file, line]) => `${file}:${line}`)).toEqual(["daily.md:0", "note.md:2"]);
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    await answer(ed, "next");
    expect(rowsOf(ed).map(([file, line]) => `${file}:${line}`)).toEqual(["note.md:2"]);
    expect(lines(ed)[0]).toBe("Filter: todo (1 of 7 tasks)");
    // the task is still in the scan the view keeps: the filter cleared, it is there with its new state — among the
    // next, by file and by line: daily.md:0, daily.md:1, note.md:0
    await ed.handleKey("\\");
    expect(rowsOf(ed)[0]).toEqual(["note.md", 2, "todo", ["learning"]]);
    expect(rowsOf(ed)[1]).toEqual(["daily.md", 0, "next", []]); // next alone: the scope tag tmax was replaced
    expect(rowsOf(ed)[2]).toEqual(["daily.md", 1, "next", ["errand"]]);
    expect(rowsOf(ed)[3]).toEqual(["note.md", 0, "next", ["tmax"]]);
  });

  test("g reads the disk again after a write: the row keeps its tags (a file no buffer holds)", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 3);
    await ed.handleKey("t");
    await answer(ed, "cancelled");
    await ed.handleKey("g");
    expect(rowsOf(ed)[5]).toEqual(["daily.md", 3, "cancelled", []]); // before note.md:1: by file, then by line
    expect(disk("daily.md").split("\n")[3]).toBe("## learn C# #cancelled");
  });
});

// ── a wrong word (C-10), the answer with no state tag (C-11) ────────────────────────────────────────────────

describe("#860: a wrong word is refused; an answer with no state tag asks once (C-10, C-11)", () => {
  test("a word no tag can spell: refused with the word named, nothing written, the prompt open again with the answer and its own words", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    const before = disk("daily.md");
    await ed.handleKey("t");
    await answer(ed, "todo (later)");
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toBe(`Refused: the word "(later)" is no name a tag can spell (letters, digits, a hyphen or an underscore) — Tags (1 file not open in the editor: no undo): `);
    expect(input(ed)).toBe("todo (later)");
    expect(disk("daily.md")).toBe(before);
    expect(rowsOf(ed)).toEqual(VIEW_ROWS);
    expect(history(ed)).toEqual([]); // the refused answer is not kept
    // another try in the same prompt: the refused word taken off, a name typed
    for (let i = 0; i < " (later)".length; i++) await ed.handleKey("Backspace");
    await type(ed, " tmax");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(before);
  });

  test("the answer none asks once: y writes it and the row leaves the view; the answer is kept in the history", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    await answer(ed, "none"); // the word typed, Enter
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toBe(CONFIRM);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`); // nothing before y
    await answer(ed, "y");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash");
    expect(rowsOf(ed)).toEqual(VIEW_ROWS.slice(1));
    expect(cursor(ed)).toEqual([lineOfRow(ed, "note.md", 2), 0]); // the row at the same place in the list
    expect(current(ed)).toBe(VIEW);
    expect(history(ed)).toEqual(["none"]);
  });

  test("anything else changes nothing: an empty confirm, a word that is not y, Escape, C-g", async () => {
    const ed = await editor();
    open(ed);
    const before = disk("daily.md");
    for (const leave of [["Enter"], ["n", "Enter"], ["Escape"], ["C-g"]] as string[][]) {
      goto(ed, "daily.md", 0);
      await ed.handleKey("t");
      await answer(ed, "none");
      expect(prompt(ed), JSON.stringify(leave)).toBe(CONFIRM);
      for (const key of leave) await ed.handleKey(key);
      expect(promptOpen(ed), JSON.stringify(leave)).toBe(false);
      expect(disk("daily.md"), JSON.stringify(leave)).toBe(before);
      expect(rowsOf(ed), JSON.stringify(leave)).toEqual(VIEW_ROWS);
      expect(current(ed), JSON.stringify(leave)).toBe(VIEW);
    }
    expect(history(ed)).toEqual([]);
  });

  test("an answer of scope tags alone asks too; y writes it without a state tag", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 3);
    await ed.handleKey("t");
    await answer(ed, "someday");
    expect(prompt(ed)).toBe(CONFIRM);
    await answer(ed, "y");
    expect(disk("daily.md").split("\n")[3]).toBe("## learn C# #someday");
    expect(rowsOf(ed).map(([file, line]) => `${file}:${line}`)).toEqual(["daily.md:0", "note.md:2", "daily.md:1", "note.md:0", "daily.md:2", "note.md:1"]);
  });

  test("the question is bound to its opening: an accept called by hand writes nothing", async () => {
    const ed = await editor();
    open(ed);
    const before = disk("daily.md");
    // no opening at all
    executeTlisp(ed, `(${M}/markdown-datatable-tags-accept "next")`);
    executeTlisp(ed, `(${M}/markdown-datatable-confirm-accept "y")`);
    expect(disk("daily.md")).toBe(before);
    // the confirm is open, and its accept is called by hand while it stands
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    await answer(ed, "none");
    expect(prompt(ed)).toBe(CONFIRM);
    executeTlisp(ed, `(${M}/markdown-datatable-confirm-accept "y")`);
    expect(disk("daily.md")).toBe(before);
    expect(promptOpen(ed)).toBe(true); // the question stands: a call by hand disarms nothing
    await ed.handleKey("Escape");
    // the prompt of the tags is open: its accept called by hand writes nothing
    await ed.handleKey("t");
    executeTlisp(ed, `(${M}/markdown-datatable-tags-accept "next")`);
    expect(disk("daily.md")).toBe(before);
    await ed.handleKey("Escape");
  });

  test("the confirm keeps no history: the answer of a confirm that wrote is not walked by M-p, the answer it wrote is", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 3);
    await ed.handleKey("t");
    await answer(ed, "someday");
    await answer(ed, "y");
    expect(history(ed)).toEqual(["someday"]);
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    expect(input(ed)).toBe("todo tmax");
    await ed.handleKey("M-p");
    expect(input(ed)).toBe("someday");
  });
});

// ── the marks (C-12) ────────────────────────────────────────────────────────────────────────────────────────

describe("#860: the marks (C-12)", () => {
  test("x marks the row under the cursor: a star in the first cell of its row, the first line of the view says how many; X unmarks it", async () => {
    const ed = await editor();
    open(ed);
    const plain = lines(ed);
    goto(ed, "note.md", 0);
    await ed.handleKey("x");
    expect(shown(ed, "note.md", 0)).toEqual({ star: true, state: "NEXT", file: "note.md:", tags: ["tmax"] });
    expect(lines(ed)[0]).toBe("Marked: 1 row");
    expect(status(ed)).toBe("Marked: 1 row");
    expect(cursor(ed)).toEqual([lineOfRow(ed, "note.md", 0), 0]);
    // every other line of the row is as it was but for its place under the new first line
    expect(lines(ed).slice(1)).toEqual(plain.map((line, i) => (i === lineOfRow(ed, "note.md", 0) - 1 ? `*${line.slice(1)}` : line)));
    expect(disk("note.md")).toBe(`${NOTE.join("\n")}\n`);
    await ed.handleKey("X");
    expect(lines(ed)).toEqual(plain);
    expect(status(ed)).toBe("Unmarked: 0 rows marked");
    expect(marks(ed)).toEqual([]);
  });

  test("x on a marked row says so and changes nothing; X on a row that is not marked says so", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("x");
    const once = lines(ed);
    await ed.handleKey("x");
    expect(status(ed)).toBe("The task is marked already: 1 row marked");
    expect(lines(ed)).toEqual(once);
    goto(ed, "daily.md", 1);
    await ed.handleKey("X");
    expect(status(ed)).toBe("The task is not marked");
    expect(lines(ed)).toEqual(once);
    expect(marks(ed)).toEqual([[inFolder("daily.md"), 0]]);
  });

  test("a mark belongs to a task by its file and its line: it holds over g and over the filter; a task gone from the file is unmarked", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "note.md", 2);
    await ed.handleKey("x");
    await ed.handleKey("/"); // a filter that keeps the marked row out of the view
    await answer(ed, "next");
    expect(rowsOf(ed).map(([file]) => file)).toEqual(["daily.md", "note.md"]);
    expect(lines(ed)[0]).toBe("Marked: 1 row (1 not shown)");
    expect(lines(ed)[1]).toBe("Filter: next (2 of 7 tasks)");
    expect(marks(ed)).toEqual([[inFolder("note.md"), 2]]);
    await ed.handleKey("\\");
    expect(lines(ed)[0]).toBe("Marked: 1 row");
    // g reads the files again and finds the task: its mark holds
    await ed.handleKey("g");
    expect(marks(ed)).toEqual([[inFolder("note.md"), 2]]);
    expect(lines(ed)[0]).toBe("Marked: 1 row");
    expect(shown(ed, "note.md", 2).star).toBe(true);
    // the file changes on the disk: the heading is gone; g reads the files again
    writeFileSync(inFolder("note.md"), `${NOTE.slice(0, 2).join("\n")}\n`, "utf-8");
    await ed.handleKey("g");
    expect(marks(ed)).toEqual([]);
    expect(lines(ed)[0]).not.toContain("Marked");
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("q clears the marks with the view; the view opened again has none", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("x");
    await ed.handleKey("q");
    expect(marks(ed)).toEqual([]);
    open(ed);
    expect(lines(ed)[0]).not.toContain("Marked");
    expect(shown(ed, "daily.md", 0).star).toBe(false);
  });
});

// ── t with rows marked (C-13) ──────────────────────────────────────────────────────────────────────────────

describe("#860: t with rows marked (C-13)", () => {
  test("the prompt is for the marked rows: it names their count and starts with the tags they share; Enter writes the set to every one, in two files", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0); // todo tmax
    await ed.handleKey("x");
    goto(ed, "note.md", 0); // next tmax
    await ed.handleKey("x");
    goto(ed, "daily.md", 3); // doing
    await ed.handleKey("t"); // a row that is not marked: the marked rows are edited, not this one
    expect(prompt(ed)).toBe("Tags of 2 rows (2 files not open in the editor: no undo): ");
    expect(input(ed)).toBe("tmax"); // one state between them: the scope tag they share, and no state
    await answer(ed, "doing");
    expect(disk("daily.md").split("\n")).toEqual(["## fix the parser crash #doing", ...DAILY.slice(1), ""]);
    expect(disk("note.md").split("\n")).toEqual(["## Write the renderer spike #doing", ...NOTE.slice(1), ""]);
    expect(status(ed)).toBe("Tags written to 2 headings");
    expect(marks(ed)).toEqual([]); // the marks are cleared after the write
    expect(lines(ed)[0]).not.toContain("Marked");
    // by state, then by file, then by line: daily.md:0 stands before daily.md:3 among the doing
    expect(rowsOf(ed)).toEqual([["note.md", 2, "todo", ["learning"]], ["daily.md", 1, "next", ["errand"]], ["daily.md", 0, "doing", []], ["daily.md", 3, "doing", []], ["note.md", 0, "doing", []], ["daily.md", 2, "completed", ["tmax"]], ["note.md", 1, "cancelled", []]]);
  });

  test("an answer that changes nothing on the marked rows clears the marks too: a later t on another row asks for that row alone", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 1);
    const before = statSync(inFolder("daily.md"));
    await ed.handleKey("x");
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags of 1 row (1 file not open in the editor: no undo): ");
    expect(input(ed)).toBe("next errand");
    await ed.handleKey("Enter"); // the answer as it stands
    expect(statSync(inFolder("daily.md")).mtimeMs).toBe(before.mtimeMs); // the file is not touched
    expect(marks(ed)).toEqual([]); // and the question is answered: the marks are cleared
    expect(lines(ed)[0]).not.toContain("Marked");
    expect(status(ed)).toBe("The tags are already those of the 1 heading: nothing was written");
    // so the next t, on another row, is for that row alone
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags (1 file not open in the editor: no undo): ");
    expect(input(ed)).toBe("todo tmax");
    await ed.handleKey("Escape");
  });

  test("rows marked that share a state: the prompt starts with it, first", async () => {
    const ed = await editor();
    open(ed);
    for (const [file, line] of [["daily.md", 0], ["note.md", 2]] as [string, number][]) {
      goto(ed, file, line);
      await ed.handleKey("x");
    }
    await ed.handleKey("t");
    expect(input(ed)).toBe("todo"); // todo tmax and todo learning share todo alone
    await ed.handleKey("Escape");
    expect(marksCount(ed)).toBe(2); // the marks are kept after a cancel
  });

  test("with one file open in a buffer and the other not: the buffer is changed in the buffer, the other on the disk", async () => {
    const ed = await editor();
    open(ed);
    withBuffer(ed, "note.md");
    goto(ed, "daily.md", 0);
    await ed.handleKey("x");
    goto(ed, "note.md", 0);
    await ed.handleKey("x");
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags of 2 rows (1 file not open in the editor: no undo): ");
    await answer(ed, "doing");
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #doing");
    expect(disk("note.md")).toBe(`${NOTE.join("\n")}\n`);
    expect(inBuffer(ed, "note.md", "(buffer-line 0)")).toBe("## Write the renderer spike #doing");
    expect(current(ed)).toBe(VIEW);
    expect(status(ed)).toBe("Tags written to 2 headings (in 1 buffer not saved: save it, then g reads the files again)");
    expect(rowsOf(ed).filter(([, , state]) => state === "doing").map(([file, line]) => `${file}:${line}`)).toEqual(["daily.md:0", "daily.md:3", "note.md:0"]);
  });

  test("rows marked that the filter keeps out of the view are written too: the first line says how many are not shown", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("x");
    goto(ed, "note.md", 2);
    await ed.handleKey("x");
    await ed.handleKey("/");
    await answer(ed, "next"); // keeps neither marked row
    expect(lines(ed)[0]).toBe("Marked: 2 rows (2 not shown)");
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags of 2 rows (2 files not open in the editor: no undo): ");
    await answer(ed, "doing");
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #doing");
    expect(disk("note.md").split("\n")[2]).toBe("## read the chapter #doing");
    expect(lines(ed)[0]).toBe("Filter: next (2 of 7 tasks)"); // the marks are cleared; the rows written are not kept by the filter
  });
});

// ── the history (C-14) ──────────────────────────────────────────────────────────────────────────────────────

describe("#860: the history of the prompt (C-14)", () => {
  test("the answers that were written are kept under markdown-datatable-tags-history; M-p walks them in a later prompt", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ed.handleKey("t");
    await answer(ed, "next tmax");
    goto(ed, "daily.md", 3);
    await ed.handleKey("t");
    await answer(ed, "cancelled");
    expect(history(ed)).toEqual(["next tmax", "cancelled"]);
    goto(ed, "daily.md", 1);
    await ed.handleKey("t");
    expect(input(ed)).toBe("next errand");
    await ed.handleKey("M-p");
    expect(input(ed)).toBe("cancelled");
    await ed.handleKey("M-p");
    expect(input(ed)).toBe("next tmax");
    await ed.handleKey("M-n");
    expect(input(ed)).toBe("cancelled");
    await ed.handleKey("M-n");
    expect(input(ed)).toBe(""); // past the last answer kept: the input is empty, as the door of the history does
    await ed.handleKey("Escape");
    expect(history(ed)).toEqual(["next tmax", "cancelled"]);
  });

  test("an answer that wrote nothing is not kept: the tags already those of the heading, and an answer whose file refused", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 1);
    await ed.handleKey("t");
    await answer(ed, "next errand"); // the tags as they stand
    expect(history(ed)).toEqual([]);
    // the file changed on the disk since the view was built: the write is refused
    goto(ed, "daily.md", 0);
    writeFileSync(inFolder("daily.md"), `moved\n${DAILY.join("\n")}\n`, "utf-8");
    await ed.handleKey("t");
    await answer(ed, "next");
    expect(status(ed)).toContain("refused");
    expect(history(ed)).toEqual([]);
    // an answer that wrote is kept, beside the two
    await ed.handleKey("g");
    goto(ed, "daily.md", 1);
    await ed.handleKey("t");
    await answer(ed, "next home");
    expect(history(ed)).toEqual(["next home"]);
  });
});

// ── the manual (C-16) ───────────────────────────────────────────────────────────────────────────────────────

describe("#860: the manual (C-16)", () => {
  test("the chapter of the datatable has the three keys in its table, each naming its command, and says what the edit writes and where", () => {
    const root = join(import.meta.dir, "../..");
    const source = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf-8");
    const flat = (text: string): string => text.replace(/\s+/g, " ");
    const written = flat(source);
    const built = flat(readFileSync(join(root, "docs/tmax/tmax.info"), "utf-8"));
    const chapter = source.slice(source.indexOf("@chapter The Markdown Datatable"), source.indexOf("@chapter The ADW View"));
    const items = [...chapter.matchAll(/^@item (\S+)\n([\s\S]*?)(?=^@item |^@end table)/gm)].map((m) => [m[1]!, m[2]!] as const);
    const keys = items.map(([key]) => key);
    expect(keys.indexOf("t")).toBeGreaterThan(keys.indexOf("\\")); // the keys of the edit follow those of the filter
    for (const [key, command] of [["t", "markdown-datatable-edit-tags"], ["x", "markdown-datatable-mark"], ["X", "markdown-datatable-unmark"]] as const) {
      expect(keys, key).toContain(key);
      expect(items.find(([one]) => one === key)![1], key).toContain(`@code{${command}}`);
    }
    for (const sentence of [
      "the tags of the task as words, the state tag first",
      "is changed in that buffer and is not saved",
      "has no undo",
      "asks once",
      "the tags they share",
    ]) {
      expect(written, sentence).toContain(sentence);
      expect(built, sentence).toContain(sentence);
    }
    for (const file of ["src/tlisp/core/commands/markdown/datatable.tlisp", "docs/tmax/tmax.texinfo", "docs/tmax/tmax.info"]) {
      expect(readFileSync(join(root, file), "utf-8"), file).not.toContain("md-journal");
    }
  });
});
