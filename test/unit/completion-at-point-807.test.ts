import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, expectLeft, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #807, piece 2 — the completion at point: the contract with its pluggable sources, the prefix, the source
 * of the callables, the order of the hits, the rows of the popup, the keys and their session, the accept,
 * and the trigger with its guards — in an editor of the process. The rows through the real client are in
 * `completion-at-point-client-807.test.ts`.
 *
 * The module is `editor/completion/at-point`: T-Lisp decides WHAT the completion offers; TypeScript
 * carries the timer (`run-after`), the two hook calls of the insert handler, and the transport of a popup
 * that was set with no key in flight.
 */

const q = (text: string): string => JSON.stringify(text);
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const ev = (editor: Editor, code: string): unknown => plain(executeTlisp(editor, code));
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** The T-Lisp text of a list of the NAMES (the sources of the completion, as a row gives them back). */
const listOf = (names: unknown[]): string => `(list ${names.map((name) => JSON.stringify(String(name))).join(" ")})`;
/** The content of the buffer of the rows: a form whose symbol is completed, and filler. */
const CONTENT = ';; the row buffer\n(buffer-lin 0)\nalpha beta\n(set-buffer-filename "x")\n';

describe("#807 piece 2 — the completion at point", () => {
  let fixture: EditorFixture;
  let editor: Editor;

  beforeEach(async () => {
    fixture = await createEditorFixture({ initialContent: CONTENT });
    editor = fixture.editor;
    executeTlisp(editor, "(require-module editor/completion/at-point)");
  });
  afterEach(async () => {
    await fixture?.dispose();
  });

  /** The editor on the line 1, in the insert state, right after `buffer-lin`; the status line cleared; the
   *  buffer's major mode is lisp (a mode of the default list of the trigger: the arming check of Q-1). */
  const atTheSymbol = async (): Promise<void> => {
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 11) (editor-set-status "") (editor-set-mode "insert"))');
  };
  /** The popup of the model of the editor, or nil. */
  const popup = (): unknown => editor.getState().atPointPopup;
  /** The keys of the popup that is open, as the model holds them. */
  const keysOf = (): [string, string][] => (editor.getState().atPointPopup?.keys ?? []) as [string, string][];

  // ── the contract (C-1) ──────────────────────────────────────────────────────────────────────────────────
  test("C-1 the default sources answer the table of the callables: (start end table), the list of the three", () => {
    executeTlisp(editor, '(major-mode-set "lisp")'); // a buffer of T-Lisp: there the default sources answer the callables (outside T-Lisp, the first answers the words)
    const answer = ev(editor, '(completion-at-point-run-sources (completion-at-point-functions) 1 13 "buffer-lin")') as [number, number, unknown[]];
    expect(answer.length).toBe(3);
    expect(answer[0]).toBe(1);
    expect(answer[1]).toBe(13);
    expect(Array.isArray(answer[2])).toBe(true);
    const values = (answer[2] as Record<string, unknown>[]).map((hit) => hit["value"]);
    expect(values).toContain("buffer-line");
    expect(values).toContain("completion-at-point");
  });

  test("C-1 the first source that answers wins, and the sources after it are not asked", () => {
    executeTlisp(editor, `
      (defvar cap-row-asked nil)
      (defun cap-row-source-a (start end text)
        (list start end (list (hashmap "value" "zz-first-a"))))
      (defun cap-row-source-b (start end text)
        (set! cap-row-asked t)
        (list start end (list (hashmap "value" "zz-second-b"))))`);
    const answer = ev(editor, '(completion-at-point-run-sources (list "cap-row-source-a" "cap-row-source-b") 1 13 "buffer-lin")') as [number, number, Record<string, unknown>[]];
    expect((answer[2] as Record<string, unknown>[])[0]!["value"]).toBe("zz-first-a");
    expect(ev(editor, "cap-row-asked")).toBeFalsy();
  });

  test("C-1 a source is asked with the start, the end and the text of the symbol, in that order", () => {
    executeTlisp(editor, `
      (defvar cap-row-asked-args nil)
      (defun cap-row-recording (start end text)
        (set! cap-row-asked-args (list start end text))
        nil)
      (defun cap-row-good (start end text) (list start end (list (hashmap "value" "zz-good"))))`);
    ev(editor, '(completion-at-point-run-sources (list "cap-row-recording" "cap-row-good") 1 13 "buffer-lin")');
    expect(ev(editor, "cap-row-asked-args")).toEqual([1, 13, "buffer-lin"]);
  });

  test("C-1 an answer of another shape is skipped: nil, a string, a list of two, a list of four, a list of five, a start or an end that is not a number, a third element that is not a list; the next source is asked", () => {
    executeTlisp(editor, `
      (defun cap-row-nil (start end text) nil)
      (defun cap-row-str (start end text) "not-a-table")
      (defun cap-row-short (start end text) (list start end))
      (defun cap-row-long (start end text) (list start end (list (hashmap "value" "zz-long")) 1 2))
      (defun cap-row-four (start end text) (list start end (list (hashmap "value" "zz-four")) 1))
      (defun cap-row-word-start (start end text) (list "s" end (list (hashmap "value" "zz-word-start"))))
      (defun cap-row-word-end (start end text) (list start "e" (list (hashmap "value" "zz-word-end"))))
      (defun cap-row-no-table (start end text) (list start end "zz-no-table"))
      (defun cap-row-good (start end text) (list start end (list (hashmap "value" "zz-good"))))`);
    for (const first of ["cap-row-nil", "cap-row-str", "cap-row-short", "cap-row-long", "cap-row-four", "cap-row-word-start", "cap-row-word-end", "cap-row-no-table"]) {
      const answer = ev(editor, `(completion-at-point-run-sources (list "${first}" "cap-row-good") 1 13 "buffer-lin")`) as [number, number, Record<string, unknown>[]];
      expect((answer[2] as Record<string, unknown>[])[0]!["value"], `${first} skipped`).toBe("zz-good");
    }
  });

  test("C-1 when no source answers, the run answers nil, and the command closes the popup and says so", async () => {
    executeTlisp(editor, "(defun cap-row-never (start end text) nil)");
    expect(ev(editor, '(completion-at-point-run-sources (list "cap-row-never") 1 13 "buffer-lin")')).toBeFalsy();
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-trigger-set nil)");
    executeTlisp(editor, `(completion-at-point-sources-set (list "cap-row-never"))`);
    executeTlisp(editor, "(completion-at-point)");
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(editor-status)"))).toContain("no source");
    executeTlisp(editor, `(completion-at-point-sources-set (list "cap-source-callables"))`);
  });

  // ── the prefix (C-2) ────────────────────────────────────────────────────────────────────────────────────
  test("C-2 the prefix: a word at its end, punctuation before it, the slash of a module path, the other characters of a symbol, and no symbol", () => {
    executeTlisp(editor, '(progn (major-mode-set "lisp") (buffer-replace-range 0 0 0 99 "(cap-row (editor/completion/at-point) a+b*c<1>?!:x#y&z-wd)") nil)'); // a buffer of T-Lisp: the rule of a name
    const onLine = (col: number): unknown => {
      executeTlisp(editor, `(cursor-move 0 ${col})`);
      return ev(editor, "(completion-at-point-prefix)");
    };
    expect(onLine(8)).toEqual([1, "cap-row", 8]); // after `cap-row`, before the space
    expect(onLine(36)).toEqual([10, "editor/completion/at-point", 36]); // the slash is a character of a symbol
    expect(onLine(57)).toEqual([38, "a+b*c<1>?!:x#y&z-wd", 57]); // every character of the reader's symbols, the dash included
    expect(onLine(1)).toEqual([1, "", 1]); // right after the open paren: no symbol
    executeTlisp(editor, "(cursor-move 2 0)");
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([0, "", 0]); // an empty line
  });

  test("C-2 the source of the callables answers the table of every callable; asked again it is the same candidates (read warm), and the reset makes the next ask build them again", () => {
    const table = ev(editor, "(completion-at-point-table)") as Record<string, unknown>[];
    const details = ev(editor, "(callable-command-details)") as Record<string, unknown>[];
    expect(table.length).toBe(details.length);
    const values = table.map((hit) => hit["value"]);
    expect(values).toContain("buffer-line");
    expect(values).toContain("run-after");
    const firstOf = (): unknown => (executeTlisp(editor, "(completion-at-point-table)") as { value: { value: unknown }[] }).value[0]!.value;
    const warm = firstOf();
    expect(firstOf()).toBe(warm); // built once: the same candidate is answered
    executeTlisp(editor, "(completion-at-point-table-reset)");
    const rebuilt = ev(editor, "(completion-at-point-table)") as Record<string, unknown>[];
    expect(rebuilt.length).toBe(details.length);
    expect(rebuilt.map((hit) => hit["value"])).toEqual(values);
    expect(firstOf()).not.toBe(warm); // built again: a new candidate
  });

  test("C-2 the table is built again when the generation of the registry moves: a module registered later is in it", () => {
    const before = ev(editor, "(length (completion-at-point-table))") as number;
    const genBefore = ev(editor, "(module-registry-generation)") as number;
    executeTlisp(editor, "(defmodule cap-row-gen (export cap-row-gen-fn) (defun cap-row-gen-fn () 1))");
    const genAfter = ev(editor, "(module-registry-generation)") as number;
    expect(genAfter).toBeGreaterThan(genBefore); // the generation moved with the module
    const after = ev(editor, "(length (completion-at-point-table))") as number;
    expect(after).toBe(before + 1); // the table was built again, and it holds the callable of the new module
    const values = (ev(editor, "(completion-at-point-table)") as Record<string, unknown>[]).map((hit) => hit["value"]);
    expect(values).toContain("cap-row-gen-fn");
  });

  // ── the order, the rows and the count (C-3) ─────────────────────────────────────────────────────────────
  test("C-3 the hits: the names that begin with the word first, then the others, alphabetical in each group", async () => {
    await atTheSymbol();
    const all = ev(editor, "(completion-at-point-hits \"buffer\")") as string[];
    const begin = all.findIndex((name) => !String(name).startsWith("buffer")); // the first group ends where a name does not begin with the word
    expect(begin).toBeGreaterThan(0);
    expect(all.length).toBeGreaterThan(begin);
    for (let i = 0; i < all.length; i++) {
      if (i < begin) expect(String(all[i]).startsWith("buffer"), `row ${i} of the first group`).toBe(true);
      else expect(String(all[i]).startsWith("buffer"), `row ${i} of the second group`).toBe(false);
    }
    const sorted = (rows: string[]): boolean => rows.every((row, i) => i === 0 || String(rows[i - 1]) <= String(row));
    expect(sorted(all.slice(0, begin))).toBe(true);
    expect(sorted(all.slice(begin))).toBe(true);
  });

  test("C-3 the popup shows the first ten rows with the documentation as the annotation, and the count says what does not fit", async () => {
    executeTlisp(editor, '(buffer-replace-range 1 0 1 99 "(buffer 0)")');
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 7) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point)");
    const shown = popup() as { rows: { text: string; annotation?: string }[]; count?: string; column: number; line: number };
    expect(shown.rows.length).toBe(10);
    expect(shown.rows[0]!.text.startsWith("buffer")).toBe(true);
    expect(typeof shown.rows[0]!.annotation).toBe("string");
    const annotated = shown.rows.filter((row) => row.annotation !== "");
    expect(annotated.length).toBeGreaterThan(0); // the rows that have documentation show its first line (763 of the 1,721 callables have none: their annotation is the empty string)
    const total = ev(editor, '(length (completion-at-point-hits "buffer"))') as number;
    expect(shown.count).toBe(`${total - 10} more`);
    expect(shown.line).toBe(1);
    expect(shown.column).toBe(1);
  });

  test("C-3 no count when every hit is shown", async () => {
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 3 20) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point)"); // the word `set-buffer-filename` alone matches few
    const shown = popup() as { rows: { text: string }[]; count?: string } | null;
    expect(shown).toBeTruthy();
    expect(shown!.count).toBeUndefined();
  });

  test("C-3 the word is matched as TEXT, never as the syntax of a component: a word that begins with !, & or = is a literal, and the regexp characters of a symbol match literally", async () => {
    const withSource = async (sourceName: string, displays: string[], word: string, expectRows: string[]): Promise<void> => {
      executeTlisp(editor, `(defun ${sourceName} (start end text) (list start end (list ${displays.map((d) => `(hashmap "value" ${JSON.stringify(d)} "display" ${JSON.stringify(d)})`).join(" ")})))`);
      const sourcesBefore = ev(editor, "(completion-at-point-functions)");
      executeTlisp(editor, `(completion-at-point-sources-set (list "${sourceName}"))`);
      try {
        executeTlisp(editor, "(completion-at-point-hide)"); // a popup of the sub-case before is closed: C-/ below OPENS
        executeTlisp(editor, `(buffer-replace-range 1 0 1 99 "${word} zz")`);
        executeTlisp(editor, `(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 ${word.length}) (editor-set-status "") (editor-set-mode "insert"))`);
        await editor.handleKey("\x1f");
        const shown = popup() as { rows: { text: string }[] } | null;
        expect(shown?.rows.map((row) => row.text), `${word}`).toEqual(expectRows);
      } finally {
        executeTlisp(editor, `(completion-at-point-sources-set ${listOf(sourcesBefore as unknown[])})`);
      }
    };
    // ! is the negation sigil of a component; as text the word finds only the name that holds it
    await withSource("cap-row-source-bang", ["a!b", "ab", "other"], "!b", ["a!b"]);
    // & is the annotation sigil; as text the word finds only the name that holds it
    await withSource("cap-row-source-amp", ["a&b", "ab", "other"], "&b", ["a&b"]);
    // the regexp characters of a symbol match literally: a+b is not one-or-more a
    await withSource("cap-row-source-plus", ["xa+b-y", "xaab-y", "other"], "a+b", ["xa+b-y"]);
    // the word ! alone against the callables: as text it finds the names that HOLD a ! (grep-backend-set! …);
    // as the negation sigil it would reject nothing and every callable would be shown
    const sourcesBefore = ev(editor, "(completion-at-point-functions)");
    executeTlisp(editor, '(completion-at-point-sources-set (list "cap-source-callables"))');
    try {
      executeTlisp(editor, "(completion-at-point-hide)"); // a popup of the sub-case before is closed
      executeTlisp(editor, '(buffer-replace-range 1 0 1 99 "! zz")');
      executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 1) (editor-set-status "") (editor-set-mode "insert"))');
      await editor.handleKey("\x1f");
      const shown = popup() as { rows: { text: string }[]; count?: string } | null;
      expect(shown, "the word ! shows the names that hold it").toBeTruthy();
      expect(shown!.rows.length).toBeGreaterThan(0);
      for (const row of shown!.rows) expect(row.text.includes("!"), `${row.text} holds a !`).toBe(true);
      expect(shown!.rows.some((row) => row.text === "buffer-append")).toBe(false); // a name without a ! is not shown
    } finally {
      executeTlisp(editor, `(completion-at-point-sources-set ${listOf(sourcesBefore as unknown[])})`);
    }
  });

  test("C-3 the first group begins with the word CASE-SENSITIVELY; a name that begins with it only in another case is of the second group, once", async () => {
    const sourceName = "cap-row-source-case";
    executeTlisp(editor, `(defun ${sourceName} (start end text)
      (list start end (list (hashmap "value" "Buffer-x" "display" "Buffer-x")
                            (hashmap "value" "buffer-y" "display" "buffer-y")
                            (hashmap "value" "xbuffer" "display" "xbuffer"))))`);
    const sourcesBefore = ev(editor, "(completion-at-point-functions)");
    executeTlisp(editor, `(completion-at-point-sources-set (list "${sourceName}"))`);
    try {
      executeTlisp(editor, '(buffer-replace-range 1 0 1 99 "buffer zz")');
      executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 6) (editor-set-status "") (editor-set-mode "insert"))');
      await editor.handleKey("\x1f");
      const shown = popup() as { rows: { text: string }[] };
      expect(shown.rows.map((row) => row.text)).toEqual(["buffer-y", "Buffer-x", "xbuffer"]);
    } finally {
      executeTlisp(editor, `(completion-at-point-sources-set ${listOf(sourcesBefore as unknown[])})`);
    }
  });

  test("C-3 the annotation is the FIRST LINE of the documentation of the row shown", async () => {
    executeTlisp(editor, `
      (defun cap-row-source-lines (start end text)
        (list start end (list (hashmap "value" "zz-lines-word" "display" "zz-lines-word" "metadata" (hashmap "documentation" "first line\\nsecond line")))))`);
    const sourcesBefore = ev(editor, "(completion-at-point-functions)");
    executeTlisp(editor, '(completion-at-point-sources-set (list "cap-row-source-lines"))');
    try {
      executeTlisp(editor, '(buffer-replace-range 1 0 1 99 "(zz-lines-word 0)")');
      executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 14) (editor-set-status "") (editor-set-mode "insert"))');
      await editor.handleKey("\x1f");
      const shown = popup() as { rows: { text: string; annotation?: string }[] };
      expect(shown.rows.map((row) => row.text)).toEqual(["zz-lines-word"]);
      expect(shown.rows[0]!.annotation).toBe("first line");
    } finally {
      executeTlisp(editor, `(completion-at-point-sources-set ${listOf(sourcesBefore as unknown[])})`);
    }
  });

  test("C-3 the command with no symbol before the cursor closes the popup that is open and says so; with no hits, too", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point)");
    expect(popup()).toBeTruthy(); // a popup is open before each refusal
    executeTlisp(editor, '(cursor-move 1 12)'); // after the space: no symbol
    executeTlisp(editor, "(completion-at-point)");
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(editor-status)"))).toBe("Completion at point: no symbol before the cursor");
    executeTlisp(editor, '(cursor-move 1 11)');
    executeTlisp(editor, "(completion-at-point)");
    expect(popup()).toBeTruthy();
    executeTlisp(editor, '(progn (buffer-replace-range 1 1 1 11 "zzqq-wrong") (cursor-move 1 11))'); // the word `zzqq` matches nothing
    executeTlisp(editor, "(completion-at-point)");
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(editor-status)"))).toBe("Completion at point: nothing matches zzqq-wrong");
  });

  test("C-3 the popup shows the DISPLAY of a candidate and the accept puts its VALUE into the buffer (they differ)", async () => {
    // the buffer holds `zz-the-display 0` on the line: the word is the DISPLAY; the VALUE is another text
    executeTlisp(editor, `
      (defun cap-row-source (start end text)
        (list start end (list (hashmap "value" "zz-the-value" "display" "zz-the-display" "metadata" (hashmap "documentation" "the doc of the row")))))`);
    const sourcesBefore = ev(editor, "(completion-at-point-functions)");
    executeTlisp(editor, '(completion-at-point-sources-set (list "cap-row-source"))');
    try {
      executeTlisp(editor, '(buffer-replace-range 1 0 1 99 "(zz-the-display 0)")');
      executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 15) (editor-set-status "") (editor-set-mode "insert"))'); // right after the word (it is 14 characters)
      await editor.handleKey("\x1f");
      const shown = popup() as { rows: { text: string; annotation?: string }[] };
      expect(shown.rows.map((row) => row.text)).toEqual(["zz-the-display"]); // the row shows the display…
      expect(shown.rows[0]!.annotation).toBe("the doc of the row"); // the first line of the documentation, from the metadata
      await editor.handleKey("Tab");
      expect(String(ev(editor, "(buffer-line 1)"))).toBe("(zz-the-value 0)"); // …and the accept puts the VALUE
    } finally {
      executeTlisp(editor, `(completion-at-point-sources-set ${listOf(sourcesBefore as unknown[])})`);
    }
  });

  // ── the keys, the accept and the session (C-4) ──────────────────────────────────────────────────────────
  test("C-4 the keys of the popup are C-n, C-p, Tab and C-/, each with the form of its session", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point)");
    const keys = keysOf();
    expect(keys.map(([name]) => name)).toEqual(["C-n", "C-p", "Tab", "C-/"]);
    expect(keys[0]![1]).toBe("(completion-at-point-next 0)");
    expect(keys[1]![1]).toBe("(completion-at-point-prev 0)");
    expect(keys[2]![1]).toBe("(completion-at-point-accept 0)");
    expect(keys[3]![1]).toBe("(cap-hide 0)");
  });

  test("C-4 C-n moves the selection and scrolls the window; the last row stops it; C-p goes back and the first row stops it", async () => {
    executeTlisp(editor, '(buffer-replace-range 1 0 1 99 "(buffer 0)")');
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 7) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point)");
    const total = ev(editor, '(length (completion-at-point-hits "buffer"))') as number;
    const hits = ev(editor, "(completion-at-point-hits \"buffer\")") as string[];
    expect(total).toBeGreaterThan(10);
    for (let i = 1; i <= 10; i++) await editor.handleKey("C-n");
    const edge = popup() as { current: number; rows: { text: string }[] };
    expect(edge.current).toBe(9); // the last row of the first window: the selection did not leave it
    expect(edge.rows[0]!.text).toBe(hits[1]!); // … and the window moved one row under it
    for (let i = 11; i <= total + 3; i++) await editor.handleKey("C-n");
    const scrolled = popup() as { current: number; rows: { text: string }[] };
    // the model holds the selection WITHIN the window of ten: at the last row it is 9
    expect(scrolled.current).toBe(9);
    expect(scrolled.rows.length).toBe(10);
    expect(scrolled.rows[0]!.text).toBe(hits[total - 10]!); // the window scrolled to the end
    expect(String(ev(editor, "(editor-status)"))).toBe(""); // the presses past the last row were refused by the module: no error reached the status line
    await editor.handleKey("C-p"); // ONE row back from the end: the selection stays in view
    const oneBack = popup() as { current: number; rows: { text: string }[] };
    expect(oneBack.current).toBe(8); // the row before the last, inside the same window…
    expect(oneBack.rows[0]!.text).toBe(hits[total - 10]!); // …which did not move
    for (let i = 1; i < total + 3; i++) await editor.handleKey("C-p");
    const back = popup() as { current: number; rows: { text: string }[] };
    expect(back.current).toBe(0);
    expect(back.rows[0]!.text).toBe(hits[0]!); // the window is back at its first
    expect(String(ev(editor, "(editor-status)"))).toBe(""); // the presses past the first row were refused by the module
  });

  test("C-4 a popup opened again begins at its first row and its first window, whatever the popup before selected", async () => {
    executeTlisp(editor, '(buffer-replace-range 1 0 1 99 "(buffer 0)")');
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 7) (editor-set-status "") (editor-set-mode "insert"))');
    await editor.handleKey("\x1f");
    for (let i = 0; i < 12; i++) await editor.handleKey("C-n"); // the window has moved
    expect((popup() as { current: number }).current).toBeGreaterThan(0);
    await editor.handleKey("\x1f"); // closes
    expect(popup()).toBeFalsy();
    await editor.handleKey("\x1f"); // opens again
    const again = popup() as { current: number; rows: { text: string }[] };
    expect(again.current).toBe(0);
    expect(again.rows[0]!.text).toBe(String((ev(editor, '(completion-at-point-hits "buffer")') as string[])[0]));
  });

  test("C-4 the form of the accept, run while another buffer is current, closes the popup and puts nothing in either buffer (a popup is drawn over its buffer alone: piece 1 gives its key to nobody there, so the form is run by hand, as a script or a socket eval runs it)", async () => {
    await atTheSymbol();
    await editor.handleKey("\x1f");
    expect(popup()).toBeTruthy();
    const acceptForm = keysOf()[2]![1]; // "(completion-at-point-accept N)": the form of the key Tab
    const opened = String(ev(editor, "(buffer-current)"));
    executeTlisp(editor, '(progn (buffer-create "cap-row-other") (buffer-switch "cap-row-other"))');
    expect(String(ev(editor, "(buffer-current)"))).toBe("cap-row-other");
    // the other buffer holds, at the place the popup is tied to (the line 1), a text a wrong accept would change
    executeTlisp(editor, '(buffer-insert "some text\\nanother line here")');
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("another line here");
    executeTlisp(editor, acceptForm);
    expect(popup()).toBeFalsy(); // the form closed the popup…
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("another line here"); // …and put nothing in the buffer that is current now
    expect(String(ev(editor, "(buffer-line 0)"))).toBe("some text");
    executeTlisp(editor, `(buffer-switch ${JSON.stringify(opened)})`);
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("(buffer-lin 0)"); // nor in the buffer of the popup
  });

  test("C-4 Tab accepts the row selected: the symbol is replaced, the cursor stands after it, and one undo brings the word back", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point)");
    await editor.handleKey("Tab");
    expect(editor.getState().atPointPopup).toBeFalsy();
    const line = String(ev(editor, "(buffer-line 1)"));
    expect(line).toBe("(buffer-line 0)");
    const cursor = editor.getState().cursorPosition;
    expect(cursor.column).toBe(1 + "buffer-line".length);
    executeTlisp(editor, "(undo)");
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("(buffer-lin 0)");
  });

  test("C-4 the byte of C-/ closes the popup when it is open and opens it when it is not (the toggle)", async () => {
    await atTheSymbol();
    await editor.handleKey("\x1f"); // opens (nothing was open)
    expect(popup()).toBeTruthy();
    await editor.handleKey("\x1f"); // the popup's own key, the byte of C-/, closes it
    expect(popup()).toBeFalsy();
    await editor.handleKey("\x1f"); // opens again
    expect(popup()).toBeTruthy();
  });

  test("C-4 any other key closes the popup before it runs: a printable character is inserted and the popup is gone", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point)");
    await editor.handleKey("x");
    expect(editor.getState().atPointPopup).toBeFalsy();
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("(buffer-linx 0)");
  });

  test("C-4 a key of a popup whose session is not the last one closes the popup and puts nothing in a buffer; the live session works", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point)"); // the session 1
    const staleForm = keysOf()[0]![1]; // "(completion-at-point-next 0)"
    executeTlisp(editor, "(completion-at-point)"); // the session 2: opened again
    expect(String(keysOf()[0]![1])).toBe("(completion-at-point-next 1)");
    const before = String(ev(editor, "(buffer-line 1)"));
    executeTlisp(editor, staleForm); // the stale key
    expect(editor.getState().atPointPopup).toBeFalsy(); // the popup is closed
    expect(String(ev(editor, "(buffer-line 1)"))).toBe(before); // nothing was put in the buffer
    // the live session still works: opened once more, its keys run
    executeTlisp(editor, "(completion-at-point)");
    await editor.handleKey("C-n");
    expect((popup() as { current: number }).current).toBe(1);
  });

  // ── the trigger (C-6) ───────────────────────────────────────────────────────────────────────────────────
  test("C-6 the delay answers 200 as built, and is set", () => {
    expect(ev(editor, "(completion-at-point-delay)")).toBe(200);
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    expect(ev(editor, "(completion-at-point-delay)")).toBe(40);
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the fire opens the popup with no status message and no key in flight", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    executeTlisp(editor, "(completion-at-point-maybe-trigger)"); // what the handler offers after a printable insert
    expect(popup()).toBeFalsy(); // the pause is armed, nothing is shown yet
    await sleep(250);
    expect(popup()).toBeTruthy();
    expect(String(ev(editor, "(editor-status)"))).toBe(""); // no message
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the fire holds when the cursor moved since the arm (on its line, or to another line at the same column), when the editor left the insert state, when the buffer changed, and when no symbol is before the cursor", async () => {
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    const armedAt = async (line: number, column: number): Promise<void> => {
      executeTlisp(editor, `(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move ${line} ${column}) (editor-set-status "") (editor-set-mode "insert") (completion-at-point-maybe-trigger))`);
    };
    // each pair ends where the pair before armed, so that the guard alone tells the cases apart
    await armedAt(1, 11);
    executeTlisp(editor, "(cursor-move 1 5)"); // the cursor moved on its line
    await sleep(250);
    expect(popup()).toBeFalsy();

    executeTlisp(editor, '(buffer-replace-range 0 0 0 99 "(buffer-lin 0)")'); // the line 0 now ends a symbol at the same column too
    await armedAt(1, 11);
    executeTlisp(editor, "(cursor-move 0 11)"); // the cursor moved to another line, at the same column, where the SAME symbol ends: only the line differs
    await sleep(250);
    expect(popup()).toBeFalsy(); // the LINE alone holds the fire

    await armedAt(1, 11);
    executeTlisp(editor, '(editor-set-mode "normal")'); // the mode left
    await sleep(250);
    expect(popup()).toBeFalsy();

    await armedAt(1, 11);
    // the buffer changed: the other buffer holds the same symbol at the armed line and column, the mode and the place are those of the arm
    executeTlisp(editor, '(progn (buffer-create "cap-row-trigger-other") (buffer-switch "cap-row-trigger-other") (buffer-insert "x\\n(buffer-lin 0)") (editor-set-mode "normal") (cursor-move 1 11) (editor-set-mode "insert"))');
    expect(String(ev(editor, "(buffer-current)"))).toBe("cap-row-trigger-other");
    await sleep(250);
    expect(popup()).toBeFalsy(); // the BUFFER alone holds the fire
    const away = String(ev(editor, "(buffer-current)"));

    executeTlisp(editor, '(progn (cursor-move 2 0) (editor-set-mode "insert"))'); // no symbol before the cursor
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await sleep(250);
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(editor-status)"))).toBe(""); // nothing was said by any fire
    executeTlisp(editor, `(buffer-switch ${JSON.stringify(away)})`);
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the fire says nothing and shows nothing when no source answers, and when nothing matches the word", async () => {
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    const sourcesBefore = ev(editor, "(completion-at-point-functions)");
    executeTlisp(editor, "(defun cap-row-never (start end text) nil)");
    executeTlisp(editor, '(completion-at-point-sources-set (list "cap-row-never"))');
    try {
      await atTheSymbol();
      executeTlisp(editor, "(completion-at-point-maybe-trigger)");
      await sleep(250);
      expect(popup()).toBeFalsy();
      expect(String(ev(editor, "(editor-status)"))).toBe("");
      executeTlisp(editor, `(completion-at-point-sources-set ${listOf(sourcesBefore as unknown[])})`);
      executeTlisp(editor, "(progn (buffer-replace-range 1 1 1 11 \"zzqq-wrong\") (cursor-move 1 11))");
      executeTlisp(editor, "(completion-at-point-maybe-trigger)");
      await sleep(250);
      expect(popup()).toBeFalsy();
      expect(String(ev(editor, "(editor-status)"))).toBe("");
    } finally {
      executeTlisp(editor, `(completion-at-point-sources-set ${listOf(sourcesBefore as unknown[])})`);
      executeTlisp(editor, "(completion-at-point-delay-set 200)");
    }
  });

  test("C-6 a popup closed by its own key inside the pause is not opened again by the fire of the pause", async () => {
    executeTlisp(editor, "(completion-at-point-delay-set 120)");
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await editor.handleKey("\x1f"); // opened by the key
    await editor.handleKey("\x1f"); // closed by its key: the user did not want it
    expect(popup()).toBeFalsy();
    await sleep(400); // the pause would have ended
    expect(popup()).toBeFalsy();
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the fire does not replace a popup the user opened by its key: the pause that a character armed is forgotten when the popup stands", async () => {
    executeTlisp(editor, "(completion-at-point-delay-set 120)");
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-maybe-trigger)"); // the pause armed by the character's handler
    await editor.handleKey("\x1f"); // the user opens the popup before the pause ends
    await editor.handleKey("C-n"); // the user moves the selection: the popup is theirs now
    expect((popup() as { current: number }).current).toBe(1);
    const sessionBefore = String(keysOf()[0]![1]);
    await sleep(400); // the pause would have ended: the fire must not open a new session over it
    expect(popup()).toBeTruthy();
    expect(String(keysOf()[0]![1])).toBe(sessionBefore); // the same session: no new popup was opened
    expect((popup() as { current: number }).current).toBe(1); // the selection is where the user left it
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 a pause armed again replaces the one before: one fire, one session", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 120)");
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await sleep(30);
    executeTlisp(editor, "(completion-at-point-maybe-trigger)"); // the second arm
    await sleep(400);
    expect(popup()).toBeTruthy();
    expect(String(keysOf()[0]![1])).toBe("(completion-at-point-next 0)"); // ONE popup was opened
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 a pause armed again CANCELS the one before: with the second pause the longer, the popup comes when the second ends and not before", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    executeTlisp(editor, "(completion-at-point-maybe-trigger)"); // the first arm: 40 ms
    executeTlisp(editor, "(completion-at-point-delay-set 300)");
    executeTlisp(editor, "(completion-at-point-maybe-trigger)"); // the second arm, at once: 300 ms
    await sleep(150); // the first pause would have ended here
    expect(popup()).toBeFalsy(); // it was cancelled: nothing is shown yet
    await sleep(400); // the second pause ended
    expect(popup()).toBeTruthy();
    expect(String(keysOf()[0]![1])).toBe("(completion-at-point-next 0)"); // one fire, one session
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the trigger set off arms nothing", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    executeTlisp(editor, "(completion-at-point-trigger-set nil)");
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await sleep(250);
    expect(popup()).toBeFalsy();
    executeTlisp(editor, "(completion-at-point-trigger-set t)");
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await sleep(250);
    expect(popup()).toBeTruthy();
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the modes of the trigger: the list answers lisp, lisp-interaction and tlisp-repl-mode as built, and the pause is armed only in a buffer whose major mode is in it (the decision of the user of 2026-12-22, answer 3; the mode of the REPL since #839 p3, 2026-12-23)", async () => {
    expect(ev(editor, "(completion-at-point-modes)")).toEqual(["lisp", "lisp-interaction", "tlisp-repl-mode"]); // #839 p3: the mode of the REPL joins the default (2026-12-23)
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    // the buffer of the fixture is of major mode fundamental: not in the list, nothing arms
    executeTlisp(editor, '(progn (editor-set-mode "normal") (cursor-move 1 11) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await sleep(250);
    expect(popup()).toBeFalsy(); // fundamental is not in the list
    // the buffer set to a mode of the list: the pause is armed and the fire opens
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 11) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await sleep(250);
    expect(popup()).toBeTruthy(); // lisp is in the list
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the popup fires in a buffer of lisp mode and does not fire in a buffer of markdown mode", async () => {
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 11) (editor-set-status "") (editor-set-mode "insert"))');
    await editor.handleKey("e"); // the handler offers the hook; the buffer is of lisp mode
    await sleep(400);
    expect(popup()).toBeTruthy(); // fires in lisp
    await editor.handleKey("\x1f"); // close it
    expect(popup()).toBeFalsy();
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "markdown") (cursor-move 1 11) (editor-set-status "") (editor-set-mode "insert"))');
    await editor.handleKey("e"); // the same in a buffer of markdown mode
    await sleep(400);
    expect(popup()).toBeFalsy(); // does not fire in markdown
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the list is settable: set to markdown alone, the popup fires in markdown and not in lisp; the setter answers nil", async () => {
    const before = ev(editor, "(completion-at-point-modes)");
    expect(ev(editor, '(completion-at-point-modes-set (list "markdown"))')).toBeFalsy(); // nil, as the reference says
    expect(ev(editor, "(completion-at-point-modes)")).toEqual(["markdown"]);
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    // in a buffer of markdown the popup offers the WORDS of the buffer: the line reads `alphabet alph`, and the
    // character typed makes `alpha`, which `alphabet` begins with (the row reads what the popup offers)
    executeTlisp(editor, '(progn (buffer-replace-range 1 0 1 99 "alphabet alph") (editor-set-mode "normal") (major-mode-set "markdown") (cursor-move 1 13) (editor-set-status "") (editor-set-mode "insert"))');
    await editor.handleKey("a");
    await sleep(400);
    expect(popup()).toBeTruthy(); // markdown is the only mode of the list now
    expect((popup() as { rows: { text: string }[] }).rows.map((row) => row.text)).toEqual(["alphabet"]); // the word of the buffer, and no name of T-Lisp
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
    executeTlisp(editor, `(completion-at-point-modes-set ${listOf(before as unknown[])})`);
    expect(ev(editor, "(completion-at-point-modes)")).toEqual(before);
  });

  test("C-6 a popup at a point that a key of the editor closed is GONE from the model: the reader answers nil and the fire of the pause may open one again", async () => {
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 11) (editor-set-status "") (editor-set-mode "insert"))');
    expect(ev(editor, "(popup-at-point-open-p)")).toBeFalsy(); // none stands
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    await editor.handleKey("e"); // the popup opens by the fire
    await sleep(300);
    expect(popup()).toBeTruthy();
    expect(ev(editor, "(popup-at-point-open-p)")).toBeTruthy(); // it stands
    await editor.handleKey("r"); // a key that is not of the popup: the popup closes at the model
    expect(editor.getState().atPointPopup).toBeFalsy();
    expect(ev(editor, "(popup-at-point-open-p)")).toBeFalsy(); // GONE: the reader says so
    await sleep(300); // the pause of the r ends: the word buffer-liner matches nothing, nothing shows
    expect(popup()).toBeFalsy();
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the cost of the fact the mapping path reads: a mapped key of the insert state at 500 rows, the two reads included (the least of twelve, printed)", async () => {
    const filler = Array.from({ length: 500 }, (_, i) => "alpha beta gamma").join("\n");
    executeTlisp(editor, `(progn (buffer-insert ${JSON.stringify(filler)}) nil)`);
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    const mappings = editor.getKeyMappings();
    const before = mappings.get("C-q");
    mappings.set("C-q", [{ key: "C-q", command: '(buffer-insert "e")', mode: "insert" }]);
    try {
      const times: number[] = [];
      for (let i = 0; i < 12; i++) {
        const t0 = Date.now();
        await editor.handleKey("C-q");
        times.push(Date.now() - t0);
      }
      const least = Math.min(...times);
      console.log(`#807 COST the mapped key of the insert state at 500 rows: the least of twelve ${least} ms (the two reads of the buffer's text included)`);
      expect(least).toBeLessThan(50);
    } finally {
      if (before === undefined) mappings.delete("C-q");
      else mappings.set("C-q", before);
      executeTlisp(editor, "(completion-at-point-delay-set 200)");
    }
  });

  test("C-6 the handler arms the pause after a printable insert: the popup opens with no key but the insert", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 60)");
    await editor.handleKey("e"); // `buffer-line` now: the handler offers the hook, the pause is armed
    await sleep(500);
    expect(popup()).toBeTruthy();
    expect(String((popup() as { rows: { text: string }[] }).rows[0]!.text)).toBe("buffer-line");
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
  });

  test("C-6 the handler arms the pause after an insert that comes from a mapping of the insert state (the second path of the handler)", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 60)");
    const mappings = editor.getKeyMappings();
    const before = mappings.get("C-q");
    mappings.set("C-q", [{ key: "C-q", command: '(buffer-insert "e")', mode: "insert" }]);
    try {
      await editor.handleKey("C-q");
      expect(String(ev(editor, "(buffer-line 1)"))).toBe("(buffer-line 0)"); // the mapping inserted
      await sleep(500);
      expect(popup()).toBeTruthy();
      expect(String((popup() as { rows: { text: string }[] }).rows[0]!.text)).toBe("buffer-line");
    } finally {
      if (before === undefined) mappings.delete("C-q");
      else mappings.set("C-q", before);
      executeTlisp(editor, "(completion-at-point-delay-set 200)");
    }
  });

  test("C-6 a mapping of the insert state that only moves the cursor arms nothing: no popup after the pause", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 60)");
    const mappings = editor.getKeyMappings();
    const before = mappings.get("C-q");
    mappings.set("C-q", [{ key: "C-q", command: "(cursor-move 1 3)", mode: "insert" }]); // moves into the word, inserts nothing
    try {
      await editor.handleKey("C-q");
      expect([Number(ev(editor, "(cursor-line)")), Number(ev(editor, "(cursor-column)"))]).toEqual([1, 3]);
      await sleep(500);
      expect(popup()).toBeFalsy(); // the word at the moved cursor would complete: the arm is what did not happen
      expect(String(ev(editor, "(editor-status)"))).toBe("");
    } finally {
      if (before === undefined) mappings.delete("C-q");
      else mappings.set("C-q", before);
      executeTlisp(editor, "(completion-at-point-delay-set 200)");
    }
  });

  // ── the timer primitives, as the reference describes them (C-9) ──────────────────────────────────────────
  const leftOf = (code: string): unknown => expectLeft(editor.getInterpreter().execute(code), code);

  test("C-9 run-after refuses what is not a whole number of milliseconds from zero, a form that is not a string, and any other count of arguments", () => {
    const notMs = "run-after requires a whole number of milliseconds from zero";
    const refused = (code: string): string => JSON.stringify(leftOf(code));
    const form = JSON.stringify("(x)"); // the text of a form of T-Lisp, quoted as the reader wants it
    expect(refused(`(run-after -1 ${form})`)).toContain(notMs);
    expect(refused(`(run-after 1.5 ${form})`)).toContain(notMs);
    expect(refused(`(run-after "a" ${form})`)).toContain(notMs);
    expect(refused("(run-after 200)")).toContain("run-after takes two arguments");
    expect(refused(`(run-after 200 ${form} 1)`)).toContain("run-after takes two arguments");
    expect(refused("(run-after 200 5)")).toContain("run-after requires a form that is a string");
  });

  test("C-9 run-after runs its form once when the pause ends; cancel-timer forgets a timer so that its form never runs, answers nil for a number that is no timer, and refuses what is no number of a timer", async () => {
    executeTlisp(editor, '(editor-set-status "")');
    const id = ev(editor, '(run-after 60 "(editor-set-status \\"done\\")")');
    expect(typeof id).toBe("number");
    expect(String(ev(editor, "(editor-status)"))).toBe(""); // not yet
    await sleep(250);
    expect(String(ev(editor, "(editor-status)"))).toBe("done"); // once the pause ended

    executeTlisp(editor, '(progn (editor-set-status "") (let ((forgotten (run-after 60 "(editor-set-status \\"ran\\")"))) (cancel-timer forgotten)) nil)');
    await sleep(250);
    expect(String(ev(editor, "(editor-status)"))).toBe(""); // the form never ran

    const notTimer = "cancel-timer requires the number of a timer of run-after";
    expect(JSON.stringify(leftOf("(cancel-timer 0)"))).toContain(notTimer);
    expect(JSON.stringify(leftOf("(cancel-timer 1.5)"))).toContain(notTimer);
    expect(JSON.stringify(leftOf('(cancel-timer "1")'))).toContain(notTimer);
    expect(ev(editor, "(cancel-timer 987654)")).toBeFalsy(); // a number that is no timer: nil, nothing runs
  });

  // ── the manual and the reference (C-9) ──────────────────────────────────────────────────────────────
  test("C-9 the reference has an entry whose line names every function of the piece, and the manual has its section and its key", () => {
    const reference = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8").split("\n");
    // the name of an entry is matched whole: the head of the line, then a space (the arguments) or the end of the line
    const entryOf = (kind: string, name: string): boolean =>
      reference.some((line) => line === `@deffn ${kind} ${name}` || line.startsWith(`@deffn ${kind} ${name} `));
    for (const name of ["completion-at-point-hide", "completion-at-point-prefix", "completion-at-point-functions",
      "completion-at-point-sources-set", "completion-at-point-run-sources", "completion-at-point-hits",
      "completion-at-point-table", "completion-at-point-table-reset", "completion-at-point-maybe-trigger",
      "completion-at-point-delay", "completion-at-point-delay-set", "completion-at-point-trigger-set",
      "completion-at-point-modes", "completion-at-point-modes-set",
      "completion-at-point-next", "completion-at-point-prev", "completion-at-point-accept",
      "run-after", "cancel-timer"]) {
      expect(entryOf("Function", name), name).toBe(true);
    }
    expect(entryOf("Command", "completion-at-point")).toBe(true);
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    expect(manual.includes("@section Completion at Point")).toBe(true);
    expect(manual.includes("@item C-/")).toBe(true);
  });

  test("C-9 the examples of the reference answer what the code answers", () => {
    expect(ev(editor, "(completion-at-point-delay)")).toBe(200);
    expect(ev(editor, "(completion-at-point-modes)")).toEqual(["lisp", "lisp-interaction", "tlisp-repl-mode"]); // #839 p3: the mode of the REPL joins the default (2026-12-23)
    expect(ev(editor, "(completion-at-point-functions)")).toEqual(["cap-source-words", "cap-source-callables"]); // the source of the words since the word completion
    expect(ev(editor, '(completion-at-point-hits "buffer-line")')).toEqual(["buffer-line", "buffer-line-count", "buffer-line-matches", "buffer-lines"]);
    expect(ev(editor, "(completion-at-point-delay-set 200)")).toBeFalsy();
    expect(ev(editor, "(completion-at-point-trigger-set t)")).toBeFalsy();
    expect(ev(editor, "(completion-at-point-table-reset)")).toBeFalsy();
    expect(ev(editor, "(completion-at-point-hide)")).toBeFalsy();
  });

  test("C-9 the built reference names the command and the timer, and carries the section and the entry as the source writes them", () => {
    const info = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf8");
    expect(info.includes("completion-at-point")).toBe(true);
    expect(info.includes("run-after")).toBe(true);
    expect(info.includes("cancel-timer")).toBe(true);
    expect(info.includes(" -- Command: completion-at-point\n")).toBe(true); // the entry line, as the @deffn of the source writes it
    // the entry lines of the functions, WHOLE: a name that only begins like one of them is not the entry
    for (const entry of ["run-after ms form", "cancel-timer timer", "popup-at-point-open-p", "completion-at-point-modes", "completion-at-point-modes-set modes", "completion-at-point-next session"]) {
      expect(info.includes(` -- Function: ${entry}\n`), entry).toBe(true);
    }
    const manualInfo = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.info"), "utf8");
    expect(manualInfo.includes("Completion at Point")).toBe(true); // the node of the section of the manual is built
    expect(manualInfo.includes("C-/")).toBe(true); // the key of the section is built
  });
});
