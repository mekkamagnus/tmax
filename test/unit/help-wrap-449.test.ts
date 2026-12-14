/**
 * @file help-wrap-449.test.ts
 * @description #449 (RFC-054, 3.5 and M5): no text of a help page is lost at the edge of the window.
 * The buffer *Help* keeps the whole text of its page and wraps in its window: the minor mode
 * visual-line is on in it and auto-fill is off. The page of a variable in its line of one piece (the
 * key v) is the page that does not wrap: its value is read by scrolling to the side.
 *
 * What each proof reads: the wrap as the renderer answers it (`wordWrapActive`), never one mode;
 * and the rows of a capture (`captureFrame`) at 80, 120 and 200 columns — every word of the page is on
 * the screen, and no row ends with an ellipsis.
 */

import { describe, expect, test } from "bun:test";
import { Editor } from "../../src/editor/editor.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { plainText } from "../helpers/ansi-cells.ts";
import { wordWrapActive } from "../../src/frontend/render/buffer-lines.ts";

const D = "editor/commands/describe";
const HEIGHT = 40;
/** A line of the page longer than a window of 80 cells, and shorter than one of 200. */
const SENTENCE = "A line of the page that is longer than a window of eighty cells can show on one row, with enough words on it to go on to a second row and a third.";
/** A line with a word longer than the window itself: it breaks anywhere (RFC-054, 3.5). */
const LONG = "x".repeat(100);
const THIRD = `And a word that is longer than the window itself, which breaks anywhere: ${LONG} the end of that line.`;
const PAGE = `${SENTENCE}\n${THIRD}\nlast line of the page.`;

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
const modes = (ed: Editor): unknown => ev(ed, '(list (minor-mode-active-p "visual-line") (minor-mode-active-p "auto-fill"))');
/** The page written by hand in *Help*, through the one writer every page of the help goes through. */
async function pageByHand(): Promise<Editor> {
  const ed = await createStartedEditor("");
  executeTlisp(ed, `(${D}/describe-to-help "Function: t449" ${JSON.stringify(PAGE)})`);
  return ed;
}
/** The rows of a capture of the editor at WIDTH, without the gutter of the line numbers, without its
 *  last row (the status line) and without the row of the message of the editor (it is no page); with
 *  the wrap of the editor, or without any wrap. */
function rows(ed: Editor, width: number, wrap: boolean): string[] {
  const s = ed.getState();
  const state: EditorState = { ...s, config: { ...s.config, showLineNumbers: false, relativeLineNumbers: false, wordWrap: false }, activeMinorModes: wrap ? s.activeMinorModes : [] };
  const message = s.statusMessage ?? "";
  return captureFrame(state, width, HEIGHT).slice(0, -1).map(plainText).filter((row) => message === "" || row.trim() !== message.trim());
}
const words = (text: string): string[] => text.split(/\s+/).filter((word) => word !== "" && word !== LONG);

describe("#449: the page of the help wraps in its window", () => {
  test("W1 after a page is shown, *Help* wraps as the renderer answers it: visual-line on and auto-fill off; the buffer the page was opened from keeps its modes", async () => {
    const ed = await createStartedEditor("");
    const from = String(ev(ed, "(buffer-current)"));
    const before = modes(ed);
    const pages: [string, () => void][] = [
      ["the page of a function", () => executeTlisp(ed, `(${D}/describe-function "help-follow")`)],
      ["the page of a mode", () => executeTlisp(ed, `(${D}/describe-mode)`)],
      ["the page of a variable", () => executeTlisp(ed, `(${D}/describe-variable "help-buffer-name")`)],
      ["the page of a key", () => executeTlisp(ed, `(${D}/describe-key "j")`)],
      ["the page of apropos", () => executeTlisp(ed, `(${D}/apropos-run "help-")`)],
      ["a page written by hand", () => executeTlisp(ed, `(${D}/describe-to-help "Function: t449" ${JSON.stringify(PAGE)})`)],
    ];
    for (const [page, show] of pages) {
      show();
      expect([page, ev(ed, "(buffer-current)"), modes(ed), wordWrapActive(ed.getState())]).toEqual([page, "*Help*", [true, false], true]);
      // the buffer of the file is not wrapped by the page of the help
      executeTlisp(ed, `(buffer-switch ${JSON.stringify(from)})`);
      expect([page, modes(ed), wordWrapActive(ed.getState())]).toEqual([page, before, false]);
      executeTlisp(ed, '(buffer-switch "*Help*")');
    }
  });

  test("W1 a page shown again from the history wraps too", async () => {
    const ed = await createStartedEditor("");
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, `(${D}/describe-function "help-next-ref")`);
    await ed.handleKey("l");
    expect([String(ev(ed, "(buffer-line 0)")), wordWrapActive(ed.getState())]).toEqual(["Function: help-follow", true]);
    await ed.handleKey("r");
    expect([String(ev(ed, "(buffer-line 0)")), wordWrapActive(ed.getState())]).toEqual(["Function: help-next-ref", true]);
  });
});

describe("#449: the page of a variable in its line of one piece does not wrap", () => {
  test("W2 v puts the value on one line and the page stops wrapping; v again breaks it and the page wraps again", async () => {
    const ed = await createStartedEditor("");
    executeTlisp(ed, '(defvar zz-v449 (list "first-long-name" "second-long-name" "third-long-name" "fourth-long-name" "fifth-long-name" "sixth-long-name") "Six long names.")');
    executeTlisp(ed, `(${D}/describe-variable "zz-v449")`);
    expect([modes(ed), wordWrapActive(ed.getState())]).toEqual([[true, false], true]);
    await ed.handleKey("v");
    const oneLine = String(ev(ed, "(buffer-line 2)"));
    expect(oneLine).toBe('zz-v449 is ("first-long-name" "second-long-name" "third-long-name" "fourth-long-name" "fifth-long-name" "sixth-long-name")');
    expect([modes(ed), wordWrapActive(ed.getState())]).toEqual([[false, false], false]);
    // the whole value is in the buffer: it is read by scrolling to the side
    expect(String(ev(ed, "(buffer-text)")).includes(oneLine)).toBe(true);
    await ed.handleKey("v");
    expect([modes(ed), wordWrapActive(ed.getState())]).toEqual([[true, false], true]);
  });

  test("W2 the page come back by l keeps the state v left it in", async () => {
    const ed = await createStartedEditor("");
    executeTlisp(ed, '(defvar zz-v449-a (list "one-long-name" "two-long-name" "three-long-name" "four-long-name" "five-long-name" "six-long-name") "Six long names.")');
    executeTlisp(ed, '(defvar zz-v449-b 7 "A short value.")');
    executeTlisp(ed, `(${D}/describe-variable "zz-v449-a")`);
    await ed.handleKey("v"); // one line: no wrap
    expect(wordWrapActive(ed.getState())).toBe(false);
    executeTlisp(ed, `(${D}/describe-variable "zz-v449-b")`); // a new page begins with the wrap
    expect(wordWrapActive(ed.getState())).toBe(true);
    await ed.handleKey("l");
    expect([String(ev(ed, "(buffer-line 0)")), wordWrapActive(ed.getState())]).toEqual(["Variable: zz-v449-a", false]);
  });
});

describe("#449 (M5): no word of the page is lost at 80, 120 and 200 columns", () => {
  test("W3 at each width every word of the page is on the screen, and no row ends with an ellipsis", async () => {
    const ed = await pageByHand();
    expect(String(ev(ed, "(buffer-text)"))).toBe(`Function: t449\n\n${PAGE}`);
    expect(SENTENCE.length).toBeGreaterThan(120);
    expect(SENTENCE.length).toBeLessThan(200);
    const rowsOf = new Map<number, string[]>();
    for (const width of [80, 120, 200]) {
      const shown = rows(ed, width, true);
      rowsOf.set(width, shown);
      const onScreen = shown.join("\n");
      // every word of every line of the page, the title included
      for (const word of words(`Function: t449\n${PAGE}`)) expect({ width, word, there: onScreen.includes(word) }).toEqual({ width, word, there: true });
      // the word longer than the window is on the screen whole, broken anywhere: its hundred letters are all there
      expect({ width, letters: [...onScreen].filter((c) => c === "x").length }).toEqual({ width, letters: LONG.length });
      // no text is replaced by an ellipsis
      expect({ width, ellipses: shown.filter((row) => row.trimEnd().endsWith("...")).length }).toEqual({ width, ellipses: 0 });
    }
    // the page is laid out at the width of its window: a line is on more rows in a narrow window (the
    // sentence is on two rows at 120 columns and before, on one at 200)
    // (a row under the page is the filler of the editor, `~' and spaces)
    const laid = (shown: string[]): number => shown.filter((row) => row.replace(/[~ ]/g, "") !== "").length;
    expect(laid(rowsOf.get(80)!)).toBeGreaterThanOrEqual(laid(rowsOf.get(120)!));
    expect(laid(rowsOf.get(120)!)).toBeGreaterThan(laid(rowsOf.get(200)!));
  });

  test("W3 the witness of the rows: without the wrap the same page loses its words at the edge of the window", async () => {
    const ed = await pageByHand();
    // at 200 columns every line of this page fits one row: the widths at which a line does not fit
    for (const width of [80, 120]) {
      const onScreen = rows(ed, width, false).join("\n");
      const lost = words(`Function: t449\n${PAGE}`).filter((word) => !onScreen.includes(word));
      expect({ width, lost: lost.length > 0 }).toEqual({ width, lost: true });
    }
  });

  test("W3 the page of a mode keeps its whole rows in the buffer, and the rows are on the screen under the wrap", async () => {
    const ed = await createStartedEditor("");
    executeTlisp(ed, `(${D}/describe-function "help-follow")`); // *Help* is the buffer in the help mode
    executeTlisp(ed, `(${D}/describe-mode)`); // the page of the mode of a help buffer
    const all = String(ev(ed, "(buffer-text)")).split("\n");
    // the page a program reads is the page in the buffer: nothing of it is cut when it is shown
    expect(all.join("\n")).toBe(String(ev(ed, `(${D}/help-mode-text)`)));
    const long = all.filter((line) => line.length > 76);
    expect(long.length).toBeGreaterThan(0); // the witness: the page has rows a window of 80 cells cannot show whole
    expect(long.every((line) => !line.includes("..."))).toBe(true);
    // at 80 columns the first rows of the page are on the screen word for word
    const shown = rows(ed, 80, true).join("\n");
    for (const line of all.slice(0, 12)) for (const word of words(line)) expect({ word, there: shown.includes(word) }).toEqual({ word, there: true });
  });
});
