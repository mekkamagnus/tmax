import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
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
/** The content of the buffer of the rows: a form whose symbol is completed, and filler. */
const CONTENT = ';; the row buffer\n(buffer-lin 0)\nalpha beta\n(set-buffer-filename "x")\n';
/** The column right after `buffer-lin` on the line 1 (from 1: the cursor reads 1-based columns). */
const AFTER_SYMBOL = 12;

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

  /** The editor on the line 1, in the insert state, right after `buffer-lin`; the status line cleared. */
  const atTheSymbol = async (): Promise<void> => {
    executeTlisp(editor, '(progn (editor-set-mode "normal") (cursor-move 1 11) (editor-set-status "") (editor-set-mode "insert"))');
  };
  /** The popup of the model of the editor, or nil. */
  const popup = (): unknown => editor.getState().atPointPopup;
  /** The keys of the popup that is open, as the model holds them. */
  const keysOf = (): [string, string][] => (editor.getState().atPointPopup?.keys ?? []) as [string, string][];

  // ── the contract (C-1) ──────────────────────────────────────────────────────────────────────────────────
  test("C-1 the default sources answer the table of the callables: (start end table), the list of the three", () => {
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

  test("C-1 an answer of another shape is skipped: nil, a string, a list of two; the next source is asked", () => {
    executeTlisp(editor, `
      (defun cap-row-nil (start end text) nil)
      (defun cap-row-str (start end text) "not-a-table")
      (defun cap-row-short (start end text) (list start end))
      (defun cap-row-good (start end text) (list start end (list (hashmap "value" "zz-good"))))`);
    for (const first of ["cap-row-nil", "cap-row-str", "cap-row-short"]) {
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
    executeTlisp(editor, '(buffer-replace-range 0 0 0 99 "(cap-row (editor/completion/at-point) a+b*c<1>?!:x#y&z)")');
    const onLine = (col: number): unknown => {
      executeTlisp(editor, `(cursor-move 0 ${col})`);
      return ev(editor, "(completion-at-point-prefix)");
    };
    expect(onLine(8)).toEqual([1, "cap-row", 8]); // after `cap-row`, before the space
    expect(onLine(36)).toEqual([10, "editor/completion/at-point", 36]); // the slash is a character of a symbol
    expect(onLine(54)).toEqual([38, "a+b*c<1>?!:x#y&z", 54]); // every character of the reader's symbols
    expect(onLine(1)).toEqual([1, "", 1]); // right after the open paren: no symbol
    executeTlisp(editor, "(cursor-move 2 0)");
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([0, "", 0]); // an empty line
  });

  test("C-2 the source of the callables answers the table of every callable, and the reset forgets it", () => {
    const table = ev(editor, "(completion-at-point-table)") as Record<string, unknown>[];
    const details = ev(editor, "(callable-command-details)") as Record<string, unknown>[];
    expect(table.length).toBe(details.length);
    const values = table.map((hit) => hit["value"]);
    expect(values).toContain("buffer-line");
    expect(values).toContain("run-after");
    executeTlisp(editor, "(completion-at-point-table-reset)");
    expect((ev(editor, "(completion-at-point-table)") as Record<string, unknown>[]).length).toBe(details.length);
  });

  // ── the order, the rows and the count (C-3) ─────────────────────────────────────────────────────────────
  test("C-3 the hits: the names that begin with the word first, then the others, alphabetical in each group", async () => {
    await atTheSymbol();
    const begin = ev(editor, '(length (completion-at-point-hits "^buffer"))') as number;
    const all = ev(editor, "(completion-at-point-hits \"buffer\")") as string[];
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
    executeTlisp(editor, '(progn (editor-set-mode "normal") (cursor-move 1 7) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point)");
    const shown = popup() as { rows: { text: string; annotation?: string }[]; count?: string; column: number; line: number };
    expect(shown.rows.length).toBe(10);
    expect(shown.rows[0]!.text.startsWith("buffer")).toBe(true);
    expect(typeof shown.rows[0]!.annotation).toBe("string");
    const total = ev(editor, '(length (completion-at-point-hits "buffer"))') as number;
    expect(shown.count).toBe(`${total - 10} more`);
    expect(shown.line).toBe(1);
    expect(shown.column).toBe(1);
  });

  test("C-3 no count when every hit is shown", async () => {
    executeTlisp(editor, '(progn (editor-set-mode "normal") (cursor-move 3 20) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point)"); // the word `set-buffer-filename` alone matches few
    const shown = popup() as { rows: { text: string }[]; count?: string } | null;
    expect(shown).toBeTruthy();
    expect(shown!.count).toBeUndefined();
  });

  test("C-3 the command with no symbol before the cursor closes the popup and says so; with no hits, too", async () => {
    executeTlisp(editor, '(progn (editor-set-mode "normal") (cursor-move 1 12) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point)");
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(editor-status)"))).toContain("no symbol");
    executeTlisp(editor, '(cursor-move 1 11)');
    executeTlisp(editor, '(editor-set-status "")');
    // the word `zzqq` matches nothing
    executeTlisp(editor, '(progn (buffer-replace-range 1 1 1 11 "zzqq-wrong") (cursor-move 1 11))');
    executeTlisp(editor, "(completion-at-point)");
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(editor-status)"))).toContain("nothing matches");
  });

  // ── the keys, the accept and the session (C-4) ──────────────────────────────────────────────────────────
  test("C-4 the keys of the popup are C-n, C-p, Tab and M-/, each with the form of its session", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point)");
    const keys = keysOf();
    expect(keys.map(([name]) => name)).toEqual(["C-n", "C-p", "Tab", "M-/"]);
    expect(keys[0]![1]).toBe("(completion-at-point-next 0)");
    expect(keys[1]![1]).toBe("(completion-at-point-prev 0)");
    expect(keys[2]![1]).toBe("(completion-at-point-accept 0)");
    expect(keys[3]![1]).toBe("(cap-hide 0)");
  });

  test("C-4 C-n moves the selection and scrolls the window; the last row stops it; C-p goes back and the first row stops it", async () => {
    executeTlisp(editor, '(buffer-replace-range 1 0 1 99 "(buffer 0)")');
    executeTlisp(editor, '(progn (editor-set-mode "normal") (cursor-move 1 7) (editor-set-status "") (editor-set-mode "insert"))');
    executeTlisp(editor, "(completion-at-point)");
    const total = ev(editor, '(length (completion-at-point-hits "buffer"))') as number;
    expect(total).toBeGreaterThan(10);
    for (let i = 1; i <= total + 3; i++) await editor.handleKey("C-n");
    const scrolled = popup() as { current: number; rows: { text: string }[] };
    // the model holds the selection WITHIN the window of ten: at the last row it is 9
    expect(scrolled.current).toBe(9);
    expect(scrolled.rows.length).toBe(10);
    const hits = ev(editor, "(completion-at-point-hits \"buffer\")") as string[];
    expect(scrolled.rows[0]!.text).toBe(hits[total - 10]!); // the window scrolled to the end
    for (let i = 0; i < total + 3; i++) await editor.handleKey("C-p");
    const back = popup() as { current: number; rows: { text: string }[] };
    expect(back.current).toBe(0);
    expect(back.rows[0]!.text).toBe(hits[0]!); // the window is back at its first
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

  test("C-4 M-/ closes the popup when it is open and opens it when it is not (the toggle)", async () => {
    await atTheSymbol();
    await editor.handleKey("M-/"); // opens (nothing was open)
    expect(popup()).toBeTruthy();
    await editor.handleKey("M-/"); // the popup's own M-/ closes it
    expect(popup()).toBeFalsy();
    await editor.handleKey("M-/"); // opens again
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

  test("C-6 the fire holds when the cursor moved since the arm, when the editor left the insert state, and when no symbol is before the cursor", async () => {
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    executeTlisp(editor, "(cursor-move 0 0)"); // the cursor moved
    await sleep(250);
    expect(popup()).toBeFalsy();

    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    executeTlisp(editor, '(editor-set-mode "normal")'); // the mode left
    await sleep(250);
    expect(popup()).toBeFalsy();

    executeTlisp(editor, '(progn (cursor-move 2 0) (editor-set-mode "insert"))'); // no symbol before the cursor
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await sleep(250);
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(editor-status)"))).toBe("");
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

  test("C-6 the handler arms the pause after a printable insert: the popup opens with no key but the insert", async () => {
    await atTheSymbol();
    executeTlisp(editor, "(completion-at-point-delay-set 60)");
    await editor.handleKey("e"); // `buffer-line` now: the handler offers the hook, the pause is armed
    await sleep(500);
    expect(popup()).toBeTruthy();
    expect(String((popup() as { rows: { text: string }[] }).rows[0]!.text)).toBe("buffer-line");
    executeTlisp(editor, "(completion-at-point-delay-set 200)");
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
      "completion-at-point-next", "completion-at-point-prev", "completion-at-point-accept",
      "run-after", "cancel-timer"]) {
      expect(entryOf("Function", name), name).toBe(true);
    }
    expect(entryOf("Command", "completion-at-point")).toBe(true);
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    expect(manual.includes("@section Completion at Point")).toBe(true);
    expect(manual.includes("@item M-/")).toBe(true);
  });

  test("C-9 the examples of the reference answer what the code answers", () => {
    expect(ev(editor, "(completion-at-point-delay)")).toBe(200);
    expect(ev(editor, "(completion-at-point-functions)")).toEqual(["cap-source-callables"]);
    expect(ev(editor, '(completion-at-point-hits "buffer-line")')).toEqual(["buffer-line", "buffer-line-count", "buffer-line-matches", "buffer-lines"]);
    expect(ev(editor, "(completion-at-point-delay-set 200)")).toBeFalsy();
    expect(ev(editor, "(completion-at-point-trigger-set t)")).toBeFalsy();
    expect(ev(editor, "(completion-at-point-table-reset)")).toBeFalsy();
    expect(ev(editor, "(completion-at-point-hide)")).toBeFalsy();
  });

  test("C-9 the built reference names the command and the timer", () => {
    const info = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf8");
    expect(info.includes("completion-at-point")).toBe(true);
    expect(info.includes("run-after")).toBe(true);
    expect(info.includes("cancel-timer")).toBe(true);
  });
});
