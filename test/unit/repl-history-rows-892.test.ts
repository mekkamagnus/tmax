import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";

/**
 * #892 — the list of the completion stack draws an input of several lines as ONE row, in an editor
 * of the process: the row of the list (C-1), a candidate that begins with blank lines (C-2), the
 * filter and the candidate untouched (C-3), the parity of the two builders (C-5) and the manual
 * (C-7). The key itself and the proof of the issue are measured through the REAL client in
 * `repl-history-rows-client-892.test.ts`. The history is private to the module of the REPL: no row
 * reads it; every row reads what the list shows.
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
const SEARCH = "History search: ";
const MARK = "…";
const strip = (s: string): string => s.replace(/\x1b\[[0-9;]*m/g, "");
const THREE_LINES = "(defun zz-long (x)\n  (let ((y (* x 2)))\n    (+ y 1)))";
const THREE_FIRST = THREE_LINES.slice(0, THREE_LINES.indexOf("\n"));

describe("#892 — the list draws an input of several lines as ONE row", () => {
  const home = privateHomePerRow("h892r-home-");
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
  const type = async (text: string): Promise<void> => { for (const ch of text) await key(ch); };
  const lineCount = (): number => Number(ev(editor, "(buffer-line-count)"));
  const lastLine = (): string => String(ev(editor, `(buffer-line ${lineCount() - 1})`));
  /** One candidate of THREE lines typed at the prompt with C-j and evaluated by Enter (its value and output join the buffer). */
  const evaluateThree = async (): Promise<void> => {
    expect(lastLine()).toBe(PROMPT); // the row proves its own setup: the prompt is empty
    await type(THREE_FIRST);
    await key("C-j");
    await type("  (let ((y (* x 2)))");
    await key("C-j");
    await type("    (+ y 1)))");
    const before = lineCount();
    await key("Enter");
    expect(lineCount()).toBe(before + 2); // the draft lines stand; the value and the new prompt follow
  };
  const search = (): Promise<void> => key("M-r");
  /** The view of the list: one entry by row (the selected flag and the segments of the row). */
  const viewRows = (): { selected: boolean; segments: { text: string; face?: string }[] }[] =>
    ((editor.getState().minibufferView as { rows?: unknown } | undefined)?.rows ?? []) as { selected: boolean; segments: { text: string; face?: string }[] }[];
  const rowTexts = (): string[] => viewRows().map((row) => row.segments.map((s) => s.text).join(""));
  const noNewlineInView = (): boolean => viewRows().every((row) => row.segments.every((s) => !s.text.includes("\n")));
  const session = (): { matches: { value: string }[]; selection: number } =>
    ev(editor, "(minibuffer-state-get)") as { matches: { value: string }[]; selection: number };
  /** The lines the screen shows between the line of the search prompt and the mode line. */
  const drawnList = (): string[] => {
    const rows = captureFrame(editor.getState(), 100, 30).map(strip);
    const promptRow = rows.findIndex((row) => row.includes(SEARCH));
    const modeRow = rows.findIndex((row, i) => i > promptRow && /^--\S+--/.test(row));
    return rows.slice(promptRow + 1, modeRow < 0 ? undefined : modeRow).map((row) => row.trimEnd());
  };

  // ── C-1: the row ────────────────────────────────────────────────────────────────────────────────────────

  test("C-1 one candidate of three lines is drawn as ONE row: the first line of its display and the mark, no newline in a segment", async () => {
    await evaluateThree();
    await search();
    expect(session().matches).toHaveLength(1); // ONE candidate (as on main)
    expect(viewRows()).toHaveLength(1); // ONE row for it
    expect(noNewlineInView()).toBe(true); // no segment holds a newline
    expect(rowTexts()).toEqual([THREE_FIRST + MARK]); // the first line, the mark at its end
    expect(viewRows()[0]!.segments.at(-1)).toEqual({ text: MARK, face: "annotation" }); // the mark is drawn, face annotation
    await key("Escape");
  });

  test("C-1 on the SCREEN the list holds one line for the candidate: the drawn list under the line of its prompt", async () => {
    await evaluateThree();
    await search();
    const drawn = drawnList();
    expect(drawn).toHaveLength(1); // one line, not so many
    expect(drawn.every((line) => !line.includes("\n"))).toBe(true);
    expect(drawn[0]).toBe(THREE_FIRST + MARK);
    await key("Escape");
  });

  test("C-1 a candidate of one line is drawn as before: one row, its display, no mark (as on main)", async () => {
    expect(lastLine()).toBe(PROMPT);
    await type("(+ 1 2)");
    await key("Enter");
    await search();
    expect([rowTexts(), noNewlineInView()]).toEqual([["(+ 1 2)"], true]);
    expect(viewRows()[0]!.segments.at(-1)).toEqual({ text: "(+ 1 2)", face: "candidate" }); // no mark appended
    await key("Escape");
  });

  // ── C-2: a candidate that begins with blank lines ───────────────────────────────────────────────────────

  test("C-2 a candidate whose display begins with a blank line shows its first line that has a character, the mark before it", async () => {
    expect(lastLine()).toBe(PROMPT);
    await key("C-j"); // the first line of the input is blank
    await type("(+ 1 2)");
    await key("Enter");
    await search();
    expect(session().matches).toHaveLength(1);
    expect(rowTexts()).toEqual([`${MARK} (+ 1 2)`]); // the mark before it, a space after the mark
    expect(noNewlineInView()).toBe(true);
    expect(viewRows()[0]!.segments[0]).toEqual({ text: MARK, face: "annotation" });
    await key("Escape");
  });

  // ── C-3: the filter and the candidate (as on main, pinned) ──────────────────────────────────────────────

  test("C-3 a word only on the second line of the candidate matches it: one match, its value whole, and its row is the same", async () => {
    await evaluateThree();
    await search();
    await type("let");
    const matches = session().matches.map((m) => m.value);
    expect(matches).toEqual([THREE_LINES]); // matched by its second line; the candidate whole
    expect(rowTexts()).toEqual([THREE_FIRST + MARK]); // the row is the same whatever line matched
    await key("Escape");
  });

  test("C-3 the spans of a match on a cut line paint nothing on the row: no completion-match segment", async () => {
    await evaluateThree();
    await search();
    await type("let");
    const faces = viewRows()[0]!.segments.map((s) => s.face ?? "");
    expect(faces).not.toContain("completion-match"); // the match is on the second line: nothing is painted
    expect(rowTexts()).toEqual([THREE_FIRST + MARK]);
    await key("Escape");
  });

  test("C-3 the candidate the SESSION holds keeps its value and its display whole while the list is open: the mark is not kept in the candidate", async () => {
    await evaluateThree();
    await search();
    // the candidates the session holds RIGHT NOW (not a fresh build of the table): their value and display hold the newlines still
    const held = ev(editor, '(mapcar (lambda (c) (list (hashmap-get c "value") (hashmap-get c "display"))) (hashmap-get (minibuffer-state-get) "matches"))') as string[][];
    expect(held).toEqual([[THREE_LINES, THREE_LINES]]);
    expect(rowTexts()).toEqual([THREE_FIRST + MARK]); // and the row still shows the first line with the mark
    await key("Escape");
  });

  // ── C-5: the parity of the two builders ─────────────────────────────────────────────────────────────────

  test("C-5 vertico-row and vertico-rows-bulk answer the same row for every shape of a display: a match on the shown line, on a cut line, a head of blank lines (the parity as on main)", async () => {
    await evaluateThree();
    // hand-made candidates (no list open): both builders asked with the same hashmap
    const shapes: { name: string; display: string; spans: string; selected: string }[] = [
      { name: "a match on the shown line", display: "ab\\ncd", spans: "(list (list 0 1))", selected: "a" },
      { name: "a match on a cut line", display: THREE_LINES.replace(/\n/g, "\\n").replace(/"/g, '\\"'), spans: "(list (list 22 25))", selected: "let" },
      { name: "a head of blank lines", display: "\\n(+ 1 2)", spans: "(list)", selected: "" },
      { name: "a match on the shown line after a head cut", display: "\\n(+ 1 2)", spans: "(list (list 4 5))", selected: "1" },
    ];
    for (const shape of shapes) {
      const cand = `(hashmap "value" "v" "display" "${shape.display}" "annotation" "" "spans" ${shape.spans} "annotation-spans" (list))`;
      const ref = ev(editor, `(vertico-row ${cand} "${shape.selected}")`) as { selected: boolean; segments: unknown[] };
      const bulk = ev(editor, `(vertico-rows-bulk (list ${cand}) "${shape.selected}")`) as { selected: boolean; segments: unknown[] }[];
      expect(bulk).toEqual([ref]); // the port and the reference: one cut, the same
      expect(JSON.stringify(ref)).not.toContain("\\n"); // no segment text holds a newline
    }
    // the shapes say themselves: the mark at the end, the mark before, the match painted on the shown line only
    const cut = ev(editor, `(vertico-row (hashmap "value" "v" "display" "ab\\ncd" "annotation" "" "spans" (list (list 0 1)) "annotation-spans" (list)) "a")`) as { segments: { text: string; face?: string }[] };
    expect(cut.segments).toEqual([{ text: "a", face: "completion-match" }, { text: "b", face: "candidate" }, { text: MARK, face: "annotation" }]);
    const headCut = ev(editor, `(vertico-row (hashmap "value" "v" "display" "\\n(+ 1 2)" "annotation" "" "spans" (list (list 4 5)) "annotation-spans" (list)) "1")`) as { segments: { text: string; face?: string }[] };
    expect(headCut.segments).toEqual([{ text: MARK, face: "annotation" }, { text: " ", face: "annotation" }, { text: "(+ ", face: "candidate" }, { text: "1", face: "completion-match" }, { text: " 2)", face: "candidate" }]);
    const laterLine = ev(editor, `(vertico-row (hashmap "value" "v" "display" "${THREE_LINES.replace(/\n/g, "\\n").replace(/"/g, '\\"')}" "annotation" "" "spans" (list (list 22 25)) "annotation-spans" (list)) "let")`) as { segments: { text: string; face?: string }[] };
    expect(laterLine.segments.map((s) => s.face)).not.toContain("completion-match"); // the match is on the cut line: nothing is painted
    expect(laterLine.segments.map((s) => s.text).join("")).toBe(THREE_FIRST + MARK);
  });

  test("C-5 vertico-row and vertico-rows-bulk answer the same row for a display that holds none (as on main)", async () => {
    expect(lastLine()).toBe(PROMPT);
    await type("(+ 1 2)");
    await key("Enter");
    const cand = `(car (completion-all-completions "" "tlisp-repl-history-table" nil))`;
    const ref = ev(editor, `(vertico-row ${cand} "(+ 1 2)")`) as { selected: boolean; segments: unknown[] };
    const bulk = ev(editor, `(vertico-rows-bulk (list ${cand}) "(+ 1 2)")`) as { selected: boolean; segments: unknown[] }[];
    expect(bulk).toEqual([ref]);
  });

  // ── C-7: the manual ─────────────────────────────────────────────────────────────────────────────────────

  test("C-7 the manual says an input of several lines stands on one row, shown by its first line and the mark; the built reference says it too", () => {
    const texinfo = readFileSync(join(import.meta.dir, "..", "..", "docs", "tmax", "tmax.texinfo"), "utf8").replace(/\s+/g, " ");
    expect(texinfo).toContain("stands on ONE row of the list"); // the new sentence (the wrap read as one space)
    expect(texinfo).not.toContain("stands on several rows of the list"); // the old sentence is gone
    const info = readFileSync(join(import.meta.dir, "..", "..", "docs", "tmax", "tmax.info"), "utf8").replace(/\s+/g, " ");
    expect(info).toContain("stands on ONE row"); // the .info files are built from the manuals (the wrap read as one space)
  });
});
