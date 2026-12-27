/**
 * @file markdown-datatable-907.test.ts
 * @description #907 (SPEC-907): the datatable — the prompt of the tags (`t`). An EMPTY input shows the WHOLE list of
 * tags again, with no row under the cursor; Enter on an empty input CANCELS; the list ends with the row `none`, which
 * clears every tag through the question of a heading with no state tag; a tag already in the input is marked `chosen`
 * and Tab TOGGLES it. The prompt of the filter (`/`) is not changed.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`). The
 * expected values are written HERE, from the TABLES of the fixture and never read from the code of the view. A row is
 * named with the criterion it proves. The file of the user is never read by a row (it is living): the measure on a
 * copy of it is the record's.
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
/** Every tag the view knows on the two files, in the order of the list: the states as the default list names them, then the scope tags in their order of first appearance over the tasks in the order of the scan. */
const KNOWN = ["todo", "next", "doing", "completed", "cancelled", "tmax", "errand", "learning"];
/** The row that clears every tag: the word, and what stands beside it on the screen. */
const NONE = "none";
const NONE_ROW = `${NONE}  remove every tag`;
/** The question of a heading with no state tag. */
const CONFIRM = "No state tag: the heading is no task any more and leaves the view. y writes it; anything else changes nothing: ";
/** What the status line says on an empty Enter. */
const NOTHING_WRITTEN = "Nothing was written: the answer is empty";
/** Why an answer with `none` among other words is refused. */
const NONE_ALONE = "the word \"none\" clears every tag: it stands alone";

const VIEW = "*Datatable*";
const M = "editor/commands/markdown/datatable";
const HISTORY = "markdown-datatable-tags-history";

let folder = "";
const inFolder = (...parts: string[]): string => join(folder, ...parts);
const removeFixture = (path: string): void => {
  if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-dt907-"))) throw new Error(`refused to remove "${path}"`);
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
const editorState = (ed: Editor): string => js(ed, "(editor-mode)") as string;
const current = (ed: Editor): string => js(ed, "(buffer-current)") as string;
const prompt = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "prompt")') as string;
const input = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "input")') as string;
const promptOpen = (ed: Editor): boolean => js(ed, "(minibuffer-active)") === true;
const status = (ed: Editor): string => js(ed, "(editor-status)") as string;
const cursor = (ed: Editor): [number, number] => js(ed, "(list (cursor-line) (cursor-column))") as [number, number];
const disk = (name: string): string => readFileSync(inFolder(name), "utf-8");
const history = (ed: Editor): unknown => js(ed, `(editor/completion/minibuffer/minibuffer-history-values "${HISTORY}")`);
/** The session of the prompt: (the input, the selection, the scroll, the most rows shown, how many candidates). */
const session = (ed: Editor): [string, number, number, number, number] =>
  js(ed, '(let ((s (minibuffer-state-get))) (list (hashmap-get s "input") (hashmap-get s "selection") (hashmap-get s "scroll") (hashmap-get s "max-visible") (length (hashmap-get s "matches"))))') as [string, number, number, number, number];
/** What the candidates of the session show, as (the tag, its annotation) in their order: the annotation as the annotator of the category answers it. */
const annotated = (ed: Editor): string[][] =>
  js(ed, '(mapcar (lambda (c) (list (hashmap-get c "display") (hashmap-get c "annotation"))) (hashmap-get (minibuffer-state-get) "matches"))') as string[][];
/** The values the candidates of the session carry: what Enter takes, and what Tab puts (nil when the candidate carries none). */
const values = (ed: Editor): unknown[] => js(ed, '(mapcar (lambda (c) (list (hashmap-get c "value") (hashmap-get c "insert"))) (hashmap-get (minibuffer-state-get) "matches"))') as unknown[];
/** The view the prompt published: (the text of each row, with its annotation; the rows under the cursor; the message at the right end). */
const view = (ed: Editor): { rows: string[]; selected: boolean[]; message: string } => {
  const published = ed.getState().minibufferView;
  if (!published) throw new Error("no view of the prompt is published");
  return {
    rows: published.rows.map((row) => row.segments.map((segment) => segment.text).join("")),
    selected: published.rows.map((row) => row.selected),
    message: published.message,
  };
};
/** The candidates of the prompt of the tags for an input, through its table alone: (the value, the tag, the annotation the table writes, the matched part, what Tab puts, the keys of the candidate). */
type Row = { value: string; display: string; annotation: string; spans: unknown; insert: string | null; keys: string[] };
const rowOf = (one: unknown): Row => {
  const c = one as { value: string; display: string; annotation: string; spans: unknown; insert?: string };
  return { value: c.value, display: c.display, annotation: c.annotation, spans: c.spans, insert: c.insert ?? null, keys: Object.keys(c) };
};
const plain = (tag: string): Row => ({ value: tag, display: tag, annotation: "", spans: [], insert: null, keys: ["value", "display", "annotation", "spans", "annotation-spans"] });
const tRows = (ed: Editor, text: string): Row[] => (js(ed, `(${M}/markdown-datatable-tags-table ${lit(text)} "all-completions")`) as unknown[]).map(rowOf);
const tWhole = (ed: Editor, text: string): unknown => js(ed, `(hashmap-get (${M}/markdown-datatable-tags-table ${lit(text)} "metadata") "whole-list")`);

/** The tasks the view names, read from the rows it built: (its file, the line of its heading, its state, its scope tags), in the order of the view. */
const rowsOf = (ed: Editor): [string, number, string, string[]][] =>
  (js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { file: string; line: number; state?: string; tags?: string[] }][])
    .map(([first, , task]) => [task.file.slice(folder.length + 1), task.line, (task.state ?? "") as string, (task.tags ?? []) as string[]] as [string, number, string, string[]]);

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

/** Opens the file of the fixture in a buffer and comes back to the view: the cursor stays where it was in the view. */
const withBuffer = (ed: Editor, file: string): void => {
  executeTlisp(ed, `(progn (find-file-open ${lit(inFolder(file))}) (buffer-switch-silent ${lit(VIEW)}) nil)`);
};

/** In the buffer of the file, a form is run; the view is the buffer current after. */
const inBuffer = (ed: Editor, file: string, form: string): unknown => {
  const value = js(ed, `(progn (buffer-switch-silent ${lit(inFolder(file))}) ${form})`);
  executeTlisp(ed, `(buffer-switch-silent ${lit(VIEW)})`);
  return value;
};

/** The datatable on a folder that holds ONE file, written as it is given. */
const openRaw = (ed: Editor, name: string, text: string): void => {
  const dir = inFolder(`one-${name}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.md`), text, "utf-8");
  open(ed, dir);
};

/** Types a text into the prompt, one key by one (a char by the name the handler gives it). */
const type = async (ed: Editor, text: string): Promise<void> => {
  for (const char of text) await ed.handleKey(char);
};

/** Takes every character off the input of the prompt, by Backspace. */
const clear = async (ed: Editor): Promise<void> => {
  const count = input(ed).length; // read once: the input grows shorter at every Backspace
  for (let i = 0; i < count; i += 1) await ed.handleKey("Backspace");
  expect(input(ed)).toBe("");
};

/** Clears the input of the prompt, types a text and presses Enter. */
const answer = async (ed: Editor, text: string): Promise<void> => {
  await clear(ed);
  if (text.length > 0) await type(ed, text);
  await ed.handleKey("Enter");
};

/** Presses a key TIMES times. */
const times = async (ed: Editor, key: string, count: number): Promise<void> => {
  for (let i = 0; i < count; i += 1) await ed.handleKey(key);
};

/** `t` pressed on the first task of the view: the proof that the prompt opened on its tags. */
const ask = async (ed: Editor): Promise<void> => {
  await ed.handleKey("t");
  if (!promptOpen(ed)) throw new Error("the setup proves its prompt: `t` opened none");
  if (input(ed) !== "todo tmax") throw new Error(`the setup proves the task: the prompt opened on ${JSON.stringify(input(ed))}`);
};

/** The marks of the rows of the fixture: x on each task named. */
const markRows = async (ed: Editor, tasks: [string, number][]): Promise<void> => {
  for (const [file, line] of tasks) {
    goto(ed, file, line);
    await ed.handleKey("x");
  }
};

/** A terminal whose size the row names. */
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

const fixtures: EditorFixture[] = [];

/** One editor of the process on a terminal of 80 x 24 cells, the markdown commands loaded. */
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

beforeAll(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-dt907-")));
});
beforeEach(writeFixture);
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.dispose();
});
afterAll(() => removeFixture(folder));

/** The rows of the whole list as the view shows them: a tag alone, `chosen` beside todo and tmax when they are the words of the input. */
const WHOLE_VIEW = (chosen: string[] = []): string[] => KNOWN.map((tag) => (chosen.includes(tag) ? `${tag}  chosen` : tag)).concat(NONE_ROW);

// ── an empty input shows the whole list (C-1) ──────────────────────────────────────────────────────────────

describe("#907: an EMPTY input shows the WHOLE list (C-1)", () => {
  test("the table offers the WHOLE list for an empty input: every tag in its order, the value the tag alone, no part matched, then the row none; its metadata says the whole list there", async () => {
    const ed = await editor();
    open(ed);
    expect(tWhole(ed, "")).toBe(true);
    expect(tWhole(ed, " ")).toBe(true);
    expect(tRows(ed, "")).toEqual(KNOWN.map(plain).concat({ value: NONE, display: NONE, annotation: "", spans: [], insert: null, keys: ["value", "display", "annotation", "spans", "annotation-spans", "mark"] }));
    // a blank alone: the whole list, each value keeping the blank before the tag
    expect(tRows(ed, " ").map((one) => one.value)).toEqual(KNOWN.map((tag) => ` ${tag}`).concat(NONE));
    // a word being typed is not the whole list
    expect(tWhole(ed, "todo ta") ?? false).toBe(false);
  });

  test("t, then every character of the input deleted: the whole list is under the EMPTY input again, no row under the cursor, the message 9/9; the list narrows while a word is being typed", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ask(ed);
    expect(view(ed)).toEqual({ rows: WHOLE_VIEW(["todo", "tmax"]), selected: KNOWN.map(() => false).concat(false), message: "9/9" });
    for (let i = 0; i < 5; i += 1) await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["todo", -1, 0, 10, 9]); // the last word and its blank erased: whole, as before
    await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["tod", 0, 0, 10, 1]); // a word being typed: narrowed, its row under the cursor
    // a shorter word being typed: the list stays narrowed (some rows, its first under the cursor); which tags the
    // flex matcher of the editor keeps for `to` and for `t` is its rule, not this piece's
    for (const word of ["to", "t"]) {
      await ed.handleKey("Backspace");
      const [typed, selection, , , count] = session(ed);
      expect(typed).toBe(word);
      expect(selection).toBe(0);
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThan(9);
    }
    await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["", -1, 0, 10, 9]); // the last character erased: the whole list again
    expect(view(ed)).toEqual({ rows: WHOLE_VIEW(), selected: KNOWN.map(() => false).concat(false), message: "9/9" });
    // the list under the empty input is that of the opening: nothing is marked chosen (no word is typed)
    expect(annotated(ed)).toEqual(KNOWN.map((tag) => [tag, ""]).concat([[NONE, "remove every tag"]]));
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("over the empty input: Tab with no row does nothing, Down goes to the FIRST tag, Tab puts it into the empty input, and the list is whole again under that tag", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ask(ed);
    await clear(ed);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["", -1, 0, 10, 9]);
    await ed.handleKey("Up");
    expect(session(ed)[1]).toBe(-1); // from no row, Up leaves the cursor on none
    await ed.handleKey("Down");
    expect(session(ed)[1]).toBe(0);
    expect(view(ed).selected[0]).toBe(true);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo", -1, 0, 10, 9]);
    expect(annotated(ed)[0]).toEqual(["todo", "chosen"]);
    expect(promptOpen(ed)).toBe(true);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("a blank typed over the empty input and erased again: the whole list both times", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await clear(ed);
    await type(ed, " ");
    expect(session(ed)).toEqual([" ", -1, 0, 10, 9]);
    expect(view(ed).rows).toEqual(WHOLE_VIEW());
    await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["", -1, 0, 10, 9]);
    expect(view(ed).rows).toEqual(WHOLE_VIEW());
  });

  test("the message on the line of the prompt counts the rows of the whole list: 9/9 at the opening of t and on the empty input; the rows of a narrowed list of how many", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    expect(view(ed).message).toBe("9/9");
    await type(ed, " n");
    expect(input(ed)).toBe("todo tmax n");
    expect(annotated(ed).map(([tag]) => tag)).toEqual(["next", "doing", "cancelled", "errand", "learning", NONE]); // written by hand: the tags that hold an n, in their order, then the row none
    expect(view(ed).message).toBe("6/9");
    await clear(ed);
    expect(view(ed).message).toBe("9/9");
  });

  test("the room cuts the list of an empty input as any list: nine rows on a terminal of 11 rows", async () => {
    const ed = await editor(new SizedTerminal(80, 11) as TerminalIO);
    open(ed);
    await ask(ed);
    expect(session(ed)).toEqual(["todo tmax", -1, 0, 9, 9]);
    await clear(ed);
    expect(session(ed)).toEqual(["", -1, 0, 9, 9]);
    expect(view(ed).rows).toEqual(WHOLE_VIEW());
  });
});

// ── Enter on an empty input cancels (C-2) ──────────────────────────────────────────────────────────────────

describe("#907: Enter on an empty input CANCELS (C-2)", () => {
  test("Enter on the EMPTY input, the whole list under it and no row under the cursor: the prompt closes and nothing changes; no question opens; the answer is not kept; the status line says why", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    const daily = disk("daily.md");
    const note = disk("note.md");
    const rows = rowsOf(ed);
    const at = cursor(ed);
    const state = editorState(ed);
    await ask(ed);
    await clear(ed);
    expect(session(ed)).toEqual(["", -1, 0, 10, 9]); // the list is under the input
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false); // and no question is open after it
    expect(disk("daily.md")).toBe(daily);
    expect(disk("note.md")).toBe(note);
    expect(rowsOf(ed)).toEqual(rows);
    expect(cursor(ed)).toEqual(at);
    expect(current(ed)).toBe(VIEW);
    expect(editorState(ed)).toBe(state);
    expect(history(ed)).toEqual([]);
    expect(status(ed)).toBe(NOTHING_WRITTEN);
    // the answer is not walked by M-p in a later prompt
    await ask(ed);
    await ed.handleKey("M-p");
    expect(input(ed)).toBe("todo tmax");
    await ed.handleKey("Escape");
  });

  test("Enter on a blank alone cancels too: nothing written, nothing kept", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    const before = disk("daily.md");
    await ask(ed);
    await answer(ed, " ");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(before);
    expect(history(ed)).toEqual([]);
    expect(status(ed)).toBe(NOTHING_WRITTEN);
  });

  test("Enter with a row under the cursor takes that tag: the empty input cancels, a tag chosen from the list is written", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ask(ed);
    await clear(ed);
    await ed.handleKey("Down");
    await times(ed, "Down", 1); // the second tag: next
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("next");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #next");
  });
});

// ── the row none (C-3), the answer read (C-8) ──────────────────────────────────────────────────────────────

describe("#907: the row none clears every tag (C-3); the answer, read (C-8)", () => {
  test("the row none is the LAST of the list: on the whole list, and on a narrowed list while the word being typed matches it; not when the word does not; its annotation reads remove every tag through the session", async () => {
    const ed = await editor();
    open(ed);
    // the whole list
    expect(tRows(ed, "").at(-1)).toMatchObject({ value: NONE, display: NONE, insert: null });
    expect(tRows(ed, "todo").at(-1)?.display).toBe(NONE);
    expect(tRows(ed, "todo ").at(-1)?.display).toBe(NONE);
    // a narrowed list: last when the word matches none
    for (const text of ["n", "no", "non", "none", "todo n", "todo ne", "todo on"]) {
      expect(tRows(ed, text).at(-1)?.display, text).toBe(NONE);
    }
    // the row is offered for the word AS TYPED, case-sensitive, as its row spells it: another case is no match
    for (const text of ["todo ta", "todo a", "todo x", "todo r", "NONE", "None", "Non", "NON", "nonE", "todo Non", "nOn"]) {
      expect(tRows(ed, text).map((one) => one.display), text).not.toContain(NONE);
    }
    // the table alone writes no annotation: the annotator of its category answers it through the session
    expect(tRows(ed, "").map((one) => one.annotation)).toEqual(KNOWN.map(() => "").concat(""));
    await ask(ed);
    expect(annotated(ed).at(-1)).toEqual([NONE, "remove every tag"]);
    await clear(ed);
    expect(annotated(ed).at(-1)).toEqual([NONE, "remove every tag"]);
    expect(view(ed).rows.at(-1)).toBe(NONE_ROW);
  });

  test("Tab on the row none makes the input none; under that input the row alone is listed, under the cursor; Tab again changes nothing", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await clear(ed);
    // none is the ninth row of the whole list: from no row, the ninth press of Down is on it
    await times(ed, "Down", 9);
    expect(session(ed)[1]).toBe(8);
    expect(view(ed).rows.at(-1)).toBe(NONE_ROW);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual([NONE, 0, 0, 10, 1]);
    expect(annotated(ed)).toEqual([[NONE, "remove every tag"]]);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe(NONE);
    expect(promptOpen(ed)).toBe(true);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("Enter with none as the input asks ONCE: nothing before y; y writes NO tag, the row leaves the view, the cursor stays on the task at its place; the answer is kept in the history", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ask(ed);
    await answer(ed, NONE);
    expect(promptOpen(ed)).toBe(true);
    expect(prompt(ed)).toBe(CONFIRM);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`); // nothing before y
    await answer(ed, "y");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(["## fix the parser crash", ...DAILY.slice(1)].join("\n") + "\n");
    expect(rowsOf(ed)).toEqual(VIEW_ROWS.slice(1));
    expect(cursor(ed)).toEqual([lineOfRow(ed, "note.md", 2), 0]);
    expect(current(ed)).toBe(VIEW);
    expect(history(ed)).toEqual([NONE]);
  });

  test("anything else changes nothing: an empty confirm, a word that is not y, Escape, C-g", async () => {
    const ed = await editor();
    open(ed);
    const before = disk("daily.md");
    for (const leave of [["Enter"], ["n", "Enter"], ["Escape"], ["C-g"]] as string[][]) {
      goto(ed, "daily.md", 0);
      await ask(ed);
      await answer(ed, NONE);
      expect(prompt(ed), JSON.stringify(leave)).toBe(CONFIRM);
      for (const key of leave) await ed.handleKey(key);
      expect(promptOpen(ed), JSON.stringify(leave)).toBe(false);
      expect(disk("daily.md"), JSON.stringify(leave)).toBe(before);
      expect(rowsOf(ed), JSON.stringify(leave)).toEqual(VIEW_ROWS);
      expect(current(ed), JSON.stringify(leave)).toBe(VIEW);
    }
    expect(history(ed)).toEqual([]);
  });

  test("Enter on the row none of a narrowed list asks the same question: no typed, the row alone under the cursor", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ask(ed);
    await clear(ed);
    await type(ed, "no");
    expect(session(ed)).toEqual(["no", 0, 0, 10, 1]);
    expect(annotated(ed)).toEqual([[NONE, "remove every tag"]]);
    await ed.handleKey("Enter");
    expect(prompt(ed)).toBe(CONFIRM);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("the write goes through a buffer: the line loses its tags there, the disk is not written, and u gives the line back in one step", async () => {
    const ed = await editor();
    open(ed);
    withBuffer(ed, "note.md");
    const onDisk = disk("note.md");
    goto(ed, "note.md", 2);
    await ed.handleKey("t");
    expect(input(ed)).toBe("todo learning");
    await answer(ed, NONE);
    expect(prompt(ed)).toBe(CONFIRM);
    await answer(ed, "y");
    expect(promptOpen(ed)).toBe(false);
    expect(inBuffer(ed, "note.md", "(buffer-line 2)")).toBe("## read the chapter");
    expect(disk("note.md")).toBe(onDisk);
    expect(inBuffer(ed, "note.md", "(undo-history-count)")).toBe(1);
    executeTlisp(ed, `(progn (buffer-switch-silent ${lit(inFolder("note.md"))}) (cursor-move 2 0) nil)`);
    await ed.handleKey("u");
    expect(inBuffer(ed, "note.md", "(buffer-line 2)")).toBe("## read the chapter #todo #learning");
  });

  test("none among other words in the answer AS TYPED is REFUSED with the word named: nothing is written, the prompt opens again with the answer, and the answer is not kept", async () => {
    const ed = await editor();
    open(ed);
    const before = disk("daily.md");
    // none first: the last word is a whole tag, the whole list is under it and no row is under the cursor
    await ask(ed);
    await answer(ed, "none todo");
    expect(prompt(ed)).toBe(`Refused: ${NONE_ALONE} — Tags (1 file not open in the editor: no undo): `);
    expect(input(ed)).toBe("none todo");
    expect(disk("daily.md")).toBe(before);
    await ed.handleKey("Escape");
    for (const bad of ["todo none", "#none todo"]) {
      await ask(ed);
      await clear(ed);
      await type(ed, bad);
      // with the cursor on no row, Enter takes the words as typed
      await ed.handleKey("Up");
      await ed.handleKey("Enter");
      expect(prompt(ed), bad).toBe(`Refused: ${NONE_ALONE} — Tags (1 file not open in the editor: no undo): `);
      expect(input(ed), bad).toBe(bad);
      expect(disk("daily.md"), bad).toBe(before);
      await ed.handleKey("Escape");
    }
    expect(history(ed)).toEqual([]);
  });

  test("none typed last: the row none is under the cursor, and Enter takes the ROW: the question opens, and anything but y changes nothing", async () => {
    const ed = await editor();
    open(ed);
    const before = disk("daily.md");
    await ask(ed);
    await answer(ed, "todo none");
    expect(prompt(ed)).toBe(CONFIRM);
    expect(disk("daily.md")).toBe(before);
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(before);
    expect(history(ed)).toEqual([]);
  });

  test("a hash typed before none is dropped: #none asks, and y clears the tags", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ask(ed);
    await answer(ed, "#none");
    expect(prompt(ed)).toBe(CONFIRM);
    await answer(ed, "y");
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash");
  });

  test("none is read as its row spells it: NONE and None typed are TAGS as any new word, and the list under them holds no row none; non spells part of the row (it is offered), and taken with the cursor on no row it is a tag too", async () => {
    for (const word of ["NONE", "None", "Non", "NON", "nonE"]) {
      // a fresh fixture by word: once NONE is written, the completion of a later prompt offers it for None
      writeFixture();
      const ed = await editor();
      open(ed);
      await ed.handleKey("t");
      expect(promptOpen(ed), word).toBe(true);
      await clear(ed);
      await type(ed, `todo ${word}`);
      expect(input(ed)).toBe(`todo ${word}`);
      expect(annotated(ed).some(([tag]) => tag === NONE), word).toBe(false); // the list under the word holds no row none
      await ed.handleKey("Enter");
      expect(promptOpen(ed), word).toBe(false); // no question: the state stands among the words
      expect(disk("daily.md").split("\n")[0], word).toBe(`## fix the parser crash #todo #${word}`);
    }
    // non: the row none is under the cursor (n, o, n spell part of none); with the cursor on no row, Enter takes the words
    writeFixture();
    const ed = await editor();
    open(ed);
    await ask(ed);
    await clear(ed);
    await type(ed, "todo non");
    expect(annotated(ed).map(([tag]) => tag)).toEqual([NONE]);
    await ed.handleKey("Up");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #todo #non");
    // six editors of the process are built here (one by word): the bound of five seconds by default was reached
    // under a load of 21 (the lighter set after the rebase, GRADE/907/logs/lighter-a-1.log); not a retry: a bound
  }, 90_000);

  test("a heading that carries none among its tags in its file: the scan reads none as a tag there, the prompt opens with none among its words and the whole list under them (the tag none marked chosen, the row none last); Enter is refused: the heading is not changed", async () => {
    const ed = await editor();
    const text = "## a task whose tag is the word #todo #none\n## another #next\n";
    openRaw(ed, "with-none", text);
    goto(ed, "one-with-none/with-none.md", 0);
    await ed.handleKey("t");
    expect(input(ed)).toBe("todo none");
    // the five states are always offered, then the scope tags of the scan: here none alone
    expect(annotated(ed)).toEqual([["todo", "chosen"], ["next", ""], ["doing", ""], ["completed", ""], ["cancelled", ""], ["none", "chosen"], [NONE, "remove every tag"]]);
    await ed.handleKey("Enter");
    expect(prompt(ed)).toBe(`Refused: ${NONE_ALONE} — Tags (1 file not open in the editor: no undo): `);
    expect(disk("one-with-none/with-none.md")).toBe(text);
  });

  test("the answer, read: none and #none are no word (the heading would have no tag); with other words it is refused with the word named; NONE, None and non are tags", async () => {
    const ed = await editor();
    const read = (text: string): unknown => js(ed, `(${M}/markdown-datatable-parse-tags ${lit(text)})`);
    expect(read(NONE)).toEqual(["ok", []]);
    expect(read("#none")).toEqual(["ok", []]);
    expect(read("  #none ")).toEqual(["ok", []]);
    for (const bad of ["todo none", "none todo", "#none todo", "todo #none"]) {
      expect(read(bad), bad).toEqual(["no", NONE_ALONE]);
    }
    expect(read("NONE")).toEqual(["ok", ["NONE"]]);
    expect(read("None")).toEqual(["ok", ["None"]]);
    expect(read("non")).toEqual(["ok", ["non"]]);
  });
});

// ── Tab toggles; a tag already in the input is marked chosen (C-4) ──────────────────────────────────────────

describe("#907: Tab toggles; a tag already in the input is marked chosen (C-4)", () => {
  test("a tag among the whole words of the input is marked chosen through the session, on the whole list: todo and tmax; the others and the row none carry no other mark; whatever the case typed; a hash typed before a word does not count", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    expect(annotated(ed)).toEqual(KNOWN.map((tag) => [tag, tag === "todo" || tag === "tmax" ? "chosen" : ""]).concat([[NONE, "remove every tag"]]));
    expect(view(ed).rows).toEqual(WHOLE_VIEW(["todo", "tmax"]));
    // the last word erased with its blank and typed again in another case, with a hash: the same tags are chosen
    await clear(ed);
    await type(ed, "Tmax #todo");
    expect(session(ed)[4]).toBe(9);
    expect(annotated(ed).filter(([, mark]) => mark === "chosen")).toEqual([["todo", "chosen"], ["tmax", "chosen"]]);
    // on a narrowed list the tag among the words is marked too
    await clear(ed);
    await type(ed, "todo tmax ta");
    expect(annotated(ed)).toEqual([["tmax", "chosen"]]);
    // the table alone carries the mark on no row: the annotation is the annotator's
    expect(tRows(ed, "todo tmax").every((one) => one.annotation === "")).toBe(true);
  });

  test("Tab on a tag not chosen, on the whole list, adds it as the next word; its row shows chosen; the prompt stays open and nothing is written until Enter", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ask(ed);
    // errand is the seventh row of the whole list: from no row, the seventh press of Down is on it
    await times(ed, "Down", 7);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo tmax errand", -1, 0, 10, 9]);
    expect(annotated(ed)[6]).toEqual(["errand", "chosen"]);
    expect(view(ed).rows).toEqual(WHOLE_VIEW(["todo", "tmax", "errand"]));
    expect(promptOpen(ed)).toBe(true);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
    await ed.handleKey("Enter");
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #todo #tmax #errand");
  });

  test("Tab on a tag already chosen TAKES IT OUT: the last word, the first word, both; wherever the word stands", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    // tmax is the sixth row
    await times(ed, "Down", 6);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo", -1, 0, 10, 9]);
    expect(annotated(ed)[0]).toEqual(["todo", "chosen"]);
    expect(annotated(ed)[5]).toEqual(["tmax", ""]);
    // the first word, from no row again: todo is the first row
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["", -1, 0, 10, 9]); // the input is empty: the whole list, nothing chosen
    expect(annotated(ed)).toEqual(KNOWN.map((tag) => [tag, ""]).concat([[NONE, "remove every tag"]]));
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
  });

  test("a tag that stands twice in the input is taken out wherever it stands; a hash typed before the last word stays when another tag is taken out", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await clear(ed);
    await type(ed, "todo tmax todo");
    expect(annotated(ed)[0]).toEqual(["todo", "chosen"]);
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("tmax");
    await clear(ed);
    await type(ed, "todo #tmax");
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("#tmax");
    await ed.handleKey("Enter");
    expect(prompt(ed)).toBe(CONFIRM); // a scope tag alone asks, as before
    await answer(ed, "y");
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #tmax");
  });

  test("with a word being typed: Tab on a chosen tag takes it out and the word stays; Tab on a tag not chosen puts it in place of the word", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await clear(ed);
    await type(ed, "todo tmax ta");
    expect(annotated(ed)).toEqual([["tmax", "chosen"]]);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo ta");
    expect(annotated(ed)).toEqual([["tmax", ""]]); // no longer among the words
    await clear(ed);
    await type(ed, "todo err");
    expect(annotated(ed).map(([tag]) => tag)).toEqual(["errand"]);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo errand");
    expect(annotated(ed)).toEqual(KNOWN.map((tag) => [tag, tag === "todo" || tag === "errand" ? "chosen" : ""]).concat([[NONE, "remove every tag"]]));
  });

  test("the case of a word does not count: a tag typed in another case among the words is chosen, and Tab takes out the word as it was typed", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await clear(ed);
    await type(ed, "TMAX todo");
    expect(annotated(ed).filter(([, mark]) => mark === "chosen")).toEqual([["todo", "chosen"], ["tmax", "chosen"]]);
    await times(ed, "Down", 6);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo");
  });

  test("a hash typed before a word that is not the last does not count: the word is chosen, and Tab takes it out with its hash", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await clear(ed);
    await type(ed, "todo #NEXT tmax");
    expect(annotated(ed).filter(([, mark]) => mark === "chosen")).toEqual([["todo", "chosen"], ["next", "chosen"], ["tmax", "chosen"]]);
    await times(ed, "Down", 2); // next is the second row
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo tmax");
    expect(annotated(ed).filter(([, mark]) => mark === "chosen")).toEqual([["todo", "chosen"], ["tmax", "chosen"]]);
    // a hash alone before the last word is no word: the last word alone is chosen
    await clear(ed);
    await type(ed, "# tmax");
    expect(annotated(ed).filter(([, mark]) => mark === "chosen")).toEqual([["tmax", "chosen"]]);
  });

  test("Enter does NOT take a tag out: with a chosen tag under the cursor it writes the tags the heading already has; Tab then Enter writes the words without the tag taken out", async () => {
    const ed = await editor();
    open(ed);
    goto(ed, "daily.md", 0);
    await ask(ed);
    await clear(ed);
    await type(ed, "todo tmax ta");
    await ed.handleKey("Enter"); // tmax under the cursor, a chosen tag: its value is taken into the words
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
    // on the whole list, the cursor on a chosen tag
    await ask(ed);
    await ed.handleKey("Down"); // todo
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
    // Tab takes tmax out, Enter writes what stands
    await ask(ed);
    await times(ed, "Down", 6);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #todo");
  });
});

// ── marked rows (C-5) ──────────────────────────────────────────────────────────────────────────────────────

describe("#907: marked rows (C-5)", () => {
  test("two marked rows that share NO tag: t opens on an EMPTY input with the whole list under it and no row under the cursor; Tab adds a tag to the set both get; Enter writes it to both", async () => {
    const ed = await editor();
    open(ed);
    await markRows(ed, [["note.md", 2], ["daily.md", 1]]); // todo learning and next errand
    expect(lines(ed)[0]).toBe("Marked: 2 rows");
    await ed.handleKey("t");
    expect(prompt(ed)).toBe("Tags of 2 rows (2 files not open in the editor: no undo): ");
    expect(session(ed)).toEqual(["", -1, 0, 10, 9]);
    expect(annotated(ed)).toEqual(KNOWN.map((tag) => [tag, ""]).concat([[NONE, "remove every tag"]]));
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo");
    await times(ed, "Down", 7);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo errand");
    expect(annotated(ed)[0]).toEqual(["todo", "chosen"]);
    expect(annotated(ed)[6]).toEqual(["errand", "chosen"]);
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md").split("\n")[1]).toBe("## call the bank #todo #errand");
    expect(disk("note.md").split("\n")[2]).toBe("## read the chapter #todo #errand");
    expect(lines(ed)[0]).not.toBe("Marked: 2 rows");
  });

  test("a tag that only SOME of the marked rows have is offered as not chosen: Tab adds it to all, and Enter writes it to every marked row", async () => {
    const ed = await editor();
    open(ed);
    await markRows(ed, [["daily.md", 0], ["note.md", 2]]); // todo tmax and todo learning: they share todo
    await ed.handleKey("t");
    expect(input(ed)).toBe("todo");
    expect(annotated(ed)[0]).toEqual(["todo", "chosen"]);
    expect(annotated(ed)[5]).toEqual(["tmax", ""]); // a tag of the first row alone
    expect(annotated(ed)[7]).toEqual(["learning", ""]); // a tag of the second row alone
    await times(ed, "Down", 6);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo tmax");
    expect(annotated(ed)[5]).toEqual(["tmax", "chosen"]);
    // a chosen tag is taken out of the set they all get
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("tmax");
    expect(annotated(ed)[0]).toEqual(["todo", ""]);
    await times(ed, "Backspace", 5);
    await type(ed, "todo");
    await ed.handleKey("Down");
    await times(ed, "Down", 5); // the sixth row: tmax
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo tmax");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md").split("\n")[0]).toBe("## fix the parser crash #todo #tmax");
    expect(disk("note.md").split("\n")[2]).toBe("## read the chapter #todo #tmax");
  });

  test("none with two marked rows in two files: the question, then y removes every tag from EACH heading; the marks are cleared after the write", async () => {
    const ed = await editor();
    open(ed);
    await markRows(ed, [["note.md", 2], ["daily.md", 1]]);
    await ed.handleKey("t");
    await answer(ed, NONE);
    expect(prompt(ed)).toBe(CONFIRM);
    expect(disk("daily.md")).toBe(`${DAILY.join("\n")}\n`);
    await answer(ed, "y");
    expect(promptOpen(ed)).toBe(false);
    expect(disk("daily.md")).toBe(["## fix the parser crash #todo #tmax", "## call the bank", ...DAILY.slice(2)].join("\n") + "\n");
    expect(disk("note.md")).toBe([NOTE[0], NOTE[1]!, "## read the chapter"].join("\n") + "\n");
    expect(rowsOf(ed).map(([file, line]) => `${file}:${line}`)).toEqual(["daily.md:0", "note.md:0", "daily.md:3", "daily.md:2", "note.md:1"]);
    expect(lines(ed)[0]).not.toBe("Marked: 2 rows");
  });

  test("the marks are kept after a cancel, after an empty Enter and after a refused answer", async () => {
    const ed = await editor();
    open(ed);
    await markRows(ed, [["note.md", 2], ["daily.md", 1]]);
    const before = disk("daily.md");
    // a cancel
    await ed.handleKey("t");
    await ed.handleKey("Escape");
    expect(lines(ed)[0]).toBe("Marked: 2 rows");
    // an empty Enter
    await ed.handleKey("t");
    expect(input(ed)).toBe("");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(lines(ed)[0]).toBe("Marked: 2 rows");
    expect(disk("daily.md")).toBe(before);
    // a refused answer
    await ed.handleKey("t");
    await answer(ed, "todo none");
    expect(promptOpen(ed)).toBe(true);
    await ed.handleKey("Escape");
    expect(lines(ed)[0]).toBe("Marked: 2 rows");
    expect(disk("daily.md")).toBe(before);
  });
});

// ── the door: a candidate says what Tab puts (C-6) ─────────────────────────────────────────────────────────

describe("#907: the door of the minibuffer reads the insert of a candidate (C-6)", () => {
  /** A table of the test over a category that takes no style: four rows whatever the input, and the whole list always (no row under the cursor after the input changes). The first row says what Tab puts, the second does not, the third holds nil under the key, the fourth the empty string. No value equals an input a Tab gives. */
  const INSERT_TABLE = `
    (editor/completion/completion-set-category-styles "door-907-none" (list))
    (defun insert-table-907 (input action)
      (if (string= action "metadata")
        (hashmap "category" "door-907-none" "list-from-start" t "whole-list" t)
        (list (hashmap-set (hashmap "value" "v1" "display" "aa" "annotation" "" "spans" (list) "annotation-spans" (list)) "insert" "i1")
              (hashmap "value" "v2" "display" "ab" "annotation" "" "spans" (list) "annotation-spans" (list))
              (hashmap-set (hashmap "value" "v3" "display" "ac" "annotation" "" "spans" (list) "annotation-spans" (list)) "insert" nil)
              (hashmap-set (hashmap "value" "v4" "display" "ad" "annotation" "" "spans" (list) "annotation-spans" (list)) "insert" ""))))`;

  test("Tab puts the insert of the candidate under the cursor when it carries one, the empty string too; a candidate without the key, or with nil under it, gives its value; with no row under the cursor Tab changes nothing", async () => {
    const ed = await editor();
    executeTlisp(ed, INSERT_TABLE);
    executeTlisp(ed, '(completing-read "Q: " "insert-table-907" nil nil "" "insert-history-907" "insert-accept-907")');
    expect(promptOpen(ed)).toBe(true);
    expect(session(ed)).toEqual(["", -1, 0, 10, 4]);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe(""); // no row under the cursor
    // after a Tab the input changes: the list is whole again, and the cursor is on no row unless the input is
    // the value of a row (the door puts it on that row)
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("i1");
    expect(session(ed)).toEqual(["i1", -1, 0, 10, 4]);
    await times(ed, "Down", 2);
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("v2");
    expect(session(ed)[1]).toBe(1); // the value of the second row is the input now
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("v3");
    expect(session(ed)[1]).toBe(2);
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("");
    expect(promptOpen(ed)).toBe(true);
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
  });


  test("a candidate of the tags that toggles carries the input without the tag under insert; the others carry no such key", async () => {
    const ed = await editor();
    open(ed);
    expect(tRows(ed, "todo tmax").map((one) => one.insert)).toEqual(["tmax", null, null, null, null, "todo", null, null, null]);
    // the table gives the key to a toggling candidate alone
    expect(tRows(ed, "todo tmax").filter((one) => one.keys.includes("insert")).map((one) => one.display)).toEqual(["todo", "tmax"]);
    expect(tRows(ed, "todo tmax").filter((one) => !one.keys.includes("insert")).every((one) => one.insert === null)).toBe(true);
  });

  test("the command keeps its docstring on the new rule: it names the whole list under an empty input, the mark chosen, Tab that toggles, the last row none, and Enter on an empty input that writes nothing", async () => {
    const ed = await editor();
    open(ed);
    // the page of the function is a hashmap; its field `docstring` holds the docstring
    const doc = String(js(ed, '(hashmap-get (describe-function-data "markdown-datatable-edit-tags") "docstring")'));
    expect(doc).not.toBe("null");
    for (const words of ["the whole list is under an empty input", "marked chosen", "Tab toggles the tag under the cursor", "the last row, none, clears every tag", "Enter on an empty input writes nothing"]) {
      expect(doc, words).toContain(words);
    }
  });
});

// ── the prompt of the filter is not changed (C-7) ──────────────────────────────────────────────────────────

describe("#907: the prompt of the filter is not changed (C-7)", () => {
  const fRows = (ed: Editor, text: string): Row[] => (js(ed, `(${M}/markdown-datatable-filter-table ${lit(text)} "all-completions")`) as unknown[]).map(rowOf);

  test("the table of the filter answers as before: the whole list for an empty input with the tag alone as its value; its rows carry no insert and no annotation", async () => {
    const ed = await editor();
    open(ed);
    expect(js(ed, `(hashmap-get (${M}/markdown-datatable-filter-table "" "metadata") "whole-list")`)).toBe(true);
    expect(fRows(ed, "")).toEqual(KNOWN.map((tag) => ({ ...plain(tag), keys: ["value", "display", "annotation", "spans", "annotation-spans"] })));
    expect(fRows(ed, "todo ").map((one) => one.value)).toEqual(KNOWN.map((tag) => `todo ${tag}`));
    expect(fRows(ed, "todo").map((one) => one.value)).toEqual(["todo"]);
    expect(fRows(ed, "").every((one) => !one.keys.includes("insert"))).toBe(true);
    // through the session: no row none, no annotation
    await ed.handleKey("/");
    expect(annotated(ed)).toEqual(KNOWN.map((tag) => [tag, ""]));
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(input(ed)).toBe("todo");
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(lines(ed)[0]).toBe("Filter: todo (2 of 7 tasks)");
    // Enter on the empty input of the filter clears the filter, as before
    await ed.handleKey("/");
    expect(input(ed)).toBe("todo");
    await clear(ed);
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(lines(ed)[0]).not.toContain("Filter:");
  });
});

// ── the manual (C-10) ────────────────────────────────────────────────────────────────────────────────────────

describe("#907: the manual (C-10)", () => {
  test("the section of the edit of the tags says: the whole list under an empty input, Enter on an empty input closes the prompt, the mark chosen, Tab toggles, Enter does not take a tag out, the row none and its question, none with other words refused; the .info built from it says the same; the words that said the opposite are gone", () => {
    const root = join(import.meta.dir, "../..");
    const source = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf-8");
    const built = readFileSync(join(root, "docs/tmax/tmax.info"), "utf-8");
    // the .info rewraps its lines and renders the marks with quotes of its own: both texts are flattened to one
    // line with the quotes taken out, and the marks are taken off the sentence, before the comparison
    const flat = (text: string): string => text.replace(/[‘’“”'"`]/g, "").replace(/\s+/g, " ");
    const plainText = (text: string): string => text.replace(/@(?:dfn|kbd|samp|code|command|var)\{([^}]*)\}/g, "$1");
    const chapter = source.slice(source.indexOf("@chapter The Markdown Datatable"), source.indexOf("@chapter The ADW View"));
    const section = chapter.slice(chapter.indexOf("@node The edit of the tags"), chapter.indexOf("@node The marks of the view"));
    expect(section.length).toBeGreaterThan(200);
    for (const sentence of [
      "The whole list of tags is under the input while the input is empty",
      "No row is under the cursor while the list is whole",
      "Enter on an empty input writes nothing and closes the prompt",
      "A tag that already stands among the words is marked @samp{chosen}",
      "@kbd{Tab} toggles the tag under the cursor",
      "Enter does not take a tag out",
      "The list ends with one more row, @samp{none}",
      "remove every tag",
      "The editor asks once before it writes",
      "@samp{none} with other words is refused",
    ]) {
      expect(flat(section), sentence).toContain(flat(sentence));
      expect(flat(built), sentence).toContain(flat(plainText(sentence)));
    }
    for (const gone of ["An empty prompt offers no candidate", "every tag taken off the task", "@kbd{Tab} then adds the tag under the cursor as the next word"]) {
      expect(flat(section), gone).not.toContain(flat(gone));
      expect(flat(built), gone).not.toContain(flat(plainText(gone)));
    }
    expect(section).not.toContain("md-journal");
  });
});
