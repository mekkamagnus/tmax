/**
 * @file markdown-datatable-852.test.ts
 * @description #852 (RFC-063, section 13.4, part 1): the datatable, piece 2 — the filter in the minibuffer, org's
 * match string over the tags, with completion. The keys `/` and `\` join the view of piece 1; the prompt completes
 * against the tags and the states the view scanned; the filter is a predicate over the rows the view already holds
 * (no file is read); the first line of the view names the filter; a wrong match string is refused with the part named,
 * the view kept as it was and the prompt open again.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`). The expected
 * values are written HERE, from the TABLES of the fixture and never read from the code of the view: the proof of the
 * filter is the rows it keeps (C-14). The measure on the FILE OF THE USER (a copy) is the record's, not a row here:
 * the file of the user is living, and a row of the suite never reads it.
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

/** The lines of `daily.md`. A row reads a number of a line from this table (`DAILY.indexOf(…)`). */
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
/** A file whose heading carries a hyphen tag, for the two readings of a hyphenated run. */
const HYPHEN = ["## mend the well-being of the parser #well-being #todo"];

/** The tasks of the fixture under the default list, each as (its file, the line of its heading, its state, its scope tags), written by hand from the tables. */
const TASKS: [string, number, string, string[]][] = [
  ["daily.md", 0, "todo", ["tmax"]],
  ["daily.md", 1, "next", ["errand"]],
  ["daily.md", 2, "completed", ["tmax"]],
  ["daily.md", 3, "doing", []],
  ["note.md", 0, "next", ["tmax"]],
  ["note.md", 1, "cancelled", []],
  ["note.md", 2, "todo", ["learning"]],
];
const STATES = ["todo", "next", "doing", "completed", "cancelled"];
const SCOPE_TAGS = ["tmax", "errand", "learning"]; // in the order of first appearance over the tasks

/** What the matcher keeps, for a match string: the rows of TASKS its groups keep, read by hand here, in the order of the view (the states in the order of the list, then the file, then the line). */
const KEPT: Record<string, [string, number][]> = {
  "todo": [["daily.md", 0], ["note.md", 2]],
  "-completed": [["daily.md", 0], ["note.md", 2], ["daily.md", 1], ["note.md", 0], ["daily.md", 3], ["note.md", 1]],
  "tmax": [["daily.md", 0], ["note.md", 0], ["daily.md", 2]],
  "tmax|learning": [["daily.md", 0], ["note.md", 2], ["note.md", 0], ["daily.md", 2]],
  "-tmax": [["note.md", 2], ["daily.md", 1], ["daily.md", 3], ["note.md", 1]],
  "-errand": [["daily.md", 0], ["note.md", 2], ["note.md", 0], ["daily.md", 3], ["daily.md", 2], ["note.md", 1]],
  "todo -tmax": [["note.md", 2]],
  "cancelled|doing": [["daily.md", 3], ["note.md", 1]],
};
/** Every row of the view with no filter, in the order of the view. */
const ALL_ROWS: [string, number][] = [["daily.md", 0], ["note.md", 2], ["daily.md", 1], ["note.md", 0], ["daily.md", 3], ["daily.md", 2], ["note.md", 1]];

const VIEW = "*Datatable*";
const M = "editor/commands/markdown/datatable";

let folder = "";
const inFolder = (...parts: string[]): string => join(folder, ...parts);
const removeFixture = (path: string): void => {
  if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-datatable852-"))) throw new Error(`refused to remove "${path}"`);
  rmSync(path, { recursive: true, force: true });
};

const writeFixture = (): void => {
  removeFixture(folder);
  mkdirSync(folder, { recursive: true });
  writeFileSync(inFolder("daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
  writeFileSync(inFolder("note.md"), `${NOTE.join("\n")}\n`, "utf-8");
  writeFileSync(inFolder("none.md"), "No heading with a state in this file.\n", "utf-8");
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
const prompt = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "prompt")') as string;
const input = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "input")') as string;
const promptOpen = (ed: Editor): boolean => js(ed, "(minibuffer-active)") === true;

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

/** The datatable on a folder that holds ONE file of the lines given. */
const openOne = (ed: Editor, name: string, body: string[]): void => {
  const dir = join(folder, `one-${name}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.md`), `${body.join("\n")}\n`, "utf-8");
  open(ed, dir);
};

/** The tasks the view names, read from the rows it built: (its file from the folder of the fixture, the line of its heading), in the order of the view. */
const namedByView = (ed: Editor): [string, number][] =>
  (js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { file: string; line: number }][])
    .map(([, , task]) => [task.file.slice(folder.length + 1), task.line] as [string, number]);

/** The rows the view holds, compared with what a match string keeps, by name. */
const expectKept = (ed: Editor, match: string, kept: [string, number][]): void => {
  expect(namedByView(ed), `the rows of the view under ${JSON.stringify(match)}`).toEqual(kept);
};

/** Types a text into the prompt, one key by one (a char by the name the handler gives it). */
const type = async (ed: Editor, text: string): Promise<void> => {
  for (const char of text) await ed.handleKey(char);
};

/** The match string, read by the parse door of the module. */
const parsed = (ed: Editor, match: string): unknown => js(ed, `(${M}/markdown-datatable-parse-matcher ${lit(match)})`);
/** The candidates of the prompt for an input, through the table the prompt asks by name. */
const candidates = (ed: Editor, text: string): { value: string; display: string }[] =>
  js(ed, `(${M}/markdown-datatable-filter-table ${lit(text)} "all-completions")`) as { value: string; display: string }[];

beforeAll(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-datatable852-")));
});
beforeEach(writeFixture);
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.dispose();
});
afterAll(() => removeFixture(folder));

// ── the keys of the filter (C-1, C-2) ────────────────────────────────────────────────────────────────────────

describe("#852: the keys / and \\ join the view (C-1), and the prompt they open (C-2)", () => {
  test("the keymap of the view holds the twenty-four keys of its own (the twenty of pieces 1 and 2, the three of the edit of the tags of #860 and the one of the refile since), / and \\ among them, each a name a press gives; the doc of the mode names the filter and the clear", async () => {
    const ed = await editor();
    open(ed);
    const own = (js(ed, `(${M}/markdown-datatable-keys)`) as string[][]).map(([key]) => key!);
    expect(own.length).toBe(24); // twenty-four since the refile
    expect(own).toContain("/");
    expect(own).toContain("\\");
    for (const key of own) {
      expect(js(ed, `(key-binding-resolve ${lit(key)})`), key).not.toBe(null); // a name the handler gives
    }
    const bound = js(ed, '(mapcar (lambda (entry) (nth 0 entry)) (keymap-bindings-local (editor/keymaps/buffer-keymap "*Datatable*")))') as string[];
    expect(bound).toContain("/");
    expect(bound).toContain("\\");
    const doc = js(ed, '(major-mode-description "datatable")') as string;
    expect(doc).toContain("match string");
    expect(doc).toContain("clears the filter");
  });

  test("/ opens the prompt of the filter: the editor to mx, the focus command, the view shown behind with its mode; the input starts empty; the prompt reads Match: ", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("/");
    expect(editorState(ed)).toBe("mx");
    expect(js(ed, "(editor-cursor-focus)")).toBe("command");
    expect(js(ed, "(buffer-current)")).toBe(VIEW);
    expect(mode(ed)).toBe("datatable");
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toBe("Match: ");
    expect(input(ed)).toBe("");
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
    expect(editorState(ed)).toBe("normal");
  });

  test("the prompt starts with the filter standing, and a cancel (C-g, Escape) leaves the view and the filter as they were", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("/");
    await type(ed, "todo");
    await ed.handleKey("Enter");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe("todo");
    const before = lines(ed);
    await ed.handleKey("/");
    expect(input(ed)).toBe("todo"); // the filter standing is the input
    await ed.handleKey("C-g");
    expect(promptOpen(ed)).toBe(false);
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe("todo");
    expect(lines(ed)).toEqual(before);
    // the same through Escape
    await ed.handleKey("/");
    expect(input(ed)).toBe("todo");
    await ed.handleKey("Escape");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe("todo");
    expect(lines(ed)).toEqual(before);
  });

  test("\\ clears the filter; / with an empty string on Enter clears it; \\ with none standing draws the view as it was", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("/");
    await type(ed, "todo");
    await ed.handleKey("Enter");
    expectKept(ed, "todo", KEPT["todo"]!);
    await ed.handleKey("\\");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe(null);
    expectKept(ed, "no filter", ALL_ROWS);
    // the empty string on Enter clears
    await ed.handleKey("/");
    await ed.handleKey("Enter");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe(null);
    expectKept(ed, "no filter", ALL_ROWS);
    // \\ again, with none standing
    const before = lines(ed);
    await ed.handleKey("\\");
    expect(lines(ed)).toEqual(before);
  });
});

// ── the grammar (C-3) ────────────────────────────────────────────────────────────────────────────────────────

describe("#852: the grammar of the match string (C-3)", () => {
  test("what the grammar takes: a tag, +tag, -tag, a|b, blanks around the rest", async () => {
    const ed = await editor();
    expect(parsed(ed, "tmax")).toEqual(["ok", [[["+", "tmax"]]]]);
    expect(parsed(ed, "+tmax")).toEqual(["ok", [[["+", "tmax"]]]]);
    expect(parsed(ed, "-work")).toEqual(["ok", [[["-", "work"]]]]);
    expect(parsed(ed, "tmax|work")).toEqual(["ok", [[["+", "tmax"]], [["+", "work"]]]]);
    expect(parsed(ed, "tmax -work")).toEqual(["ok", [[["+", "tmax"], ["-", "work"]]]]);
    expect(parsed(ed, "tmax -work|todo")).toEqual(["ok", [[["+", "tmax"], ["-", "work"]], [["+", "todo"]]]]);
    expect(parsed(ed, "  tmax   |   -work  ")).toEqual(["ok", [[["+", "tmax"]], [["-", "work"]]]]);
    // the sign binds to the run that follows it, and a run that begins with a hyphen has no name: refused
    expect(parsed(ed, "tmax+-work")).toEqual(["no", 'the name "-work" at 5 holds a hyphen with no name on one side of it']);
  });

  test("a run the scan carries under its whole name is ONE tag; a run it does not carry is read at its hyphens, org's way", async () => {
    const ed = await editor();
    openOne(ed, "hyphen", HYPHEN);
    // the scan carries well-being: the whole run is one tag
    expect(parsed(ed, "well-being")).toEqual(["ok", [[["+", "well-being"]]]]);
    expect(parsed(ed, "-well-being")).toEqual(["ok", [[["-", "well-being"]]]]);
    // tmax-work is no tag of the scan: org's reading, at the hyphen
    expect(parsed(ed, "tmax-work")).toEqual(["ok", [[["+", "tmax"], ["-", "work"]]]]);
    expect(parsed(ed, "a-b-c")).toEqual(["ok", [[["+", "a"], ["-", "b"], ["-", "c"]]]]);
  });

  test("what the grammar refuses, each refusal naming the part and its place: the marks no term can spell, a group with no term, a sign with no name", async () => {
    const ed = await editor();
    expect(parsed(ed, "a & b")).toEqual(["no", 'the mark "&" at 2 is no part of a match string (a tag, -tag, a|b; & ( ) { } / = ! are not taken)']);
    expect(parsed(ed, "a (b)")).toEqual(["no", 'the mark "(" at 2 is no part of a match string (a tag, -tag, a|b; & ( ) { } / = ! are not taken)']);
    expect(parsed(ed, "a{b}")).toEqual(["no", 'the mark "{" at 1 is no part of a match string (a tag, -tag, a|b; & ( ) { } / = ! are not taken)']);
    expect(parsed(ed, "todo/work")).toEqual(["no", 'the mark "/" at 4 is no part of a match string (a tag, -tag, a|b; & ( ) { } / = ! are not taken)']);
    expect(parsed(ed, "LEVEL=2")).toEqual(["no", 'the mark "=" at 5 is no part of a match string (a tag, -tag, a|b; & ( ) { } / = ! are not taken)']);
    expect(parsed(ed, "a!b")).toEqual(["no", 'the mark "!" at 1 is no part of a match string (a tag, -tag, a|b; & ( ) { } / = ! are not taken)']);
    // the backslash reaches the parser through concat: the reader of T-Lisp takes an unknown escape out of a literal
    expect(js(ed, `(${M}/markdown-datatable-parse-matcher (concat "a" (make-string 1 92) "b"))`)).toEqual(["no", 'the mark "\\" at 1 is no part of a match string (a tag, -tag, a|b; & ( ) { } / = ! are not taken)']);
    expect(parsed(ed, "|tmax")).toEqual(["no", 'the mark "|" at 0 closes a group with no term (a tag, -tag, a|b)']);
    expect(parsed(ed, "tmax|")).toEqual(["no", 'the mark "|" at 4 closes a group with no term (a tag, -tag, a|b)']);
    expect(parsed(ed, "tmax||work")).toEqual(["no", 'the mark "|" at 5 closes a group with no term (a tag, -tag, a|b)']);
    expect(parsed(ed, "tmax -")).toEqual(["no", 'the sign "-" at 5 has no name after it (a tag, -tag, a|b)']);
    expect(parsed(ed, "+")).toEqual(["no", 'the sign "+" at 0 has no name after it (a tag, -tag, a|b)']);
    expect(parsed(ed, "a--b")).toEqual(["no", 'the name "a--b" at 0 holds a hyphen with no name on one side of it']);
    expect(parsed(ed, "   ")).toEqual(["no", "the string holds no term (a tag, -tag, a|b)"]);
  });
});

// ── the matcher (C-4) ───────────────────────────────────────────────────────────────────────────────────────

describe("#852: the matcher over a row (C-4)", () => {
  /** Whether the matcher of MATCH keeps the one-heading file HEADING (read through the real scanner of the module). */
  const keeps = (ed: Editor, match: string, heading: string): unknown =>
    js(ed, `(funcall (${M}/markdown-datatable-make-matcher ${lit(match)}) (car (editor/commands/markdown/datatable/markdown-datatable-scan-text ${lit(heading)})))`);

  test("a state is matched by its name, first among the tags of the row: todo keeps the row that draws TODO; a scope tag by its name", async () => {
    const ed = await editor();
    expect(keeps(ed, "todo", "## a task #todo")).toBe(true);
    expect(keeps(ed, "todo", "## a task #tmax")).toBe(null);
    expect(keeps(ed, "tmax", "## a task #tmax")).toBe(true);
    // the state is matched first, even when the state tag stands among others
    expect(keeps(ed, "todo", "## a task #tmax #todo")).toBe(true);
  });

  test("the names are read as the files spell them: TODO keeps a tag named TODO and not the state todo; todo keeps the state and not the tag", async () => {
    const ed = await editor();
    expect(keeps(ed, "TODO", "## a task #TODO")).toBe(true);
    expect(keeps(ed, "todo", "## a task #TODO")).toBe(null);
    expect(keeps(ed, "TODO", "## a task #todo")).toBe(null);
  });

  test("a negated term refuses the tag; the groups are OR-ed; a term that matches nothing is harmless", async () => {
    const ed = await editor();
    expect(keeps(ed, "-todo", "## a task #todo")).toBe(null);
    expect(keeps(ed, "-todo", "## a task #tmax")).toBe(true);
    expect(keeps(ed, "cancelled|doing", "## a task #doing")).toBe(true);
    expect(keeps(ed, "cancelled|doing", "## a task #todo")).toBe(null);
    expect(keeps(ed, "todo -tmax", "## a task #todo #tmax")).toBe(null);
    expect(keeps(ed, "todo -tmax", "## a task #todo")).toBe(true);
    expect(keeps(ed, "zzz", "## a task #todo")).toBe(null);
    expect(keeps(ed, "todo -zzz", "## a task #todo")).toBe(true);
  });

  test("a string the grammar refuses is an error at the make-matcher door, naming the part; the parse door answers it as a record", async () => {
    const ed = await editor();
    expect(() => executeTlisp(ed, `(${M}/markdown-datatable-make-matcher "a & b")`)).toThrow('&" at 2');
    expect((parsed(ed, "a & b") as string[])[0]).toBe("no");
  });
});

// ── applied in place, the first line, g and q (C-5, C-6, C-7) ───────────────────────────────────────────────

describe("#852: the filter applies to the rows the view holds (C-5), the first line names it (C-6), g and q (C-7)", () => {
  test("Enter applies the filter to the rows in memory: a heading saved after the build is not in a filtered view until g reads again", async () => {
    const ed = await editor();
    open(ed);
    expectKept(ed, "no filter", ALL_ROWS);
    writeFileSync(inFolder("daily.md"), `${[...DAILY, "## a task typed after #todo"].join("\n")}\n`, "utf-8");
    await ed.handleKey("/");
    await type(ed, "todo");
    await ed.handleKey("Enter");
    // no second scan: the typed heading is not in the filtered view
    expectKept(ed, "todo", KEPT["todo"]!);
    // g reads again and re-applies the filter: the typed task is there, under the filter
    await ed.handleKey("g");
    expectKept(ed, "todo under g", [["daily.md", 0], ["daily.md", 4], ["note.md", 2]]);
  });

  test("the first line of the view names the filter with what it keeps of what the scan found; without a filter the view opens as piece 1 drew it", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("/");
    await type(ed, "todo");
    await ed.handleKey("Enter");
    expect(lines(ed)[0]).toBe("Filter: todo (2 of 7 tasks)");
    expect(lines(ed)[1]).toContain("Datatable: ");
    // \\ clears: the first line is the line of the folders again
    await ed.handleKey("\\");
    expect(lines(ed)[0]).toContain("Datatable: ");
    // a filter that keeps nothing of seven
    await ed.handleKey("/");
    await type(ed, "cancelled -cancelled");
    await ed.handleKey("Enter");
    expect(lines(ed)[0]).toBe("Filter: cancelled -cancelled (0 of 7 tasks)");
    expect(lines(ed).some((line) => line === "No task matches the filter.")).toBe(true);
  });

  test("with no filter standing the view opens with the lines of piece 1 alone; a scan with no task at all keeps its own line", async () => {
    const ed = await editor();
    open(ed);
    expect(lines(ed)[0]).toContain("Datatable: ");
    expect(lines(ed).some((line) => line === "No task matches the filter.")).toBe(false);
    // the line of a scan with no task at all
    const ed2 = await editor();
    openOne(ed2, "plain", ["A file with no heading that carries a state."]);
    expect(lines(ed2).some((line) => line.startsWith("No task: no heading of these files carries a state tag"))).toBe(true);
  });

  test("\\ draws from the scan the view kept: a change on the disk appears only after g", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("/");
    await type(ed, "todo");
    await ed.handleKey("Enter");
    writeFileSync(inFolder("daily.md"), `${[...DAILY, "## a task typed after #todo"].join("\n")}\n`, "utf-8");
    await ed.handleKey("\\");
    // drawn from memory: the typed heading is not there
    expectKept(ed, "no filter", ALL_ROWS);
    await ed.handleKey("g");
    expectKept(ed, "no filter after g", [["daily.md", 0], ["daily.md", 4], ["note.md", 2], ["daily.md", 1], ["note.md", 0], ["daily.md", 3], ["daily.md", 2], ["note.md", 1]]);
  });

  test("q clears the filter with the view: the view opened again has no filter", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("/");
    await type(ed, "todo");
    await ed.handleKey("Enter");
    await ed.handleKey("q");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe(null);
    open(ed);
    expect(lines(ed)[0]).toContain("Datatable: ");
    expectKept(ed, "no filter", ALL_ROWS);
  });
});

// ── the proof of the filter is the rows (C-14) ───────────────────────────────────────────────────────────────

describe("#852: the proof of the filter is the rows (C-14)", () => {
  for (const [match, kept] of Object.entries(KEPT)) {
    test(`the rows under ${JSON.stringify(match)} are exactly the tasks the match string keeps`, async () => {
      const ed = await editor();
      open(ed);
      await ed.handleKey("/");
      await type(ed, match);
      await ed.handleKey("Enter");
      expectKept(ed, match, kept);
    });
  }
});

// ── the completion, the history, the refusal at the door (C-8, C-9, C-10) ───────────────────────────────────

describe("#852: the completion of the prompt (C-8), the history (C-9), a wrong string refused at the door (C-10)", () => {
  // SPEC-900 rewrote this row: it pinned that a last term with nothing typed offers none; the list of the tags is
  // under the input from the start now, and comes back whole when a new term begins (no row is under the cursor then,
  // and Enter takes the input as typed: test/unit/markdown-datatable-900.test.ts)
  test("the candidates: the states first, in the order of the list, then the scope tags of the scan, in the order of first appearance; a last term with nothing typed offers every tag (Enter takes the input as typed)", async () => {
    const ed = await editor();
    open(ed);
    const all = candidates(ed, "o").map((c) => c.display);
    expect(all).toEqual(["todo", "doing", "completed"]); // the states with an o (the scope tags tmax, errand, learning have none)
    // an empty last term offers every tag: the words of the match string are never completed, and the empty input clears
    const every = ["todo", "next", "doing", "completed", "cancelled", "tmax", "errand", "learning"];
    expect(candidates(ed, "")).toEqual(every.map((display) => ({ value: display, display, annotation: "", spans: [], "annotation-spans": [] })));
    expect(candidates(ed, "tmax|").map((c) => c.value)).toEqual(every.map((tag) => `tmax|${tag}`));
    expect(candidates(ed, "tmax ").map((c) => c.value)).toEqual(every.map((tag) => `tmax ${tag}`));
    expect(candidates(ed, "tmax -").map((c) => c.value)).toEqual(every.map((tag) => `tmax -${tag}`));
  });

  test("the match is against the LAST term only: the words of the match string are kept word for word; the match is fuzzy and case-insensitive", async () => {
    const ed = await editor();
    open(ed);
    // the sign of the last term is its operator, read as the leading hyphen of the run (a + is no name character:
    // a run never begins with one, and a + stays in the prefix, the term after it completed alone)
    const signed = candidates(ed, "tmax -to").map((c) => c.value);
    expect(signed).toEqual(["tmax -todo"]);
    const plus = candidates(ed, "tmax +to").map((c) => c.value);
    expect(plus).toEqual(["tmax +todo"]);
    // fuzzy: tm matches tmax and nothing else of the tags the view knows
    expect(candidates(ed, "tm").map((c) => c.display)).toEqual(["tmax"]);
    // case-insensitive
    expect(candidates(ed, "TM").map((c) => c.display)).toEqual(["tmax"]);
    // the words before the term are kept in the value, word for word
    const words = candidates(ed, "todo -tm|er").map((c) => c.value);
    expect(words).toEqual(["todo -tm|errand", "todo -tm|learning"]); // er matches errand and learning
  });

  test("Tab inserts the selected candidate into the input, the words before the term kept; a raw string is accepted", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("/");
    await type(ed, "tm");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("tmax");
    await ed.handleKey("Enter");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe("tmax");
    expectKept(ed, "tmax", KEPT["tmax"]!);
    // a raw string, no candidate selected: the input as typed is the match string (the standing filter is cleared first)
    await ed.handleKey("\\");
    await ed.handleKey("/");
    await type(ed, "-errand");
    await ed.handleKey("Enter");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe("-errand");
    expectKept(ed, "-errand", KEPT["-errand"]!);
  });

  test("the strings accepted are kept under the history of the filter, M-p walks them in a later prompt, and an answer that did not stand — a refusal, the empty string that cleared — is taken off", async () => {
    const ed = await editor();
    open(ed);
    await ed.handleKey("/");
    await type(ed, "todo");
    await ed.handleKey("Enter");
    expect(js(ed, `(funcall "minibuffer-history-values" "markdown-datatable-filter-history")`)).toEqual(["todo"]);
    // a string refused is taken off the history: the prompt reopens, the string was not accepted
    await ed.handleKey("/");
    await type(ed, " &");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(true);
    await ed.handleKey("Escape");
    expect(js(ed, `(funcall "minibuffer-history-values" "markdown-datatable-filter-history")`)).toEqual(["todo"]);
    // the empty string that cleared is taken off too
    await ed.handleKey("\\");
    await ed.handleKey("/");
    await ed.handleKey("Enter");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe(null);
    expect(js(ed, `(funcall "minibuffer-history-values" "markdown-datatable-filter-history")`)).toEqual(["todo"]);
    // the filter is cleared, so the prompt opens empty and the history is what M-p walks
    await ed.handleKey("/");
    expect(input(ed)).toBe("");
    await ed.handleKey("M-p");
    expect(input(ed)).toBe("todo");
    await ed.handleKey("Escape");
  });

  test("a wrong string on Enter: the prompt opens again with the refusal said on its first line and the string as the input; the view keeps its rows and its filter", async () => {
    const ed = await editor();
    open(ed);
    // a filter standing first, so the row proves the view is kept as it was: the prompt opened with the filter as
    // the input, and the wrong string is typed onto it
    await ed.handleKey("/");
    await type(ed, "todo");
    await ed.handleKey("Enter");
    const before = lines(ed);
    await ed.handleKey("/");
    await type(ed, " &");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toContain("Refused:");
    expect(prompt(ed)).toContain('the mark "&" at 5');
    expect(input(ed)).toBe("todo &");
    expect(js(ed, `${M}/markdown-datatable-filter`)).toBe("todo");
    expect(lines(ed)).toEqual(before);
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
    expect(lines(ed)).toEqual(before);
  });
});

// ── the manual (C-12) ────────────────────────────────────────────────────────────────────────────────────────

describe("#852: the manual (C-12)", () => {
  test("the chapter of the datatable holds the two keys in its table, each naming its command, and the section of the filter: the grammar, the completion, the refusal, the first line; the .info built from it says the same", () => {
    const root = join(import.meta.dir, "../..");
    const source = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf-8");
    const built = readFileSync(join(root, "docs/tmax/tmax.info"), "utf-8");
    // the .info rewraps its lines and renders the marks with quotes of their own (`@dfn{match string}` is
    // “match string”): both texts are flattened to one line with the quotes taken out, and the marks are
    // taken off the sentence, before the comparison
    const flat = (text: string): string => text.replace(/[‘’“”'"`]/g, "").replace(/\s+/g, " ");
    const plain = (text: string): string => text.replace(/@(?:dfn|kbd|samp|code|command)\{([^}]*)\}/g, "$1");
    const chapter = source.slice(source.indexOf("@chapter The Markdown Datatable"), source.indexOf("@chapter The ADW View"));
    const section = chapter.slice(chapter.indexOf("@node The filter of the view"));
    for (const sentence of [
      "asks a @dfn{match string} in the minibuffer",
      "the filter is a predicate over the rows the view already",
      "@samp{-tmax} keeps the rows that do not carry it",
      "@samp{next|todo} keeps the rows of either state",
      "A state is matched by its name",
      "a tag with a hyphen (@samp{well-being}) is named as itself",
      "@samp{tmax-work} is @samp{tmax} AND NOT @samp{work}",
      "refused with the mark and its place in the string named",
      "The completion matches the last term of the string only",
      "fuzzy and case-insensitive",
      "@kbd{M-p} and @kbd{M-n} walk them in a later prompt",
      // SPEC-900 says this sentence in the words that hold since the list is under the input from the start
      "Enter takes the tag under the cursor; Enter with no row under the cursor applies the string as typed",
      "the history holds what was accepted alone",
    ]) {
      expect(flat(section), sentence).toContain(flat(sentence));
      expect(flat(built), sentence).toContain(flat(plain(sentence)));
    }
    // the two keys in the table of the keys of the chapter, each naming its command
    const table = chapter.slice(chapter.indexOf("@table @kbd"), chapter.indexOf("@end table"));
    expect(table).toContain("@item /\nAsk a match string over the tags in the minibuffer\n(@code{markdown-datatable-filter-ask})");
    expect(table).toContain("@item \\\nClear the filter (@code{markdown-datatable-filter-clear})");
    for (const file of ["docs/tmax/tmax.texinfo", "docs/tmax/tmax.info", "src/tlisp/core/commands/markdown/datatable.tlisp"]) {
      expect(readFileSync(join(root, file), "utf-8"), file).not.toContain("md-journal");
    }
  });
});


// ── the logic is T-Lisp (C-11) ───────────────────────────────────────────────────────────────────────────────

describe("#852: the logic is T-Lisp, and the commands enter M-x (C-11)", () => {
  test("the module enters M-x with eight commands: the six of piece 1 and the two of the filter, each of the two with a docstring", async () => {
    const source = readFileSync(join(import.meta.dir, "../..", "src/tlisp/core/commands/markdown/datatable.tlisp"), "utf-8");
    const names = [...source.matchAll(/^\(defun ([A-Za-z0-9-]+)/gm)].map((m) => m[1]!);
    for (const name of ["markdown-datatable-filter-ask", "markdown-datatable-filter-clear"]) {
      expect(names, name).toContain(name);
      const at = names.indexOf(name);
      const body = source.slice(source.indexOf(`(defun ${name} `));
      expect(body.slice(0, 600)).toContain("(interactive)");
      expect(body.slice(0, 600)).toMatch(/"\s*\n\s*\(interactive\)/); // a docstring the command must have
      expect(at).toBeGreaterThanOrEqual(0);
    }
    // the six of piece 1 are still there
    for (const name of ["markdown-datatable", "markdown-datatable-jump", "markdown-datatable-quit", "markdown-datatable-refresh", "markdown-datatable-ellipsis-toggle", "markdown-agenda"]) {
      expect(names, name).toContain(name);
    }
  });
});
