import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";
import { MockFileSystem } from "../mocks/filesystem.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { stringWidth } from "../../src/frontend/render/width.ts";

/**
 * #839, piece 3, item 5 — a long value printed over several lines in the REPL, in an editor of the process: when a
 * value is broken (C-1), how a list is filled (C-2) and a hashmap written a pair by line (C-3), the atoms never
 * broken (C-4), the whole value and the page of a variable as it was (C-5), the switch (C-6), the command (C-7), the
 * value by the door of the evaluation (C-8), the buffer after a print (C-9), the undo and the clear (C-10), the other
 * doors (C-11) and the manuals (C-13). Every row has a HOME of its own: the history of the REPL is a file under it.
 * The keys in a real terminal are read by `repl-long-value-client-839.test.ts`.
 */

const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
/** The answer of a form, or its error: a row that asks for a refusal reads it. */
const answer = (editor: Editor, code: string): unknown => {
  const result = editor.getInterpreter().execute(code) as unknown as { _tag: string; right?: unknown; left?: { message?: string } };
  return result._tag === "Left" ? { ERROR: result.left?.message ?? String(result.left) } : plain(result.right);
};
const ev = (editor: Editor, code: string): unknown => plain(executeTlisp(editor, code));
const PROMPT = "TLISP> ";
const MARKER = "=> ";
const NL = String.fromCharCode(10);
const SET = "editor/commands/tlisp-repl/";
const VARIABLE = `${SET}tlisp-repl-pretty-print`;
const COMMAND = "tlisp-repl-pretty-print-toggle";
const ON = "The REPL prints a long value over several lines";
const OFF = "The REPL prints a long value on one line";
/** The cells of the text of the window in the editor of the tests (a window of 80, less its gutter). */
const WIDTH = 76;
const nums = (from: number, to: number): string => Array.from({ length: to - from + 1 }, (_, i) => from + i).join(" ");
const xs = (n: number): string => "x".repeat(n);
/** The first line of a value: the marker, the opening bracket and the first elements. */
const line0 = (open: string, ...elements: string[]): string => MARKER + open + elements.join(" ");
/** A line after the first of a broken value: three blanks (the marker's width), the indentation of the value, then its text. */
const line = (cells: number, text: string): string => " ".repeat(3 + cells) + text;
/** The cells a line takes on the screen, by the reader the renderer uses (a wide sign is two). */
const cells = (text: string): number => stringWidth(text);

describe("#839 piece 3, item 5 — a long value printed over several lines in the REPL", () => {
  const home = privateHomePerRow("rlv839-home-");
  let fixtures: EditorFixture[];
  beforeEach(() => { home.enter(); fixtures = []; });
  afterEach(async () => { for (const fixture of fixtures) await fixture.dispose(); home.leave(); });

  /** A new editor under the HOME of the row, the REPL opened by its command. */
  const session = async (): Promise<Editor> => {
    const fixture = await createEditorFixture({ initialContent: "", filesystem: new MockFileSystem() });
    fixtures.push(fixture);
    const editor = fixture.editor;
    executeTlisp(editor, "(require-module editor/commands/tlisp-repl)");
    executeTlisp(editor, "(require-module editor/completion/at-point)");
    executeTlisp(editor, "(completion-at-point-trigger-set nil)"); // the popup is not what these rows measure
    executeTlisp(editor, "(tlisp-repl)");
    return editor;
  };
  const key = (editor: Editor, name: string): Promise<void> => editor.handleKey(name);
  const type = async (editor: Editor, text: string): Promise<void> => { for (const ch of text) await key(editor, ch); };
  const lineCount = (editor: Editor): number => Number(ev(editor, "(buffer-line-count)"));
  const lastLine = (editor: Editor): string => String(ev(editor, `(buffer-line ${lineCount(editor) - 1})`));
  const lines = (editor: Editor): string[] => String(ev(editor, "(buffer-text)")).split(NL);
  const mode = (editor: Editor): string => String(editor.getState().mode);
  const status = (editor: Editor): string => String(editor.getState().statusMessage ?? "");
  const cursor = (editor: Editor): unknown[] => ev(editor, "(list (cursor-line) (cursor-column))") as unknown[];
  /** INPUT typed at an empty prompt and evaluated by Enter; the lines it added: its own, the lines of its value, and the new prompt. */
  const evaluate = async (editor: Editor, input: string): Promise<string[]> => {
    expect(lastLine(editor)).toBe(PROMPT); // the row proves its own setup: the prompt is empty
    const before = lineCount(editor);
    await type(editor, input);
    await key(editor, "Enter");
    expect(lastLine(editor)).toBe(PROMPT); // and the evaluation is over
    return lines(editor).slice(before - 1);
  };
  /** The value lines of a printed input (neither its own line nor the prompt after). */
  const valueLines = (printed: string[]): string[] => printed.slice(1, -1);
  /** What the door writes for FORM as the one line of its value, with two arguments. */
  const oneLine = (editor: Editor, form: string): string => MARKER + String(ev(editor, `(hashmap-get (editor-eval-tlisp ${JSON.stringify(form)}) "value")`));
  const toggle = (editor: Editor): void => { executeTlisp(editor, `(${COMMAND})`); };
  /** The rule of a filled list: every line ends before or at the edge, and the first element of each line after the first would not have fit on the line before (the first line begins at the marker). */
  const filled = (value: string[]): void => {
    const leading = [0, ...value.slice(1).map((one) => one.length - one.trimStart().length)]; // the first line carries its marker
    for (const [i, one] of value.entries()) {
      expect(leading[i]! + cells(one.trimStart())).toBeLessThanOrEqual(WIDTH);
      if (i > 0) expect(leading[i - 1]! + cells(value[i - 1]!.trimStart()) + 1 + cells(one.trimStart().split(" ")[0]!)).toBeGreaterThan(WIDTH);
    }
  };

  // ── C-1: when ────────────────────────────────────────────────────────────────────────────────────────────

  test("C-1 the editor of the tests shows a window of 80 cells, 76 of text: the row proves the width every other row counts with", async () => {
    const editor = await session();
    expect([ev(editor, "(window-width (window-current))"), ev(editor, "(window-text-width)")]).toEqual([80, WIDTH]);
  }, 60_000);

  test("C-1 a value whose line fits is on one line, character for character: for a list, a hashmap, a string with a quote, a number, nil, t, a function, an empty list, an empty hashmap and a symbol, the line is the marker and the string the door writes with two arguments", async () => {
    const editor = await session();
    for (const form of ["(list 1 2 3)", '(hashmap "a" 1 "b" (list 2 3))', '(concat "a" (hex-decode "22") "b")', "42", "nil", "t", "car", "(list)", "(hashmap)", "(quote zz-symbol)"]) {
      const printed = await evaluate(editor, form);
      expect({ form, printed }).toEqual({ form, printed: [PROMPT + form, oneLine(editor, form), PROMPT] });
    }
  }, 60_000);

  test("C-1 the line of exactly the width of the text is on one line; one cell more is broken", async () => {
    const editor = await session();
    const at = await evaluate(editor, `(list "${xs(69)}")`);
    expect(oneLine(editor, `(list "${xs(69)}")`)).toHaveLength(WIDTH); // the row proves its own setup: the line is exactly the width
    const past = await evaluate(editor, `(list "${xs(70)}")`);
    expect(oneLine(editor, `(list "${xs(70)}")`)).toHaveLength(WIDTH + 1); // and this one one cell past it
    expect([valueLines(at), valueLines(past)]).toEqual([[line0("(", `"${xs(69)}")`)], [line0("(", `"${xs(70)}"`), line(0, ")")]]);
  }, 60_000);

  test("C-1 an error is written as before, on its line, whatever its length; the marker of an error is not that of a value", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(zz-${"n".repeat(100)})`);
    expect(valueLines(printed)).toEqual([`Error: Undefined symbol: zz-${"n".repeat(100)}`]);
  }, 60_000);

  // ── C-2: a list is filled ──────────────────────────────────────────────────────────────────────────────

  test("C-2 a list that does not fit keeps its opening bracket and its first elements on the line of the marker; the elements after are written on lines begun under the first element of the list, four cells in, as many on a line as the line holds", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(list ${nums(1000, 1019)})`);
    expect(valueLines(printed)).toEqual([
      line0("(", nums(1000, 1013)),
      line(1, `${nums(1014, 1019)})`),
    ]);
    filled(valueLines(printed));
  }, 60_000);

  test("C-2 fourteen numbers of four digits fill the line; the fifteenth begins the line after", async () => {
    const editor = await session();
    const fourteen = valueLines(await evaluate(editor, `(list ${nums(1000, 1013)})`));
    const fifteen = valueLines(await evaluate(editor, `(list ${nums(1000, 1014)})`));
    expect([fourteen, fifteen]).toEqual([
      [line0("(", `${nums(1000, 1013)})`)],
      [line0("(", nums(1000, 1013)), line(1, "1014)")],
    ]);
  }, 60_000);

  test("C-2 a list inside that fits on the line it is begun on stays on that line", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(list ${nums(1000, 1019)} (list 1 2 3))`);
    expect(valueLines(printed)).toEqual([
      line0("(", nums(1000, 1013)),
      line(1, `${nums(1014, 1019)} (1 2 3))`),
    ]);
  }, 60_000);

  test("C-2 a list inside that does not fit begins a line of its own, also after a line that has room, and its own lines are begun under its first element", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(list (list 1 2 3) (list ${nums(1000, 1019)}))`);
    expect(valueLines(printed)).toEqual([
      line0("(", "(1 2 3)"),
      line(1, `(${nums(1000, 1013)}`),
      line(2, `${nums(1014, 1019)}))`),
    ]);
  }, 60_000);

  test("C-2 a list of a hundred numbers is written over six lines, each filled to the edge; the closing bracket ends the last line", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(list ${nums(100, 199)})`);
    expect(valueLines(printed)).toEqual([
      line0("(", nums(100, 117)),
      line(1, nums(118, 135)),
      line(1, nums(136, 153)),
      line(1, nums(154, 171)),
      line(1, nums(172, 189)),
      line(1, `${nums(190, 199)})`),
    ]);
    filled(valueLines(printed));
  }, 60_000);

  test("C-2 the closing bracket is on a line of its own, under the opening bracket, when the last line is full", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(list ${nums(1000, 1011)} "1234567890")`);
    expect(valueLines(printed)).toEqual([line0("(", `${nums(1000, 1011)} "1234567890"`), line(0, ")")]);
    expect(cells(valueLines(printed)[0]!.slice(MARKER.length))).toBe(WIDTH - MARKER.length); // the row proves its own setup: the first line ends exactly at the edge
  }, 60_000);

  test("C-2 a sign that is two cells wide and an emoji are counted as the screen counts them", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(list "café" "😀" ${nums(1000, 1019)})`);
    expect(valueLines(printed).map((one) => cells(one))).toEqual([75, 44]); // the emoji is two cells: the next number does not fit
    expect(valueLines(printed)).toEqual([line0("(", `"café" "😀" ${nums(1000, 1011)}`), line(1, `${nums(1012, 1019)})`)]);
  }, 60_000);

  test("C-2 a string inside a broken list is written as the page of a variable writes it, with its escapes, where the line of a value that fits keeps the string of the door", async () => {
    const editor = await session();
    const withQuote = '(concat "a" (hex-decode "22") "b" (hex-decode "0a") "c")';
    const printed = await evaluate(editor, `(list ${withQuote} ${nums(1000, 1019)})`);
    expect(valueLines(printed)).toEqual([line0("(", `"a\\"b\\nc" ${nums(1000, 1011)}`), line(1, `${nums(1012, 1019)})`)]);
    const fits = await evaluate(editor, `(list ${withQuote} 1)`);
    expect(valueLines(fits)).toEqual(oneLine(editor, `(list ${withQuote} 1)`).split(NL)); // the newline of the string makes the second line, as before the piece
    expect(oneLine(editor, `(list ${withQuote} 1)`)).toContain('"a"b'); // the door writes a quote of the string as it is, and a newline as a newline
  }, 60_000);

  // ── C-3: a hashmap, a pair by line ────────────────────────────────────────────────────────────────────

  test("C-3 a hashmap that does not fit keeps its opening bracket and its first pair on the line of the marker; every pair after is on a line of its own, under the first key", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(hashmap ${Array.from({ length: 9 }, (_, i) => `"key-${i}" ${i}`).join(" ")})`);
    expect(valueLines(printed)).toEqual([
      line0("{", '"key-0" 0'),
      line(1, '"key-1" 1'),
      line(1, '"key-2" 2'),
      line(1, '"key-3" 3'),
      line(1, '"key-4" 4'),
      line(1, '"key-5" 5'),
      line(1, '"key-6" 6'),
      line(1, '"key-7" 7'),
      line(1, '"key-8" 8}'),
    ]);
  }, 60_000);

  test("C-3 a pair is not split to fill a line: a line of a hashmap holds one pair, where two would fit", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(hashmap ${Array.from({ length: 9 }, (_, i) => `"key-${i}" ${i}`).join(" ")})`);
    for (const one of valueLines(printed)) expect(one.split('"key-').length - 1).toBe(1);
  }, 60_000);

  test("C-3 a value broken inside a pair is begun after its key and has its lines after under its first element, one cell right of its first character", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(hashmap "name" "zz" "items" (list ${nums(1000, 1019)}))`);
    expect(valueLines(printed)).toEqual([
      line0("{", '"name" "zz"'),
      line(1, `"items" (${nums(1000, 1011)}`),
      line(1 + '"items" '.length + 1, `${nums(1012, 1019)})}`),
    ]);
    expect(valueLines(printed)[2]!.indexOf("1012")).toBe(MARKER.length + 1 + '"items" '.length + 1); // under the 1000 of the line before
  }, 60_000);

  test("C-3 a hashmap that fits stays on one line, and an empty one is never broken", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(hashmap ${Array.from({ length: 9 }, (_, i) => `"k${i}" ${i}`).join(" ")})`);
    expect(valueLines(printed)).toEqual([oneLine(editor, `(hashmap ${Array.from({ length: 9 }, (_, i) => `"k${i}" ${i}`).join(" ")})`)]);
    expect(valueLines(await evaluate(editor, "(hashmap)"))).toEqual(["=> {}"]);
    expect(valueLines(await evaluate(editor, "(list (list) (list))"))).toEqual(["=> (() ())"]);
  }, 60_000);

  test("C-3 a hashmap inside a broken list is a unit of the fill: it stays on its line when it fits and is written a pair by line when it does not", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(list (hashmap "a" 1 "b" 2) (hashmap "c" (list ${nums(1000, 1019)})) (hashmap "d" 4))`);
    expect(valueLines(printed)).toEqual([
      line0("(", '{"a" 1 "b" 2}'),
      line(1, `{"c" (${nums(1000, 1012)}`),
      line(1 + '{"c" '.length + 1, `${nums(1013, 1019)})}`),
      line(1, '{"d" 4})'),
    ]);
  }, 60_000);

  // ── C-4: the atoms ──────────────────────────────────────────────────────────────────────────────────────

  test("C-4 a string and a symbol wider than the window are each on ONE line, as the door writes them: nothing of an atom is broken; a number is never wider than the window (a long number is written in its short form)", async () => {
    const editor = await session();
    expect([oneLine(editor, "(* 99999999999999 99999999999999)"), cells(oneLine(editor, "(* 99999999999999 99999999999999)"))]).toEqual(["=> 9.9999999999998e+27", MARKER.length + "9.9999999999998e+27".length]);
    for (const form of [`(concat "${xs(100)}")`, `(quote ${"y".repeat(90)})`]) {
      const printed = await evaluate(editor, form);
      expect({ form: form.slice(0, 20), value: valueLines(printed) }).toEqual({ form: form.slice(0, 20), value: [oneLine(editor, form)] });
      expect(cells(valueLines(printed)[0]!)).toBeGreaterThan(WIDTH); // the row proves its own setup: the atom is wider than the window
    }
  }, 60_000);

  test("C-4 a string wider than the window that holds a quote is written as the door writes it, the quote as it is: the formatter of the page, which escapes it, is not asked of an atom", async () => {
    const editor = await session();
    const form = `(concat "${xs(80)}" (hex-decode "22") "${xs(10)}")`;
    const printed = await evaluate(editor, form);
    expect(cells(oneLine(editor, form))).toBeGreaterThan(WIDTH); // the row proves its own setup: the atom is wider than the window
    expect([valueLines(printed), oneLine(editor, form).includes(`"${xs(80)}"${xs(10)}"`)]).toEqual([[oneLine(editor, form)], true]);
  }, 60_000);

  test("C-4 an atom wider than the window inside a broken list stands alone on its line, and the element after it begins a new line", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(list (concat "${xs(100)}") (list 1 2 3))`);
    expect(valueLines(printed)).toEqual([line0("(", `"${xs(100)}"`), line(1, "(1 2 3))")]);
    const withFunction = await evaluate(editor, `(list car (list ${nums(1000, 1019)}))`);
    expect(valueLines(withFunction)).toEqual([line0("(", "#<function car>"), line(1, `(${nums(1000, 1013)}`), line(2, `${nums(1014, 1019)}))`)]);
  }, 60_000);

  // ── C-5: the whole value, and the page as it was ───────────────────────────────────────────────────────

  test("C-5 a list of a hundred elements is written whole: the hundred are on the lines of the value and no part says how many are left out", async () => {
    const editor = await session();
    const value = valueLines(await evaluate(editor, `(list ${nums(100, 199)})`));
    expect(value.length).toBeGreaterThan(1); // the row proves its own setup: the value is broken
    const written = value.join(" ").split(/[\s()]+/).filter((one) => /^\d+$/.test(one)).map(Number);
    expect([written, value.join(NL).includes("more")]).toEqual([Array.from({ length: 100 }, (_, i) => 100 + i), false]);
  }, 60_000);

  test("C-5 a hashmap of sixty pairs is written whole: sixty pairs and no part that says how many are left out", async () => {
    const editor = await session();
    const printed = await evaluate(editor, `(hashmap ${Array.from({ length: 60 }, (_, i) => `"key-${i}" ${i}`).join(" ")})`);
    const value = valueLines(printed);
    expect([value.length, value.at(-1), value.join(NL).includes("more")]).toEqual([60, line(1, '"key-59" 59}'), false]);
  }, 60_000);

  test("C-5 the limit of twenty levels stays where a value is broken: a list nested twenty-five deep whose innermost list is too wide is written ... at the twenty-first level", async () => {
    const editor = await session();
    const deep = (inner: string): string => `${"(list 1 ".repeat(24)}${inner}${")".repeat(24)}`;
    const printed = await evaluate(editor, deep(`(list ${nums(1000, 1029)})`));
    expect(valueLines(printed).length).toBeGreaterThan(1); // the row proves its own setup: the value is broken
    expect(valueLines(printed).join(NL)).toContain("...");
  }, 60_000);

  test("C-5 the page of a variable keeps its rules: format-value with two arguments writes one element by line and at most fifty, then says how many are left out; with a nil fourth argument the lines are not filled", async () => {
    const editor = await session();
    const sixty = `(list ${nums(100, 159)})`;
    const page = String(ev(editor, `(format-value ${sixty} 73)`)).split(NL);
    expect([page.length, page[0], page[49], page.slice(50)]).toEqual([51, "(100", " 149", [" ... 10 more)"]]);
    const notFilled = String(ev(editor, `(format-value ${sixty} 73 nil nil)`)).split(NL);
    expect(notFilled).toEqual(page);
    const wholeNotFilled = String(ev(editor, `(format-value ${sixty} 73 t nil)`)).split(NL);
    expect([wholeNotFilled.length, wholeNotFilled[0], wholeNotFilled.at(-1)]).toEqual([60, "(100", " 159)"]);
  }, 60_000);

  test("C-5 format-value takes four arguments at most: a call with five is an error, and one with four is a call", async () => {
    const editor = await session();
    expect(answer(editor, "(format-value (list 1) 10 t t t)")).toEqual({ ERROR: "format-value takes a value, optionally a width in cells, and optionally two switches: the whole value, and lines filled" });
    expect(String(answer(editor, "(format-value (list 1 2 3 4 5 6 7 8 9 10 11 12) 12 t t)")).split(NL)).toEqual(["(1 2 3 4 5 6", " 7 8 9 10 11", " 12)"]);
  }, 60_000);

  // ── C-6: the switch ─────────────────────────────────────────────────────────────────────────────────────

  test("C-6 tlisp-repl-pretty-print is a variable of the module of the REPL, exported: a fresh editor answers t for it by its qualified name, and it has a docstring", async () => {
    const editor = await session();
    expect([ev(editor, VARIABLE), ev(editor, '(hashmap-get (describe-variable-data "tlisp-repl-pretty-print") "docstring")')]).toEqual([
      true,
      "Whether the REPL writes a value too wide for the window over several lines: nil keeps every value on one line, however long.",
    ]);
  }, 60_000);

  test("C-6 nil: a value too wide for the window is on ONE line, as before the piece: a list of a hundred elements, a hashmap of sixty pairs, and one whose line is one cell past the width", async () => {
    const editor = await session();
    toggle(editor);
    expect(ev(editor, VARIABLE)).toBe(false); // the row proves its own setup: the switch is off
    for (const form of [`(list ${nums(100, 199)})`, `(hashmap ${Array.from({ length: 60 }, (_, i) => `"key-${i}" ${i}`).join(" ")})`, `(list "${xs(70)}")`]) {
      expect(valueLines(await evaluate(editor, form))).toEqual([oneLine(editor, form)]);
    }
  }, 60_000);

  test("C-6 t again: the values that do not fit are broken", async () => {
    const editor = await session();
    toggle(editor); toggle(editor);
    expect(ev(editor, VARIABLE)).toBe(true); // the row proves its own setup: the switch is on again
    expect(valueLines(await evaluate(editor, `(list ${nums(1000, 1019)})`)).length).toBe(2);
  }, 60_000);

  test("C-6 an init file cannot set the variable by its qualified name: setq on it is an error, as on the settings of the history", async () => {
    const editor = await session();
    expect(answer(editor, `(setq ${VARIABLE} nil)`)).toEqual({ ERROR: `set!: variable '${VARIABLE}' is not defined` });
    expect(ev(editor, VARIABLE)).toBe(true); // and the value is as it was
  }, 60_000);

  test("C-6 an init file turns the switch by the command: an editor whose init file calls tlisp-repl-pretty-print-toggle has the switch off, and prints a long value on one line", async () => {
    const filesystem = new MockFileSystem();
    await filesystem.writeFile("/init.tlisp", "(editor/commands/tlisp-repl/tlisp-repl-pretty-print-toggle)\n");
    const fixture = await createEditorFixture({ initialContent: "", filesystem, initFilePath: "/init.tlisp" });
    fixtures.push(fixture);
    const editor = fixture.editor;
    executeTlisp(editor, "(tlisp-repl)");
    expect(ev(editor, VARIABLE)).toBe(false); // the row proves its setup: the init file turned the switch
    const form = `(list ${nums(1000, 1019)})`;
    expect(valueLines(await evaluate(editor, form))).toEqual([oneLine(editor, form)]);
  }, 60_000);

  // ── C-7: the command ─────────────────────────────────────────────────────────────────────────────────────

  test("C-7 the command is a command of the module of the REPL: it is among the commands M-x lists, and so among the callables", async () => {
    const editor = await session();
    const names = (commands: boolean): string[] => ev(editor, `(mapcar (lambda (d) (hashmap-get d "name")) (callable-command-details ${commands ? "t" : "nil"}))`) as string[];
    expect([names(true).includes(COMMAND), names(false).includes(COMMAND)]).toEqual([true, true]);
  }, 60_000);

  test("C-7 in the REPL the command turns the switch and says on the status line which is on now; the buffer, the cursor and the mode are as they were", async () => {
    const editor = await session();
    await evaluate(editor, "(+ 1 2)");
    const before = [lines(editor).join(NL), cursor(editor), mode(editor)];
    toggle(editor);
    expect([ev(editor, VARIABLE), status(editor)]).toEqual([false, OFF]);
    expect([lines(editor).join(NL), cursor(editor), mode(editor)]).toEqual(before);
    toggle(editor);
    expect([ev(editor, VARIABLE), status(editor)]).toEqual([true, ON]);
    expect([lines(editor).join(NL), cursor(editor), mode(editor)]).toEqual(before);
  }, 60_000);

  test("C-7 from a buffer that is not the REPL the command turns the switch too: that buffer keeps its text, its cursor and its mode, in each state", async () => {
    const editor = await session();
    executeTlisp(editor, '(progn (buffer-create "zz-other.txt") (buffer-switch "zz-other.txt") (buffer-insert-at-position 0 0 "a line\\nanother") (cursor-move 1 3))');
    for (const state of ["insert", "normal"]) {
      executeTlisp(editor, `(editor-set-mode "${state}")`);
      const before = [lines(editor).join(NL), cursor(editor), mode(editor)];
      expect(before[2]).toBe(state); // the row proves its own setup
      toggle(editor);
      expect([String(ev(editor, "(buffer-current)")), lines(editor).join(NL), cursor(editor), mode(editor), status(editor)]).toEqual(["zz-other.txt", ...before, OFF]);
      toggle(editor);
      expect([status(editor), ev(editor, VARIABLE)]).toEqual([ON, true]);
    }
  }, 60_000);

  // ── C-8: the value, by the door ────────────────────────────────────────────────────────────────────────

  const doorKeys = (editor: Editor, form: string): unknown => ev(editor, `(hashmap-keys (editor-eval-tlisp ${form}))`);

  test("C-8 the door with one or two arguments answers exactly as before: the keys are ok, value and error, and a value is compared whole with the row of SPEC-435", async () => {
    const editor = await session();
    expect(ev(editor, '(editor-eval-tlisp "(+ 1 2)")')).toEqual({ ok: true, value: "3", error: null });
    expect([doorKeys(editor, '"(+ 1 2)"'), doorKeys(editor, '"(+ 1 2)" "p.tlisp"')]).toEqual([["ok", "value", "error"], ["ok", "value", "error"]]);
  }, 60_000);

  test("C-8 with a third argument that is not nil and a form that gives a value, the hashmap has also object: the value as the interpreter holds it, a list, a hashmap, a string, a symbol, a number, nil or a function; its other keys are as before", async () => {
    const editor = await session();
    expect(ev(editor, '(hashmap-get (editor-eval-tlisp "(list 1 2)" nil t) "object")')).toEqual([1, 2]);
    expect(ev(editor, '(hashmap-get (editor-eval-tlisp "(hashmap \\"a\\" 1)" nil t) "object")')).toEqual({ a: 1 });
    expect([
      ev(editor, '(list (stringp (hashmap-get (editor-eval-tlisp "\\"abc\\"" nil t) "object")) (hashmap-get (editor-eval-tlisp "\\"abc\\"" nil t) "object"))'),
      ev(editor, '(list (symbolp (hashmap-get (editor-eval-tlisp "(quote zz-s)" nil t) "object")) (hashmap-get (editor-eval-tlisp "(quote zz-s)" nil t) "object"))'),
      ev(editor, '(list (numberp (hashmap-get (editor-eval-tlisp "(+ 1 2)" nil t) "object")) (hashmap-get (editor-eval-tlisp "(+ 1 2)" nil t) "object"))'),
      ev(editor, '(list (null (hashmap-get (editor-eval-tlisp "nil" nil t) "object")) (hashmap-get (editor-eval-tlisp "(+ 1 2)" "f.tlisp" t) "error"))'),
      ev(editor, '(functionp (hashmap-get (editor-eval-tlisp "car" nil t) "object"))'),
      doorKeys(editor, '"(+ 1 2)" nil t'),
    ]).toEqual([[true, "abc"], [true, "zz-s"], [true, 3], [true, null], true, ["ok", "value", "error", "object"]]);
  }, 60_000);

  test("C-8 with a form that fails the hashmap is as before: the keys are ok, value, error and diagnostic, and no object", async () => {
    const editor = await session();
    const failed = ev(editor, '(editor-eval-tlisp "(zz-undefined)" nil t)') as { ok: boolean; value: unknown; error: string };
    expect([failed.ok, failed.value, failed.error, doorKeys(editor, '"(zz-undefined)" nil t')]).toEqual([false, null, "Undefined symbol: zz-undefined", ["ok", "value", "error", "diagnostic"]]);
  }, 60_000);

  test("C-8 a third argument that is nil adds nothing: the keys are those of two arguments", async () => {
    const editor = await session();
    expect(doorKeys(editor, '"(+ 1 2)" nil nil')).toEqual(["ok", "value", "error"]);
  }, 60_000);

  test("C-8 the door takes three arguments at most, and its message names the switch", async () => {
    const editor = await session();
    expect(answer(editor, '(editor-eval-tlisp "(+ 1 2)" "p.tlisp" t "x")')).toEqual({ ERROR: "editor-eval-tlisp requires a form, an optional filename and an optional switch for the value" });
  }, 60_000);

  // ── C-9: the buffer after a print ──────────────────────────────────────────────────────────────────────

  test("C-9 the lines of a broken value are lines of the transcript: fixed; the form is one range in the language; the marker alone has the face; the cursor is at the end of the new prompt, in the insert state; the buffer is not modified", async () => {
    const editor = await session();
    await evaluate(editor, "(+ 1 2)");
    const printed = await evaluate(editor, `(list ${nums(1000, 1014)})`);
    expect(printed.slice(1, -1).length).toBe(2); // the row proves its own setup: the value is on two lines
    expect([
      ev(editor, "(buffer-fixed-lines)"),
      ev(editor, "(buffer-languages)"),
      ev(editor, "(buffer-faces)"),
      cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)"),
    ]).toEqual([
      5,
      [[0, 0, "lisp"], [2, 2, "lisp"]],
      [[0, 0, 0, 7, "help-link"], [1, 0, 1, 3, "help-link"], [2, 0, 2, 7, "help-link"], [3, 0, 3, 3, "help-link"], [5, 0, 5, 7, "help-link"]],
      [5, 7], "insert", false,
    ]);
  }, 60_000);

  test("C-9 an input evaluated after a broken value prints under the lines as before, and the history holds the long input once, on one row", async () => {
    const editor = await session();
    const long = `(list ${nums(1000, 1019)})`;
    await evaluate(editor, long);
    await evaluate(editor, "(+ 1 2)");
    expect(lines(editor).slice(-4)).toEqual([line(1, `${nums(1014, 1019)})`), PROMPT + "(+ 1 2)", "=> 3", PROMPT]);
    await key(editor, "M-r");
    const open = ev(editor, "(minibuffer-state-get)") as { matches: { value: string }[] } | null;
    if (!open) throw new Error("no prompt of the search is open");
    expect(open.matches.map((one) => one.value)).toEqual(["(+ 1 2)", long]);
    await key(editor, "Escape");
  }, 60_000);

  // ── C-10: the undo and the clear ───────────────────────────────────────────────────────────────────────

  test("C-10 after a broken value u says Already at oldest change, as after any print; C-l removes the lines with the transcript; in the insert state Escape then u puts them back", async () => {
    const editor = await session();
    expect(valueLines(await evaluate(editor, `(list ${nums(1000, 1019)})`)).length).toBe(2); // the row proves its own setup: the value is on two lines
    const before = lines(editor).join(NL);
    await key(editor, "Escape");
    await key(editor, "u");
    expect([status(editor), lines(editor).join(NL)]).toEqual(["Already at oldest change", before]);
    await key(editor, "i");
    await key(editor, "C-l");
    expect([lines(editor).join(NL), cursor(editor)]).toEqual([PROMPT, [0, 7]]);
    await key(editor, "Escape");
    await key(editor, "u");
    expect([status(editor), lines(editor).join(NL)]).toEqual(["Undid: insert", before]);
  }, 60_000);

  // ── C-11: the other doors ──────────────────────────────────────────────────────────────────────────────

  test("C-11 M-: echoes a long value on ONE line of the status line, as before: the marker and the string the door writes", async () => {
    const editor = await session();
    const form = `(list ${nums(100, 199)})`;
    executeTlisp(editor, `(eval-expression-accept ${JSON.stringify(form)})`);
    expect(status(editor)).toBe(oneLine(editor, form));
    expect(status(editor).includes(NL)).toBe(false);
  }, 60_000);

  test("C-11 SPC e e in a buffer of T-Lisp echoes a long value on ONE line of the status line, as before: the marker and the string the door writes", async () => {
    const editor = await session();
    const form = `(list ${nums(100, 199)})`;
    executeTlisp(editor, `(progn (buffer-create "zz.tlisp") (buffer-switch "zz.tlisp") (buffer-insert-at-position 0 0 ${JSON.stringify(form + NL)}) (major-mode-set "lisp") (cursor-move 0 ${form.length}) (editor-set-mode "normal"))`);
    for (const k of ["SPC", "e", "e"]) await key(editor, k);
    expect([status(editor), status(editor).includes(NL), cells(status(editor)) > WIDTH]).toEqual([oneLine(editor, form), false, true]); // the value is wider than the window and is on one line
  }, 60_000);

  test("C-11 SPC l l in a buffer of T-Lisp prints the form of the file in the REPL as the prompt prints it: broken when it does not fit; the buffer of the file keeps its text and its cursor", async () => {
    const editor = await session();
    const form = `(list ${nums(1000, 1019)})`;
    executeTlisp(editor, `(progn (buffer-create "zz.tlisp") (buffer-switch "zz.tlisp") (buffer-insert-at-position 0 0 ${JSON.stringify(form + NL)}) (major-mode-set "lisp") (cursor-move 0 0) (editor-set-mode "normal"))`);
    for (const k of ["SPC", "l", "l"]) await key(editor, k);
    expect([String(ev(editor, "(buffer-current)")), lines(editor).join(NL), cursor(editor)]).toEqual(["zz.tlisp", form + NL, [0, 0]]);
    const repl = ev(editor, '(let ((was (buffer-current))) (prog1 (progn (buffer-switch "*tlisp-repl*") (buffer-text)) (buffer-switch was)))');
    expect(String(repl).split(NL)).toEqual([PROMPT + form, line0("(", nums(1000, 1013)), line(1, `${nums(1014, 1019)})`), PROMPT]);
  }, 60_000);

  test("C-11 SPC l l with the switch off prints one line", async () => {
    const editor = await session();
    toggle(editor);
    const form = `(list ${nums(1000, 1019)})`;
    executeTlisp(editor, `(progn (buffer-create "zz.tlisp") (buffer-switch "zz.tlisp") (buffer-insert-at-position 0 0 ${JSON.stringify(form + NL)}) (major-mode-set "lisp") (cursor-move 0 0) (editor-set-mode "normal"))`);
    for (const k of ["SPC", "l", "l"]) await key(editor, k);
    expect(String(ev(editor, '(let ((was (buffer-current))) (prog1 (progn (buffer-switch "*tlisp-repl*") (buffer-text)) (buffer-switch was)))')).split(NL)).toEqual([PROMPT + form, oneLine(editor, form), PROMPT]);
  }, 60_000);

  // ── C-13: the manuals ───────────────────────────────────────────────────────────────────────────────────

  test("C-13 the manual of the editor says in the section of the REPL when a value is written over several lines, the name of the formatter and its two switches, the variable and the command; the built manual holds them", async () => {
    const editor = await session();
    const root = join(import.meta.dir, "..", "..");
    const manual = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf8");
    const start = manual.indexOf("@node The Buffer of the REPL");
    expect(start).toBeGreaterThanOrEqual(0); // the row proves its own setup: the section is there
    const section = manual.slice(start, manual.indexOf("@node ", start + 1));
    // each name as the manual marks it: the switch ALONE (the name of the command holds the name of the switch: a search for the one
    // alone would be answered by the other), the command named as the command that turns it, the formatter named
    expect([
      section.includes("The switch is the variable @code{tlisp-repl-pretty-print}"),
      section.includes("@kbd{M-x} @code{tlisp-repl-pretty-print-toggle} turns it off"),
      section.includes("@code{format-value}"),
    ]).toEqual([true, true, true]);
    const info = join(root, "docs/tmax/tmax.info");
    expect(existsSync(info)).toBe(true);
    const built = readFileSync(info, "utf8");
    expect([
      built.includes("variable ‘tlisp-repl-pretty-print’"),
      built.includes("‘tlisp-repl-pretty-print-toggle’ turns it off"),
      built.includes("format-value"),
    ]).toEqual([true, true, true]);
  }, 60_000);

  test("C-13 the reference of the language names the third argument on the line of the signature of editor-eval-tlisp and says the key it adds; its built file holds the signature", async () => {
    const root = join(import.meta.dir, "..", "..");
    const reference = readFileSync(join(root, "docs/tmax/tlisp.texinfo"), "utf8");
    const start = reference.indexOf("@deffn Function editor-eval-tlisp");
    expect(start).toBeGreaterThanOrEqual(0); // the row proves its own setup: the entry is there
    const entry = reference.slice(start, reference.indexOf("@end deffn", start));
    expect([
      reference.slice(start, reference.indexOf("\n", start)),
      entry.includes("@code{object}"),
      entry.includes("@var{with-value}"),
    ]).toEqual(["@deffn Function editor-eval-tlisp form &optional filename with-value", true, true]);
    const built = readFileSync(join(root, "docs/tmax/tlisp.info"), "utf8");
    expect(built).toContain("-- Function: editor-eval-tlisp form &optional filename with-value");
    expect(built).toContain("(editor-eval-tlisp \"(+ 1 2)\" \"p5.tlisp\" t)");
  }, 60_000);
});
