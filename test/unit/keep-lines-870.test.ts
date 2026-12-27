/**
 * @file keep-lines-870.test.ts
 * @description `keep-lines`, `flush-lines` and `how-many`: three commands of the lines of one buffer, by their
 * names of Emacs. Each takes a regular expression and works from the cursor to the end of the buffer, or on the
 * region alone when a selection of the visual state stands. Asked for by name, a command reads its expression in
 * the minibuffer, with the history of occur; called from T-Lisp, it takes it as its argument. No key is bound.
 *
 * The rows are in an editor of the process (`createStartedEditor`): the keys are pressed by `handleKey`, and the
 * buffer, the cursor, the status line and the prompt are read by forms. The rows through the REAL client are in
 * `keep-lines-client-870.test.ts`. The spec is `docs/specs/SPEC-870-keep-lines.md` (its criteria are named C-1 …
 * C-13 in the titles); the rows that were seen red on main are named in its record.
 */

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createStartedEditor } from "../helpers/editor-fixture.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;

/** A form evaluated in the global scope; its answer as a plain value, or the words of its error. */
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

/** A string of T-Lisp that holds VALUE: a backslash is written twice in the source of T-Lisp for one in the value. */
const q = (value: string): string => JSON.stringify(value).replace(/\\\\/g, "\\\\\\\\");

const NL = "\n";
/** Five lines, each with a word of its own; `alpha` is on the first and the third. */
const LINES = ["l0 alpha", "l1 beta", "l2 alpha", "l3 gamma", "l4 beta"];
const CONTENT = LINES.join(NL) + NL;
const HISTORY = '(editor/completion/minibuffer/minibuffer-history-values "occur-history")';

/** A started editor on CONTENT; the row proves that it holds it. */
const started = async (content: string = CONTENT): Promise<Editor> => {
  const ed = await createStartedEditor(content);
  expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-mode)")]).toEqual([content, "normal"]); // the witness of every row
  return ed;
};

/** The prompt that is open, or null when none is. */
const prompt = (ed: Editor): { prompt: string; input: string } | null => {
  const view = ed.getEditorState().minibufferView as unknown as { prompt?: string; input?: string } | undefined;
  return view === undefined ? null : { prompt: view.prompt ?? "", input: view.input ?? "" };
};

/** `SPC ;`, the name of a command, Enter: the command is asked for by name. */
const ask = async (ed: Editor, name: string): Promise<void> => {
  await ed.handleKey(" ");
  await ed.handleKey(";");
  for (const ch of name) await ed.handleKey(ch);
  await ed.handleKey("Enter");
};
/** Type TEXT at the prompt that is open, then Enter. */
const answer = async (ed: Editor, text: string): Promise<void> => {
  for (const ch of text) await ed.handleKey(ch);
  await ed.handleKey("Enter");
};
/** Make the last pattern of the search PATTERN, by the key of the search. */
const searched = async (ed: Editor, pattern: string): Promise<void> => {
  await ed.handleKey("/");
  for (const ch of pattern) await ed.handleKey(ch);
  await ed.handleKey("Enter");
  expect(ev(ed, "(search-pattern-get)")).toBe(pattern); // the witness: the search holds its pattern
};

/** The buffer, the cursor and the state of the editor, as one list. */
const state = (ed: Editor): unknown[] => ev(ed, "(list (buffer-text) (cursor-line) (cursor-column) (editor-mode) (visual-get-selection))") as unknown[];

describe("C-1: the three are commands asked for by name, and no key is bound", () => {
  test("C-1 keep-lines asked for by name opens ONE prompt: its text, the state M-x, the last pattern of the search as its input and the history of occur; Enter runs it with the input; the answer is in the history", async () => {
    const ed = await started();
    await searched(ed, "beta");
    expect(ev(ed, "(cursor-line)")).toBe(1); // the witness: the search left the cursor on the line of its match
    ev(ed, "(cursor-move 0 0)");
    await ask(ed, "keep-lines");
    expect([prompt(ed), ev(ed, "(editor-mode)"), ev(ed, '(hashmap-get (minibuffer-state-get) "history")')]).toEqual([{ prompt: "Keep lines containing match for regexp: ", input: "beta" }, "mx", "occur-history"]);
    await ed.handleKey("Enter");
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, HISTORY)]).toEqual(["l1 beta\nl4 beta\n", "Deleted 3 lines, kept 2 lines", ["beta"]]);
  });

  test("C-1 flush-lines asked for by name opens its prompt with its text and the history of occur; Enter runs it", async () => {
    const ed = await started();
    await searched(ed, "beta");
    await ask(ed, "flush-lines");
    expect([prompt(ed), ev(ed, "(editor-mode)"), ev(ed, '(hashmap-get (minibuffer-state-get) "history")')]).toEqual([{ prompt: "Flush lines containing match for regexp: ", input: "beta" }, "mx", "occur-history"]);
    await ed.handleKey("Enter");
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, HISTORY)]).toEqual(["l0 alpha\nl2 alpha\nl3 gamma\n", "Flushed 2 lines", ["beta"]]);
  });

  test("C-1 how-many asked for by name opens its prompt with its text and the history of occur; Enter runs it and no line changes", async () => {
    const ed = await started();
    await searched(ed, "alpha");
    await ask(ed, "how-many");
    expect([prompt(ed), ev(ed, "(editor-mode)"), ev(ed, '(hashmap-get (minibuffer-state-get) "history")')]).toEqual([{ prompt: "How many matches for regexp: ", input: "alpha" }, "mx", "occur-history"]);
    await ed.handleKey("Enter");
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, HISTORY)]).toEqual([CONTENT, '2 matches for "alpha"', ["alpha"]]);
  });

  test("C-1 the three are among the commands the list of M-x is built from", async () => {
    const ed = await started();
    const names = (ev(ed, '(mapcar (lambda (d) (hashmap-get d "name")) (filter "command-detail-interactive-p" (callable-command-details t)))') as string[]);
    expect(names.filter((n) => n === "keep-lines" || n === "flush-lines" || n === "how-many").sort()).toEqual(["flush-lines", "how-many", "keep-lines"]);
  });

  test("C-1 Escape closes the prompt: nothing runs, no line changes, the history of occur is as it was, the editor is in the normal state", async () => {
    const ed = await started();
    await ask(ed, "keep-lines");
    await answer(ed, "beta");
    expect([ev(ed, "(buffer-text)"), ev(ed, HISTORY)]).toEqual(["l1 beta\nl4 beta\n", ["beta"]]); // the witness: one answer is on the history
    await ask(ed, "keep-lines");
    for (const ch of "gamma") await ed.handleKey(ch);
    expect(prompt(ed)).toEqual({ prompt: "Keep lines containing match for regexp: ", input: "gamma" }); // the witness: the prompt is open with an answer typed
    await ed.handleKey("Escape");
    expect([prompt(ed), ev(ed, "(editor-mode)"), ev(ed, HISTORY), ev(ed, "(buffer-text)"), ev(ed, "(undo-history-count)")]).toEqual([null, "normal", ["beta"], "l1 beta\nl4 beta\n", 1]);
  });

  test("C-1 from T-Lisp each runs with its argument and asks nothing", async () => {
    const ed = await started();
    expect([ev(ed, `(keep-lines ${q("alpha")})`), prompt(ed), ev(ed, "(editor-mode)")]).toEqual([3, null, "normal"]);
    expect([ev(ed, `(how-many ${q("alpha")})`), prompt(ed)]).toEqual([2, null]);
  });

  test("C-1 no file under src binds one of the three to a key", () => {
    const files: string[] = [];
    const walk = (folder: string): void => { for (const entry of readdirSync(folder, { withFileTypes: true })) { const at = join(folder, entry.name); if (entry.isDirectory()) walk(at); else if (/\.(tlisp|ts)$/.test(entry.name)) files.push(at); } };
    walk(join(import.meta.dir, "../../src"));
    expect(files.length).toBeGreaterThan(100); // the witness: the files were read
    const binding = /key-(?:bind|map-set-key)\s+"[^"]*"\s+"[^"]*\b(?:[\w/]+\/)?(?:keep-lines|flush-lines|how-many)\b/;
    expect(files.filter((file) => binding.test(readFileSync(file, "utf8")))).toEqual([]);
  });
});

describe("C-2: keep-lines", () => {
  test("C-2 from the first line: the lines without a match are deleted, whole; the status line counts; the value is the number of the lines deleted; the cursor is at the first column of the line where the range began", async () => {
    const ed = await started();
    expect([ev(ed, `(keep-lines ${q("alpha")})`), ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, "(buffer-line-count)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)")])
      .toEqual([3, "l0 alpha\nl2 alpha\n", "Deleted 3 lines, kept 2 lines", 3, 0, 0]);
  });

  test("C-2 the cursor is not at the first column: the line of the cursor is kept and is not searched, and the range begins at the next line", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 1 3)"); // on `l1 beta`, which has no match
    expect([ev(ed, `(keep-lines ${q("alpha")})`), ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, "(cursor-line)")]).toEqual([2, "l0 alpha\nl1 beta\nl2 alpha\n", "Deleted 2 lines, kept 1 line", 2]); // the range began at the second line
  });

  test("C-2 the line of the cursor is kept even where it holds no match, and one that holds a match is not searched: both lines stay", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 0 5)"); // inside `alpha` of the first line
    expect([ev(ed, `(keep-lines ${q("gamma")})`), ev(ed, "(buffer-text)")]).toEqual([3, "l0 alpha\nl3 gamma\n"]); // l1, l2, l4 go
  });

  test("C-2 a match split across lines keeps every line it lies in", async () => {
    const ed = await started(["ab", "cd", "x"].join(NL) + NL);
    expect([ev(ed, `(keep-lines ${q("b\nc")})`), ev(ed, "(buffer-text)"), ev(ed, "(editor-status)")]).toEqual([1, "ab\ncd\n", "Deleted 1 line, kept 2 lines"]);
  });

  test("C-2 a match that reaches the end of the buffer keeps every line it lies in, the last one too", async () => {
    const ed = await started();
    expect([ev(ed, `(keep-lines ${q("alpha[\\s\\S]*")})`), ev(ed, "(buffer-text)"), ev(ed, "(editor-status)")]).toEqual([0, CONTENT, "Deleted 0 lines, kept 5 lines"]);
  });

  test("C-2 an expression that matches nothing deletes every line of the range; the cursor is at the first column of the line where the range began", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 2 0)");
    expect([ev(ed, `(keep-lines ${q("zzz")})`), ev(ed, "(buffer-text)"), ev(ed, "(buffer-line-count)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)"), ev(ed, "(editor-status)")])
      .toEqual([3, "l0 alpha\nl1 beta\n", 3, 2, 0, "Deleted 3 lines, kept 0 lines"]);
  });

  test("C-2 from the first line an expression that matches nothing leaves an empty buffer", async () => {
    const ed = await started();
    expect([ev(ed, `(keep-lines ${q("zzz")})`), ev(ed, "(buffer-text)"), ev(ed, "(buffer-line-count)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)")]).toEqual([5, "", 1, 0, 0]);
  });

  test("C-2 the caret and the dollar hold on each line, as in Emacs", async () => {
    const ed = await started();
    expect([ev(ed, `(keep-lines ${q("^l1|gamma$")})`), ev(ed, "(buffer-text)")]).toEqual([3, "l1 beta\nl3 gamma\n"]);
  });

  test("C-2 from a buffer without its final newline, and from its last line: the lines are taken whole and the buffer keeps its shape", async () => {
    const ed = await started(["ab", "cd"].join(NL));
    expect([ev(ed, `(keep-lines ${q("cd")})`), ev(ed, "(buffer-text)"), ev(ed, "(buffer-line-count)")]).toEqual([1, "cd", 1]);
    expect([ev(ed, `(keep-lines ${q("zzz")})`), ev(ed, "(buffer-text)"), ev(ed, "(buffer-line-count)"), ev(ed, "(cursor-line)")]).toEqual([1, "", 1, 0]);
  });

  test("C-2 with the cursor on the last line of the buffer, not at its first column, nothing is in the range: nothing changes and the count is in the singular", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 4 2)");
    expect([ev(ed, `(keep-lines ${q("alpha")})`), ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, "(undo-history-count)")]).toEqual([0, CONTENT, "Deleted 0 lines, kept 0 lines", 0]);
  });
});

describe("C-3: flush-lines", () => {
  test("C-3 from the first line: the lines with a match are deleted, whole; the status line counts; the value is the number of the lines deleted; the cursor is at the first column of the line where the range began", async () => {
    const ed = await started();
    expect([ev(ed, `(flush-lines ${q("alpha")})`), ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, "(buffer-line-count)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)")])
      .toEqual([2, "l1 beta\nl3 gamma\nl4 beta\n", "Flushed 2 lines", 4, 0, 0]);
  });

  test("C-3 a match that begins before the cursor on the line of the cursor does not delete that line; one that begins at the cursor does", async () => {
    const before = await started();
    ev(before, "(cursor-move 0 5)"); // inside `alpha`, which begins at column 3
    expect([ev(before, `(flush-lines ${q("alpha")})`), ev(before, "(buffer-text)"), ev(before, "(editor-status)")]).toEqual([1, "l0 alpha\nl1 beta\nl3 gamma\nl4 beta\n", "Flushed 1 line"]);
    const at = await started();
    ev(at, "(cursor-move 0 3)");
    expect([ev(at, `(flush-lines ${q("alpha")})`), ev(at, "(buffer-text)"), ev(at, "(editor-status)")]).toEqual([2, "l1 beta\nl3 gamma\nl4 beta\n", "Flushed 2 lines"]);
  });

  test("C-3 a match split across lines deletes every line it lies in, and the count is of the lines", async () => {
    const ed = await started(["ab", "cd", "x"].join(NL) + NL);
    expect([ev(ed, `(flush-lines ${q("b\nc")})`), ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, "(cursor-line)")]).toEqual([2, "x\n", "Flushed 2 lines", 0]);
  });

  test("C-3 an expression that matches nothing deletes nothing: the buffer, the cursor and the count in the status line; no step in the history", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 1 2)");
    expect([ev(ed, `(flush-lines ${q("zzz")})`), state(ed), ev(ed, "(editor-status)"), ev(ed, "(undo-history-count)")]).toEqual([0, ["l0 alpha\nl1 beta\nl2 alpha\nl3 gamma\nl4 beta\n", 1, 2, "normal", null], "Flushed 0 lines", 0]);
  });

  test("C-3 every line of the range is flushed: the buffer ends after the line before the range", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 3 0)");
    expect([ev(ed, `(flush-lines ${q(".")})`), ev(ed, "(buffer-text)"), ev(ed, "(buffer-line-count)")]).toEqual([2, "l0 alpha\nl1 beta\nl2 alpha\n", 4]);
  });

  test("C-2, C-3, C-4 an empty line between the lines of a buffer is a line: it is flushed by a caret and a dollar, counted, and deleted when it holds no match", async () => {
    const flushed = await started(["a", "", "b"].join(NL) + NL);
    expect([ev(flushed, `(how-many ${q("^$")})`), ev(flushed, `(flush-lines ${q("^$")})`), ev(flushed, "(buffer-text)"), ev(flushed, "(editor-status)")]).toEqual([1, 1, "a\nb\n", "Flushed 1 line"]);
    const kept = await started(["a", "", "b"].join(NL) + NL);
    expect([ev(kept, `(keep-lines ${q(".")})`), ev(kept, "(buffer-text)"), ev(kept, "(editor-status)")]).toEqual([1, "a\nb\n", "Deleted 1 line, kept 2 lines"]);
  }, 30_000);

  test("C-3 an expression that matches the empty last line of the buffer alone (a caret and a dollar) matches nothing: no line is flushed, no step is made, and how-many says none", async () => {
    const ed = await started();
    expect([ev(ed, `(how-many ${q("^$")})`), ev(ed, `(flush-lines ${q("^$")})`), state(ed), ev(ed, "(editor-status)"), ev(ed, "(undo-history-count)")])
      .toEqual([0, 0, ["l0 alpha\nl1 beta\nl2 alpha\nl3 gamma\nl4 beta\n", 0, 0, "normal", null], "Flushed 0 lines", 0]);
  });

  test("C-3 from a buffer without its final newline the buffer keeps its shape", async () => {
    const ed = await started(["ab", "cd"].join(NL));
    expect([ev(ed, `(flush-lines ${q("ab")})`), ev(ed, "(buffer-text)"), ev(ed, "(buffer-line-count)")]).toEqual([1, "cd", 1]);
    expect([ev(ed, `(flush-lines ${q("cd")})`), ev(ed, "(buffer-text)"), ev(ed, "(buffer-line-count)")]).toEqual([1, "", 1]);
  });
});

describe("C-4: how-many", () => {
  test("C-4 the matches are counted, each once; the status line; the buffer, the cursor, the selection and the state do not change; no step in the history", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 1 2)");
    expect([ev(ed, `(how-many ${q("alpha")})`), state(ed), ev(ed, "(editor-status)"), ev(ed, "(undo-history-count)")])
      .toEqual([1, ["l0 alpha\nl1 beta\nl2 alpha\nl3 gamma\nl4 beta\n", 1, 2, "normal", null], '1 match for "alpha"', 0]); // the third line alone is after the cursor
    expect([ev(ed, `(how-many ${q("gamma")})`), ev(ed, "(editor-status)")]).toEqual([1, '1 match for "gamma"']);
    expect([ev(ed, `(how-many ${q("zzz")})`), ev(ed, "(editor-status)")]).toEqual([0, '0 matches for "zzz"']);
  });

  test("C-4 the count begins at the cursor: a match that begins before the cursor is not counted, on its line and after it", async () => {
    const inside = await started();
    ev(inside, "(cursor-move 0 4)");
    expect([ev(inside, `(how-many ${q("alpha")})`), ev(inside, "(cursor-line)")]).toEqual([1, 0]); // the third line alone
    const below = await started();
    ev(below, "(cursor-move 3 0)");
    expect(ev(below, `(how-many ${q("alpha")})`)).toBe(0);
  });

  test("C-4 matches that overlap are counted from the end of the one before", async () => {
    const ed = await started(["aaaa", "aaa"].join(NL) + NL);
    expect([ev(ed, `(how-many ${q("aa")})`), ev(ed, `(how-many ${q("aaa")})`), ev(ed, `(how-many ${q("a$")})`)]).toEqual([3, 2, 2]);
  });

  test("C-2, C-3, C-4 a buffer whose last line has no newline ends in that line: a match that begins where the text ends is in the range", async () => {
    const counted = await started(["ab", "cd"].join(NL));
    expect(ev(counted, `(how-many ${q("$")})`)).toBe(2); // the end of each line
    const kept = await started(["ab", "cd"].join(NL));
    expect([ev(kept, `(keep-lines ${q("cd\\b")})`), ev(kept, "(buffer-text)"), ev(kept, "(editor-status)")]).toEqual([1, "cd", "Deleted 1 line, kept 1 line"]); // the line that holds the match stays
    const flushed = await started(["ab", "cd"].join(NL));
    expect([ev(flushed, `(flush-lines ${q("$")})`), ev(flushed, "(buffer-text)"), ev(flushed, "(editor-status)")]).toEqual([2, "", "Flushed 2 lines"]);
  }, 30_000);

  test("C-4 a buffer that ends with its newline: where the text ends is its empty last line, and a match there is no match", async () => {
    const ed = await started(["ab", "cd"].join(NL) + NL);
    expect([ev(ed, `(how-many ${q("$")})`), ev(ed, `(how-many ${q("^$")})`), ev(ed, `(flush-lines ${q("$")})`), ev(ed, "(buffer-text)")]).toEqual([2, 0, 2, ""]);
  });

  test("C-4 a match split across lines is one match", async () => {
    const ed = await started(["ab", "cd", "ab", "cd"].join(NL) + NL);
    expect(ev(ed, `(how-many ${q("b[\\s\\S]c")})`)).toBe(2);
  });
});

describe("C-5: the cursor, the selection and the undo after keep-lines and flush-lines", () => {
  test("C-5 after flush-lines ONE undo, by the key u, gives every line back and puts the cursor where it was", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 1 2)");
    const before = state(ed);
    ev(ed, `(flush-lines ${q("beta")})`);
    expect([ev(ed, "(buffer-text)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)"), ev(ed, "(undo-history-count)")]).toEqual(["l0 alpha\nl2 alpha\nl3 gamma\n", 1, 0, 1]);
    await ed.handleKey("u");
    expect([state(ed), ev(ed, "(editor-status)"), ev(ed, "(undo-history-count)")]).toEqual([before, "Undid: flush-lines", 1]); // the history still holds the step, at its older end
  });

  test("C-5 after keep-lines ONE undo gives every line back and puts the cursor where it was, when the line of the cursor is gone", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 3 0)");
    const before = state(ed);
    ev(ed, `(keep-lines ${q("alpha")})`);
    expect([ev(ed, "(undo-history-count)"), ev(ed, "(buffer-text)"), ev(ed, "(cursor-line)")]).toEqual([1, "l0 alpha\nl1 beta\nl2 alpha\n", 3]);
    await ed.handleKey("u");
    expect([state(ed), ev(ed, "(undo-history-count)")]).toEqual([before, 1]); // the history still holds the step, at its older end
  });

  test("C-5 when every line of the range is flushed the cursor is on the last line of the buffer, at its first column", async () => {
    const ed = await started();
    ev(ed, `(flush-lines ${q(".")})`);
    expect([ev(ed, "(buffer-text)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)")]).toEqual(["", 0, 0]);
  });
});

describe("C-6: the range with a selection of the visual state", () => {
  /** Bind, as a user would, a key of the visual state to each command; each row proves its binding by what the key does. */
  const bound = (ed: Editor): void => {
    ev(ed, '(key-bind "K" "(keep-lines)" "visual")');
    ev(ed, '(key-bind "L" "(flush-lines)" "visual")');
    ev(ed, '(key-bind "H" "(how-many)" "visual")');
  };

  test("C-6 a selection of lines and keep-lines, by a key of the visual state: the selection stands through the prompt; the lines of the region alone are kept or deleted; the lines outside do not change; the selection is gone, the editor is in the normal state, the cursor is at the first column of the line where the region began", async () => {
    const ed = await started();
    bound(ed);
    ev(ed, "(cursor-move 1 0)");
    await ed.handleKey("V");
    await ed.handleKey("j");
    await ed.handleKey("K");
    expect([prompt(ed), ev(ed, "(editor-mode)"), ev(ed, "(visual-get-selection)")]).toEqual([{ prompt: "Keep lines containing match for regexp: ", input: "" }, "mx", [1, 0, 2, 0, "line"]]); // the witness: the prompt is open and the selection stands
    await answer(ed, "beta");
    expect([ev(ed, "(buffer-text)"), state(ed).slice(1), ev(ed, "(editor-status)"), ev(ed, "(undo-history-count)")]).toEqual(["l0 alpha\nl1 beta\nl3 gamma\nl4 beta\n", [1, 0, "normal", null], "Deleted 1 line, kept 1 line", 1]);
  });

  test("C-6 a selection of characters: the lines it touches are taken whole, from its first character to its last; the line of the region where a match begins before the region is not flushed", async () => {
    const ed = await started();
    bound(ed);
    ev(ed, "(cursor-move 1 0)");
    await ed.handleKey("v");
    await ed.handleKey("j");
    await ed.handleKey("$");
    await ed.handleKey("L");
    expect(ev(ed, "(visual-get-selection)")).toEqual([1, 0, 2, 7, "char"]); // the witness: two lines, whole
    await answer(ed, "beta");
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), state(ed).slice(1)]).toEqual(["l0 alpha\nl2 alpha\nl3 gamma\nl4 beta\n", "Flushed 1 line", [1, 0, "normal", null]]);
    // the region begins INSIDE the word that matches: the match begins before the region
    ev(ed, "(cursor-move 0 0)");
    ev(ed, "(cursor-move 1 4)");
    await ed.handleKey("v");
    await ed.handleKey("$");
    expect(ev(ed, "(visual-get-selection)")).toEqual([1, 4, 1, 7, "char"]); // the witness: from the second letter of `beta`
    await ed.handleKey("L");
    await answer(ed, "beta");
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-status)")]).toEqual(["l0 alpha\nl2 alpha\nl3 gamma\nl4 beta\n", "Flushed 0 lines"]);
  });

  test("C-6 a match that begins in the region and runs past its end keeps or deletes every line it lies in, beyond the region too; the other lines beyond the region do not change", async () => {
    const kept = await started(["ab", "cd", "x"].join(NL) + NL);
    bound(kept);
    await kept.handleKey("V"); // the first line alone
    await kept.handleKey("K");
    await answer(kept, "b\\nc");
    expect([ev(kept, "(buffer-text)"), ev(kept, "(editor-status)"), ev(kept, "(undo-history-count)")]).toEqual(["ab\ncd\nx\n", "Deleted 0 lines, kept 2 lines", 0]);
    const flushed = await started(["ab", "cd", "x"].join(NL) + NL);
    bound(flushed);
    await flushed.handleKey("V");
    await flushed.handleKey("L");
    await answer(flushed, "b\\nc");
    expect([ev(flushed, "(buffer-text)"), ev(flushed, "(editor-status)"), ev(flushed, "(undo-history-count)")]).toEqual(["x\n", "Flushed 2 lines", 1]);
  });

  test("C-6 a selection of characters that runs down (its top end on the second line) and one that runs up (its top end on the first): each column is the one of ITS line; a match beyond the last character of the region, or before its first, is not in it", async () => {
    const down = await started();
    bound(down);
    ev(down, "(cursor-move 1 7)"); // the end of the second line is the anchor
    await down.handleKey("v");
    await down.handleKey("j");
    for (let i = 0; i < 5; i++) await down.handleKey("h"); // the cursor on the third line, at its third column
    expect(ev(down, "(visual-get-selection)")).toEqual([1, 7, 2, 2, "char"]); // the witness: the region ends BEFORE the word alpha of the third line
    expect([ev(down, `(how-many ${q("alpha")})`), ev(down, `(flush-lines ${q("alpha")})`), ev(down, "(buffer-text)"), ev(down, "(editor-status)")]).toEqual([0, 0, CONTENT, "Flushed 0 lines"]);
    const up = await started();
    bound(up);
    ev(up, "(cursor-move 1 0)"); // the start of the second line is the anchor
    await up.handleKey("v");
    await up.handleKey("k");
    for (let i = 0; i < 4; i++) await up.handleKey("l"); // the cursor on the first line, at its fifth column
    expect(ev(up, "(visual-get-selection)")).toEqual([1, 0, 0, 4, "char"]); // the witness: the region begins INSIDE the word alpha of the first line
    expect([ev(up, `(how-many ${q("alpha")})`), ev(up, `(flush-lines ${q("alpha")})`), ev(up, "(buffer-text)")]).toEqual([0, 0, CONTENT]);
  });

  test("C-6 keep-lines on a region that begins past the first column: the first line of the region is searched from the first character of the region, as every line", async () => {
    const ed = await started();
    bound(ed);
    ev(ed, "(cursor-move 1 4)");
    await ed.handleKey("v");
    await ed.handleKey("j");
    await ed.handleKey("$");
    await ed.handleKey("K");
    expect(ev(ed, "(visual-get-selection)")).toEqual([1, 4, 2, 7, "char"]); // the witness: from the second line at its fifth column to the end of the third
    await answer(ed, "gamma");
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-status)"), ev(ed, "(undo-history-count)")]).toEqual(["l0 alpha\nl3 gamma\nl4 beta\n", "Deleted 2 lines, kept 0 lines", 1]);
  });

  test("C-6 a block: the lines it touches are taken whole", async () => {
    const ed = await started();
    bound(ed);
    ev(ed, "(cursor-move 1 0)");
    await ed.handleKey("\x16"); // Ctrl-v
    await ed.handleKey("j");
    // a block of ONE column first: the word alpha begins at the third column of the third line, outside it
    expect(ev(ed, "(visual-get-selection)")).toEqual([1, 0, 2, 0, "block"]); // the witness: the two middle lines, the first column alone
    expect(ev(ed, `(how-many ${q("alpha")})`)).toBe(0);
    for (let i = 0; i < 6; i++) await ed.handleKey("l");
    expect(ev(ed, "(visual-get-selection)")).toEqual([1, 0, 2, 6, "block"]); // the witness: the two middle lines, the seven first columns
    expect(ev(ed, `(how-many ${q("alpha")})`)).toBe(1); // the same word, inside the block now
    await ed.handleKey("L");
    await answer(ed, "beta");
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-status)")]).toEqual(["l0 alpha\nl2 alpha\nl3 gamma\nl4 beta\n", "Flushed 1 line"]);
  });

  test("C-6 a selection with no character in it: from the cursor, and the status line says so", async () => {
    const ed = await started();
    bound(ed);
    ev(ed, "(cursor-move 1 0)");
    await ed.handleKey("v");
    await ed.handleKey("L");
    expect(ev(ed, "(visual-get-selection)")).toEqual([1, 0, 1, 0, "char"]); // the witness: the anchor and the cursor on one cell
    await answer(ed, "beta");
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-status)")]).toEqual(["l0 alpha\nl2 alpha\nl3 gamma\n", "Flushed 2 lines (the region is empty: from the cursor)"]);
  });

  test("C-6 how-many by a key of the visual state counts the region alone and leaves the selection, the state and the cursor", async () => {
    const ed = await started();
    bound(ed);
    ev(ed, "(cursor-move 1 0)");
    await ed.handleKey("V");
    await ed.handleKey("j");
    const before = state(ed);
    expect([before[0], before[3], before[4]]).toEqual([CONTENT, "visual", [1, 0, 2, 0, "line"]]); // the witness: the second and the third line
    await ed.handleKey("H");
    await answer(ed, "alpha");
    expect([ev(ed, "(editor-status)"), state(ed)]).toEqual(['1 match for "alpha"', before]);
  });

  test("C-6 a selection that no longer belongs to the visual state is no region: from the cursor to the end of the buffer", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 1 0)");
    await ed.handleKey("V");
    await ed.handleKey("j");
    ev(ed, '(editor-set-mode "normal")'); // a selection that stays behind, as when another key leaves the state
    expect([ev(ed, "(editor-mode)"), ev(ed, "(visual-get-selection)")]).toEqual(["normal", [1, 0, 2, 0, "line"]]); // the witness: a selection stands outside its state
    // the cursor is on the third line (V j): alpha gives 1 in the region as from the cursor; gamma gives 0 in the region and 1 from the cursor
    expect([ev(ed, `(how-many ${q("alpha")})`), ev(ed, `(how-many ${q("gamma")})`), ev(ed, "(editor-status)")]).toEqual([1, 1, '1 match for "gamma"']);
  });

  test("C-6 called from T-Lisp while a selection stands: the region alone, and how-many changes nothing", async () => {
    const ed = await started();
    ev(ed, "(cursor-move 1 0)");
    await ed.handleKey("V");
    await ed.handleKey("j");
    const before = state(ed);
    expect([ev(ed, `(how-many ${q("alpha")})`), ev(ed, `(how-many ${q("beta")})`), state(ed)]).toEqual([1, 1, before]); // one match on each line of the region
    expect(ev(ed, `(flush-lines ${q("beta")})`)).toBe(1);
    expect([ev(ed, "(buffer-text)"), ev(ed, "(editor-mode)"), ev(ed, "(visual-get-selection)")]).toEqual(["l0 alpha\nl2 alpha\nl3 gamma\nl4 beta\n", "normal", null]);
  });
});

describe("C-7: the case rule, and the caret and the dollar on each line", () => {
  const CASES = ["Alpha one", "alpha two", "ALPHA three"].join(NL) + NL;

  test("C-7 a lower-case expression folds the case; an upper-case letter is matched with its case", async () => {
    const ed = await started(CASES);
    expect([ev(ed, `(how-many ${q("alpha")})`), ev(ed, `(how-many ${q("Al")})`), ev(ed, `(how-many ${q("AL")})`), ev(ed, `(how-many ${q("lPh")})`)]).toEqual([3, 1, 1, 0]); // `lPh` holds an upper-case letter: no line has it
  });

  test("C-7 keep-lines and flush-lines under the same rule", async () => {
    const kept = await started(CASES);
    expect([ev(kept, `(keep-lines ${q("ALPHA")})`), ev(kept, "(buffer-text)")]).toEqual([2, "ALPHA three\n"]);
    const flushed = await started(CASES);
    expect([ev(flushed, `(flush-lines ${q("alpha")})`), ev(flushed, "(buffer-text)"), ev(flushed, "(editor-status)")]).toEqual([3, "", "Flushed 3 lines"]);
  });

  test("C-7 an upper-case letter that a backslash quotes does not make the match keep its case", async () => {
    const ed = await started("aX b" + NL);
    expect([ev(ed, `(how-many ${q("\\Sx")})`), ev(ed, `(how-many ${q("\\SX")})`), ev(ed, `(how-many ${q("x")})`)]).toEqual([1, 1, 1]);
  });

  test("C-7 an upper-case letter after two backslashes (a literal backslash before it) is matched with its case; a lower-case expression folds", async () => {
    const ed = await started(["a\\S b", "a\\s b"].join(NL) + NL);
    expect([ev(ed, `(how-many ${q("\\\\S")})`), ev(ed, `(how-many ${q("\\\\s")})`)]).toEqual([1, 2]); // the second matches both lines: its letters are lower-case
  });

  test("C-7 an upper-case letter outside the ASCII letters makes the match keep its case", async () => {
    const ed = await started("é x" + NL);
    expect([ev(ed, `(how-many ${q("é")})`), ev(ed, `(how-many ${q("É")})`)]).toEqual([1, 0]);
  });

  test("C-7 replace-regexp-case-sensitive-p is exported by the module of replace and says what the three follow", async () => {
    const ed = await started();
    const rule = (pattern: string): unknown => ev(ed, `(editor/commands/replace/replace-regexp-case-sensitive-p ${q(pattern)})`);
    expect([rule("abc"), rule("aBc"), rule("\\Sx"), rule("\\\\S"), rule("É"), rule(""), rule("x(?i:y)Z")].map((v) => v === true)).toEqual([false, true, false, true, true, false, true]);
  });

  test("C-7 the description of each of the three commands says that a letter a backslash quotes does not keep the case, and the one of keep-lines says that its line is kept when no selection stands", async () => {
    const ed = await started();
    const said = (name: string): string => String(ev(ed, `(documentation '${name})`));
    expect([said("keep-lines"), said("flush-lines"), said("how-many")].map((text) => text.includes("a backslash quotes"))).toEqual([true, true, true]); // the witnesses: the three descriptions are read
    expect(said("keep-lines").includes("When no selection stands")).toBe(true);
  });

  test("C-7 the caret and the dollar hold on each line for the three commands", async () => {
    const ed = await started();
    expect([ev(ed, `(how-many ${q("^l")})`), ev(ed, `(how-many ${q("a$")})`), ev(ed, `(flush-lines ${q("^l3")})`), ev(ed, "(buffer-text)")]).toEqual([5, 5, 1, "l0 alpha\nl1 beta\nl2 alpha\nl4 beta\n"]); // a dollar: the five lines end in a
  });
});

describe("C-8: the refusals", () => {
  test("C-8 an empty expression: asked for by name with an empty input, and from T-Lisp: the status line names the command, no line changes", async () => {
    const ed = await started();
    ev(ed, "(search-clear)");
    await ask(ed, "keep-lines");
    await ed.handleKey("Enter");
    expect([ev(ed, "(editor-mode)"), prompt(ed), ev(ed, "(editor-status)"), ev(ed, "(buffer-text)")]).toEqual(["normal", null, "keep-lines: no expression given", CONTENT]);
    expect([ev(ed, `(flush-lines ${q("")})`), ev(ed, `(how-many ${q("")})`), ev(ed, "(editor-status)")]).toEqual([null, null, "how-many: no expression given"]);
  });

  test("C-8 an expression that does not parse, asked for by name: the status line names the command and the engine says why; the answer leaves the history of occur; no line changes", async () => {
    const ed = await started();
    ev(ed, '(editor/completion/minibuffer/minibuffer-history-add-to "occur-history" "beta")');
    await ask(ed, "flush-lines");
    await answer(ed, "(2");
    expect([ev(ed, "(editor-mode)"), prompt(ed), ev(ed, "(editor-status)"), ev(ed, "(buffer-text)"), ev(ed, HISTORY)]).toEqual(["normal", null, "flush-lines: Invalid regular expression: missing )", CONTENT, ["beta"]]); // the refused answer is not on the history
    await ask(ed, "how-many");
    await answer(ed, "beta");
    expect(ev(ed, HISTORY)).toEqual(["beta", "beta"]); // the refused answer never entered: the history holds the answer of before and the one of now
  });

  test("C-8 an expression that does not parse, from T-Lisp: said, and nil", async () => {
    const ed = await started();
    expect([ev(ed, `(keep-lines ${q("(2")})`), ev(ed, "(editor-status)"), ev(ed, "(buffer-text)")]).toEqual([null, "keep-lines: Invalid regular expression: missing )", CONTENT]);
  });

  test("C-8 a buffer read-only: keep-lines and flush-lines say so before their prompt opens and in a call from T-Lisp; how-many counts", async () => {
    const ed = await started();
    ev(ed, "(buffer-set-read-only t)");
    expect(ev(ed, "(buffer-read-only-p)")).toBe(true); // the witness
    await ask(ed, "keep-lines");
    expect([ev(ed, "(editor-mode)"), prompt(ed), ev(ed, "(editor-status)"), ev(ed, "(buffer-text)")]).toEqual(["normal", null, "Buffer is read-only", CONTENT]);
    expect([ev(ed, `(flush-lines ${q("alpha")})`), ev(ed, "(editor-status)"), ev(ed, `(how-many ${q("alpha")})`), ev(ed, "(editor-status)"), ev(ed, "(buffer-text)"), ev(ed, "(undo-history-count)")])
      .toEqual([null, "Buffer is read-only", 2, '2 matches for "alpha"', CONTENT, 0]);
  });

  test("C-8 a prompt refused for the buffer read-only opens when the buffer can be changed again", async () => {
    const ed = await started();
    ev(ed, "(buffer-set-read-only t)");
    ev(ed, "(buffer-set-read-only nil)");
    await ask(ed, "how-many");
    expect(prompt(ed)).toEqual({ prompt: "How many matches for regexp: ", input: "" });
  });
});

describe("C-10: the manual", () => {
  test("C-10 the manual tells the three commands, in the chapter of replace: how they are reached, the range, the undo, the case rule and the refusals", () => {
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    const replace = manual.indexOf("@node Search and Replace");
    const killRing = manual.indexOf("@node Kill Ring");
    expect(replace).toBeGreaterThan(0); // the witness: the chapter is there
    expect(killRing).toBeGreaterThan(replace); // the witness: and the next chapter after it
    const chapter = manual.slice(replace, killRing);
    const section = chapter.indexOf("@section Keeping, Flushing and Counting Lines");
    expect(section).toBeGreaterThan(0); // the witness: the section is in the chapter of replace
    const text = chapter.slice(section);
    for (const sentence of [
      "@code{keep-lines}", "@code{flush-lines}", "@code{how-many}", "@kbd{M-x}", "the history of occur",
      "from the cursor to the end of the buffer", "the region alone", "One undo", "upper-case letter",
      "Buffer is read-only", "no expression given", "does not parse", "Deleted 5 lines, kept 2 lines",
      "Flushed 3 lines", '12 matches for "foo"',
    ]) expect(text.includes(sentence), sentence).toBe(true);
  });
});
