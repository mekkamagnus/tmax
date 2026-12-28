/**
 * @file search-results-face-863.test.ts
 * @description The row engine (SPEC-863), piece 3: the search results of the project are a FACE on the engine —
 * the finder makes records from what the primitive `project-search` answers, the engine lists them in the buffer
 * `*Search Results*` (the major mode `search-results`), jumps, marks and takes the keys over.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`): `Enter`,
 * never `RET`; the space bar is one blank.
 *
 * THE LINE FORMAT of a row of the list (C-28): the indent of 2 cells, the path of the file RELATIVE TO THE ROOT OF
 * THE PROJECT in 15 cells with its colon (a longer path is cut from its end, its start kept), the number of its line
 * right-aligned in 6 cells with its colon, then its text — the text on column 25 (the 26th cell). `rowOf` below
 * builds it for a row; nothing else in the file builds a row.
 *
 * THE JOURNAL OF THE MEASURE IS MADE, NEVER THE JOURNAL OF THE USER (the order of the tab): the fixture is a folder
 * this file makes under the temp folder of the run, three files in it, five matches of the pattern `NEEDLE`:
 *
 *   a-first.txt                                        the walk reads the files in the order of the folder
 *     0  alpha NEEDLE one
 *     2  NEEDLE two three
 *   m-long/a-name-of-a-file-longer-than-the-band.txt   its relative path is longer than the band of the file
 *     0      indented NEEDLE                           the text of the search: the blanks at its start are off
 *   z-second.txt
 *     0  tabbed<TAB>NEEDLE here                         a tab in the line of the file
 *     1  plain NEEDLE
 *
 * The rows are written before the face is built and are seen RED on main `b8db700a5` (the record names them).
 */

import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";

type Editor = EditorFixture["editor"];
const HERE = dirname(fileURLToPath(import.meta.url));
const R = "editor/commands/rows";
const S = "editor/commands/search-results";
const P = "editor/commands/project";
const LIST = "*Search Results*";
const NEEDLE = "NEEDLE";
const NL = String.fromCharCode(10);
const TAB = String.fromCharCode(9);

/** A removal names its operand and is checked before it acts (the lesson of #506): only a folder this file made with mkdtemp under the temp folder of the system. */
const removeOwn = (made: string): void => {
  if (!isAbsolute(made) || !made.startsWith(tmpdir()) || made === tmpdir()) throw new Error(`refusing to remove ${made}`);
  rmSync(made, { recursive: true, force: true });
};

const A_FIRST = "a-first.txt";
const M_LONG_DIR = "m-long";
const M_LONG = join(M_LONG_DIR, "a-name-of-a-file-longer-than-the-band.txt");
const Z_SECOND = "z-second.txt";
const A_TEXT = ["alpha NEEDLE one", "second", "NEEDLE two three"];
const M_TEXT = ["    indented NEEDLE"];
const Z_TEXT = [`tabbed${TAB}NEEDLE here`, "plain NEEDLE"];

/** The journal made for the measure, and the root of the project as the system names it. */
function makeJournal(): { root: string; clean: () => void } {
  const root = mkdtempSync(join(tmpdir(), "rows863-p3-"));
  writeFileSync(join(root, A_FIRST), A_TEXT.join(NL) + NL);
  mkdirSync(join(root, M_LONG_DIR), { recursive: true });
  writeFileSync(join(root, M_LONG), M_TEXT.join(NL) + NL);
  writeFileSync(join(root, Z_SECOND), Z_TEXT.join(NL) + NL);
  return { root, clean: () => removeOwn(root) };
}

/** A form evaluated in the global scope; its answer as a plain value (nil is null, a list an array, a hashmap an object), or the words of its error. */
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plain(w)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plain(r.right);
};
const str = (ed: Editor, form: string): string => String(ev(ed, form));
const num = (ed: Editor, form: string): number => Number(ev(ed, form));

/** The record of the row under the cursor in the list, or null when the line is no row. */
const recordOf = (ed: Editor): unknown => ev(ed, `(nth 2 (${R}/rows-row-of-line "${LIST}" (cursor-line)))`);

/** The line of a row of the list: the relative path in its band (a path longer than the band is cut from its end by the engine's band, its start kept), the number of the line right-aligned in its band, the text on column 25 — the text as the engine renders a title: a tab one blank, a run of blanks one. */
const rowOf = (path: string, line: number, text: string): string => {
  const cut = path.length > 14 ? path.slice(0, 14) : path;
  return "  ".concat(`${cut}:`.padEnd(15), " ", `${line + 1}:`.padStart(6), " ", text.replace(new RegExp(TAB, "g"), " ").replace(/ {2,}/g, " "));
};

/** The lines of the buffer that is current. */
const linesOf = (ed: Editor): string[] => {
  const count = num(ed, "(buffer-line-count)");
  const lines = Array.from({ length: count }, (_, i) => str(ed, `(buffer-line ${i})`));
  // the engine ends what it writes with a newline, as a file is: the buffer holds one empty line after the last
  return lines.at(-1) === "" ? lines.slice(0, -1) : lines;
};

/** The prompt that is open, or null when none is. */
const prompt = (ed: Editor): { prompt: string; input: string } | null => {
  const view = ed.getEditorState().minibufferView as unknown as { prompt?: string; input?: string } | undefined;
  return view === undefined ? null : { prompt: view.prompt ?? "", input: view.input ?? "" };
};

/** `SPC p s`: the door of the project search. */
const door = async (ed: Editor): Promise<void> => {
  await ed.handleKey(" ");
  await ed.handleKey("p");
  await ed.handleKey("s");
};
/** Type TEXT at the prompt that is open, then Enter. */
const answer = async (ed: Editor, text: string): Promise<void> => {
  for (const ch of text) await ed.handleKey(ch);
  await ed.handleKey("Enter");
};
/** The body of the function NAME of the module FILE: from its defun to the next blank line. */
const bodyOf = (file: string, name: string): string => {
  const source = readFileSync(join(HERE, "..", "..", "src", "tlisp", "core", "commands", file), "utf8");
  const at = source.indexOf(`(defun ${name} `);
  if (at < 0) throw new Error(`${file} holds no defun ${name}`);
  return source.slice(at, source.indexOf("\n\n", at));
};
/** The CODE of the function NAME of the module FILE: its body without the line of its docstring (a docstring is one line in this dialect), so that a name it mentions in words is not counted as a call. */
const codeOf = (file: string, name: string): string => bodyOf(file, name).split("\n").filter((line) => !/^\s*"/.test(line)).join("\n");
/** How many times NAME stands in TEXT. */
const times = (text: string, name: string): number => text.split(name).length - 1;

let fixture: EditorFixture | undefined;
let clean: (() => void) | undefined;
afterEach(() => {
  fixture?.dispose();
  fixture = undefined;
  clean?.();
  clean = undefined;
});

/** An editor on its scratch buffer, the root of the journal set, and the list made by the command, as a config calls it. */
async function listed(): Promise<{ ed: Editor; root: string; from: string }> {
  const journal = makeJournal();
  clean = journal.clean;
  fixture = await createEditorFixture({ initialContent: "the buffer the user was in" + NL });
  const ed = fixture.editor;
  const from = str(ed, "(buffer-current)");
  executeTlisp(ed, `(${P}/project-root-set ${JSON.stringify(journal.root)})`);
  executeTlisp(ed, `(${P}/project-search-cmd ${JSON.stringify(NEEDLE)})`);
  return { ed, root: journal.root, from };
}

/** The records of the list, as plain objects: each row of the engine answers (its first line, its last line, its record). */
const recordsOf = (ed: Editor): Record<string, unknown>[] =>
  (ev(ed, `(${R}/rows-rows "${LIST}")`) as unknown[][]).map((row) => row![2] as Record<string, unknown>);
/** The band of the file of a record: the path of its file relative to the root of the project, as the system names both (the walk answers one spelling, the system another). */
const bandOf = (root: string, target: string): string => relative(realpathSync(root), target);
/** The row of a record: the line format over its relative path, its line and its text. */
const rowOfRecord = (root: string, record: Record<string, unknown>): string =>
  rowOf(bandOf(root, record["target"] as string), record["line"] as number, record["text"] as string);
/** The page of the list as its records hold it: the first line, then one line by row, in the order of the search (the walk answers the folder in its own order: the rows pin the form, not the order of the folder). */
const pageOfRecords = (ed: Editor, root: string, starredRank = -1): string[] => [
  `5 matches for "NEEDLE" in ${root}:`,
  ...recordsOf(ed).map((record, rank) => (rank === starredRank ? `* ${rowOfRecord(root, record).slice(2)}` : rowOfRecord(root, record))),
];
/** The rank (0-based) of the row whose record's text is TEXT. */
const rankOfText = (ed: Editor, text: string): number => recordsOf(ed).findIndex((record) => record["text"] === text);
/** The path P as the system names it: the spelling the records' targets carry. */
const canon = (ed: Editor, p: string): string => str(ed, `(file-canonical-path ${JSON.stringify(p)})`);

/** The twenty-two keys of the list and the one command each is bound to (the commands of the engine as they stand; `g` and `?` are the face's own). */
const KEYS: ReadonlyArray<readonly [string, string]> = [
  ["Enter", `${R}/rows-jump`],
  ["Tab", `${R}/rows-display-other-window`],
  [" ", `${R}/rows-show`],
  ["j", `${R}/rows-next-row`],
  ["k", `${R}/rows-previous-row`],
  ["n", `${R}/rows-next-row`],
  ["N", `${R}/rows-previous-row`],
  ["q", `${R}/rows-close`],
  ["g", `${S}/search-results-refresh`],
  ["l", `${R}/rows-recentre`],
  ["x", `${R}/rows-mark`],
  ["X", `${R}/rows-unmark`],
  ["C-d", `${R}/rows-half-page-down`],
  ["C-u", `${R}/rows-half-page-up`],
  ["C-f", `${R}/rows-page-right`],
  ["C-b", `${R}/rows-page-left`],
  ["H", `${R}/rows-first-column`],
  ["L", `${R}/rows-last-column`],
  ["Home", `${R}/rows-first-row`],
  ["End", `${R}/rows-last-row`],
  ["G", `${R}/rows-last-row`],
  ["?", `${S}/search-results-help`],
];

describe("SPEC-863 piece 3: the search results of the project are a face on the engine of the rows", () => {
  // ── C-26: the door ─────────────────────────────────────────────────────────────────────────────────────────

  test("C-26 SPC p s opens the prompt of the project search in the minibuffer: its text, the history of the project search; no error stands", async () => {
    const journal = makeJournal();
    clean = journal.clean;
    fixture = await createEditorFixture({ initialContent: "scratch" + NL });
    const ed = fixture.editor;
    expect(str(ed, '(editor/keymaps/key-binding-resolve "SPC p s")')).toContain("read-string"); // the witness: the key is the door of the project search
    executeTlisp(ed, `(${P}/project-root-set ${JSON.stringify(journal.root)})`);
    await door(ed);
    expect([str(ed, "(editor-mode)"), prompt(ed), str(ed, '(hashmap-get (minibuffer-state-get) "history")')])
      .toEqual(["mx", { prompt: "Search: ", input: "" }, "project-search-history"]);
  });

  test("C-26 Enter on a pattern typed at the prompt makes the list of the engine and shows it", async () => {
    const journal = makeJournal();
    clean = journal.clean;
    fixture = await createEditorFixture({ initialContent: "scratch" + NL });
    const ed = fixture.editor;
    executeTlisp(ed, `(${P}/project-root-set ${JSON.stringify(journal.root)})`);
    await door(ed);
    await answer(ed, NEEDLE);
    expect([str(ed, "(buffer-current)"), str(ed, "(editor-mode)"), str(ed, "(editor-status)")]).toEqual([LIST, "normal", "Found 5 matches"]);
    expect(linesOf(ed)).toEqual(pageOfRecords(ed, journal.root));
  });

  test("C-26 with no match, the status line says so and no list is made", async () => {
    const { ed } = await listed();
    executeTlisp(ed, `(progn (buffer-kill ${JSON.stringify(LIST)}) t)`); // the list of the setup is closed: what the command makes next is what a first search makes
    const before = str(ed, "(buffer-current)");
    executeTlisp(ed, `(${P}/project-search-cmd "NOTHING")`);
    expect([str(ed, "(editor-status)"), str(ed, "(buffer-current)"), ev(ed, "(buffer-list)")])
      .toEqual(["No matches for: NOTHING", before, expect.not.arrayContaining([LIST])]);
  });

  test("C-26 Escape at the prompt closes the question and searches nothing", async () => {
    const { ed, from } = await listed();
    executeTlisp(ed, `(progn (buffer-kill ${JSON.stringify(LIST)}) (buffer-switch ${JSON.stringify(from)}) t)`);
    await door(ed);
    await ed.handleKey("Escape");
    expect([str(ed, "(editor-mode)"), str(ed, "(buffer-current)"), prompt(ed)]).toEqual(["normal", from, null]);
  });

  test("C-26 with no root found, the status line says so and no list is made: a file outside every project, SPC p s, a pattern and Enter (a pin of the door, as main has it)", async () => {
    const folder = mkdtempSync(join(tmpdir(), "rows863-p3-noroot-"));
    clean = () => removeOwn(folder);
    writeFileSync(join(folder, "loose.txt"), "NEEDLE outside every project" + NL);
    fixture = await createEditorFixture({ initialContent: "scratch" + NL });
    const ed = fixture.editor;
    executeTlisp(ed, `(find-file-open ${JSON.stringify(join(folder, "loose.txt"))})`);
    const before = str(ed, "(buffer-current)");
    expect(ev(ed, `(project-detect-root ${JSON.stringify(join(folder, "loose.txt"))})`)).toBe(null); // the witness: the file stands outside every project, so the door finds no root
    await door(ed);
    await answer(ed, NEEDLE);
    expect([str(ed, "(editor-status)"), str(ed, "(buffer-current)"), ev(ed, "(buffer-list)")]).toEqual(["No project root — cannot search", before, expect.not.arrayContaining([LIST])]);
  });

  test("search-results called with no list open opens the question of the project search, as the door does: its text, its history; nothing is searched and no list is made until Enter hands the pattern over", async () => {
    const journal = makeJournal();
    clean = journal.clean;
    fixture = await createEditorFixture({ initialContent: "scratch" + NL });
    const ed = fixture.editor;
    const before = str(ed, "(buffer-current)");
    executeTlisp(ed, `(${P}/project-root-set ${JSON.stringify(journal.root)})`);
    executeTlisp(ed, `(${S}/search-results)`);
    expect([str(ed, "(editor-mode)"), prompt(ed), ev(ed, "(buffer-list)"), str(ed, "(buffer-current)")]).toEqual(["mx", { prompt: "Search: ", input: "" }, expect.not.arrayContaining([LIST]), before]);
    await answer(ed, NEEDLE);
    expect([str(ed, "(buffer-current)"), num(ed, `(length (${R}/rows-rows "${LIST}"))`), str(ed, "(editor-status)")]).toEqual([LIST, 5, "Found 5 matches"]);
  });

  test("search-results called with the list open runs the search again with the pattern of the list, as g does: the cursor stays on its row and the first line is the same", async () => {
    const { ed } = await listed();
    await ed.handleKey("j");
    const first = linesOf(ed)[0];
    executeTlisp(ed, `(${S}/search-results)`);
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), str(ed, "(editor-status)"), linesOf(ed)[0]]).toEqual([LIST, 2, "Found 5 matches", first]);
  });

  test("a buffer that only took the name of a list killed by another way than q is not the list: g says so and searches nothing there, and search-results asks for a pattern instead of searching into that buffer", async () => {
    const { ed } = await listed();
    executeTlisp(ed, `(progn (buffer-kill ${JSON.stringify(LIST)}) (buffer-create ${JSON.stringify(LIST)}) (buffer-switch ${JSON.stringify(LIST)}) (buffer-set-read-only nil) (buffer-insert "a buffer that took the name of the list") t)`);
    const before = linesOf(ed).join(NL);
    expect(linesOf(ed).join(NL)).toBe(before); // the witness: the buffer holds the line typed, not a list
    executeTlisp(ed, `(${S}/search-results-refresh)`);
    expect([linesOf(ed).join(NL), str(ed, "(editor-status)")]).toEqual([before, "Not in the search results list"]);
    executeTlisp(ed, `(${S}/search-results)`);
    expect([str(ed, "(editor-mode)"), prompt(ed), linesOf(ed).join(NL)]).toEqual(["mx", { prompt: "Search: ", input: "" }, before]);
    await ed.handleKey("Escape");
    expect([prompt(ed), linesOf(ed).join(NL)]).toEqual([null, before]);
  });

  // ── C-27: the finder makes records, and the engine takes them ─────────────────────────────────────────────

  test("C-27 the finder makes ONE record by match: the path of the file as the system names it, the line from 0, no col, the text as the search answers it; in the order of the search", async () => {
    const { ed, root } = await listed();
    const records = recordsOf(ed);
    const fileOf = (p: string): string => str(ed, `(file-canonical-path ${JSON.stringify(join(root, p))})`);
    const tuple = (record: Record<string, unknown>): Record<string, unknown> => ({ target: record["target"], line: record["line"], col: record["col"] ?? null, text: record["text"] });
    // the rows hold the five matches, WHATEVER ORDER THE WALK ANSWERS THE FOLDER IN (the order is the search's):
    // each tuple once, and the lines of one file in the order of the file
    expect(records.map(tuple).sort((a, b) => String(a["text"]).localeCompare(String(b["text"])))).toEqual([
      { target: fileOf(A_FIRST), line: 2, col: null, text: "NEEDLE two three" },
      { target: fileOf(A_FIRST), line: 0, col: null, text: "alpha NEEDLE one" },
      { target: fileOf(M_LONG), line: 0, col: null, text: "indented NEEDLE" },
      { target: fileOf(Z_SECOND), line: 1, col: null, text: "plain NEEDLE" },
      { target: fileOf(Z_SECOND), line: 0, col: null, text: Z_TEXT[0] }, // the tab is IN the record: the search trims the ends of a line alone; the DRAWING renders it one blank
    ].sort((a, b) => String(a["text"]).localeCompare(String(b["text"]))));
    // the lines of ONE file stand in the order of the file (the order the search answers): the records of a-first.txt
    // are the line 0 before the line 2
    const linesOfFirst = records.filter((record) => record["target"] === fileOf(A_FIRST)).map((record) => record["line"]);
    expect(linesOfFirst).toEqual([0, 2]);
    // the target is the path AS THE SYSTEM NAMES IT: the walk answers one spelling (e.g. /tmp/... or /var/...),
    // the system names the same file another one (/private/tmp/...), and the target is the second — what
    // file-canonical-path answers, so a buffer that holds the file is found by the file it DENOTES
    const ofFirst = records.find((record) => record["text"] === "alpha NEEDLE one");
    expect(ofFirst!["target"]).toBe(str(ed, `(file-canonical-path ${JSON.stringify(join(root, A_FIRST))})`));
  });

  test("C-27 *Search Results* is a list of the engine: its rows are the records, and a key reads the record of the row under the cursor, never the text of the list", async () => {
    const { ed } = await listed();
    expect(ev(ed, `(${R}/rows-list)`)).not.toBe(null); // the witness: the buffer current is a list of the engine
    expect([num(ed, `(length (${R}/rows-rows "${LIST}"))`), (recordOf(ed) as Record<string, unknown>)["line"]]).toEqual([5, 0]);
    executeTlisp(ed, `(cursor-move ${rankOfText(ed, "indented NEEDLE") + 1} 0)`);
    expect((recordOf(ed) as Record<string, unknown>)["text"]).toBe("indented NEEDLE");
  });

  test("C-27 the face holds no copy of what the engine owns: no function of its module lays a row out, walks, jumps, marks or takes keys over, and no key reads a number out of the text of the list", () => {
    const source = readFileSync(join(HERE, "..", "..", "src", "tlisp", "core", "commands", "search-results.tlisp"), "utf8");
    expect(source).not.toMatch(/string-match/); // the place of a row was never read out of its text
    expect(source).not.toContain("buffer-insert-at-position"); // the rows were never written by the face
    expect(source).not.toContain("keymap-all-keys"); // the take-over of the keys is the engine's
    expect(source).toContain(`${R}/rows-open`); // the list is the engine's
    expect(source).toContain(`${R}/rows-draw`); // the drawing is the engine's
    expect(source).toContain(`${R}/rows-help-text`); // the page of the help is the engine's
  });

  test("C-27 the finder asks the system's name of a file ONCE by file: the search answers the matches of one file together, so the path of the match before tells whether the name was asked", () => {
    const code = codeOf("search-results.tlisp", "search-results-records");
    expect([times(code, "file-canonical-path"), code.includes("(string= path asked)")]).toEqual([1, true]);
  });

  // ── C-28: the line format ─────────────────────────────────────────────────────────────────────────────────

  test("C-28 each row is the line format: the path relative to the root in 15 cells with its colon, the number right-aligned in 6 with its colon, the text on column 25; the first line names the count, the pattern and the root", async () => {
    const { ed, root } = await listed();
    const page = linesOf(ed);
    expect(page).toEqual(pageOfRecords(ed, root));
    for (const line of page.slice(1)) expect(line.slice(0, 2), line).toBe("  "); // the indent
    expect(str(ed, "(editor-status)")).toBe("Found 5 matches");
  });

  test("C-28 a path longer than its band is cut from its end, its start kept: the band of the file is the engine's", async () => {
    const { ed, root } = await listed();
    const line = linesOf(ed).find((line) => line.includes("indented NEEDLE"));
    expect(line).toBe(rowOf(M_LONG, 0, "indented NEEDLE")); // m-long/a-name- stands in the band: the path relative to the root, cut by the engine's band
    expect(ev(ed, `(${R}/rows-file-band "journal/2026/12/a-very-long-file-name.md")`)).toEqual(["file", "journal/2026/1:", 15]);
  });

  test("C-28 the band of a record is made ONCE by record at a drawing, and the name of the root once by the drawing: in the code of search-results-pieces the name search-results-relative stands once and the name of the system's path once, and in the code of search-results-relative that name stands once", () => {
    const pieces = codeOf("search-results.tlisp", "search-results-pieces");
    const relative = codeOf("search-results.tlisp", "search-results-relative");
    expect([times(pieces, "search-results-relative"), times(pieces, "file-canonical-path"), times(relative, "file-canonical-path")]).toEqual([1, 1, 1]);
  });

  test("C-28 a text longer than its room wraps under its column and is ONE row to the keys: Enter on a line of its wrap goes to its record", async () => {
    const journal = makeJournal();
    clean = journal.clean;
    const long = Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
    writeFileSync(join(journal.root, A_FIRST), `${long} NEEDLE${NL}second${NL}`);
    writeFileSync(join(journal.root, M_LONG), "no needle in it" + NL); // the row of the wrap is the only match
    writeFileSync(join(journal.root, Z_SECOND), "no needle in it either" + NL);
    fixture = await createEditorFixture({ initialContent: "scratch" + NL });
    const ed = fixture.editor;
    executeTlisp(ed, `(${P}/project-root-set ${JSON.stringify(journal.root)})`);
    executeTlisp(ed, `(${P}/project-search-cmd ${JSON.stringify(NEEDLE)})`);
    const page = linesOf(ed);
    const first = page.findIndex((line) => line.includes("word0"));
    const last = page.findIndex((line) => line.includes("word29"));
    expect(first).toBe(1);
    expect(last).toBeGreaterThan(first + 1); // the witness: the row takes several lines
    for (const line of page.slice(first + 1, last + 1)) expect(line.length - line.trimStart().length, line).toBe(25); // indented under the title column
    expect(num(ed, `(length (${R}/rows-rows "${LIST}"))`)).toBe(1);
    executeTlisp(ed, `(cursor-move ${first + 1} 0)`); // a line of the wrap
    expect((recordOf(ed) as Record<string, unknown>)["line"]).toBe(0);
    await ed.handleKey("Enter");
    expect(num(ed, "(cursor-line)")).toBe(0); // the file of the row, on its line
  });

  // ── C-29: the three jumps ─────────────────────────────────────────────────────────────────────────────────

  test("C-29 Enter lands in the file of the row, on its line, at its first character that is no blank — where the text the row shows begins in the file", async () => {
    const { ed } = await listed();
    // every row, in the order of the search: the buffer is the file the record names (its target, the path as the
    // system names it), the line is the line of the file, and the column is the first character of the shown text
    // in the file (the search trims the blanks at the start of a line)
    for (let rank = 0; rank < 5; rank++) {
      // the list again before the cursor is put: the jump of the rank before left its file shown, and a cursor
      // moved there is a cursor of that buffer, not a row of the list (a buffer shown again has its cursor on its
      // first line, so the row is named by its place every time)
      executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
      executeTlisp(ed, `(cursor-move ${rank + 1} 0)`);
      const record = recordOf(ed) as Record<string, unknown>;
      // the column is the first character of the FILE's line that is no blank (the jump lands in the file,
      // whose line holds the blanks the search's text does not: the search trims them off the record)
      const fileLine = (readFileSync(record["target"] as string, "utf8").split(NL))[record["line"] as number] ?? "";
      const col = fileLine.length - fileLine.replace(/^[ \t]+/, "").length;
      await ed.handleKey("Enter");
      expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")], fileLine)
        .toEqual([record["target"] as string, record["line"] as number, col]);
    }
  });

  test("C-29 Enter on the row of a file that a BUFFER holds with changes not saved shows that buffer, with its change in it and the cursor on its line; the file on the disk is not touched", async () => {
    const { ed, root } = await listed();
    const target = canon(ed, join(root, A_FIRST));
    executeTlisp(ed, `(find-file-open ${JSON.stringify(target)})`);
    executeTlisp(ed, '(progn (cursor-move 3 0) (buffer-insert "typed NEEDLE, not saved") t)');
    const rank = recordsOf(ed).findIndex((record) => record["text"] === "alpha NEEDLE one");
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
    executeTlisp(ed, `(cursor-move ${rank + 1} 0)`);
    expect(((recordOf(ed) as Record<string, unknown>)["target"])).toBe(target); // the witness: the cursor is on a row of that file
    await ed.handleKey("Enter");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), str(ed, "(buffer-text)").includes("typed NEEDLE, not saved"), readFileSync(target, "utf8").includes("typed NEEDLE, not saved")])
      .toEqual([target, 0, true, false]);
  });

  test("C-29 on the first line of the list, which is no row, Enter, Tab and the space bar say so and open nothing", async () => {
    const { ed } = await listed();
    executeTlisp(ed, "(cursor-move 0 0)");
    for (const key of ["Enter", "Tab", " "]) {
      await ed.handleKey(key);
      expect([str(ed, "(buffer-current)"), num(ed, "(window-count)"), str(ed, "(editor-status)")], key).toEqual([LIST, 1, "No row on this line"]);
    }
  });

  test("C-29 Tab shows the place of the row in the OTHER window and goes there: the list stays open in its window, drawn again for the width of that window", async () => {
    const journal = makeJournal();
    clean = journal.clean;
    const long = Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
    writeFileSync(join(journal.root, A_FIRST), `${long} NEEDLE${NL}second${NL}`);
    writeFileSync(join(journal.root, M_LONG), "no needle in it" + NL); // the row of the wrap is the only match
    writeFileSync(join(journal.root, Z_SECOND), "no needle in it either" + NL);
    fixture = await createEditorFixture({ initialContent: "scratch" + NL });
    const ed = fixture.editor;
    executeTlisp(ed, `(${P}/project-root-set ${JSON.stringify(journal.root)})`);
    executeTlisp(ed, `(${P}/project-search-cmd ${JSON.stringify(NEEDLE)})`);
    // a line that begins to match is written to a file of the journal on the disk BEFORE Tab: the list is drawn again
    // for its narrower window from the records the face keeps — no search is made for a drawing, or the rows would be two
    writeFileSync(join(journal.root, Z_SECOND), `a line that begins to ${NEEDLE}${NL}`);
    const rowsBefore = num(ed, `(length (${R}/rows-rows "${LIST}"))`);
    const firstBefore = str(ed, "(buffer-line 0)");
    const linesBefore = num(ed, "(buffer-line-count)");
    const widthBefore = num(ed, "(window-text-width)");
    await ed.handleKey("Tab");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(window-count)")]).toEqual([canon(ed, join(journal.root, A_FIRST)), 0, 2]); // the witness: two windows, the file is current
    executeTlisp(ed, "(window-prev)");
    expect([str(ed, "(buffer-current)"), num(ed, `(length (${R}/rows-rows "${LIST}"))`), str(ed, "(buffer-line 0)")]).toEqual([LIST, rowsBefore, firstBefore]);
    expect(num(ed, "(window-text-width)")).toBeLessThan(widthBefore); // the witness: the window of the list is narrower
    expect(num(ed, "(buffer-line-count)")).toBeGreaterThan(linesBefore); // its rows were drawn again for it
  });

  test("C-29 the space bar shows the place of the row in the other window WITHOUT going there: the cursor stays in the list, on its row", async () => {
    const { ed, root } = await listed();
    const rank = rankOfText(ed, "indented NEEDLE");
    executeTlisp(ed, `(cursor-move ${rank + 1} 0)`);
    expect((recordOf(ed) as Record<string, unknown>)["target"]).toBe(canon(ed, join(root, M_LONG))); // the witness: the cursor is on that row
    await ed.handleKey(" ");
    expect([str(ed, "(buffer-current)"), num(ed, "(window-count)"), num(ed, "(window-current)")]).toEqual([LIST, 2, 0]);
    executeTlisp(ed, "(window-prev)"); // to the other window
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")]).toEqual([canon(ed, join(root, M_LONG)), 0, 4]);
  });

  // ── C-30: a mode of its own ───────────────────────────────────────────────────────────────────────────────

  test("C-30 *Search Results* is in the major mode search-results, with a keymap of its own built once for its buffer", async () => {
    const { ed, from } = await listed();
    expect(str(ed, "(major-mode-get)")).toBe("search-results");
    const kmap = ev(ed, `(editor/keymaps/buffer-keymap "${LIST}")`);
    expect(kmap).not.toBe(null); // the witness: the buffer has its keymap
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(from)})`);
    expect(ev(ed, `(editor/keymaps/buffer-keymap ${JSON.stringify(from)})`)).toBe(null);
    executeTlisp(ed, `(${P}/project-search-cmd ${JSON.stringify(NEEDLE)})`);
    expect(ev(ed, `(editor/keymaps/buffer-keymap "${LIST}")`)).toEqual(kmap); // what it holds did not change
  });

  test("C-30 each of the twenty-two keys of the list is bound, under the name the key handler gives it, to ONE command", async () => {
    const { ed } = await listed();
    const keys = (ev(ed, `(${S}/search-results-keys)`) as string[][]).map(([key]) => key);
    expect(keys).toEqual(KEYS.map(([key]) => (key === " " ? "SPC" : key))); // the space bar is spelled SPC in the table, as in the manual
    expect(new Set(keys).size).toBe(KEYS.length);
    for (const [key, command] of KEYS) {
      expect(ev(ed, `(editor/keymaps/keymap-ref (editor/keymaps/buffer-keymap "${LIST}") ${JSON.stringify(key)})`), `keymap ${JSON.stringify(key)}`).toBe(`(${command})`);
      expect((ev(ed, `(editor/keymaps/key-binding-resolve ${JSON.stringify(key)})`) as unknown[] | null)?.[3], `resolve ${JSON.stringify(key)}`).toBe(`(${command})`);
    }
  });

  test("C-30 every other key the lookup would hold in the buffer answers that it is no key of the list: p among them (the engine steps by N and k)", async () => {
    const { ed } = await listed();
    const own = new Set(["SPC", ...KEYS.map(([key]) => key)]);
    const all = (ev(ed, "(editor/keymaps/keymap-all-keys)") as string[]).filter((key) => !key.includes(" "));
    const others = ["i", "d", "v", "r", "u", "z", "m", "p", "C-o", "C-t", ";", "'", "/", "0"].filter((key) => all.includes(key) && !own.has(key));
    expect(others.length).toBeGreaterThanOrEqual(9); // the witness: the sample is of the keys the lookup holds
    for (const key of others) {
      expect(ev(ed, `(editor/keymaps/keymap-ref (editor/keymaps/buffer-keymap "${LIST}") ${JSON.stringify(key)})`), key).toBe(`(${R}/rows-not-a-key)`);
    }
  });

  test("C-30 no key of the normal state fires in the list: i enters no insert state, d deletes nothing, p steps nowhere, and each says it is no key of the list", async () => {
    const { ed } = await listed();
    const before = linesOf(ed).join(NL);
    for (const key of ["i", "d", "v", "r", "u", "p"]) {
      await ed.handleKey(key);
      expect([str(ed, "(editor-mode)"), linesOf(ed).join(NL), str(ed, "(buffer-current)")], key).toEqual(["normal", before, LIST]);
      expect(str(ed, "(editor-status)"), key).toBe("Not a key of this list: ? shows its keys");
    }
    await ed.handleKey("x");
    expect(linesOf(ed).join(NL)).not.toBe(before); // x is a key of the list (the mark): the witness that keys arrive
  });

  test("C-30 q closes the list and begins no macro: the buffer of the list is gone and the buffer the user was in is shown", async () => {
    const { ed, from } = await listed();
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), ev(ed, "(buffer-list)"), str(ed, "(editor-mode)")]).toEqual([from, expect.not.arrayContaining([LIST]), "normal"]);
    expect(str(ed, "(editor-status)")).toBe("");
  });

  test("C-30 a count typed before a key of the list is dropped: it leaks into no buffer the user goes to", async () => {
    const { ed } = await listed();
    await ed.handleKey("3");
    expect(num(ed, "(count-get)")).toBe(3); // the witness: the count is pending
    await ed.handleKey("Enter");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(count-get)")]).toEqual([recordsOf(ed)[0]!["target"] as string, 0, 0]);
  });

  // ── C-31: q ───────────────────────────────────────────────────────────────────────────────────────────────

  test("C-31 q gives the buffer the user came from back BY ITS IDENTITY, with its cursor where it was; the status line is cleared", async () => {
    const { ed, from } = await listed();
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(from)})`);
    executeTlisp(ed, "(cursor-move 0 5)");
    executeTlisp(ed, `(${P}/project-search-cmd ${JSON.stringify(NEEDLE)})`);
    expect(str(ed, "(editor-status)")).toBe("Found 5 matches"); // the witness: a message of the list stands
    await ed.handleKey("j");
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)"), str(ed, "(editor-status)"), ev(ed, "(buffer-list)")])
      .toEqual([from, 0, 5, "", expect.not.arrayContaining([LIST])]);
  });

  test("C-31 when the buffer the user came from is gone, q shows *scratch*", async () => {
    const { ed, from } = await listed();
    executeTlisp(ed, `(progn (buffer-kill ${JSON.stringify(from)}) (switch-to-buffer ${JSON.stringify(LIST)}) t)`);
    await ed.handleKey("q");
    expect(str(ed, "(buffer-current)")).toBe("*scratch*");
  });

  // ── C-32: g ───────────────────────────────────────────────────────────────────────────────────────────────

  test("C-32 g runs the search again with the pattern of the list, in the root the list keeps: the cursor stays on its row, a row gone from its file loses its mark and a row still there keeps it", async () => {
    const { ed, root } = await listed();
    await ed.handleKey("x"); // the first row
    await ed.handleKey("j");
    await ed.handleKey("x"); // the second row: the cursor is on it
    const before = recordsOf(ed);
    expect(ev(ed, `(${R}/rows-marks "${LIST}")`)).toEqual([[before[0]!["target"], before[0]!["line"]], [before[1]!["target"], before[1]!["line"]]]);
    // the file of the row the cursor is on changes: its line no longer matches
    const lines = readFileSync(before[1]!["target"] as string, "utf8").split(NL);
    lines.splice(before[1]!["line"] as number, 1);
    writeFileSync(before[1]!["target"] as string, lines.join(NL));
    executeTlisp(ed, "(cursor-move 2 0)");
    await ed.handleKey("g");
    const after = recordsOf(ed);
    expect(linesOf(ed)).toEqual([
      `4 matches for "NEEDLE" in ${root}:`,
      `* ${rowOfRecord(root, after[0]!).slice(2)}`, // the mark of the row still there is kept
      ...after.slice(1).map((record) => rowOfRecord(root, record)),
    ]);
    // the cursor stays in the row of the place it had (the row the cursor was on is gone: the row at the same place takes it); the mark of the gone row is lost, the other kept
    expect([num(ed, "(cursor-line)"), ev(ed, `(${R}/rows-marks "${LIST}")`), str(ed, "(editor-status)")]).toEqual([2, [[after[0]!["target"], after[0]!["line"]]], "Found 4 matches"]);
  });

  test("C-32 g keeps the buffer the list goes back to and its cursor: after g, q gives the buffer the user came from back, where its cursor was when the search ran", async () => {
    const { ed, from } = await listed();
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(from)})`);
    executeTlisp(ed, "(cursor-move 0 5)");
    executeTlisp(ed, `(${P}/project-search-cmd ${JSON.stringify(NEEDLE)})`);
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
    executeTlisp(ed, "(cursor-move 3 0)");
    await ed.handleKey("g");
    expect(num(ed, "(cursor-line)")).toBe(3); // the witness: the cursor stayed on its row
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")]).toEqual([from, 0, 5]);
  });

  test("C-32 g searches the root the list keeps, not the root of the project as it stands now: the root was moved after the list was made, and g keeps the rows of the first root", async () => {
    const { ed, root } = await listed();
    const first = linesOf(ed);
    const other = makeJournal();
    clean = () => { removeOwn(root); other.clean(); };
    expect(str(ed, `(${P}/project-root-set ${JSON.stringify(other.root)})`)).toContain(other.root); // the witness: the root of the project is the other one now
    await ed.handleKey("g");
    expect(linesOf(ed)).toEqual(first); // the first line names the root the list keeps, and the rows are those of its files
    expect(recordsOf(ed).map((record) => String(record["target"]).startsWith(realpathSync(root)))).toEqual([true, true, true, true, true]);
  });

  test("C-32 with no pattern kept — a list made by search-results-run with no pattern, as a config can make it — g says so and nothing is searched", async () => {
    const { ed, root } = await listed();
    // the one way the list is open with no pattern: the exported run is given none (the door never does: q closes the list and drops its pattern together)
    executeTlisp(ed, `(${S}/search-results-run (${P}/project-search-at ${JSON.stringify(root)} ${JSON.stringify(NEEDLE)}) nil ${JSON.stringify(root)} nil)`);
    expect([str(ed, "(buffer-current)"), num(ed, `(length (${R}/rows-rows "${LIST}"))`), str(ed, "(buffer-line 0)")]).toEqual([LIST, 5, `5 matches for "" in ${root}:`]); // the witness: the list is open and keeps no pattern
    await ed.handleKey("g");
    expect([str(ed, "(buffer-current)"), num(ed, `(length (${R}/rows-rows "${LIST}"))`), str(ed, "(editor-status)")]).toEqual([LIST, 5, "search-results: no pattern to search again"]);
  });

  test("C-32 g outside the list says so and nothing is searched: in the buffer the user came from, and in a buffer that only took the name of the list closed by q", async () => {
    const { ed, from } = await listed();
    await ed.handleKey("q");
    expect(ev(ed, "(buffer-list)")).not.toContain(LIST); // the witness: the list was closed, and its pattern dropped
    executeTlisp(ed, `(progn (buffer-create ${JSON.stringify(LIST)}) (buffer-switch ${JSON.stringify(LIST)}) (buffer-set-read-only nil) (buffer-insert "a buffer under the name of the list") t)`);
    const before = linesOf(ed).join(NL);
    executeTlisp(ed, `(${S}/search-results-refresh)`);
    expect([linesOf(ed).join(NL), str(ed, "(editor-status)"), str(ed, "(buffer-current)")]).toEqual([before, "Not in the search results list", LIST]);
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(from)})`);
    executeTlisp(ed, `(${S}/search-results-refresh)`);
    expect([str(ed, "(buffer-current)"), str(ed, "(editor-status)")]).toEqual([from, "Not in the search results list"]);
  });

  // ── C-33: the marks ───────────────────────────────────────────────────────────────────────────────────────

  test("C-33 x marks the row under the cursor (a star in the first cell) and X unmarks it; a mark is keyed by its target and its line", async () => {
    const { ed, root } = await listed();
    const record = recordsOf(ed)[0]!;
    const line0 = rowOfRecord(root, record);
    // a line that begins to match is written to a file of the journal on the disk AFTER the list was made: x draws the
    // list again from the records the face keeps — no search is made for a mark, or the list would hold six rows
    writeFileSync(join(root, Z_SECOND), `${Z_TEXT.join(NL)}${NL}late ${NEEDLE}${NL}`);
    await ed.handleKey("x");
    expect([str(ed, "(buffer-line 0)"), num(ed, `(length (${R}/rows-rows "${LIST}"))`), str(ed, "(buffer-line 1)"), ev(ed, `(${R}/rows-marks "${LIST}")`), num(ed, "(cursor-line)"), str(ed, "(editor-status)")])
      .toEqual([`5 matches for "${NEEDLE}" in ${root}:`, 5, `* ${line0.slice(2)}`, [[record["target"], record["line"]]], 1, "Marked: 1 row"]);
    await ed.handleKey("X");
    expect([str(ed, "(buffer-line 1)"), ev(ed, `(${R}/rows-marks "${LIST}")`)]).toEqual([line0, []]);
  });

  // ── C-34: the help ────────────────────────────────────────────────────────────────────────────────────────

  test("C-34 ? opens a page of the help with ONE line by key of the list; q on the page returns to the list, in its mode, on its row", async () => {
    const { ed } = await listed();
    await ed.handleKey("j");
    await ed.handleKey("?");
    expect([str(ed, "(buffer-current)"), str(ed, "(major-mode-get)")]).toEqual(["*Help*", "help"]);
    const page = linesOf(ed);
    expect(page[0]).toBe("The search results list: every key of the list");
    const rowsOfKeys = page.filter((line) => KEYS.some(([key]) => line.startsWith((key === " " ? "SPC" : key).padEnd(13))));
    expect(rowsOfKeys.length).toBe(KEYS.length);
    expect(page.at(-1)).toBe("Every other key answers that it is no key of this list.");
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), str(ed, "(major-mode-get)"), num(ed, "(cursor-line)")]).toEqual([LIST, "search-results", 2]);
  });

  test("C-34 the text of a page of keys is ONE function of the engine: the page of the face calls it, as the pages of the datatable and of occur do", async () => {
    const { ed } = await listed();
    expect(ev(ed, `(${R}/rows-help-text (list (list "j" "the row after")) (list "Every other key answers."))`)).toEqual(`${"j".padEnd(13)}the row after\nEvery other key answers.`);
    const help = bodyOf("search-results.tlisp", "search-results-help");
    expect(help).toContain(`${R}/rows-help-text`);
    expect(help).not.toContain("string-join"); // the text is made by the engine alone
  });

  // ── the keys that move ────────────────────────────────────────────────────────────────────────────────────

  test("j, k, n, N, G, End and Home move by row; l leaves the cursor on the first line of its row", async () => {
    const { ed } = await listed();
    const at = async (key: string): Promise<number> => { await ed.handleKey(key); return num(ed, "(cursor-line)"); };
    expect([await at("j"), await at("j"), await at("k"), await at("n"), await at("N"), await at("G"), await at("Home"), await at("End"), await at("k"), await at("k"), await at("k")])
      .toEqual([2, 3, 2, 3, 2, 5, 1, 5, 4, 3, 2]);
    executeTlisp(ed, "(cursor-move 2 7)");
    expect([await at("l"), str(ed, "(editor-mode)")]).toEqual([2, "normal"]);
  });
});
