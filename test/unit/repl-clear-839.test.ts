import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";
import { MockFileSystem } from "../mocks/filesystem.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #839, piece 3, item 4 — a command that clears the REPL, in an editor of the process: what the command removes
 * and what stays (C-1, C-2), the colour and what follows the clear (C-3), the history not touched (C-4), the
 * cursor on a line that goes (C-5), a transcript already empty (C-6), what `u` does after a clear (C-7), the
 * command and its key (C-8), the command run from another buffer (C-9) and the manual (C-11). Every row has a
 * HOME of its own: the history of the REPL is a file under it. The history is private to the module of the REPL:
 * no row reads it through the registry of the modules; a row reads the prompt after a key, the list of the
 * search and the file on the disk. The keys in a real terminal are read by `repl-clear-client-839.test.ts`.
 */

const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const ev = (editor: Editor, code: string): unknown => plain(executeTlisp(editor, code));
const PROMPT = "TLISP> ";
const NL = String.fromCharCode(10);
/** Three inputs for most rows, named from the newest: H0 is the last evaluated, H2 the first. */
const H2 = "(+ 1 2)", H1 = "(buffer-name)", H0 = "(zz-last)";
const SET = "editor/commands/tlisp-repl/";

describe("#839 piece 3, item 4 — a command that clears the REPL", () => {
  const home = privateHomePerRow("rc839-home-");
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
  const line = (editor: Editor, n: number): string => String(ev(editor, `(buffer-line ${n})`));
  const lastLine = (editor: Editor): string => line(editor, lineCount(editor) - 1);
  const text = (editor: Editor): string => String(ev(editor, "(buffer-text)"));
  /** CODE read with the buffer of the REPL current, whatever buffer is current in the editor (buffer-text takes no name); the buffer that was current is current again after the reading. */
  const inRepl = (editor: Editor, code: string): unknown => ev(editor, `(let ((was (buffer-current))) (prog1 (progn (buffer-switch "*tlisp-repl*") ${code}) (buffer-switch was)))`);
  const mode = (editor: Editor): string => String(editor.getState().mode);
  const status = (editor: Editor): string => String(editor.getState().statusMessage ?? "");
  const cursor = (editor: Editor): unknown[] => ev(editor, "(list (cursor-line) (cursor-column))") as unknown[];
  /** What the rows compare with a fresh REPL: the fixed lines, the ranges in a language and those with a face, each list as the buffer holds it. */
  const colour = (editor: Editor): unknown[] => ev(editor, "(list (buffer-fixed-lines) (buffer-languages) (buffer-faces))") as unknown[]; // the buffer that is CURRENT: the rows that use it have the REPL current
  /** What colour reads, as code for the buffer that is current. */
  const COLOUR = "(list (buffer-fixed-lines) (buffer-languages) (buffer-faces))";
  /** A colour with the ranges with a face by their line: for a print from a file their order in the buffer is not the order of a print at the prompt (the record of item 4, M-6), and no row reads it. */
  const byLine = (value: unknown[]): unknown[] => { const [fixed, languages, faces] = value as [unknown, unknown, unknown[][]]; return [fixed, languages, [...faces].sort((a, b) => Number(a[0]) - Number(b[0]) || Number(a[1]) - Number(b[1]))]; };
  /** INPUT typed at an empty prompt and evaluated by Enter: its line and what the evaluation printed are under it. */
  const evaluate = async (editor: Editor, input: string): Promise<void> => {
    expect(lastLine(editor)).toBe(PROMPT); // the row proves its own setup: the prompt is empty
    await type(editor, input);
    await key(editor, "Enter");
    expect(lastLine(editor)).toBe(PROMPT);
  };
  const three = async (editor: Editor): Promise<void> => { await evaluate(editor, H2); await evaluate(editor, H1); await evaluate(editor, H0); };
  /** The command, by its name as a binding or M-x reaches it. */
  const clear = (editor: Editor): void => { executeTlisp(editor, "(tlisp-repl-clear)"); };
  /** The row proves its setup: the transcript has its lines above the prompt and the editor is in the state named. */
  const proveTranscript = (editor: Editor, state: "insert" | "normal"): void => {
    expect([text(editor), lineCount(editor), Number(ev(editor, "(buffer-fixed-lines)"))]).toEqual([PROMPT + H2 + NL + "=> 3" + NL + PROMPT + H1 + NL + '=> "*tlisp-repl*"' + NL + PROMPT + H0 + NL + "Error: Undefined symbol: zz-last" + NL + PROMPT, 7, 6]);
    expect(mode(editor)).toBe(state);
  };
  /** M-r, what its list holds, then Escape: the draft is as it was. */
  const searchValues = async (editor: Editor): Promise<string[]> => {
    await key(editor, "M-r");
    const sessionOfPrompt = ev(editor, "(minibuffer-state-get)") as { matches: { value: string }[] } | null;
    if (!sessionOfPrompt) throw new Error("no prompt of the search is open");
    const values = sessionOfPrompt.matches.map((match) => match.value);
    await key(editor, "Escape");
    return values;
  };
  const historyFile = (): string | null => {
    const file = join(home.path(), ".config", "tmax", "tlisp-repl-history");
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  };
  const NOT_REPL = "The clear of the REPL runs in the REPL";

  // ── C-1: the clear, at the prompt ─────────────────────────────────────────────────────────────────────

  test("C-1 the command is a command of the module of the REPL: it is among the commands M-x lists", async () => {
    const editor = await session();
    const commands = ev(editor, '(mapcar (lambda (d) (hashmap-get d "name")) (callable-command-details t))') as string[];
    expect(commands).toContain("tlisp-repl-clear");
  }, 60_000);

  test("C-1 after three inputs the command removes the lines above the prompt: the prompt alone is the buffer, the cursor at its end, the insert state, the buffer not modified; the status line is as it was", async () => {
    const editor = await session();
    await three(editor);
    proveTranscript(editor, "insert");
    executeTlisp(editor, '(editor-set-status "zz-the-note-of-the-row")');
    expect([cursor(editor), ev(editor, "(buffer-modified-p)")]).toEqual([[6, 7], false]);
    clear(editor);
    expect([text(editor), lineCount(editor), cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)"), status(editor)]).toEqual([PROMPT, 1, [0, 7], "insert", false, "zz-the-note-of-the-row"]);
  }, 60_000);

  test("C-1 the prompt is protected again as the prompt of a fresh REPL is: an insert at its start is refused with the same words, one at its end goes in", async () => {
    const editor = await session();
    await three(editor);
    clear(editor);
    const fresh = await session();
    expect(colour(fresh)).toEqual([0, [], [[0, 0, 0, 7, "help-link"]]]); // and a fresh one: the row proves its own setup
    // the same question put to the cleared REPL and to a fresh one
    const ask = (which: Editor, column: number): string => String(ev(which, `(condition-case nil (progn (buffer-insert-at-position 0 ${column} "X") "WENT IN") (error (the-message) (concat "REFUSED: " the-message)))`));
    const cleared = [ask(editor, 0), ask(editor, 7)];
    const brandNew = [ask(fresh, 0), ask(fresh, 7)];
    expect(cleared[0]).toMatch(/^REFUSED: /); // the row proves its own setup: the prefix is protected
    expect([cleared, [text(editor), text(fresh)]]).toEqual([brandNew, [PROMPT + "X", PROMPT + "X"]]);
  }, 60_000);

  test("C-1 in the normal state the command clears too and leaves the editor in the normal state, the cursor on the line of the prompt", async () => {
    const editor = await session();
    await three(editor);
    await key(editor, "Escape");
    proveTranscript(editor, "normal");
    expect(cursor(editor)).toEqual([6, 7]);
    clear(editor);
    expect([text(editor), cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)")]).toEqual([PROMPT, [0, 7], "normal", false]);
    await key(editor, "A");
    expect([cursor(editor), mode(editor)]).toEqual([[0, 7], "insert"]);
  }, 60_000);

  test("C-1 the buffer of the REPL killed after the clear and the REPL opened again by its command: the prompt alone is shown, as the clear left it, not the transcript of before", async () => {
    const editor = await session();
    await three(editor);
    clear(editor);
    expect(text(editor)).toBe(PROMPT); // the row proves its own setup: the clear is made
    executeTlisp(editor, '(buffer-kill "*tlisp-repl*")');
    expect(ev(editor, "(buffer-list)") as string[]).not.toContain("*tlisp-repl*"); // the row proves its own setup: the buffer is gone
    executeTlisp(editor, "(tlisp-repl)");
    expect([String(ev(editor, "(buffer-current)")), text(editor), lineCount(editor), colour(editor)]).toEqual(["*tlisp-repl*", PROMPT, 1, [0, [], [[0, 0, 0, 7, "help-link"]]]]);
  }, 60_000);

  // ── C-2: the draft stays ──────────────────────────────────────────────────────────────────────────────

  test("C-2 a draft typed at the prompt stays, whole, with the cursor on it, and evaluates after the clear as it would have", async () => {
    const editor = await session();
    await three(editor);
    await type(editor, "(zz-draft");
    await key(editor, "Left");
    expect([lastLine(editor), cursor(editor)]).toEqual([PROMPT + "(zz-draft", [6, 16]]); // the row proves its own setup: the draft is there, the cursor one character before its end
    clear(editor);
    expect([text(editor), cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)")]).toEqual([PROMPT + "(zz-draft", [0, 16], "insert", false]);
    await key(editor, "Backspace");
    await type(editor, ")");
    await key(editor, "Enter");
    expect(text(editor)).toBe(PROMPT + "(zz-draf)" + NL + "Error: Undefined symbol: zz-draf" + NL + PROMPT);
  }, 60_000);

  test("C-2 a draft of several lines keeps its lines, the cursor on its line and column; the buffer reads as a fresh REPL with that draft, but for the lines of the draft", async () => {
    const editor = await session();
    await three(editor);
    await type(editor, "(defun zz (x)");
    await key(editor, "Enter"); // the input is not complete: a line is added
    await type(editor, "  (+ x 1))");
    expect([lineCount(editor), line(editor, 6), lastLine(editor)]).toEqual([8, PROMPT + "(defun zz (x)", "  (+ x 1))"]); // the row proves its own setup: a draft of two lines (Up on the last line of the REPL recalls: the cursor is placed)
    executeTlisp(editor, "(cursor-move 6 14)");
    expect(cursor(editor)).toEqual([6, 14]);
    const draft = line(editor, 6) + NL + lastLine(editor);
    clear(editor);
    expect([text(editor), cursor(editor), lineCount(editor), mode(editor)]).toEqual([draft, [0, 14], 2, "insert"]);
    const fresh = await session();
    await type(fresh, "(defun zz (x)");
    await key(fresh, "Enter");
    await type(fresh, "  (+ x 1))");
    expect(colour(fresh)).toEqual(colour(editor));
  }, 60_000);

  test("C-2 a form evaluated in a buffer of T-Lisp prints in the cleared REPL as it prints in a fresh one", async () => {
    const editor = await session();
    await three(editor);
    clear(editor);
    const fresh = await session();
    for (const which of [editor, fresh]) {
      executeTlisp(which, '(progn (buffer-create "zz-form.tlisp") (buffer-switch "zz-form.tlisp") (buffer-insert-at-position 0 0 "(+ 20 22)") (major-mode-set "lisp") (cursor-move 0 4) (tlisp-repl-eval-at-point))');
    }
    expect(inRepl(fresh, "(buffer-text)")).toBe(PROMPT + "(+ 20 22)" + NL + "=> 42" + NL + PROMPT); // the row proves its own setup: the print went into the fresh REPL
    expect(inRepl(editor, "(list (buffer-text) (buffer-fixed-lines) (buffer-languages) (buffer-faces))")).toEqual(inRepl(fresh, "(list (buffer-text) (buffer-fixed-lines) (buffer-languages) (buffer-faces))"));
    // the current buffer is the buffer of the FILE again after the print: the colour is read with the buffer of the REPL current
    expect(byLine(inRepl(editor, COLOUR) as unknown[])).toEqual(byLine(inRepl(fresh, COLOUR) as unknown[]));
  }, 60_000);

  test("C-2 a draft of several lines evaluates after the clear as one input over its lines, and prints as in a fresh REPL", async () => {
    const editor = await session();
    await three(editor);
    await type(editor, "(+ 1");
    await key(editor, "Enter"); // the input is not complete: a line is added
    await type(editor, "   2)");
    expect([lineCount(editor), line(editor, 6), lastLine(editor), cursor(editor)]).toEqual([8, PROMPT + "(+ 1", "   2)", [7, 5]]); // the row proves its own setup: a draft of two lines, the cursor at its end
    clear(editor);
    expect(text(editor)).toBe(PROMPT + "(+ 1" + NL + "   2)");
    await key(editor, "Enter");
    expect(text(editor)).toBe(PROMPT + "(+ 1" + NL + "   2)" + NL + "=> 3" + NL + PROMPT);
    const fresh = await session();
    await type(fresh, "(+ 1");
    await key(fresh, "Enter");
    await type(fresh, "   2)");
    await key(fresh, "Enter");
    expect([text(fresh), colour(fresh), cursor(fresh), ev(fresh, "(buffer-modified-p)")]).toEqual([text(editor), colour(editor), cursor(editor), false]);
    // and the input is in the history: Up gives it back, over its two lines
    await key(editor, "Up");
    expect([text(editor), lineCount(editor)]).toEqual([PROMPT + "(+ 1" + NL + "   2)" + NL + "=> 3" + NL + PROMPT + "(+ 1" + NL + "   2)", 5]);
  }, 60_000);

  // ── C-3: the colour, and what follows the clear ──────────────────────────────────────────────────────

  test("C-3 after the clear the buffer has no range in a language and one range with a face, that of the prompt: the colour of the lines removed went with them", async () => {
    const editor = await session();
    await three(editor);
    expect(ev(editor, "(list (length (buffer-languages)) (length (buffer-faces)))")).toEqual([3, 7]); // the row proves its own setup: three inputs coloured, seven faces
    clear(editor);
    expect(colour(editor)).toEqual([0, [], [[0, 0, 0, 7, "help-link"]]]);
  }, 60_000);

  test("C-3 after the clear an input, an error and a value print as in a fresh REPL: the text, the fixed lines, the ranges in a language and those with a face are the same", async () => {
    const editor = await session();
    await three(editor);
    clear(editor);
    const fresh = await session();
    const prints: [string, string][] = [["(+ 3 4)", "=> 7"], ["(car 1)", "Error: car requires a list argument"], ["(zz-nowhere)", "Error: Undefined symbol: zz-nowhere"]];
    for (const [input, printed] of prints) {
      await evaluate(editor, input);
      await evaluate(fresh, input);
      expect([lastLine(editor), line(editor, lineCount(editor) - 2)]).toEqual([PROMPT, printed]);
      expect([text(editor), colour(editor), cursor(editor), ev(editor, "(buffer-modified-p)")]).toEqual([text(fresh), colour(fresh), cursor(fresh), false]);
    }
  }, 60_000);

  // ── C-4: the history is not touched ──────────────────────────────────────────────────────────────────

  test("C-4 Up, Down and M-r offer after the clear what they offered before: the same inputs, the draft back after the last", async () => {
    const editor = await session();
    await three(editor);
    const before = await searchValues(editor);
    expect(before).toEqual([H0, H1, H2]); // the row proves its own setup: the history has its three inputs
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H0);
    await key(editor, "Down");
    expect(lastLine(editor)).toBe(PROMPT);
    clear(editor);
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H0);
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H1);
    await key(editor, "Down");
    await key(editor, "Down");
    expect([lastLine(editor), lineCount(editor), await searchValues(editor)]).toEqual([PROMPT, 1, before]);
  }, 60_000);

  test("C-4 an input recalled before the clear keeps its place in the recall: Down after it gives the draft, Up the same input again", async () => {
    const editor = await session();
    await three(editor);
    await type(editor, "dra");
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H0); // the row proves its own setup: the newest input is at the prompt
    clear(editor);
    await key(editor, "Down");
    expect(lastLine(editor)).toBe(PROMPT + "dra");
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H0);
  }, 60_000);

  test("C-4 the file of the history holds the same bytes before and after the clear, and after an input typed since", async () => {
    const editor = await session();
    await three(editor);
    const file = historyFile();
    expect(file === null ? 0 : file.split(NL).length - 1).toBe(3); // the row proves its own setup: three lines in the file
    clear(editor);
    expect(historyFile()).toBe(file);
    await evaluate(editor, "(+ 5 6)");
    expect(historyFile()).not.toBe(file);
    expect((historyFile() ?? "").startsWith(file ?? "")).toBe(true); // the three lines are still the first three
  }, 60_000);

  // ── C-5: the cursor on a line that goes ──────────────────────────────────────────────────────────────

  test("C-5 in the normal state, the cursor on a line of the transcript: after the clear it is at the start of the line of the prompt, the first line of the buffer, and the editor is still in the normal state", async () => {
    const editor = await session();
    await three(editor);
    await key(editor, "Escape");
    proveTranscript(editor, "normal");
    executeTlisp(editor, "(cursor-move 2 4)");
    expect(cursor(editor)).toEqual([2, 4]); // the row proves its own setup
    clear(editor);
    expect([text(editor), cursor(editor), mode(editor)]).toEqual([PROMPT, [0, 0], "normal"]);
  }, 60_000);

  test("C-5 in the normal state, the cursor on the line of the prompt or on a line of a draft: it keeps its line among the lines that remain and its column", async () => {
    const editor = await session();
    await three(editor);
    await type(editor, "(zz-one");
    await key(editor, "Enter");
    await type(editor, "(zz-two");
    await key(editor, "Escape");
    expect([lineCount(editor), line(editor, 6), line(editor, 7)]).toEqual([8, PROMPT + "(zz-one", "(zz-two"]); // the row proves its own setup: a draft of two lines (the first is not complete: Enter added a line)
    executeTlisp(editor, "(cursor-move 7 3)");
    expect(cursor(editor)).toEqual([7, 3]); // the cursor is on the second line of the draft
    clear(editor);
    expect([text(editor), cursor(editor), mode(editor)]).toEqual([PROMPT + "(zz-one" + NL + "(zz-two", [1, 3], "normal"]);
  }, 60_000);

  // ── C-6: nothing above the prompt ─────────────────────────────────────────────────────────────────────

  test("C-6 a fresh REPL: with no line above the prompt the command changes nothing — the text, the ranges, the cursor, the mode, the flag of modification, the status line and the count of the history of the undo", async () => {
    const editor = await session();
    await type(editor, "(zz-d");
    expect([text(editor), mode(editor), ev(editor, "(buffer-modified-p)")]).toEqual([PROMPT + "(zz-d", "insert", true]); // the row proves its own setup: nothing above the prompt, a draft typed
    executeTlisp(editor, '(editor-set-status "zz-the-note-of-the-row")');
    const before = [text(editor), colour(editor), cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)"), status(editor), ev(editor, "(undo-history-count)")];
    clear(editor);
    expect([text(editor), colour(editor), cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)"), status(editor), ev(editor, "(undo-history-count)")]).toEqual(before);
    expect(before[4]).toBe(true);
  }, 60_000);

  test("C-6 a REPL just cleared: a second clear changes nothing, in the normal state too", async () => {
    const editor = await session();
    await three(editor);
    clear(editor);
    await key(editor, "Escape");
    executeTlisp(editor, '(editor-set-status "zz-the-note-of-the-row")');
    const before = [text(editor), colour(editor), cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)"), status(editor), ev(editor, "(undo-history-count)")];
    clear(editor);
    expect([text(editor), colour(editor), cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)"), status(editor), ev(editor, "(undo-history-count)")]).toEqual(before);
    expect(before[0]).toBe(PROMPT);
  }, 60_000);

  // ── C-7: the undo ─────────────────────────────────────────────────────────────────────────────────────

  test("C-7 a clear made in the insert state joins the visit of the typing: Escape then u puts the buffer of before back with its lines, their colour and their fixed lines, and C-r makes the clear again", async () => {
    const editor = await session();
    await three(editor);
    const before: [string, unknown[], unknown[]] = [text(editor), colour(editor), cursor(editor)];
    const coloured = colour(editor) as [number, unknown[], unknown[]];
    expect([coloured[0], coloured[1], coloured[2].length]).toEqual([6, [[0, 0, "lisp"], [2, 2, "lisp"], [4, 4, "lisp"]], 7]); // the row proves its own setup: the transcript is coloured
    clear(editor);
    expect(text(editor)).toBe(PROMPT);
    await key(editor, "Escape");
    await key(editor, "u");
    expect([text(editor), colour(editor), cursor(editor), status(editor)]).toEqual([...before, "Undid: insert"]);
    await key(editor, "C-r");
    expect([text(editor), colour(editor), status(editor)]).toEqual([PROMPT, [0, [], [[0, 0, 0, 7, "help-link"]]], "Redid: insert"]);
  }, 60_000);

  test("C-7 what was typed in the visit goes with it: a draft typed after the clear is not there after Escape and u, and is back after C-r", async () => {
    const editor = await session();
    await three(editor);
    clear(editor);
    await type(editor, "(zz-after");
    expect(lastLine(editor)).toBe(PROMPT + "(zz-after"); // the row proves its own setup: the draft is typed in the same visit
    await key(editor, "Escape");
    await key(editor, "u");
    expect([text(editor), status(editor)]).toEqual([PROMPT + H2 + NL + "=> 3" + NL + PROMPT + H1 + NL + '=> "*tlisp-repl*"' + NL + PROMPT + H0 + NL + "Error: Undefined symbol: zz-last" + NL + PROMPT, "Undid: insert"]);
    await key(editor, "C-r");
    expect([text(editor), status(editor)]).toEqual([PROMPT + "(zz-after", "Redid: insert"]);
  }, 60_000);

  test("C-7 a clear made in the normal state is not undone: u says Already at oldest change and the buffer stays as the clear left it", async () => {
    const editor = await session();
    await three(editor);
    await key(editor, "Escape");
    clear(editor);
    expect(text(editor)).toBe(PROMPT); // the row proves its own setup: the clear is made
    await key(editor, "u");
    expect([text(editor), status(editor), mode(editor)]).toEqual([PROMPT, "Already at oldest change", "normal"]);
  }, 60_000);

  test("C-7 after a clear in the insert state and an input evaluated, Escape then u says Already at oldest change: the print began the history anew", async () => {
    const editor = await session();
    await three(editor);
    clear(editor);
    await evaluate(editor, "(+ 5 6)");
    expect(text(editor)).toBe(PROMPT + "(+ 5 6)" + NL + "=> 11" + NL + PROMPT); // the row proves its own setup: an input since the clear
    await key(editor, "Escape");
    await key(editor, "u");
    expect([text(editor), status(editor)]).toEqual([PROMPT + "(+ 5 6)" + NL + "=> 11" + NL + PROMPT, "Already at oldest change"]);
  }, 60_000);

  // ── C-8: the command and its key ─────────────────────────────────────────────────────────────────────

  test("C-8 the binding: C-l is bound to the command in the insert state of the mode of the REPL alone", async () => {
    const editor = await session();
    expect(ev(editor, '(key-binding "C-l" "insert")')).toEqual(["(tlisp-repl-clear)", "source", "insert"]);
    executeTlisp(editor, '(progn (buffer-create "zz-other.txt") (buffer-switch "zz-other.txt"))');
    expect(ev(editor, '(key-binding "C-l" "insert")')).toBe(null); // in a buffer of another mode the key is bound to nothing
    executeTlisp(editor, '(progn (buffer-switch "*tlisp-repl*"))');
    expect(ev(editor, '(key-binding "C-l" "normal")')).toBe(null); // in the normal state of the REPL too
  }, 60_000);

  test("C-8 C-l typed at the prompt clears: the lines above the prompt go, the cursor stays at the end of the prompt", async () => {
    const editor = await session();
    await three(editor);
    proveTranscript(editor, "insert");
    await key(editor, "C-l");
    expect([text(editor), cursor(editor), mode(editor), ev(editor, "(buffer-modified-p)")]).toEqual([PROMPT, [0, 7], "insert", false]);
  }, 60_000);

  test("C-8 C-l in the normal state of the REPL and in a buffer of another mode is bound to nothing: the buffer changes nothing and the status line says the key is unbound (Unbound key: C-l in a normal state; Unbound key in insert mode: C-l in the insert state of another buffer, the note of a key that a major mode binds)", async () => {
    const editor = await session();
    await three(editor);
    await key(editor, "Escape");
    proveTranscript(editor, "normal");
    await key(editor, "C-l");
    expect([text(editor), status(editor), mode(editor)]).toEqual([PROMPT + H2 + NL + "=> 3" + NL + PROMPT + H1 + NL + '=> "*tlisp-repl*"' + NL + PROMPT + H0 + NL + "Error: Undefined symbol: zz-last" + NL + PROMPT, "Unbound key: C-l", "normal"]);
    executeTlisp(editor, '(progn (buffer-create "zz-other.txt") (buffer-switch "zz-other.txt") (buffer-insert-at-position 0 0 "a line") (editor-set-mode "insert"))');
    expect([String(ev(editor, "(buffer-current)")), mode(editor)]).toEqual(["zz-other.txt", "insert"]); // the row proves its own setup
    await key(editor, "C-l");
    expect([text(editor), cursor(editor), status(editor), mode(editor)]).toEqual(["a line", [0, 6], "Unbound key in insert mode: C-l", "insert"]);
    executeTlisp(editor, '(buffer-switch "*tlisp-repl*")');
    expect(lineCount(editor)).toBe(7); // the REPL was not touched from the other buffer
  }, 60_000);

  test("C-8 the command by its name from the normal state of the REPL (the way M-x reaches it) clears and leaves the state", async () => {
    const editor = await session();
    await three(editor);
    await key(editor, "Escape");
    clear(editor);
    expect([text(editor), mode(editor), cursor(editor)]).toEqual([PROMPT, "normal", [0, 7]]);
  }, 60_000);

  // ── C-9: from another buffer ──────────────────────────────────────────────────────────────────────────

  test("C-9 from a buffer that is not the REPL the command removes nothing there and nothing in the REPL, and the status line says the clear runs in the REPL", async () => {
    const editor = await session();
    await three(editor);
    executeTlisp(editor, '(progn (buffer-create "zz-other.txt") (buffer-switch "zz-other.txt") (buffer-insert-at-position 0 0 "a line\\nanother") (buffer-set-fixed-lines 1 "zz-other.txt") (cursor-move 1 3) (editor-set-status "zz-the-note-of-the-row"))');
    expect([String(ev(editor, "(buffer-current)")), cursor(editor), ev(editor, '(buffer-fixed-lines "zz-other.txt")')]).toEqual(["zz-other.txt", [1, 3], 1]); // the row proves its own setup: the first line of that buffer is fixed, as the lines above a prompt are
    for (const state of ["insert", "normal"]) {
      executeTlisp(editor, `(editor-set-mode "${state}")`);
      const before = [text(editor), cursor(editor), mode(editor)]; // the buffer as it is when the command runs: its cursor is where the change of the mode left it
      expect(before[2]).toBe(state); // the row proves its own setup
      clear(editor);
      expect([text(editor), cursor(editor), mode(editor), status(editor), inRepl(editor, "(buffer-text)")]).toEqual([...before, NOT_REPL, PROMPT + H2 + NL + "=> 3" + NL + PROMPT + H1 + NL + '=> "*tlisp-repl*"' + NL + PROMPT + H0 + NL + "Error: Undefined symbol: zz-last" + NL + PROMPT]);
    }
  }, 60_000);

  // ── C-11: the manual ───────────────────────────────────────────────────────────────────────────────────

  test("C-11 the manual of the editor tells C-l in the table of the keys of the insert state of the REPL, with its command; the built manual holds it; the mode docstring tells it", async () => {
    const editor = await session();
    const root = join(import.meta.dir, "..", "..");
    const manual = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf8");
    const start = manual.indexOf("@node The Buffer of the REPL");
    expect(start).toBeGreaterThanOrEqual(0); // the row proves its own setup: the section is there
    const section = manual.slice(start, manual.indexOf("@node ", start + 1));
    const insertTable = section.slice(section.indexOf("The keys in the @code{insert} state:"));
    expect(insertTable).toContain("@item C-l");
    expect(insertTable.slice(insertTable.indexOf("@item C-l"))).toContain("@code{tlisp-repl-clear}");
    const info = join(root, "docs/tmax/tmax.info");
    expect(existsSync(info)).toBe(true);
    expect(readFileSync(info, "utf8")).toContain("tlisp-repl-clear");
    expect(String(ev(editor, '(major-mode-description "tlisp-repl-mode")'))).toContain("C-l");
  }, 60_000);
});
