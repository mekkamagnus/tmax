/**
 * @file occur-face-863.test.ts
 * @description The row engine (SPEC-863), piece 2: occur is a FACE on the engine — its finder makes records, the
 * engine lists them, jumps, marks and takes the keys over.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`): `Enter`,
 * never `RET`; the space bar is one blank.
 *
 * THE LINE FORMAT of a row of occur (C-15): the indent of 2 cells, the name of the file of the buffer searched in 15 cells
 * with its colon, the number of its line right-aligned in 6 cells with its colon, then its text — the text on
 * column 25 (the 26th cell). `rowOf` below builds it for a row; nothing else in the file builds a row.
 *
 * The content of the buffer searched has five lines; three hold the pattern `TARGET`, each with its first match
 * on another column:
 *
 *   0  alpha TARGET one            the first match on column 6
 *   1  beta
 *   2  TARGET two TARGET three     the first match on column 0; a line that matches twice is ONE row
 *   3  gamma
 *   4  last TARGET                 the first match on column 5
 *
 * The rows are written before the face is built and are seen RED on main `c27dfe93e` (the record names them).
 */

import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";

type Editor = EditorFixture["editor"];
const HERE = dirname(fileURLToPath(import.meta.url));
const R = "editor/commands/rows";
const O = "editor/commands/occur";
const LIST = "*Occur*";
const SRC = join(HERE, "..", "..", "src", "tlisp", "core", "commands");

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

const LINES = ["alpha TARGET one", "beta", "TARGET two TARGET three", "gamma", "last TARGET"];
const NL = String.fromCharCode(10);
/** The record of the row under the cursor in the list, or null when the line is no row. */
const recordOf = (ed: Editor): unknown => ev(ed, `(nth 2 (${R}/rows-row-of-line "${LIST}" (cursor-line)))`);
const SOURCE = LINES.join(NL);
/** The four keys of a record that the spec names (Q-11): its other keys (the identity of its buffer, since the bar of round 2-2) are read apart. */
const fourKeys = (record: Record<string, unknown>): Record<string, unknown> => ({ target: record["target"], line: record["line"], col: record["col"], text: record["text"] });

/** The line of a row of the list of the buffer NAME whose record is the line LINE (from 0) of the buffer and whose text is TEXT. */
const rowOf = (name: string, line: number, text: string): string =>
  "  ".concat(`${name}:`.padEnd(15), " ", `${line + 1}:`.padStart(6), " ", text);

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

/** `SPC s o`: the door of occur. */
const door = async (ed: Editor): Promise<void> => {
  await ed.handleKey(" ");
  await ed.handleKey("s");
  await ed.handleKey("o");
};
/** Type TEXT at the prompt that is open, then Enter. */
const answer = async (ed: Editor, text: string): Promise<void> => {
  for (const ch of text) await ed.handleKey(ch);
  await ed.handleKey("Enter");
};
/** The body of the function NAME of the module FILE: from its defun to the next blank line. */
const bodyOf = (file: string, name: string): string => {
  const source = readFileSync(join(SRC, file), "utf8");
  const at = source.indexOf(`(defun ${name} `);
  if (at < 0) throw new Error(`${file} holds no defun ${name}`);
  return source.slice(at, source.indexOf("\n\n", at));
};

let fixture: EditorFixture | undefined;
afterEach(() => { fixture?.dispose(); fixture = undefined; });

/** An editor on CONTENT, the name of its buffer, and the listing of TARGET (by the command, as a config calls it). */
async function listed(content = SOURCE): Promise<{ ed: Editor; source: string }> {
  fixture = await createEditorFixture({ initialContent: content });
  const ed = fixture.editor;
  const source = str(ed, "(buffer-current)");
  executeTlisp(ed, '(occur "TARGET")');
  return { ed, source };
}

/** The twenty-two keys of the list and the one command each is bound to (the commands of the engine as they stand; `g` and `?` are occur's own). */
const KEYS: ReadonlyArray<readonly [string, string]> = [
  ["Enter", `${R}/rows-jump`],
  ["Tab", `${R}/rows-display-other-window`],
  [" ", `${R}/rows-show`],
  ["j", `${R}/rows-next-row`],
  ["k", `${R}/rows-previous-row`],
  ["n", `${R}/rows-next-row`],
  ["N", `${R}/rows-previous-row`],
  ["q", `${R}/rows-close`],
  ["g", `${O}/occur-refresh`],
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
  ["?", `${O}/occur-help`],
];

describe("SPEC-863 piece 2: occur is a face on the engine of the rows", () => {
  // ── C-13: the door ─────────────────────────────────────────────────────────────────────────────────────────

  test("C-13 SPC s o opens the prompt of occur in the minibuffer: its text, the history of occur; no error stands", async () => {
    fixture = await createEditorFixture({ initialContent: SOURCE });
    const ed = fixture.editor;
    expect(str(ed, '(editor/keymaps/key-binding-resolve "SPC s o")')).toContain("occur-prompt"); // the witness: the key is the door of occur
    await door(ed);
    expect([str(ed, "(editor-mode)"), str(ed, "(editor-status)"), prompt(ed), str(ed, '(hashmap-get (minibuffer-state-get) "history")')])
      .toEqual(["mx", "", { prompt: "Occur: ", input: "" }, "occur-history"]);
  });

  test("C-13 Enter on a pattern typed at the prompt lists the lines of the buffer that match: the list the command makes", async () => {
    fixture = await createEditorFixture({ initialContent: SOURCE });
    const ed = fixture.editor;
    const source = str(ed, "(buffer-current)");
    await door(ed);
    await answer(ed, "TARGET");
    expect([str(ed, "(buffer-current)"), str(ed, "(editor-mode)"), num(ed, "(cursor-line)")]).toEqual([LIST, "normal", 1]);
    expect(linesOf(ed)).toEqual([`3 matches for "TARGET" in ${source}:`, rowOf(source, 0, LINES[0]!), rowOf(source, 2, LINES[2]!), rowOf(source, 4, LINES[4]!)]);
  });

  test("C-13 the prompt of occur comes with the last pattern of the search in it, and Enter lists that pattern", async () => {
    fixture = await createEditorFixture({ initialContent: SOURCE });
    const ed = fixture.editor;
    const source = str(ed, "(buffer-current)");
    await ed.handleKey("/");
    await answer(ed, "beta");
    expect(str(ed, "(search-pattern-get)")).toBe("beta"); // the witness: the search holds its pattern
    await door(ed);
    expect(prompt(ed)).toEqual({ prompt: "Occur: ", input: "beta" });
    await ed.handleKey("Enter");
    expect([str(ed, "(buffer-current)"), linesOf(ed), str(ed, "(editor-status)")])
      .toEqual([LIST, ['1 matches for "beta" in ' + source + ':', rowOf(source, 1, "beta")], "1 matches"]);
  });

  // ── C-14: the finder makes records, and the engine takes them ─────────────────────────────────────────────

  test("C-14 the finder makes ONE record by line that holds a match: the buffer searched, the line from 0, the column of the FIRST match from 0, the text; in the order of the buffer", async () => {
    const { ed, source } = await listed();
    const records = (ev(ed, `(${R}/rows-rows "${LIST}")`) as unknown[][]).map((row) => fourKeys(row![2] as Record<string, unknown>));
    expect(records).toEqual([
      { target: source, line: 0, col: 6, text: "alpha TARGET one" },
      { target: source, line: 2, col: 0, text: "TARGET two TARGET three" },
      { target: source, line: 4, col: 5, text: "last TARGET" },
    ]);
    // each record keeps the IDENTITY of the buffer searched under its key id (at the bar of round 2-2): by it the engine finds the buffer under whatever name it has
    const ids = (ev(ed, `(${R}/rows-rows "${LIST}")`) as unknown[][]).map((row) => (row![2] as Record<string, unknown>)["id"]);
    expect(new Set(ids).size).toBe(1);
    expect(ev(ed, `(buffer-id-name ${JSON.stringify(ids[0])})`)).toBe(source);
  });

  test("C-14 *Occur* is a list of the engine: its rows are the records, and a key reads the record of the row under the cursor, never the text of the list", async () => {
    const { ed, source } = await listed();
    expect(ev(ed, `(${R}/rows-list)`)).not.toBe(null); // the witness: the buffer current is a list of the engine
    expect([num(ed, `(length (${R}/rows-rows "${LIST}"))`), fourKeys(recordOf(ed) as Record<string, unknown>)])
      .toEqual([3, { target: source, line: 0, col: 6, text: "alpha TARGET one" }]);
    executeTlisp(ed, "(cursor-move 2 0)");
    expect((recordOf(ed) as Record<string, unknown>)["line"]).toBe(2);
  });

  test("C-14 occur holds no copy of what the engine owns: the names main had for the finding of the lines and the clearing of the buffer are gone, and no key reads a number out of the text of the list", () => {
    const source = readFileSync(join(SRC, "occur.tlisp"), "utf8");
    const defined = [...source.matchAll(/^\(defun ([a-z0-9-]+)/gm)].map((m) => m[1]);
    expect(defined.filter((n) => n!.startsWith("occur--"))).toEqual([]); // occur--matching-lines, occur--clear-buffer on main
    expect(source).not.toMatch(/string-match/); // the number of a row was read back out of its text
    expect(source).not.toContain("buffer-insert-at-position"); // the rows were written by occur
    expect(source).not.toContain("keymap-all-keys"); // the take-over of the keys is the engine's
    expect(defined).toContain("occur-ensure-keymap"); // the keymap of the face is its own
  });

  test("C-14 occur-jump is one step: the guard of its buffer and ONE call of the jump of the engine", async () => {
    const { ed, source } = await listed();
    const jump = bodyOf("occur.tlisp", "occur-jump");
    expect(jump.match(new RegExp(`${R}/rows-jump`, "g"))?.length).toBe(1);
    expect(jump).not.toContain("match-string"); // the line was parsed on main
    executeTlisp(ed, "(occur-jump)");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")]).toEqual([source, 0, 6]);
    executeTlisp(ed, "(occur-jump)"); // outside the list: nothing opens
    expect([str(ed, "(buffer-current)"), str(ed, "(editor-status)")]).toEqual([source, "Not in the occur list"]);
  });

  // ── C-15: the line format ──────────────────────────────────────────────────────────────────────────────────

  test("C-15 each row is the line format with the band of the number of the line: the buffer in 15 cells with its colon, the number right-aligned in 6 with its colon, the text on column 25; the first line names the count, the pattern and the buffer", async () => {
    const { ed, source } = await listed();
    const page = linesOf(ed);
    expect(page).toEqual([
      `3 matches for "TARGET" in ${source}:`,
      rowOf(source, 0, LINES[0]!),
      rowOf(source, 2, LINES[2]!),
      rowOf(source, 4, LINES[4]!),
    ]);
    for (const line of page.slice(1)) expect(LINES, line).toContain(line.slice(25)); // the text begins at column 25, whole
    for (const line of page.slice(1)) expect(line.slice(0, 2), line).toBe("  "); // the indent
    expect(str(ed, "(editor-status)")).toBe("3 matches");
  });

  test("C-15 the name of the buffer is cut at a character boundary in its band, and the text stands on the same column with a long name and with a number of four digits", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    const long = Array.from({ length: 1233 }, (_, i) => `line ${i + 1}`).join(NL);
    executeTlisp(ed, `(buffer-insert-at-position 0 0 ${JSON.stringify(`TARGET first\n${long}\nTARGET the last\n`)})`);
    executeTlisp(ed, '(progn (buffer-rename "a-name-longer-than-the-band-of-the-file.txt") t)');
    executeTlisp(ed, '(occur "TARGET")');
    const page = linesOf(ed);
    expect(page).toEqual([
      '2 matches for "TARGET" in a-name-longer-than-the-band-of-the-file.txt:',
      "  a-name-longer-:     1: TARGET first",
      "  a-name-longer-:  1235: TARGET the last",
    ]);
  });

  test("C-15 a text longer than its room wraps under its column and is ONE row to the keys: Enter on a line of its wrap goes to its record", async () => {
    const long = Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
    const { ed, source } = await listed([`${long} TARGET`, "beta TARGET", "gamma"].join(NL));
    const page = linesOf(ed);
    const first = page.findIndex((line) => line.includes("word0"));
    const last = page.findIndex((line) => line.includes("word29"));
    expect(first).toBe(1);
    expect(last).toBeGreaterThan(first + 1); // the witness: the row takes several lines
    for (const line of page.slice(first + 1, last + 1)) expect(line.length - line.trimStart().length, line).toBe(25); // indented under the title column
    expect(num(ed, `(length (${R}/rows-rows "${LIST}"))`)).toBe(2);
    executeTlisp(ed, `(cursor-move ${first + 1} 0)`); // a line of the wrap
    expect((recordOf(ed) as Record<string, unknown>)["line"]).toBe(0);
    await ed.handleKey("Enter");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")]).toEqual([source, 0, 200]); // the match ends the long line: column 200
  });

  test("C-15 the band of the number is the engine's, as the band of the state and the band of the file are", async () => {
    const { ed } = await listed();
    expect(ev(ed, `(${R}/rows-line-band (hashmap "line" 4))`)).toEqual(["line", "    5:", 6]);
    expect(ev(ed, `(${R}/rows-line-band (hashmap "line" 1234))`)).toEqual(["line", " 1235:", 6]);
    expect(ev(ed, `(${R}/rows-line-band (hashmap "line" 123456))`)).toEqual(["line", "123457:", 6]); // wider than its band: the number is never cut, the band keeps its cells
    expect(ev(ed, `(${R}/rows-line-band (hashmap))`)).toBe(null);
    expect(ev(ed, `(${R}/rows-row-lines (list (${R}/rows-file-band "test") (${R}/rows-line-band (hashmap "line" 4))) "text" (list) 60 nil)`)).toEqual([rowOf("test", 4, "text")]);
  });

  test("C-15 when no line matches, the first line says so with the count, the status line says the pattern was not found, and the cursor stands on that line", async () => {
    fixture = await createEditorFixture({ initialContent: SOURCE });
    const ed = fixture.editor;
    const source = str(ed, "(buffer-current)");
    executeTlisp(ed, '(occur "NOTHING")');
    expect([linesOf(ed), num(ed, "(cursor-line)"), str(ed, "(editor-status)")]).toEqual([[`0 matches for "NOTHING" in ${source}:`], 0, "Pattern 'NOTHING' not found"]);
  });

  test("C-15 the band of a row names the FILE of the buffer searched, the part after the last slash: a buffer is named by its path, and a path cut at its start names no file; a buffer that is no file keeps its name", async () => {
    const { ed, source } = await listed();
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`); // the buffer searched, not the list
    executeTlisp(ed, '(progn (buffer-rename "/a/folder/of/the/file.txt") t)');
    executeTlisp(ed, '(occur "TARGET")');
    expect(linesOf(ed)).toEqual([
      '3 matches for "TARGET" in /a/folder/of/the/file.txt:', // the first line names the buffer whole
      rowOf("file.txt", 0, LINES[0]!),
      rowOf("file.txt", 2, LINES[2]!),
      rowOf("file.txt", 4, LINES[4]!),
    ]);
  });

  test("C-15 the blanks of a line: the blanks at its start are kept (the indentation of a line of code), a tab is one blank and a run of blanks inside is one", async () => {
    // a run of two blanks with no tab in the line, and a tab with no run of blanks: each alone (the walk of e6: a mutant of the
    // run of blanks survived, because the one line that held a run held a tab too, and the tab sent it by the wrap)
    const { ed, source } = await listed(["    indented TARGET", "a  b TARGET", "a\tb TARGET", "TARGET  at the end  "].join(NL));
    expect(linesOf(ed)).toEqual([
      `4 matches for "TARGET" in ${source}:`,
      rowOf(source, 0, "    indented TARGET"),
      rowOf(source, 1, "a b TARGET"),
      rowOf(source, 2, "a b TARGET"),
      rowOf(source, 3, "TARGET at the end"),
    ]);
    // an indented line longer than its room wraps under the title column, its indentation on its first line alone
    const long = Array.from({ length: 16 }, (_, i) => `word${i}`).join(" ");
    const second = await listed([`    ${long} TARGET`, "beta TARGET"].join(NL));
    const page = linesOf(second.ed);
    const end = page.findIndex((line) => line.includes("beta TARGET")); // the first line of the second row
    const wrapped = page.slice(1, end);
    // the first line of the row keeps the indentation of the line; the lines after stand under the title column; the words are all there, in their order
    expect(wrapped[0]!.slice(25, 34)).toBe("    word0");
    expect(wrapped.slice(1).map((line) => line.length - line.trimStart().length)).toEqual(wrapped.slice(1).map(() => 25));
    expect(wrapped.map((line) => line.slice(25).trim()).join(" ").split(/\s+/)).toEqual([...long.split(" "), "TARGET"]);
  });

  // ── C-16: the three jumps ──────────────────────────────────────────────────────────────────────────────────

  test("C-16 Enter lands in the buffer searched on the line AND ON THE COLUMN of the match, for each row", async () => {
    const { ed, source } = await listed();
    let line = 1; // the line, in the list, of the row under the cursor
    const landed = async (): Promise<unknown[]> => {
      await ed.handleKey("Enter");
      const at = [str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")];
      // the list again: a buffer shown again by switch-to-buffer has its cursor on its first line, so the row names the line of the next
      executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
      line += 1;
      executeTlisp(ed, `(cursor-move ${line} 0)`);
      return at;
    };
    expect(await landed()).toEqual([source, 0, 6]);
    expect(await landed()).toEqual([source, 2, 0]);
    expect(await landed()).toEqual([source, 4, 5]);
  });

  test("C-16 on the first line of the list, which is no row, Enter, Tab and the space bar say so and open nothing", async () => {
    const { ed } = await listed();
    executeTlisp(ed, "(cursor-move 0 0)");
    for (const key of ["Enter", "Tab", " "]) {
      await ed.handleKey(key);
      expect([str(ed, "(buffer-current)"), num(ed, "(window-count)"), str(ed, "(editor-status)")], key).toEqual([LIST, 1, "No row on this line"]);
    }
  });

  test("C-16 Tab shows the place of the match in the OTHER window and goes there: the list stays open in its window, drawn again for the width of that window", async () => {
    const long = Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
    const { ed, source } = await listed([`${long} TARGET`, "beta TARGET", "gamma"].join(NL));
    const rowsBefore = num(ed, `(length (${R}/rows-rows "${LIST}"))`);
    const linesBefore = num(ed, "(buffer-line-count)");
    const widthBefore = num(ed, "(window-text-width)");
    await ed.handleKey("j"); // the second row: beta TARGET (line 1, column 5)
    await ed.handleKey("Tab");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)"), num(ed, "(window-count)")]).toEqual([source, 1, 5, 2]); // the witness: two windows, the source is current
    executeTlisp(ed, "(window-prev)");
    const widthAfter = num(ed, "(window-text-width)");
    expect([str(ed, "(buffer-current)"), num(ed, `(length (${R}/rows-rows "${LIST}"))`)]).toEqual([LIST, rowsBefore]);
    expect(widthAfter).toBeLessThan(widthBefore); // the witness: the window of the list is narrower
    expect(num(ed, "(buffer-line-count)")).toBeGreaterThan(linesBefore); // its rows were drawn again for it
    expect(str(ed, "(buffer-line 1)").slice(0, 25)).toBe(rowOf(source, 0, "").slice(0, 25)); // the row that wraps is the first
  });

  test("C-16 the space bar shows the place of the match in the other window WITHOUT going there: the cursor stays in the list, on its row", async () => {
    const { ed, source } = await listed();
    await ed.handleKey("j");
    await ed.handleKey("j"); // the third row: last TARGET (line 4, column 5)
    expect([num(ed, "(cursor-line)"), (recordOf(ed) as Record<string, unknown>)["line"]]).toEqual([3, 4]); // the witness: the cursor is on the row of line 4
    await ed.handleKey(" ");
    expect([str(ed, "(buffer-current)"), (recordOf(ed) as Record<string, unknown>)["line"], num(ed, "(window-count)"), num(ed, "(window-current)")]).toEqual([LIST, 4, 2, 0]);
    executeTlisp(ed, "(window-prev)"); // to the other window
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")]).toEqual([source, 4, 5]);
  });

  // ── C-17: a mode of its own ────────────────────────────────────────────────────────────────────────────────

  test("C-17 *Occur* is in the major mode occur, with a keymap of its own built once for its buffer", async () => {
    const { ed, source } = await listed();
    expect(str(ed, "(major-mode-get)")).toBe("occur");
    const kmap = ev(ed, `(editor/keymaps/buffer-keymap "${LIST}")`);
    expect(kmap).not.toBe(null); // the witness: the buffer has its keymap
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
    expect([str(ed, "(major-mode-get)"), ev(ed, `(editor/keymaps/buffer-keymap ${JSON.stringify(source)})`)]).toEqual(["fundamental", null]);
    executeTlisp(ed, '(occur "beta")');
    expect(ev(ed, `(editor/keymaps/buffer-keymap "${LIST}")`)).toEqual(kmap); // what it holds did not change
  });

  test("C-17 each of the twenty-two keys of the list is bound, under the name the key handler gives it, to ONE command", async () => {
    const { ed } = await listed();
    const keys = (ev(ed, `(${O}/occur-keys)`) as string[][]).map(([key]) => key);
    expect(keys).toEqual(KEYS.map(([key]) => (key === " " ? "SPC" : key))); // the space bar is spelled SPC in the table, as in the manual
    expect(new Set(keys).size).toBe(KEYS.length);
    for (const [key, command] of KEYS) {
      expect(ev(ed, `(editor/keymaps/keymap-ref (editor/keymaps/buffer-keymap "${LIST}") ${JSON.stringify(key)})`), `keymap ${JSON.stringify(key)}`).toBe(`(${command})`);
      expect((ev(ed, `(editor/keymaps/key-binding-resolve ${JSON.stringify(key)})`) as unknown[] | null)?.[3], `resolve ${JSON.stringify(key)}`).toBe(`(${command})`);
    }
  });

  test("C-17 every other key the lookup would hold in the buffer answers that it is no key of the list", async () => {
    const { ed } = await listed();
    const own = new Set(["SPC", ...KEYS.map(([key]) => key)]);
    const all = (ev(ed, "(editor/keymaps/keymap-all-keys)") as string[]).filter((key) => !key.includes(" "));
    const others = ["i", "d", "v", "r", "u", "z", "m", "C-o", "C-t", ";", "'", "/", "0"].filter((key) => all.includes(key) && !own.has(key));
    expect(others.length).toBeGreaterThanOrEqual(8); // the witness: the sample is of the keys the lookup holds
    for (const key of others) {
      expect(ev(ed, `(editor/keymaps/keymap-ref (editor/keymaps/buffer-keymap "${LIST}") ${JSON.stringify(key)})`), key).toBe(`(${R}/rows-not-a-key)`);
    }
  });

  test("C-17 no key of the normal state fires in the list: i enters no insert state, d deletes nothing, v no visual state, and each says it is no key of the list", async () => {
    const { ed } = await listed();
    const before = linesOf(ed).join(NL);
    for (const key of ["i", "d", "v", "r", "u"]) {
      await ed.handleKey(key);
      expect([str(ed, "(editor-mode)"), linesOf(ed).join(NL), str(ed, "(buffer-current)")], key).toEqual(["normal", before, LIST]);
      expect(str(ed, "(editor-status)"), key).toBe("Not a key of this list: ? shows its keys");
    }
    await ed.handleKey("x");
    expect(linesOf(ed).join(NL)).not.toBe(before); // x is a key of the list (the mark): the witness that keys arrive
  });

  test("C-17 q closes the list and begins no macro (#944): the buffer of the list is gone and the buffer searched is shown", async () => {
    const { ed, source } = await listed();
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), ev(ed, "(buffer-list)"), str(ed, "(editor-mode)")]).toEqual([source, expect.not.arrayContaining([LIST]), "normal"]);
    expect(str(ed, "(editor-status)")).toBe("");
  });

  // ── C-18: q ────────────────────────────────────────────────────────────────────────────────────────────────

  test("C-18 q gives the buffer the user came from back BY ITS IDENTITY, with its cursor where it was; the status line is cleared", async () => {
    const { ed, source } = await listed();
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
    executeTlisp(ed, "(cursor-move 3 2)");
    executeTlisp(ed, '(occur "TARGET")');
    expect(str(ed, "(editor-status)")).toBe("3 matches"); // the witness: a message of the list stands
    await ed.handleKey("j");
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)"), str(ed, "(editor-status)"), ev(ed, "(buffer-list)")])
      .toEqual([source, 3, 2, "", expect.not.arrayContaining([LIST])]);
  });

  test("C-18 when the buffer the user came from is gone, q shows *scratch*", async () => {
    const { ed, source } = await listed();
    executeTlisp(ed, `(progn (buffer-kill ${JSON.stringify(source)}) t)`);
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
    await ed.handleKey("q");
    expect(str(ed, "(buffer-current)")).toBe("*scratch*");
  });

  test("C-18 a list opened from another buffer gives THAT buffer back: occur asked again with the list current lists the buffer it was run in", async () => {
    const { ed } = await listed();
    executeTlisp(ed, '(progn (buffer-create "t863-another") (buffer-switch "t863-another") (buffer-insert "TARGET here\\n") (cursor-move 0 3) t)');
    executeTlisp(ed, '(occur "TARGET")');
    expect(linesOf(ed)).toEqual(['1 matches for "TARGET" in t863-another:', rowOf("t863-another", 0, "TARGET here")]);
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-column)")]).toEqual(["t863-another", 3]);
  });

  // ── C-19 and C-20: g, and the marks ────────────────────────────────────────────────────────────────────────

  test("C-19 g runs the search again with the pattern of the list, in the buffer it was run in; the cursor stays on its row, a row still there keeps its mark and a row gone loses it", async () => {
    const { ed, source } = await listed();
    await ed.handleKey("x"); // the row of line 0
    await ed.handleKey("j");
    await ed.handleKey("x"); // the row of line 2: the cursor is on it
    expect(ev(ed, `(${R}/rows-marks "${LIST}")`)).toEqual([[source, 0], [source, 2]]);
    // the buffer searched changes: its line 2 no longer matches, and a line that matches is added at its end
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
    executeTlisp(ed, '(progn (buffer-replace-range 2 0 2 23 "beta now") t)');
    executeTlisp(ed, `(buffer-insert-at-position 4 11 "\\nTARGET new")`);
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
    executeTlisp(ed, "(cursor-move 2 0)"); // where the user left the cursor: a buffer shown again has it on its first line
    expect((recordOf(ed) as Record<string, unknown>)["line"]).toBe(2); // the witness: the cursor is on the row of line 2
    await ed.handleKey("g");
    expect(linesOf(ed)).toEqual([
      `3 matches for "TARGET" in ${source}:`,
      `* ${rowOf(source, 0, LINES[0]!).slice(2)}`,
      rowOf(source, 4, LINES[4]!),
      rowOf(source, 5, "TARGET new"),
    ]);
    expect([num(ed, "(cursor-line)"), ev(ed, `(${R}/rows-marks "${LIST}")`), str(ed, "(editor-status)")]).toEqual([2, [[source, 0]], "3 matches"]);
  });


  test("C-19 g keeps the buffer the list goes back to and its cursor: after g, q gives the buffer the user came from back, where its cursor was when occur ran", async () => {
    const { ed, source } = await listed();
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
    executeTlisp(ed, "(cursor-move 3 2)");
    executeTlisp(ed, '(occur "TARGET")');
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
    executeTlisp(ed, "(cursor-move 1 0)"); // the cursor of the buffer searched moves after the list was made
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
    executeTlisp(ed, "(cursor-move 2 0)");
    await ed.handleKey("g");
    expect(ev(ed, `(${R}/rows-marks "${LIST}")`)).toEqual([]); // the witness: the list was made again
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")]).toEqual([source, 3, 2]);
  });

  test("C-19 with no pattern kept, g says so and nothing is searched", async () => {
    const { ed } = await listed();
    await ed.handleKey("q");
    expect(ev(ed, "(buffer-list)")).not.toContain(LIST); // the witness: the list was closed, and its pattern dropped
    executeTlisp(ed, `(progn (buffer-create ${JSON.stringify(LIST)}) (buffer-switch ${JSON.stringify(LIST)}) t)`);
    const before = linesOf(ed).join(NL);
    executeTlisp(ed, `(${O}/occur-refresh)`);
    expect([linesOf(ed).join(NL), str(ed, "(editor-status)"), str(ed, "(buffer-current)")]).toEqual([before, "occur: no pattern to search again", LIST]);
  });

  test("C-19 g outside the list says so and searches nothing", async () => {
    const { ed, source } = await listed();
    executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
    executeTlisp(ed, `(${O}/occur-refresh)`);
    expect([str(ed, "(buffer-current)"), str(ed, "(editor-status)"), ev(ed, "(buffer-list)")]).toEqual([source, "Not in the occur list", expect.arrayContaining([LIST])]);
  });

  test("C-20 x marks the row under the cursor (a star in the first cell) and X unmarks it; the marks are the engine's", async () => {
    const { ed, source } = await listed();
    await ed.handleKey("x");
    expect([str(ed, "(buffer-line 1)"), ev(ed, `(${R}/rows-marks "${LIST}")`), num(ed, "(cursor-line)"), str(ed, "(editor-status)")])
      .toEqual([`* ${rowOf(source, 0, LINES[0]!).slice(2)}`, [[source, 0]], 1, "Marked: 1 row"]);
    await ed.handleKey("X");
    expect([str(ed, "(buffer-line 1)"), ev(ed, `(${R}/rows-marks "${LIST}")`)]).toEqual([rowOf(source, 0, LINES[0]!), []]);
  });

  // ── C-21: the help ─────────────────────────────────────────────────────────────────────────────────────────

  test("C-21 ? opens a page of the help with ONE line by key of the list; q on the page returns to the list, in its mode, on its row", async () => {
    const { ed } = await listed();
    await ed.handleKey("j");
    await ed.handleKey("?");
    expect([str(ed, "(buffer-current)"), str(ed, "(major-mode-get)")]).toEqual(["*Help*", "help"]);
    const page = linesOf(ed);
    expect(page[0]).toBe("The occur list: every key of the list");
    const rowsOfKeys = page.filter((line) => KEYS.some(([key]) => line.startsWith((key === " " ? "SPC" : key).padEnd(13))));
    expect(rowsOfKeys.length).toBe(KEYS.length);
    expect(page.at(-1)).toBe("Every other key answers that it is no key of this list.");
    expect([page[1], page.length]).toEqual(["", KEYS.length + 3]); // a blank line under the title
    await ed.handleKey("q");
    expect([str(ed, "(buffer-current)"), str(ed, "(major-mode-get)"), num(ed, "(cursor-line)")]).toEqual([LIST, "occur", 2]);
  });

  test("C-21 the text of a page of keys is ONE function of the engine: the page of the datatable calls it, and its page shows what it showed", async () => {
    const { ed } = await listed();
    expect(ev(ed, `(${R}/rows-help-text (list (list "j" "the row after")) (list "Every other key answers."))`)).toEqual(`${"j".padEnd(13)}the row after\nEvery other key answers.`);
    const page = bodyOf("markdown/datatable.tlisp", "markdown-datatable-help-text");
    expect(page).toContain(`${R}/rows-help-text`);
    expect(page).not.toContain("string-join"); // the text is made by the engine alone
  });

  // ── C-22: the count ────────────────────────────────────────────────────────────────────────────────────────

  test("C-22 a count typed before a key of the list is dropped: it leaks into no buffer the user goes to", async () => {
    const { ed, source } = await listed();
    await ed.handleKey("3");
    expect(num(ed, "(count-get)")).toBe(3); // the witness: the count is pending
    await ed.handleKey("Enter");
    expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(count-get)")]).toEqual([source, 0, 0]);
  });

  // ── the keys that move ─────────────────────────────────────────────────────────────────────────────────────

  test("j, k, n, N, G, End and Home move by row; l leaves the cursor on the first line of its row", async () => {
    const { ed } = await listed();
    const at = async (key: string): Promise<number> => { await ed.handleKey(key); return num(ed, "(cursor-line)"); };
    expect([await at("j"), await at("j"), await at("k"), await at("n"), await at("N"), await at("G"), await at("Home"), await at("End"), await at("k"), await at("k"), await at("k")])
      .toEqual([2, 3, 2, 3, 2, 3, 1, 3, 2, 1, 1]);
    executeTlisp(ed, "(cursor-move 2 7)");
    expect([await at("l"), str(ed, "(editor-mode)")]).toEqual([2, "normal"]);
  });
  // ── after round 2-1: what the grader and the coach found (each row was seen red on the head of the round) ──────

  describe("SPEC-863 piece 2, after round 2-1", () => {
    test("(F-1, C-22) a count typed before q is dropped: the list closes, and the buffer shown carries no count pending", async () => {
      const { ed, source } = await listed();
      await ed.handleKey("3");
      expect(num(ed, "(count-get)")).toBe(3); // the witness: the count is pending
      await ed.handleKey("q");
      expect([str(ed, "(buffer-current)"), ev(ed, "(buffer-list)"), num(ed, "(count-get)")]).toEqual([source, expect.not.arrayContaining([LIST]), 0]);
    });

    test("(MEMBER-1, C-22) a count typed before the door of occur is dropped when the list is made", async () => {
      fixture = await createEditorFixture({ initialContent: SOURCE });
      const ed = fixture.editor;
      await ed.handleKey("3");
      expect(num(ed, "(count-get)")).toBe(3); // the witness: the count is pending
      await door(ed);
      await answer(ed, "TARGET");
      expect([str(ed, "(buffer-current)"), num(ed, "(count-get)")]).toEqual([LIST, 0]);
    });

    test("(F-4, C-18) occur asked again while the list is the buffer current keeps the buffer the list goes back to and its cursor: after q the user stands where they were", async () => {
      const { ed, source } = await listed();
      executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
      executeTlisp(ed, "(cursor-move 3 2)");
      executeTlisp(ed, '(occur "TARGET")');
      // asked again from the list, as a config or tmax -e does: the cursor stands on the first row of the new list
      executeTlisp(ed, '(occur "beta")');
      expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)")]).toEqual([LIST, 1]);
      await ed.handleKey("q");
      expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")]).toEqual([source, 3, 2]);
    });

    test("(MEMBER-3, C-19) a buffer renamed while the list is open is still the buffer of the list: g finds it under its new name, keeps the mark, and Enter lands in it", async () => {
      const { ed, source } = await listed();
      await ed.handleKey("x");
      executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
      executeTlisp(ed, '(progn (buffer-rename "renamed.txt") t)');
      executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
      executeTlisp(ed, "(cursor-move 1 0)");
      expect(str(ed, "(buffer-current)")).toBe(LIST); // the witness: the user is back in the list
      await ed.handleKey("g");
      expect(linesOf(ed)).toEqual([
        '3 matches for "TARGET" in renamed.txt:',
        `* ${rowOf("renamed.txt", 0, LINES[0]!).slice(2)}`,
        rowOf("renamed.txt", 2, LINES[2]!),
        rowOf("renamed.txt", 4, LINES[4]!),
      ]);
      expect([str(ed, "(editor-status)"), str(ed, "(occur-source-get)")]).toEqual(["3 matches", "renamed.txt"]);
      await ed.handleKey("Enter");
      expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)")]).toEqual(["renamed.txt", 0, 6]);
    });
  });
  describe("SPEC-863 piece 2, after round 2-2 (at the bar)", () => {
    test("(the finding 1 of the bar) the buffer searched killed while the list is open: x and X answer, and Enter, Tab and the space bar say that the buffer of the row is gone and open nothing — no error of the interpreter, no file made of its name", async () => {
      const { ed, source } = await listed();
      executeTlisp(ed, `(progn (buffer-kill ${JSON.stringify(source)}) (switch-to-buffer ${JSON.stringify(LIST)}) t)`);
      expect(ev(ed, "(buffer-list)")).not.toContain(source); // the witness: the buffer searched is gone
      executeTlisp(ed, "(cursor-move 1 0)"); // on the first row (a buffer shown again has its cursor on its first line)
      const before = linesOf(ed).join(NL);
      await ed.handleKey("x");
      expect([str(ed, "(buffer-current)"), str(ed, "(editor-status)"), linesOf(ed).join(NL)]).toEqual([LIST, "Marked: 1 row", before]); // the mark is taken; the list is not drawn from records that name a buffer that is gone (no star)
      for (const key of ["Enter", "Tab", " "]) {
        await ed.handleKey(key);
        expect([str(ed, "(buffer-current)"), str(ed, "(editor-status)")], key).toEqual([LIST, "The buffer of this row is gone"]);
      }
      expect(ev(ed, "(buffer-list)")).not.toContain(source); // no file was made of the name of the buffer
      executeTlisp(ed, `(${O}/occur-refresh)`);
      expect(str(ed, "(editor-status)")).toBe("occur: the buffer of the list is gone"); // as g says
    });

    test("(the finding 3 of the bar) a buffer that is no file, renamed while the list is open: Enter BEFORE g opens the renamed buffer, on the line and the column of the match; its marks still answer", async () => {
      const { ed, source } = await listed();
      executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(source)})`);
      executeTlisp(ed, '(progn (buffer-rename "renamed.txt") t)');
      executeTlisp(ed, `(switch-to-buffer ${JSON.stringify(LIST)})`);
      executeTlisp(ed, "(cursor-move 3 0)");
      await ed.handleKey("Enter");
      expect([str(ed, "(buffer-current)"), num(ed, "(cursor-line)"), num(ed, "(cursor-column)"), ev(ed, "(buffer-list)")]).toEqual(["renamed.txt", 4, 5, expect.not.arrayContaining([source])]);
    });
  });
});
