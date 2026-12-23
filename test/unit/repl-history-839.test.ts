import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
// #839 p3 item 3: the REPL keeps its history in a file under HOME (each input at the prompt is a line of it, and a
// new editor reads it at its first need): the rows of this file type at the prompt, so each row has a HOME of its own.
import { privateHomePerRow } from "../helpers/private-home.ts";

/**
 * #839, piece 3, item 2 — a search of the history at the prompt of the REPL on `M-r`, in an editor of the process:
 * the command and the list it opens (C-1), the search in the prompt (C-2), what Escape and Enter do to the draft
 * (C-3), how the history goes on after Enter (C-4), and the manual (C-6). The key itself is measured through the
 * REAL client in `repl-history-client-839.test.ts`. The history is private to the module of the REPL: no row reads
 * it; every row reads what the prompt of the REPL shows after a key.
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
/** Three inputs for most rows, named from the newest: H0 is the last evaluated, H2 the first. */
const H2 = "(+ 1 2)", H1 = "(buffer-name)", H0 = "(zz-last)";

describe("#839 piece 3, item 2 — a search of the history at the prompt of the REPL", () => {
  const home = privateHomePerRow("rh839p-home-");
  let fixture: EditorFixture;
  let editor: Editor;
  beforeEach(async () => {
    home.enter();
    fixture = await createEditorFixture({ initialContent: "" });
    editor = fixture.editor;
    executeTlisp(editor, "(require-module editor/commands/tlisp-repl)");
    executeTlisp(editor, "(require-module editor/completion/at-point)");
    executeTlisp(editor, "(completion-at-point-trigger-set nil)"); // the popup is not what these rows measure
    executeTlisp(editor, "(tlisp-repl)");
  });
  afterEach(async () => { await fixture?.dispose(); home.leave(); });

  const key = (name: string): Promise<void> => editor.handleKey(name);
  /** The text typed at the prompt of the REPL (or of a prompt), character by character, as a key would. */
  const type = async (text: string): Promise<void> => { for (const ch of text) await key(ch); };
  const lineCount = (): number => Number(ev(editor, "(buffer-line-count)"));
  const line = (n: number): string => String(ev(editor, `(buffer-line ${n})`));
  const lastLine = (): string => line(lineCount() - 1);
  const text = (): string => String(ev(editor, "(buffer-text)"));
  const cursor = (): unknown[] => ev(editor, "(list (cursor-line) (cursor-column))") as unknown[];
  const mode = (): string => String(editor.getState().mode);
  const status = (): string => String(editor.getState().statusMessage ?? "");
  /** A form of one line typed at the prompt and evaluated by Enter: its line, its output, then the new prompt. */
  const evaluate = async (...forms: string[]): Promise<void> => {
    for (const form of forms) {
      const before = lineCount();
      expect(lastLine()).toBe(PROMPT); // the row proves its own setup: the prompt is empty
      await type(form);
      await key("Enter");
      // the empty prompt (the last line before) becomes the line of the form; its value, then the new prompt, follow
      expect([lineCount(), lastLine(), line(before - 1), line(before)]).toEqual([before + 2, PROMPT, PROMPT + form, expect.stringMatching(/^=> |^Error: /)]);
    }
  };
  const search = (): Promise<void> => key("M-r");
  /** The session of the prompt of the search: its matches in order (their values), the input, the index selected. */
  const list = (): { values: string[]; input: string; selected: number } => {
    const session = ev(editor, "(minibuffer-state-get)") as { input: string; selection: number; matches: { value: string }[] } | null;
    if (!session) throw new Error("no prompt of the search is open");
    return { values: session.matches.map((match) => match.value), input: session.input, selected: session.selection };
  };
  const noPrompt = (): boolean => ev(editor, "(minibuffer-active)") === false;
  /** Type WORD in the prompt of the search and answer what the list shows then. */
  const typed = async (word: string): Promise<{ values: string[]; input: string; selected: number }> => { await type(word); return list(); };

  // ── C-1: the command and the list ──────────────────────────────────────────────────────────────────────

  test("C-1 the command is a command of the module of the REPL: it is among the commands M-x lists", () => {
    const commands = ev(editor, "(mapcar (lambda (d) (hashmap-get d \"name\")) (callable-command-details t))") as string[];
    expect(commands).toContain("tlisp-repl-history-search");
  });

  test("C-1 the search opens ONE prompt over the history: its prompt, the history it names, a match required; the table answers the inputs evaluated at the prompt, the newest first, each its own value and display", async () => {
    await evaluate(H2, H1, H0);
    await search();
    const session = ev(editor, "(minibuffer-state-get)") as Record<string, unknown> | null;
    expect(session).not.toBeNull(); // the search is open
    expect([session!.prompt, session!.history, session!["require-match"], session!.input]).toEqual(["History search: ", "tlisp-repl-history-search", true, ""]);
    const rows = ev(editor, '(mapcar (lambda (c) (list (hashmap-get c "value") (hashmap-get c "display"))) (completion-all-completions "" "tlisp-repl-history-table" nil))') as string[][];
    expect(rows).toEqual([[H0, H0], [H1, H1], [H2, H2]]);
    expect(mode()).toBe("mx");
  });

  test("C-1 a form printed in the REPL by the evaluation at point is no input of the history: the table does not hold it", async () => {
    await evaluate(H2, H1, H0);
    executeTlisp(editor, '(progn (buffer-create "zz-hist.tlisp") (buffer-switch "zz-hist.tlisp") (major-mode-set "lisp") (buffer-insert-at-position 0 0 "(+ 20 20)") (cursor-move 0 4) (tlisp-repl-eval-at-point))');
    const replText = (): string => String(ev(editor, '(progn (buffer-switch "*tlisp-repl*") (buffer-text))'));
    expect(replText()).toContain("TLISP> (+ 20 20)"); // the row proves its own setup: the form was printed in the REPL
    const values = (ev(editor, '(mapcar (lambda (c) (hashmap-get c "value")) (completion-all-completions "" "tlisp-repl-history-table" nil))') as string[]);
    expect(values).toEqual([H0, H1, H2]);
  });

  test("C-1 an input evaluated twice is two rows, as Up meets it twice (Q-K, built on the history as it is)", async () => {
    await evaluate(H2, H1, H2);
    await search();
    expect(list().values).toEqual([H2, H1, H2]);
    await key("Escape");
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H2);
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H1);
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H2); // the same input, evaluated before
  });

  test("C-1 with an empty history no prompt opens and the status line says that the history is empty; a character typed after goes into the draft", async () => {
    await search();
    expect([noPrompt(), mode()]).toEqual([true, "insert"]);
    expect(status()).toContain("history of the REPL is empty");
    await type("d");
    expect(lastLine()).toBe(PROMPT + "d");
  });

  test("C-1 in a buffer of another mode the command opens no prompt and the status line says it runs in the REPL", async () => {
    await evaluate(H0);
    executeTlisp(editor, '(progn (buffer-create "zz-other.txt") (buffer-switch "zz-other.txt") (buffer-insert-at-position 0 0 "a line") (editor-set-mode "insert"))');
    expect([String(ev(editor, "(buffer-current)")), mode()]).toEqual(["zz-other.txt", "insert"]); // the row proves its own setup
    executeTlisp(editor, "(tlisp-repl-history-search)");
    expect([noPrompt(), mode(), text()]).toEqual([true, "insert", "a line"]);
    expect(status()).toContain("REPL");
  });

  test("C-1 the binding: M-r is bound to the command in the insert state of the mode of the REPL alone", () => {
    const inRepl = ev(editor, '(key-binding "M-r" "insert")');
    expect(inRepl).toEqual(["(tlisp-repl-history-search)", "source", "insert"]);
    executeTlisp(editor, '(progn (buffer-create "zz-other.txt") (buffer-switch "zz-other.txt"))');
    expect(ev(editor, '(key-binding "M-r" "insert")')).toBe(null); // in a buffer of another mode the key is bound to nothing
    executeTlisp(editor, '(progn (buffer-switch "*tlisp-repl*"))');
    expect(ev(editor, '(key-binding "M-r" "normal")')).toBe(null); // in the normal state of the REPL too
  });

  // ── C-2: the search, in the prompt ─────────────────────────────────────────────────────────────────────

  test("C-2 the words typed match in any order and the list narrows as they are typed", async () => {
    const withBoth = "(mapcar (lambda (b) (buffer-name b)) (buffer-list))";
    await evaluate(H2, "(zz-nothing)", withBoth, H1, H0);
    await search();
    expect(list().values).toEqual([H0, H1, withBoth, "(zz-nothing)", H2]);
    expect((await typed("zz")).values).toEqual([H0, "(zz-nothing)"]); // the two inputs that hold zz
    expect((await typed(" no")).values).toEqual(["(zz-nothing)"]); // a second word keeps the one that holds both
    for (let i = 0; i < " no".length; i++) await key("Backspace");
    expect(list().values).toEqual([H0, "(zz-nothing)"]); // the words taken back, the list is the first again
    // the same two words, typed in the other order, give the same inputs
    await key("Escape");
    await search();
    expect((await typed("name")).values).toEqual([H1, withBoth]);
    expect((await typed(" buffer")).values).toEqual([H1, withBoth]);
    await key("Escape");
    await search();
    expect((await typed("buffer name")).values).toEqual([H1, withBoth]);
  });

  test("C-2 C-n and Down move the selection down, C-p and Up up", async () => {
    await evaluate(H2, H1, H0);
    await search();
    expect(list().selected).toBe(0);
    await key("C-n");
    expect(list().selected).toBe(1);
    await key("Down");
    expect(list().selected).toBe(2);
    await key("Up");
    expect(list().selected).toBe(1);
    await key("C-p");
    expect(list().selected).toBe(0);
    await key("Up");
    expect(list().selected).toBe(0); // before the first input nothing changes
  });

  test("C-2 Tab puts the input selected into the input of the search", async () => {
    await evaluate(H2, H1, H0);
    await search();
    await typed("buf");
    expect(list().values).toEqual([H1]);
    await key("Tab");
    expect(list().input).toBe(H1);
    expect(list().values).toEqual([H1]); // the list still shows it: the input is one of its own
  });

  test("C-2 Enter with an input selected closes the prompt; Enter with NO input matching does nothing and the search stays open", async () => {
    await evaluate(H2, H1, H0);
    await search();
    await typed("nothing-matches-this");
    expect(list().values).toEqual([]);
    await key("Enter");
    expect([noPrompt(), mode(), list().input]).toEqual([false, "mx", "nothing-matches-this"]); // still open
    for (let i = 0; i < "nothing-matches-this".length; i++) await key("Backspace");
    await typed("name");
    expect(list().values).toEqual([H1]);
    await key("Enter");
    expect([noPrompt(), mode()]).toEqual([true, "insert"]);
  });

  test("C-2 Escape and C-g close the search: no prompt stays open and the editor is in the insert state", async () => {
    await evaluate(H2, H1, H0);
    await search();
    await typed("zz");
    await key("Escape");
    expect([noPrompt(), mode()]).toEqual([true, "insert"]);
    await search();
    expect(list().values).toEqual([H0, H1, H2]);
    await key("C-g");
    expect([noPrompt(), mode()]).toEqual([true, "insert"]);
  });

  // ── C-3: Escape and Enter, for the draft ───────────────────────────────────────────────────────────────

  test("C-3 the search writes nothing at the prompt of the REPL; after Escape the draft, the cursor and the state are as they were, and a character typed goes into the draft", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    const [lineBefore, textBefore, cursorBefore] = [lastLine(), text(), cursor()];
    await search();
    await typed("zz");
    expect([lastLine(), text(), mode()]).toEqual([lineBefore, textBefore, "mx"]);
    await key("Escape");
    expect([lastLine(), text(), cursor(), mode()]).toEqual([lineBefore, textBefore, cursorBefore, "insert"]);
    await type("f");
    expect(lastLine()).toBe(PROMPT + "draf");
  });

  test("C-3 after C-g the draft, the cursor and the state are as they were", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    const [textBefore, cursorBefore] = [text(), cursor()];
    await search();
    expect([mode(), list().values]).toEqual(["mx", [H0, H1, H2]]); // the row proves its own setup: the search is open over the history
    await key("C-g");
    expect([text(), cursor(), mode()]).toEqual([textBefore, cursorBefore, "insert"]);
  });

  test("C-3 Enter puts the input chosen at the prompt in place of the draft, the cursor at its end, in the insert state, and NOTHING is evaluated", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    const [countBefore, fixedBefore, textBefore] = [lineCount(), Number(ev(editor, "(buffer-fixed-lines)")), text()];
    await search();
    await typed("name");
    await key("Enter");
    const expected = PROMPT + H1;
    expect([lastLine(), lineCount(), cursor(), mode(), noPrompt()]).toEqual([expected, countBefore, [countBefore - 1, expected.length], "insert", true]);
    expect(text()).toBe(textBefore.slice(0, textBefore.length - "dra".length) + H1); // the transcript is the one before: nothing evaluated, no line added
    expect(Number(ev(editor, "(buffer-fixed-lines)"))).toBe(fixedBefore);
    // the input chosen is NOT evaluated by Enter either: Enter now evaluates it, as any input at the prompt
    await key("Enter");
    // what the evaluation of the same input prints (read, not guessed: a string is printed with its quotes)
    const printed = "=> " + String(ev(editor, '(hashmap-get (editor-eval-tlisp "(buffer-name)") "value")'));
    expect([line(lineCount() - 2), lastLine()]).toEqual([printed, PROMPT]);
  });

  test("C-3 an input of several lines chosen stands at the prompt on its lines, the cursor on its last line at its end, nothing evaluated", async () => {
    const first = "(defun zz-lines (x)", second = "  (* x 3))";
    expect(lastLine()).toBe(PROMPT); // the row proves its own setup: the prompt is empty
    const countBefore = lineCount();
    await type(first);
    await key("C-j"); // a line is added: the form goes on over several lines
    await type(second);
    await key("Enter");
    expect([lineCount(), lastLine(), line(countBefore - 1), line(countBefore)]).toEqual([countBefore + 3, PROMPT, PROMPT + first, second]); // evaluated: the row proves its own setup
    await type("dra");
    const [countOfTheDraft, fixedAfter] = [lineCount(), Number(ev(editor, "(buffer-fixed-lines)"))];
    expect([countOfTheDraft, lastLine()]).toEqual([countBefore + 3, PROMPT + "dra"]);
    await search();
    expect((await typed("lines")).values).toEqual([first + "\n" + second]);
    await key("Enter");
    const count = lineCount();
    // the line of the draft (one) is replaced by the two lines of the input chosen: one line more, none evaluated
    expect([line(count - 2), line(count - 1), count, cursor(), mode(), Number(ev(editor, "(buffer-fixed-lines)"))]).toEqual([PROMPT + first, second, countOfTheDraft + 1, [count - 1, second.length], "insert", fixedAfter]);
  });

  test("C-3 with an EMPTY prompt (no draft before the search) Enter puts the input chosen at the prompt: the input alone, the cursor at its end, no error, in the insert state", async () => {
    await evaluate(H2, H1, H0);
    expect(lastLine()).toBe(PROMPT); // the row proves its own setup: the prompt is empty
    const [countBefore, fixedBefore] = [lineCount(), Number(ev(editor, "(buffer-fixed-lines)"))];
    await search();
    await typed("name");
    await key("Enter");
    // the replacement of an empty range at the end of the buffer is refused by the primitive: the input goes in then
    expect([lastLine(), lineCount(), cursor(), mode(), String(ev(editor, "(buffer-current)"))]).toEqual([PROMPT + H1, countBefore, [countBefore - 1, (PROMPT + H1).length], "insert", "*tlisp-repl*"]);
    expect(Number(ev(editor, "(buffer-fixed-lines)"))).toBe(fixedBefore);
    // Down goes on from the input chosen as after a search on a draft: the newest input, then the draft, which was empty
    await key("Down");
    expect(lastLine()).toBe(PROMPT + H0);
    await key("Down");
    expect(lastLine()).toBe(PROMPT);
  });

  test("C-3 an input recalled before the search is replaced by the one chosen", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H0);
    await search();
    await typed("name");
    await key("Enter");
    expect(lastLine()).toBe(PROMPT + H1);
  });

  // ── C-4: after Enter the history goes on ───────────────────────────────────────────────────────────────

  test("C-4 after Enter, Up gives the input before the one chosen and Down the one after, as if it had been recalled; Down past the newest gives the draft back", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    await search();
    await typed("name");
    await key("Enter");
    expect(lastLine()).toBe(PROMPT + H1);
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H2); // the input evaluated before the one chosen: Up recalls the older input
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H2); // before the oldest input nothing changes
    await key("Down");
    expect(lastLine()).toBe(PROMPT + H1);
    await key("Down");
    expect(lastLine()).toBe(PROMPT + H0); // the input evaluated after it: the newest
    await key("Down");
    expect(lastLine()).toBe(PROMPT + "dra"); // then the draft typed before the search
    await key("Down");
    expect(lastLine()).toBe(PROMPT + "dra");
  });

  test("C-4 the newest input chosen: Down gives the draft back at once", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    await search();
    await typed("last");
    await key("Enter");
    expect(lastLine()).toBe(PROMPT + H0);
    await key("Down");
    expect(lastLine()).toBe(PROMPT + "dra");
  });

  test("C-4 an input evaluated twice: the place of the input chosen is its newest (Q-K)", async () => {
    await evaluate(H1, H0, H1); // evaluated twice: the newest input is H1
    await type("dra");
    await search();
    await typed("name");
    await key("Enter");
    expect(lastLine()).toBe(PROMPT + H1);
    await key("Down");
    expect(lastLine()).toBe(PROMPT + "dra"); // the newest place: nothing is after it but the draft
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H1);
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H0);
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H1); // its older place
  });

  test("C-4 when an input recalled before the search is replaced, the draft kept is the one typed before that recall", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H0);
    await search();
    await typed("(+ 1 2)");
    await key("Enter");
    expect(lastLine()).toBe(PROMPT + H2);
    await key("Down");
    expect(lastLine()).toBe(PROMPT + H1);
    await key("Down");
    expect(lastLine()).toBe(PROMPT + H0);
    await key("Down");
    expect(lastLine()).toBe(PROMPT + "dra");
  });

  test("C-4 an input handed to the accept that is not in the history (a caller by hand alone can do it) stands at the prompt as the draft: Up goes to the newest input and Down brings that input back", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    executeTlisp(editor, '(tlisp-repl-history-accept "(zz-nowhere 1)")');
    expect(lastLine()).toBe(PROMPT + "(zz-nowhere 1)");
    await key("Up");
    expect(lastLine()).toBe(PROMPT + H0);
    await key("Down");
    expect(lastLine()).toBe(PROMPT + "(zz-nowhere 1)"); // the place is the draft's, and what stands at the prompt is the draft then
    await key("Down");
    expect(lastLine()).toBe(PROMPT + "(zz-nowhere 1)"); // past the draft nothing changes
  });

  test("C-4 the search run from the normal state of the REPL (M-x, the command by name) puts the input chosen at the prompt and enters the insert state", async () => {
    await evaluate(H2, H1, H0);
    await type("dra");
    executeTlisp(editor, '(progn (editor-set-mode "normal") (tlisp-repl-history-search))');
    expect(mode()).toBe("mx");
    await typed("name");
    await key("Enter");
    expect([lastLine(), mode()]).toEqual([PROMPT + H1, "insert"]);
  });

  // ── C-6: the manual ────────────────────────────────────────────────────────────────────────────────────

  test("C-6 the manual of the editor tells M-r in the table of the keys of the insert state of the REPL, with its command; the built manual holds it; the mode docstring tells it", () => {
    const root = join(import.meta.dir, "..", "..");
    const manual = readFileSync(join(root, "docs/tmax/tmax.texinfo"), "utf8");
    const start = manual.indexOf("@node The Buffer of the REPL");
    expect(start).toBeGreaterThanOrEqual(0); // the row proves its own setup: the section is there
    const section = manual.slice(start, manual.indexOf("@node ", start + 1));
    const insertTable = section.slice(section.indexOf("The keys in the @code{insert} state:"));
    expect(insertTable).toContain("@item M-r");
    expect(insertTable.slice(insertTable.indexOf("@item M-r"))).toContain("@code{tlisp-repl-history-search}");
    const info = join(root, "docs/tmax/tmax.info");
    expect(existsSync(info)).toBe(true);
    expect(readFileSync(info, "utf8")).toContain("tlisp-repl-history-search");
    expect(String(ev(editor, '(major-mode-description "tlisp-repl-mode")'))).toContain("M-r");
  });
});
