/**
 * @file markdown-datatable-900.test.ts
 * @description #900 (SPEC-900): the datatable — the list of tags under the prompt of `/` from the start, and the
 * one door of the minibuffer that serves it. `/` opens the prompt with every tag the last scan knows UNDER the
 * input line, before any key; no row is under the cursor while the list is whole; the arrows move in it and Tab
 * puts the tag under the cursor into the input without applying the filter; the list narrows while the last term
 * is typed and comes back whole when a term begins; a list shown from the start is cut to what the terminal holds.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`). The
 * expected values are written HERE, from the TABLES of the fixture and never read from the code of the view. The
 * rows of the real client write keys to a terminal of the real client in a pseudo-terminal and read the screen.
 * A row is named with the criterion it proves. The file of the user is never read by a row (it is living): the
 * measure on a copy of it is the record's.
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
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";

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
/** A third file, whose headings carry a scope tag each: thirteen tags with the five states. */
const WIDE = [
  "## one #todo #alpha",
  "## two #next #beta",
  "## three #doing #gamma",
  "## four #completed #delta",
  "## five #cancelled #epsilon",
  "## six #todo #zeta",
  "## seven #todo #eta",
  "## eight #todo #theta",
];

/** Every tag the view knows on the two files, in the order of the list: the states as the default list names them, then the scope tags in the order of first appearance over the tasks in the order of the scan. */
const KNOWN = ["todo", "next", "doing", "completed", "cancelled", "tmax", "errand", "learning"];
/** Every tag the view knows on the third file alone. */
const WIDE_TAGS = ["todo", "next", "doing", "completed", "cancelled", "alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta"];

/** What the matcher keeps, for a match string: the rows of the fixture (its file, the line of its heading), in the order of the view, written by hand from the tables. */
const KEPT: Record<string, [string, number][]> = {
  "todo": [["daily.md", 0], ["note.md", 2]],
  "next": [["daily.md", 1], ["note.md", 0]],
  "doing": [["daily.md", 3]],
  "todo tmax": [["daily.md", 0]],
};

const VIEW = "*Datatable*";
const M = "editor/commands/markdown/datatable";

let folder = "";
const inFolder = (...parts: string[]): string => join(folder, ...parts);
const removeFixture = (path: string): void => {
  if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-dt900-"))) throw new Error(`refused to remove "${path}"`);
  rmSync(path, { recursive: true, force: true });
};

const writeFixture = (): void => {
  removeFixture(folder);
  mkdirSync(inFolder("journal"), { recursive: true });
  writeFileSync(inFolder("journal", "daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
  writeFileSync(inFolder("journal", "note.md"), `${NOTE.join("\n")}\n`, "utf-8");
  mkdirSync(inFolder("wide"), { recursive: true });
  writeFileSync(inFolder("wide", "wide.md"), `${WIDE.join("\n")}\n`, "utf-8");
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

const lit = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

const js = (ed: Editor, form: string): unknown => toJs(executeTlisp(ed, form));
const editorState = (ed: Editor): string => js(ed, "(editor-mode)") as string;
const promptOpen = (ed: Editor): boolean => js(ed, "(minibuffer-active)") === true;
const inputOf = (ed: Editor): string => js(ed, '(hashmap-get (minibuffer-state-get) "input")') as string;
/** The session of the prompt: (the input, the selection, the scroll, the most rows shown, how many candidates). */
const session = (ed: Editor): [string, number, number, number, number] =>
  js(ed, '(let ((s (minibuffer-state-get))) (list (hashmap-get s "input") (hashmap-get s "selection") (hashmap-get s "scroll") (hashmap-get s "max-visible") (length (hashmap-get s "matches"))))') as [string, number, number, number, number];
/** What the candidates of the session show, in their order. */
const shown = (ed: Editor): string[] =>
  (js(ed, '(mapcar (lambda (candidate) (hashmap-get candidate "display")) (hashmap-get (minibuffer-state-get) "matches"))') as string[]);
/** The view the prompt published: (its input, the text of each row, the message at the right end). */
const view = (ed: Editor): { input: string; rows: string[]; selected: boolean[]; message: string } => {
  const published = ed.getState().minibufferView;
  if (!published) throw new Error("no view of the prompt is published");
  return {
    input: published.input,
    rows: published.rows.map((row) => row.segments.map((segment) => segment.text).join("")),
    selected: published.rows.map((row) => row.selected),
    message: published.message,
  };
};
/** The candidates of the prompt for an input, through the table the prompt asks by name. */
const candidates = (ed: Editor, text: string): { value: string; display: string; annotation: string; spans: unknown }[] =>
  js(ed, `(${M}/markdown-datatable-filter-table ${lit(text)} "all-completions")`) as never;
const metadata = (ed: Editor, text: string): Record<string, unknown> => js(ed, `(${M}/markdown-datatable-filter-table ${lit(text)} "metadata")`) as Record<string, unknown>;

/** The tasks the view names, read from the rows it built: (its file from the folder of the fixture, the line of its heading), in the order of the view. */
const namedByView = (ed: Editor): [string, number][] =>
  (js(ed, `(${M}/markdown-datatable-rows)`) as [number, number, { file: string; line: number }][])
    .map(([, , task]) => [task.file.slice(inFolder("journal").length + 1), task.line] as [string, number]);
const firstLine = (ed: Editor): string => (js(ed, "(buffer-text)") as string).split("\n")[0]!;
const filter = (ed: Editor): string | null => js(ed, `${M}/markdown-datatable-filter`) as string | null;

/** Types a text into the prompt, one key by one. */
const type = async (ed: Editor, text: string): Promise<void> => {
  for (const char of text) await ed.handleKey(char);
};
/** Presses a key TIMES times. */
const times = async (ed: Editor, key: string, count: number): Promise<void> => {
  for (let i = 0; i < count; i += 1) await ed.handleKey(key);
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

/** The datatable on a folder of the fixture. */
const open = (ed: Editor, sub: string = "journal"): void => {
  executeTlisp(ed, `(${M}/markdown-datatable-folders-set (list ${lit(inFolder(sub))}))`);
  executeTlisp(ed, `(${M}/markdown-datatable)`);
};

/** `/` pressed on the view: the proof that the prompt opened, before the row reads it. */
const ask = async (ed: Editor): Promise<void> => {
  await ed.handleKey("/");
  if (!promptOpen(ed)) throw new Error("the setup proves its prompt: `/` opened none");
};

beforeAll(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "tmax-dt900-")));
});
beforeEach(writeFixture);
afterEach(() => {
  for (const fixture of fixtures.splice(0)) fixture.dispose();
});
afterAll(() => removeFixture(folder));

// ── the list from the start (C-1), narrowing and coming back whole (C-2) ───────────────────────────────────

describe("#900: the list of tags under the prompt from the start (C-1); it narrows with the last term and comes back whole (C-2)", () => {
  test("the table offers EVERY tag for an input whose last term is empty: the states in the order of the list, then the scope tags in the order of first appearance; a line shows the tag alone, nothing highlighted", async () => {
    const ed = await editor();
    open(ed);
    const every = candidates(ed, "");
    expect(every.map((candidate) => candidate.display)).toEqual(KNOWN);
    expect(every.map((candidate) => candidate.value)).toEqual(KNOWN);
    for (const candidate of every) {
      expect(candidate, candidate.display).toMatchObject({ annotation: "", spans: [] });
    }
    for (const input of ["todo ", "todo |", "todo -", "todo +", "-", "|"]) {
      expect(candidates(ed, input).map((candidate) => candidate.display), JSON.stringify(input)).toEqual(KNOWN);
      expect(candidates(ed, input).map((candidate) => candidate.value), JSON.stringify(input)).toEqual(KNOWN.map((tag) => `${input}${tag}`));
    }
  });

  test("the metadata of the table opens the door: list-from-start is set; whole-list is set for an input whose last term is empty and for no other", async () => {
    const ed = await editor();
    open(ed);
    for (const input of ["", "todo ", "todo |", "todo -", "todo +", "-", "|"]) {
      expect(metadata(ed, input), JSON.stringify(input)).toMatchObject({ category: "markdown-datatable-filter", "list-from-start": true, "whole-list": true });
    }
    for (const input of ["t", "todo", "todo t", "todo -t", "todo|t"]) {
      expect(metadata(ed, input), JSON.stringify(input)).toMatchObject({ "list-from-start": true, "whole-list": false });
    }
  });

  test("/ opens the prompt WITH THE LIST UNDER THE INPUT, before any key: every tag in its order, no row under the cursor, the message how many of how many", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    expect(session(ed)).toEqual(["", -1, 0, 10, 8]);
    expect(shown(ed)).toEqual(KNOWN);
    const published = view(ed);
    expect(published.input).toBe("");
    expect(published.rows).toEqual(KNOWN);
    expect(published.selected).toEqual(KNOWN.map(() => false));
    expect(published.message).toBe("8/8");
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "prompt")')).toBe("Match: ");
    expect(editorState(ed)).toBe("mx");
  });

  test("a term typed narrows the list; the term erased brings the whole list back with no row under the cursor", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await type(ed, "t");
    // t is in todo, next, completed and tmax
    expect(shown(ed)).toEqual(["todo", "next", "completed", "tmax"]);
    expect(session(ed)[1]).toBe(0);
    // the message says how many tags match of how many the view knows (on main it counted the row under the cursor of
    // the rows shown, for the table offered nothing for the empty input)
    expect(view(ed).message).toBe("4/8");
    await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["", -1, 0, 10, 8]);
    expect(shown(ed)).toEqual(KNOWN);
    expect(view(ed).message).toBe("8/8");
  });

  test("a new term brings the whole list back: after a first term, a blank, the mark of OR, a hyphen or a plus; each value keeps the words before", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await type(ed, "todo");
    expect(session(ed)).toEqual(["todo", 0, 0, 10, 1]);
    // a hyphen or a plus glued to the word is part of its run of name characters (the rule of #852): a sign begins
    // a term only after a blank or the mark of OR, as the strings of the match string are typed
    for (const word of [" ", "|", " -", " +"]) {
      await type(ed, word);
      expect(session(ed), JSON.stringify(word)).toEqual([`todo${word}`, -1, 0, 10, 8]);
      expect(shown(ed), JSON.stringify(word)).toEqual(KNOWN);
      expect(view(ed).rows, JSON.stringify(word)).toEqual(KNOWN);
      expect(view(ed).selected, JSON.stringify(word)).toEqual(KNOWN.map(() => false));
      // the word erased: the narrowed list is back, its tag under the cursor again
      await times(ed, "Backspace", word.length);
      expect(session(ed), `after ${JSON.stringify(word)} was erased`).toEqual(["todo", 0, 0, 10, 1]);
    }
    // a hyphen glued to the word makes the term `todo-`, which no tag spells: nothing is offered, as #852 lands it
    await type(ed, "-");
    expect(session(ed)).toEqual(["todo-", -1, 0, 10, 0]);
  });
});

// ── no row under the cursor while the list is whole (C-3) ──────────────────────────────────────────────────

describe("#900: no row under the cursor while the list is whole (C-3)", () => {
  test("Down and C-n from no row go to the FIRST tag; Up and C-p from no row leave the cursor on none", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await ed.handleKey("Up");
    expect(session(ed)[1]).toBe(-1);
    await ed.handleKey("C-p");
    expect(session(ed)[1]).toBe(-1);
    await ed.handleKey("Down");
    expect(session(ed)[1]).toBe(0);
    expect(view(ed).selected).toEqual([true, ...KNOWN.slice(1).map(() => false)]);
    await ed.handleKey("Up");
    expect(session(ed)[1]).toBe(-1);
    await ed.handleKey("C-n");
    expect(session(ed)[1]).toBe(0);
    await ed.handleKey("C-p");
    expect(session(ed)[1]).toBe(-1);
  });

  test("a refresh that changes nothing in the input KEEPS the cursor on its row of a whole list: the cycle of the annotations (M-A), Left and Right", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await ed.handleKey("Down");
    expect(session(ed)[1]).toBe(0);
    // three turns bring the level of the annotations back to where it was
    for (let turn = 0; turn < 3; turn += 1) {
      await ed.handleKey("M-A");
      expect(session(ed)[1]).toBe(0);
      expect(view(ed).selected).toEqual(KNOWN.map((_, i) => i === 0));
    }
    await ed.handleKey("Left");
    expect(session(ed)[1]).toBe(0);
    await ed.handleKey("Right");
    expect(session(ed)[1]).toBe(0);
    // the input changes: no row under the cursor again
    await type(ed, "t");
    await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["", -1, 0, 10, 8]);
  });

  test("Tab with no row under the cursor changes nothing; Enter with no row applies the input as typed: the empty input clears the filter and closes the prompt", async () => {
    const ed = await editor();
    open(ed);
    const rowsBefore = namedByView(ed);
    await ask(ed);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["", -1, 0, 10, 8]);
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(editorState(ed)).toBe("normal");
    expect(filter(ed)).toBe(null);
    expect(firstLine(ed).startsWith("Filter:")).toBe(false);
    expect(namedByView(ed)).toEqual(rowsBefore);
  });

  test("Enter with no row on a string that ends after a word of the match string applies the string as typed, as before", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await type(ed, "todo ");
    expect(session(ed)).toEqual(["todo ", -1, 0, 10, 8]);
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(firstLine(ed)).toBe("Filter: todo (2 of 7 tasks)");
    expect(namedByView(ed)).toEqual(KEPT["todo"]!);
  });
});

// ── a tag is taken from the list (C-4) ─────────────────────────────────────────────────────────────────────

describe("#900: a tag is taken from the list (C-4)", () => {
  test("the arrows move in the list, and the view marks the row under the cursor", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    // from no row, the second press of Down is on the second tag
    await times(ed, "Down", 2);
    expect(session(ed)[1]).toBe(1);
    expect(view(ed).selected).toEqual(KNOWN.map((_, i) => i === 1));
    await ed.handleKey("Up");
    expect(session(ed)[1]).toBe(0);
    expect(view(ed).selected).toEqual(KNOWN.map((_, i) => i === 0));
    await ed.handleKey("C-n");
    expect(session(ed)[1]).toBe(1);
    await ed.handleKey("C-p");
    // from the first row of a whole list, one more C-p puts the cursor back on no row
    await ed.handleKey("C-p");
    expect(session(ed)[1]).toBe(-1);
  });

  test("Tab puts the tag under the cursor into the input and the prompt STAYS OPEN: the filter is not applied; the list narrows to that tag, under the cursor; Enter applies", async () => {
    const ed = await editor();
    open(ed);
    const rowsBefore = namedByView(ed);
    await ask(ed);
    await times(ed, "Down", 3);
    await ed.handleKey("Tab");
    expect(promptOpen(ed)).toBe(true);
    expect(session(ed)).toEqual(["doing", 0, 0, 10, 1]);
    expect(shown(ed)).toEqual(["doing"]);
    expect(view(ed)).toMatchObject({ input: "doing", rows: ["doing"], selected: [true] });
    expect(filter(ed)).toBe(null);
    expect(namedByView(ed)).toEqual(rowsBefore);
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(filter(ed)).toBe("doing");
    expect(firstLine(ed)).toBe("Filter: doing (1 of 7 tasks)");
    expect(namedByView(ed)).toEqual(KEPT["doing"]!);
  });

  test("Tab after the words of a match string keeps the words: the tag comes after them, and Enter applies the string", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await type(ed, "todo ");
    // tmax is the sixth tag of the whole list (the five states come first): the sixth press of Down is on it
    await times(ed, "Down", 6);
    expect(session(ed)[1]).toBe(5);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo tmax", 0, 0, 10, 1]);
    expect(promptOpen(ed)).toBe(true);
    expect(filter(ed)).toBe(null);
    await ed.handleKey("Enter");
    expect(filter(ed)).toBe("todo tmax");
    expect(firstLine(ed)).toBe("Filter: todo tmax (1 of 7 tasks)");
    expect(namedByView(ed)).toEqual(KEPT["todo tmax"]!);
  });

  test("after Tab a blank begins a new term: the whole list is back under the two words, with no row under the cursor", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await ed.handleKey("Down");
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo", 0, 0, 10, 1]);
    await type(ed, " ");
    expect(session(ed)).toEqual(["todo ", -1, 0, 10, 8]);
    expect(view(ed).selected).toEqual(KNOWN.map(() => false));
  });
});

// ── the filter is not changed (C-5) ────────────────────────────────────────────────────────────────────────

describe("#900: the filter is not changed (C-5)", () => {
  test("a NARROWED list keeps its cursor on its first row after the input changes", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await type(ed, "t");
    expect(session(ed)[1]).toBe(0);
    await type(ed, "o");
    expect(session(ed)[1]).toBe(0);
    await type(ed, "d");
    expect(session(ed)).toEqual(["tod", 0, 0, 10, 1]);
  });

  test("a prompt opened with a filter standing starts with that string as its input, its list narrowed to it and the tag under the cursor; Enter keeps the filter", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await type(ed, "todo");
    await ed.handleKey("Enter");
    expect(firstLine(ed)).toBe("Filter: todo (2 of 7 tasks)");
    await ask(ed);
    expect(session(ed)).toEqual(["todo", 0, 0, 10, 1]);
    expect(shown(ed)).toEqual(["todo"]);
    expect(view(ed).selected).toEqual([true]);
    await ed.handleKey("Enter");
    expect(firstLine(ed)).toBe("Filter: todo (2 of 7 tasks)");
    expect(namedByView(ed)).toEqual(KEPT["todo"]!);
  });
});

// ── one door of the minibuffer (C-6) ───────────────────────────────────────────────────────────────────────

describe("#900: one door of the minibuffer: a table answers two keys in its metadata (C-6)", () => {
  /** A table of the test: two candidates on an empty input (the whole list), one on any other; its metadata answers the two keys. */
  const DOOR_TABLE = `
    (defun door-table-900 (input action)
      (if (string= action "metadata")
        (hashmap "category" "plain" "list-from-start" t "whole-list" (string= input ""))
        (if (string= input "")
          (list (hashmap "value" "aa" "display" "aa" "annotation" "" "spans" (list) "annotation-spans" (list))
                (hashmap "value" "ab" "display" "ab" "annotation" "" "spans" (list) "annotation-spans" (list)))
          (list (hashmap "value" "aax" "display" "aax" "annotation" "" "spans" (list) "annotation-spans" (list))))))`;

  test("a table that answers the two keys: no row under the cursor while its list is whole, a row as soon as the input narrows it", async () => {
    const ed = await editor();
    executeTlisp(ed, DOOR_TABLE);
    executeTlisp(ed, '(completing-read "Q: " "door-table-900" nil nil "" "door-history-900" "door-accept-900")');
    expect(promptOpen(ed)).toBe(true);
    expect(session(ed)).toEqual(["", -1, 0, 10, 2]);
    await ed.handleKey("Down");
    expect(session(ed)[1]).toBe(0);
    await type(ed, "a");
    expect(session(ed)).toEqual(["a", 0, 0, 10, 1]);
    await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["", -1, 0, 10, 2]);
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
  });

  test("a prompt that REQUIRES a match, opened through the door: a row is always under the cursor (the first at the opening, the last one stands when Up is pressed), as the door is for a prompt that allows input", async () => {
    const ed = await editor();
    executeTlisp(ed, DOOR_TABLE);
    executeTlisp(ed, '(completing-read "Q: " "door-table-900" nil t "" "door-history-900" "door-accept-900")');
    expect(promptOpen(ed)).toBe(true);
    expect(session(ed)).toEqual(["", 0, 0, 10, 2]);
    await ed.handleKey("Down");
    expect(session(ed)[1]).toBe(1);
    await ed.handleKey("Down");
    expect(session(ed)[1]).toBe(1);
    await ed.handleKey("Up");
    await ed.handleKey("Up");
    expect(session(ed)[1]).toBe(0);
    await type(ed, "a");
    await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["", 0, 0, 10, 2]);
    await ed.handleKey("Escape");
    expect(promptOpen(ed)).toBe(false);
  });

  test("a table that answers neither key opens its prompt as before: the cursor on its first row at the opening and after the input changes, ten rows at most whatever the terminal holds", async () => {
    const ed = await editor(new SizedTerminal(80, 9) as TerminalIO);
    await ed.handleKey(" ");
    await ed.handleKey(";");
    expect(editorState(ed)).toBe("mx");
    expect(js(ed, '(hashmap-get (minibuffer-state-get) "list-from-start")')).toBe(null);
    const atOpening = session(ed);
    expect(atOpening[1]).toBe(0);
    expect(atOpening[3]).toBe(10);
    await type(ed, "a");
    expect(session(ed)[1]).toBe(0);
    expect(session(ed)[3]).toBe(10);
    const metadataKeys = js(ed, '(hashmap-keys (completion-table-dispatch (hashmap-get (minibuffer-state-get) "table") "a" "metadata"))');
    expect(metadataKeys).not.toContain("list-from-start");
    expect(metadataKeys).not.toContain("whole-list");
  });
});

// ── the room (C-7) ──────────────────────────────────────────────────────────────────────────────────────────

describe("#900: the room: a list shown from the start is cut to what the terminal holds (C-7)", () => {
  test("the most rows shown is the less of ten and the rows of the terminal less two: read at the opening on a terminal of each size", async () => {
    const cases: [number, number][] = [[30, 10], [13, 10], [12, 10], [11, 9], [9, 7], [6, 4], [4, 2], [3, 1], [2, 1]];
    for (const [height, most] of cases) {
      const ed = await editor(new SizedTerminal(80, height) as TerminalIO);
      open(ed);
      await ask(ed);
      expect(session(ed).slice(1, 4), `a terminal of ${height} rows`).toEqual([-1, 0, most]);
      // the view holds the tags that fit, from the first, and no more
      expect(view(ed).rows.length, `a terminal of ${height} rows`).toBe(Math.min(KNOWN.length, most));
      expect(view(ed).rows[0], `a terminal of ${height} rows`).toBe("todo");
    }
  }, 120_000);

  test("with two tabs the tab bar takes a row of the room", async () => {
    for (const [height, withBar, withoutBar] of [[30, 10, 10], [11, 8, 9], [3, 1, 1]] as [number, number, number][]) {
      const ed = await editor(new SizedTerminal(80, height) as TerminalIO);
      open(ed);
      await ask(ed);
      expect(js(ed, "(tab-count)"), `a terminal of ${height} rows, before`).toBe(0);
      expect(session(ed)[3], `a terminal of ${height} rows, no tab bar`).toBe(withoutBar);
      await ed.handleKey("Escape");
      // the editor of the test opens with no tab: two are made, and the tab bar is shown from two
      executeTlisp(ed, '(progn (tab-new "one-900") (tab-new "two-900"))');
      expect(js(ed, "(tab-count)")).toBe(2);
      open(ed);
      await ask(ed);
      expect(session(ed)[3], `a terminal of ${height} rows, the tab bar shown`).toBe(withBar);
    }
  }, 120_000);

  test("the room is read again at each change of the input: the terminal grew short while the prompt was open", async () => {
    const terminal = new SizedTerminal(80, 30);
    const ed = await editor(terminal as TerminalIO);
    open(ed);
    await ask(ed);
    expect(session(ed)[3]).toBe(10);
    terminal.rows = 9;
    await type(ed, "t");
    expect(session(ed)[3]).toBe(7);
    await ed.handleKey("Backspace");
    expect(session(ed)).toEqual(["", -1, 0, 7, 8]);
    expect(view(ed).rows).toEqual(KNOWN.slice(0, 7));
  });

  test("the tag under the cursor is always visible: thirteen tags in a window of ten, the window follows the cursor down and back up", async () => {
    const ed = await editor();
    open(ed, "wide");
    await ask(ed);
    expect(session(ed)).toEqual(["", -1, 0, 10, 13]);
    expect(view(ed).rows).toEqual(WIDE_TAGS.slice(0, 10));
    await times(ed, "Down", 13);
    expect(session(ed)[1]).toBe(12);
    expect(session(ed)[2]).toBe(3);
    expect(view(ed).rows).toEqual(WIDE_TAGS.slice(3));
    expect(view(ed).selected).toEqual(WIDE_TAGS.slice(3).map((_, i) => i === 9));
    await times(ed, "Up", 12);
    expect(session(ed)[1]).toBe(0);
    expect(session(ed)[2]).toBe(0);
    expect(view(ed).rows).toEqual(WIDE_TAGS.slice(0, 10));
    expect(view(ed).selected).toEqual(WIDE_TAGS.slice(0, 10).map((_, i) => i === 0));
  });
});

// ── measured in a real client: a terminal of the client in a pseudo-terminal (C-1, C-4, C-7) ────────────────

describe("#900: measured in a real client — the list under the input before a key, on a tall screen and on a short one", () => {
  let client: PtyTuiClient | undefined;

  /** The line of the status mode on a screen of the client. */
  const MODE_LINE = /--(?:[A-Z]+|M-X)--/;
  /** The background of a row under the cursor (the renderer of the minibuffer: bg blue). */
  const SELECTED = "\x1b[48;5;21m";
  const marked = (f: ScreenFrame, row: number): boolean => f.cells[row]!.some((cell) => cell.codes.includes(SELECTED));
  /** The rows of the list under the line of the prompt, as text, and the number of the row of the prompt. */
  const listUnder = (frame: ScreenFrame): { promptRow: number; rows: string[]; statusRow: number } => {
    const rows = frame.text.split("\n").map((row) => row.replace(/\s+$/, ""));
    const promptRow = rows.findIndex((row) => row.startsWith("Match: "));
    const statusRow = rows.findIndex((row) => MODE_LINE.test(row));
    if (promptRow < 0 || statusRow < 0 || statusRow <= promptRow) throw new Error(`no line of the prompt over a status line on the screen:\n${rows.filter((row) => row).join("\n")}`);
    return { promptRow, rows: rows.slice(promptRow + 1, statusRow).filter((row) => row.length > 0), statusRow };
  };
  const press = async (keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
    const mark = client!.mark();
    client!.write(keys);
    return client!.waitForFrame(predicate, what, mark, 30_000);
  };
  /** A daemon of the row on a socket of its own, under a private HOME (never the home of the account: its init file and its saved workspaces). The row calls `stop` in its `finally`. */
  const daemon = async (): Promise<{ socket: string; home: string; editor: Editor; stop: () => Promise<void> }> => {
    const home = realpathSync(mkdtempSync(join(tmpdir(), "tmax-dt900-home-")));
    const previousHome = process.env.HOME;
    const previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = home;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    const socket = testSocketPath("dt900");
    const server = new TmaxServer(socket, true);
    const putBack = async (): Promise<void> => {
      await client?.stop();
      client = undefined;
      await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.();
      restoreClientEnv(previousHome, previousAutosave);
      removeFixture(home);
    };
    try {
      await server.start();
    } catch (error) {
      await putBack();
      throw error;
    }
    return { socket, home, editor: (server as unknown as { editor: Editor }).editor, stop: putBack };
  };
  /** The client of the row in its terminal, the view open in it through its own keys; the screen after `/`. */
  const opened = async (kit: { socket: string; home: string; editor: Editor }, sub: string, cols: number, height: number): Promise<ScreenFrame> => {
    executeTlisp(kit.editor, `(${M}/markdown-datatable-folders-set (list ${lit(inFolder(sub))}))`);
    // a file with a first line long enough for the witness keys of the client (l moves the cursor one cell right)
    const start = inFolder("start-900.txt");
    writeFileSync(start, "the buffer the user is in\n", "utf-8");
    executeTlisp(kit.editor, `(find-file-open ${lit(start)})`);
    client = startTuiInPty(kit.socket, kit.home, cols, height);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys();
    await press(" ;", "M-x", (f) => /--M-X--/.test(f.text));
    await press("markdown-datatable", "the name of the view typed at M-x", (f) => /markdown-datatable/.test(f.text));
    // the command asks which view to open (the saved views): the frame shows its prompt, and Enter with nothing typed opens the default view
    await press("\r", "the prompt of the view", (f) => /^View: /m.test(f.text));
    await press("\r", "the view open", (f) => /\*Datatable\*/.test(f.text) && !/--M-X--/.test(f.text));
    return press("/", "the prompt of the filter", (f) => /^Match: /m.test(f.text));
  };

  test("on a screen of 30 rows: `/` puts every tag UNDER the input line before a key, the status line last; Down marks a row; Tab puts the tag into the input; Enter filters", async () => {
    const kit = await daemon();
    try {
      const frame = await opened(kit, "journal", 100, 30);
      const first = listUnder(frame);
      expect({ promptRow: first.promptRow, statusRow: first.statusRow, rows: first.rows }).toEqual({ promptRow: 20, statusRow: 29, rows: KNOWN });
      // no row is marked before a key: no cell of a row of the list carries the background of a selected row
      for (let row = first.promptRow + 1; row < first.statusRow; row += 1) expect(marked(frame, row), `the row ${row}`).toBe(false);
      // the first Down goes to the FIRST tag: its row alone carries the background
      const firstDown = await press("\x1b[B", "Down", (f) => marked(f, first.promptRow + 1));
      expect(firstDown.text.split("\n")[first.promptRow + 1]!.replace(/\s+$/, "")).toBe("todo");
      for (let row = first.promptRow + 2; row < first.statusRow; row += 1) expect(marked(firstDown, row), `the row ${row} after the first Down`).toBe(false);
      const moved = await press("\x1b[B", "Down again", (f) => marked(f, first.promptRow + 2));
      expect(moved.text.split("\n")[first.promptRow + 2]!.replace(/\s+$/, "")).toBe("next");
      expect(marked(moved, first.promptRow + 1), "the row of the first tag after the second Down").toBe(false);
      const taken = await press("\t", "Tab", (f) => /^Match: next\s/m.test(f.text));
      const afterTab = listUnder(taken);
      expect(afterTab.rows).toEqual(["next"]);
      expect(taken.text.split("\n")[0]!.startsWith("Filter:")).toBe(false);
      const applied = await press("\r", "Enter", (f) => !/^Match: /m.test(f.text));
      expect(applied.text.split("\n")[0]!.replace(/\s+$/, "")).toContain("Filter: next (2 of 7 tasks)");
    } finally {
      await kit.stop();
    }
  }, 120_000);

  test("on a screen of 11 rows and thirteen tags: nine rows under the input, the input line on the first row, the status line last; the last tag comes into the window when the cursor reaches it", async () => {
    const kit = await daemon();
    try {
      const frame = await opened(kit, "wide", 100, 11);
      const first = listUnder(frame);
      expect({ promptRow: first.promptRow, statusRow: first.statusRow, rows: first.rows }).toEqual({ promptRow: 0, statusRow: 10, rows: WIDE_TAGS.slice(0, 9) });
      // from no row, the thirteenth press of Down is on the thirteenth tag: the window of nine ends with it
      for (let i = 0; i < 13; i += 1) await press("\x1b[B", `Down ${i + 1}`, (f) => listUnder(f).promptRow === 0);
      const end = listUnder(client!.frame());
      expect({ promptRow: end.promptRow, rows: end.rows, statusRow: end.statusRow }).toEqual({ promptRow: 0, rows: WIDE_TAGS.slice(4), statusRow: 10 });
      expect(marked(client!.frame(), 9), "the last row of the window, under the cursor").toBe(true);
    } finally {
      await kit.stop();
    }
  }, 120_000);
});

// ── `t` takes the same list through the same door (C-8) ────────────────────────────────────────────────────

describe("#900: `t`, the edit of the tags, takes the same list through the same door (C-8)", () => {
  /** The first task of the view on the fixture: `## fix the parser crash #todo #tmax` (daily.md, its first line). */
  const FIRST = "## fix the parser crash #todo #tmax";
  const diskLine = (): string => readFileSync(inFolder("journal", "daily.md"), "utf-8").split("\n")[0]!;
  const tagsOfFirstRow = (ed: Editor): string[] => js(ed, `(hashmap-get (nth 2 (nth 0 (${M}/markdown-datatable-rows))) "tags")`) as string[];
  /** The candidates of the prompt of `t` for an input, through its table. */
  const tCandidates = (ed: Editor, text: string): { value: string; display: string; spans: unknown }[] =>
    js(ed, `(${M}/markdown-datatable-tags-table ${lit(text)} "all-completions")`) as never;
  const tWhole = (ed: Editor, text: string): unknown => js(ed, `(hashmap-get (${M}/markdown-datatable-tags-table ${lit(text)} "metadata") "whole-list")`);
  const history = (ed: Editor): unknown => js(ed, '(minibuffer-history-values "markdown-datatable-tags-history")');
  /** `t` pressed on the first task of the view: the proof that the prompt opened on its tags. */
  const ask = async (ed: Editor): Promise<void> => {
    await ed.handleKey("t");
    if (!promptOpen(ed)) throw new Error("the setup proves its prompt: `t` opened none");
  };

  test("the table of t answers the two keys of the door; its list is whole while the last word is a whole tag the view knows, or is empty — the empty input too, and after a blank or a hash — not for a word being typed", async () => {
    const ed = await editor();
    open(ed);
    expect(js(ed, `(hashmap-get (${M}/markdown-datatable-tags-table "todo" "metadata") "list-from-start")`)).toBe(true);
    for (const input of ["todo tmax", "todo", "todo tmax errand", "", " ", "todo ", "todo #", "#"]) {
      expect(tWhole(ed, input), JSON.stringify(input)).toBe(true);
    }
    for (const input of ["todo ta", "todo NEXT", "todo someday", "todo (later)"]) {
      expect(tWhole(ed, input) ?? false, JSON.stringify(input)).toBe(false);
    }
    // on the whole list every tag is offered with no part matched, and the value ADDS the tag as the next word;
    // the list ends with the row none (the eight tags and that row)
    expect(tCandidates(ed, "todo tmax").map((one) => one.value)).toEqual(KNOWN.map((tag) => `todo tmax ${tag}`).concat("none"));
    expect(tCandidates(ed, "todo").map((one) => one.value)).toEqual(KNOWN.map((tag) => `todo ${tag}`).concat("none"));
    expect(tCandidates(ed, "todo ").map((one) => one.value)).toEqual(KNOWN.map((tag) => `todo ${tag}`).concat("none"));
    expect(tCandidates(ed, "todo #").map((one) => one.value)).toEqual(KNOWN.map((tag) => `todo #${tag}`).concat("none"));
    // an input that is empty offers the whole list: the value of a candidate is the tag alone
    expect(tCandidates(ed, "").map((one) => [one.value, one.display, one.spans])).toEqual(KNOWN.map((tag) => [tag, tag, []]).concat([["none", "none", []]]));
    // a word being typed is matched alone, fuzzy and case-insensitive, and its candidate replaces the word
    expect(tCandidates(ed, "todo ta").map((one) => one.value)).toEqual(["todo tmax"]);
    expect(tCandidates(ed, "todo NEXT").map((one) => one.value)).toEqual(["todo next"]);
  });

  test("t opens with EVERY tag under the input — the tags of the task — and no row under the cursor; Enter at once writes nothing and the answer is not kept", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    expect(inputOf(ed)).toBe("todo tmax");
    expect(session(ed)).toEqual(["todo tmax", -1, 0, 10, 9]);
    expect(shown(ed)).toEqual(KNOWN.concat("none"));
    expect(view(ed).selected).toEqual(KNOWN.map(() => false).concat(false));
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    expect(diskLine()).toBe(FIRST);
    expect(history(ed)).toEqual([]);
  });

  test("Tab ADDS a tag not among the words as the next word: the prompt stays open, nothing is written until Enter, and the list is whole again", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    // errand is the seventh tag of the whole list: from no row, the seventh press of Down is on it
    await times(ed, "Down", 7);
    expect(session(ed)[1]).toBe(6);
    await ed.handleKey("Tab");
    expect(promptOpen(ed)).toBe(true);
    expect(session(ed)).toEqual(["todo tmax errand", -1, 0, 10, 9]);
    expect(shown(ed)).toEqual(KNOWN.concat("none"));
    expect(diskLine()).toBe(FIRST);
    // a second tag, without the arrows taken back to the start: from no row again (next is the second tag)
    await times(ed, "Down", 2);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo tmax errand next", -1, 0, 10, 9]);
    await ed.handleKey("Enter");
    expect(promptOpen(ed)).toBe(false);
    // the state stands first: with two state words the first of the list is the state
    expect(diskLine()).toBe("## fix the parser crash #todo #tmax #errand #next");
    expect(tagsOfFirstRow(ed)).toEqual(["tmax", "errand", "next"]);
  });

  test("a word being typed narrows the list with its tag under the cursor, and Tab REPLACES that word; the whole word typed, the list is whole again", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await times(ed, "Backspace", 2);
    expect(session(ed)).toEqual(["todo tm", 0, 0, 10, 1]);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo tmax", -1, 0, 10, 9]);
    // the last word erased with the blank before it: the whole list under the state alone
    await times(ed, "Backspace", 5);
    expect(session(ed)).toEqual(["todo", -1, 0, 10, 9]);
    await type(ed, " err");
    expect(session(ed)).toEqual(["todo err", 0, 0, 10, 1]);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo errand", -1, 0, 10, 9]);
    await ed.handleKey("Escape");
    expect(diskLine()).toBe(FIRST);
  });

  test("after a blank the whole list is under the words: Tab with no row does nothing, and Tab on a row adds the tag after the blank", async () => {
    const ed = await editor();
    open(ed);
    await ask(ed);
    await times(ed, "Backspace", 5);
    await type(ed, " ");
    expect(session(ed)).toEqual(["todo ", -1, 0, 10, 9]);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo ", -1, 0, 10, 9]);
    // next is the second tag of the list, and not among the words: Tab adds it
    await times(ed, "Down", 2);
    await ed.handleKey("Tab");
    expect(session(ed)).toEqual(["todo next", -1, 0, 10, 9]);
    expect(promptOpen(ed)).toBe(true);
    expect(diskLine()).toBe(FIRST);
  });

  test("the room cuts the list of t as the list of the filter", async () => {
    const ed = await editor(new SizedTerminal(80, 11) as TerminalIO);
    open(ed);
    await ask(ed);
    expect(session(ed)).toEqual(["todo tmax", -1, 0, 9, 9]);
  });
});

// ── the manual (C-10) ────────────────────────────────────────────────────────────────────────────────────────

describe("#900: the manual (C-10)", () => {
  test("the section of the filter of the datatable says: the list under the input from the start, a line shows the tag alone, no row under the cursor while the list is whole, the keys of the list, Enter with no row, the room; the .info built from it says the same; the words that said the opposite are gone", () => {
    const root = join(import.meta.dir, "../..");
    const source = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf-8");
    const built = readFileSync(join(root, "docs/tmax/tmax.info"), "utf-8");
    // the .info rewraps its lines and renders the marks with quotes of its own: both texts are flattened to one
    // line with the quotes taken out, and the marks are taken off the sentence, before the comparison
    const flat = (text: string): string => text.replace(/[‘’“”'"`]/g, "").replace(/\s+/g, " ");
    const plain = (text: string): string => text.replace(/@(?:dfn|kbd|samp|code|command|var)\{([^}]*)\}/g, "$1");
    const chapter = source.slice(source.indexOf("@chapter The Markdown Datatable"), source.indexOf("@chapter The ADW View"));
    const section = chapter.slice(chapter.indexOf("@node The filter of the view"), chapter.indexOf("@node The edit of the tags"));
    // the section of the edit of the tags (the piece wires its table through the door: C-8)
    const edit = chapter.slice(chapter.indexOf("@node The edit of the tags"), chapter.indexOf("@node The marks of the view"));
    expect(section.length).toBeGreaterThan(200);
    for (const sentence of [
      "The list of the tags is under the input from the start",
      "one tag on a line",
      "the tag alone",
      "the state tags first",
      "No row is under the cursor while the list is whole",
      "@kbd{Down}, @kbd{Up}, @kbd{C-n} and @kbd{C-p} move in the list",
      "@kbd{Tab} puts the tag under the cursor into the string, and the filter is not applied until Enter",
      "Enter with no row under the cursor applies the string as typed",
      "narrows while you type the last term",
      "comes back whole when a new term begins",
      "cut to what the terminal holds",
    ]) {
      expect(flat(section), sentence).toContain(flat(sentence));
      expect(flat(built), sentence).toContain(flat(plain(sentence)));
    }
    expect(flat(section)).not.toContain("when no candidate is offered");
    for (const sentence of [
      "the list of the tags is under the input from the start, as for the filter",
      "the prompt opens on the tags of the task and every tag is listed under them",
      "No row is under the cursor while the list is whole",
      "@kbd{Tab} toggles the tag under the cursor",
    ]) {
      expect(flat(edit), sentence).toContain(flat(sentence));
      expect(flat(built), sentence).toContain(flat(plain(sentence)));
    }    for (const file of ["docs/tmax/tmax.texinfo", "docs/tmax/tmax.info", "src/tlisp/core/commands/markdown/datatable.tlisp"]) {
      expect(readFileSync(join(root, file), "utf-8"), file).not.toContain("md-journal");
    }
  });
});
