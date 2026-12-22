/**
 * @file buffer-fontify-840.test.ts
 * @description #840: the door that brings the faces of a buffer up to date when a frame is read from it
 * (`src/editor/runtime/buffer-fontify.ts`).
 *
 * The door decides no colour. These rows read what it hands to a fontifier: which lines, when the
 * whole buffer, and when nothing. The buffers are real (`TextBufferImpl`), edited by its own
 * operations; the fontifier is a witness that writes down every form it is given. The expected
 * lines are written here by hand.
 */

import { describe, expect, test } from "bun:test";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createNil } from "../../src/tlisp/values.ts";
import { BufferFontify, planFontify, rangesKept, type BufferFontifyDeps, type FontifyKept } from "../../src/editor/runtime/buffer-fontify.ts";

const right = <L, R>(value: Either<L, R>): R => {
  if (Either.isLeft(value)) throw new Error(`a step of the setup failed: ${String(value.left)}`);
  return value.right;
};

/** A buffer of LINES with a range with a face on every line that holds a tag. */
const tagged = (lines: string[]): TextBuffer => {
  const buffer = TextBufferImpl.create(lines.join("\n"));
  return buffer.withFaces(lines.flatMap((line, i) => {
    const at = line.indexOf("#");
    return at < 0 ? [] : [{ start: { line: i, column: at }, end: { line: i, column: line.length }, face: "help-key" }];
  }));
};

const facesValue = (buffer: TextBuffer): string[] =>
  (buffer instanceof TextBufferImpl ? buffer.getFaces() : []).map((range) => `${range.start.line}:${range.start.column}-${range.end.line}:${range.end.column} ${range.face}`);

/** A buffer whose every read of a line is counted (the door reads through getLine: the witness of an idle frame). */
const counting = (buffer: TextBuffer): { buffer: TextBuffer; reads: () => number } => {
  let reads = 0;
  const counted = Object.create(buffer) as TextBuffer & { getLine: (line: number) => Either<string, string> };
  counted.getLine = (line: number) => { reads++; return buffer.getLine(line); };
  return { buffer: counted, reads: () => reads };
};

const KEPT_LINES = ["a #one", "b #two", "c #three", "d #four"];

/** The record the door keeps after a fontifier read BUFFER in the mode `markdown`. */
const keptOf = (buffer: TextBuffer): FontifyKept => {
  const plan = planFontify(undefined, buffer, "markdown");
  return { value: buffer, lines: plan.lines, states: plan.states, mode: "markdown" };
};

/** The first line of a buffer that holds TEXT at its line LINE (a step of two if none does). */
const lineHolding = (buffer: TextBuffer, text: string): number => {
  for (let i = 0; i < 50; i++) if (right(buffer.getLine(i)) === text) return i;
  throw new Error(`no line holds ${text}`);
};

describe("#840 buffer-fontify: the plan for a buffer", () => {
  test("a buffer never read is read whole: every line, in their order", () => {
    const plan = planFontify(undefined, tagged(KEPT_LINES), "markdown");
    expect(plan.whole).toBe(true);
    expect(plan.toRead).toEqual([0, 1, 2, 3]);
    expect(plan.lines).toEqual(KEPT_LINES);
    expect(plan.states).toEqual([0, 0, 0, 0]);
    expect(planFontify(undefined, TextBufferImpl.create(""), "markdown").toRead).toEqual([0]);
  });

  test("the same buffer in the same mode: nothing to read and no line of it read; in another mode: the whole buffer", () => {
    const buffer = tagged(KEPT_LINES);
    const kept = keptOf(buffer);
    // the witness is the buffer the plan is given, and the buffer the fontifier left is that one
    const counted = counting(buffer);
    const keptOfCounted = { value: counted.buffer, lines: kept.lines, states: kept.states, mode: "markdown" };
    expect(planFontify(keptOfCounted, counted.buffer, "markdown")).toMatchObject({ lines: kept.lines, states: kept.states, toRead: [], whole: false });
    // the buffer the fontifier left is the one shown: not one line of it is read to know that nothing changed
    expect(counted.reads()).toBe(0);
    expect(planFontify(kept, buffer, "text").toRead).toEqual([0, 1, 2, 3]);
  });

  test("a character typed on one line: that line alone, whatever it is", () => {
    const before = tagged(KEPT_LINES);
    const kept = keptOf(before);
    expect(planFontify(kept, right(before.insert({ line: 2, column: 0 }, "x")), "markdown")).toMatchObject({ toRead: [2], whole: false });
    expect(planFontify(kept, right(before.insert({ line: 0, column: 6 }, "!")), "markdown").toRead).toEqual([0]);
    expect(planFontify(kept, right(before.delete({ start: { line: 3, column: 0 }, end: { line: 3, column: 2 } })), "markdown").toRead).toEqual([3]);
  });

  test("a line break: the two lines it makes; a join: the line it makes; a line deleted: the lines that take its place", () => {
    const before = tagged(["one #a", "two #b", "three #c", "four #d"]);
    const kept = keptOf(before);
    const split = right(before.insert({ line: 1, column: 3 }, "\n"));
    expect(right(split.getLineCount())).toBe(5);
    expect(planFontify(kept, split, "markdown").toRead).toEqual([1, 2]);
    const joined = right(before.delete({ start: { line: 1, column: 3 }, end: { line: 2, column: 0 } }));
    expect(right(joined.getLine(1))).toBe("twothree #c");
    expect(planFontify(kept, joined, "markdown").toRead).toEqual([1]);
    const gone = right(before.delete({ start: { line: 1, column: 0 }, end: { line: 2, column: 0 } }));
    expect(right(gone.getLine(1))).toBe("three #c");
    expect(planFontify(kept, gone, "markdown").toRead).toEqual([1]);
  });

  test("a paste of three lines in the middle: the lines it makes, and none other", () => {
    const before = tagged(KEPT_LINES);
    const plan = planFontify(keptOf(before), right(before.insert({ line: 1, column: 1 }, "x\ny\nz")), "markdown");
    expect(plan.toRead).toEqual([1, 2, 3]);
    expect(plan.whole).toBe(false);
  });

  test("a line ABOVE the lines that changed whose run of code is open at its end is code or not by the lines below it: it is read again", () => {
    // the close of the run of line 0 stands on line 1: taken away, the cells after the backtick of line 0 are not code
    expect(planFontify(keptOf(tagged(["a ` #one", "c #two`"])), tagged(["a ` #one", "c #two"]), "markdown").toRead).toEqual([0, 1]);
    // typed: they are code now
    expect(planFontify(keptOf(tagged(["a ` #one", "c"])), tagged(["a ` #one", "c`"]), "markdown").toRead).toEqual([0, 1]);
    // every line between an open run and its close
    expect(planFontify(keptOf(tagged(["a `", "b #x", "c #two`"])), tagged(["a `", "b #x", "c #two"]), "markdown").toRead).toEqual([0, 1, 2]);
    // the closing line gone with the last line of the buffer (changedLines answers null): the open run of line 0 is no longer code
    expect(planFontify(keptOf(tagged(["a ` #one", "c #two`"])), tagged(["a ` #one"]), "markdown")).toMatchObject({ toRead: [0], whole: false });
    // a range with a face on a line that went is no range outside the lines that changed: the lines that went are the window
    expect(planFontify(keptOf(tagged(["x #a", "a ` #one", "c #two`"])), tagged(["x #a", "a ` #one"]), "markdown")).toMatchObject({ toRead: [1], whole: false });
    // a line whose run is closed on it does not depend on the lines below: an edit on the line under it reads that line alone
    expect(planFontify(keptOf(tagged(["a `x` #one", "c #two"])), tagged(["a `x` #one", "d #two"]), "markdown").toRead).toEqual([1]);
    // a line in no paragraph with the edited one (a blank line between) is not read
    expect(planFontify(keptOf(tagged(["a ` #one", "", "c #two"])), tagged(["a ` #one", "", "d #two"]), "markdown").toRead).toEqual([2]);
  });

  test("the same text in another buffer that kept its ranges: nothing to read", () => {
    const before = tagged(KEPT_LINES);
    const again = (before as TextBufferImpl).withFaces((before as TextBufferImpl).getFaces());
    expect(again).not.toBe(before);
    expect(planFontify(keptOf(before), again, "markdown")).toMatchObject({ toRead: [], whole: false });
  });

  test("the same text in a buffer made again WITHOUT its ranges: the whole buffer (the ranges would stay lost)", () => {
    const before = tagged(KEPT_LINES);
    const again = TextBufferImpl.create(KEPT_LINES.join("\n"));
    expect(facesValue(again)).toEqual([]);
    const plan = planFontify(keptOf(before), again, "markdown");
    expect(plan.whole).toBe(true);
    expect(plan.toRead).toEqual([0, 1, 2, 3]);
  });

  test("a buffer made again with a change and without its ranges: the whole buffer, not the changed line alone", () => {
    const before = tagged(["a #one", "b #two", "c #three"]);
    const again = TextBufferImpl.create(["a #one", "B #two", "c #three"].join("\n"));
    expect(planFontify(keptOf(before), again, "markdown").whole).toBe(true);
  });

  test("a range with a face added or moved outside the lines that changed: the whole buffer", () => {
    const before = tagged(["a #one", "b #two", "c #three"]);
    const kept = keptOf(before);
    const edited = right(before.insert({ line: 1, column: 0 }, "x"));
    expect(planFontify(kept, edited, "markdown").toRead).toEqual([1]);
    const plusRange = (edited as TextBufferImpl).withFaces([...(edited as TextBufferImpl).getFaces(), { start: { line: 0, column: 0 }, end: { line: 0, column: 1 }, face: "error" }]);
    expect(planFontify(kept, plusRange, "markdown").whole).toBe(true);
    const withoutOne = (edited as TextBufferImpl).withFaces((edited as TextBufferImpl).getFaces().filter((range) => range.start.line !== 2));
    expect(planFontify(kept, withoutOne, "markdown").whole).toBe(true);
  });

  test("a range outside the lines that changed with ANOTHER face on the same cells: the whole buffer", () => {
    const before = tagged(["a #one", "b #two", "c #three"]);
    const kept = keptOf(before);
    const edited = right(before.insert({ line: 1, column: 0 }, "x"));
    const other = (edited as TextBufferImpl).withFaces([{ start: { line: 0, column: 2 }, end: { line: 0, column: 6 }, face: "help-key" }, { start: { line: 2, column: 2 }, end: { line: 2, column: 8 }, face: "error" }]);
    expect(planFontify(kept, other, "markdown").whole).toBe(true);
  });

  test("a range on the line that changed is not compared: it is read again", () => {
    const before = tagged(["a #one", "b #two"]);
    const kept = keptOf(before);
    const edited = right(before.insert({ line: 1, column: 0 }, "x"));
    // the range of line 0 is the one the edit left; the range of line 1 is another: line 1 is read again
    const other = (edited as TextBufferImpl).withFaces([{ start: { line: 0, column: 2 }, end: { line: 0, column: 6 }, face: "help-key" }, { start: { line: 1, column: 0 }, end: { line: 1, column: 9 }, face: "error" }]);
    expect(planFontify(kept, other, "markdown").toRead).toEqual([1]);
  });

  test("rangesKept: the ranges after the lines that changed stand as many lines further as the buffer gained", () => {
    const before = tagged(["a #one", "b #two", "c #three"]);
    const after = right(before.insert({ line: 0, column: 0 }, "x\ny\nz"));
    expect(rangesKept(before, after, 0, 2, 2)).toBe(true);
    expect(rangesKept(before, after, 0, 2, 3)).toBe(false);
    expect(rangesKept(after, before, 0, 0, -2)).toBe(true);
    expect(rangesKept(after, before, 0, 0, -3)).toBe(false);
    expect(rangesKept(tagged(["a #one"]), tagged(["a #one", "x"]), 1, 1, 1)).toBe(true);
    expect(rangesKept(tagged(["a #one"]), (tagged(["a #one"]) as TextBufferImpl).withFaces([{ start: { line: 0, column: 0 }, end: { line: 0, column: 1 }, face: "error" }]), 1, 1, 0)).toBe(false);
    expect(rangesKept(tagged(["a #one", "b"]), tagged(["a #one", "x"]), 1, 1, 0)).toBe(true);
  });
});

describe("#840 buffer-fontify: the lines after the edited line", () => {
  const FENCED = ["# top #todo", "", "```", "#in block", "```", "after #next", "last #doing"];
  const PLAIN = ["# top #todo", "", "was a line #x", "#in block", "was a line too", "after #next", "last #doing"];

  test("a fence opened by the edit of two lines: those lines, and the line of the block that was not edited, and no line below the fence", () => {
    const plan = planFontify(keptOf(tagged(PLAIN)), tagged(FENCED), "markdown");
    expect(plan.toRead).toEqual([2, 3, 4]);
    expect(plan.whole).toBe(false);
    // the line that closes a fence is entered inside it
    expect(plan.states.map((state) => state < 0)).toEqual([false, false, false, true, true, false, false]);
  });

  test("a fence closed by the edit of its opening line: the lines of the block are handed over again, and no line below", () => {
    const before = tagged(FENCED);
    const opening = lineHolding(before, "```");
    const plan = planFontify(keptOf(before), tagged(PLAIN), "markdown");
    expect(opening).toBe(2);
    expect(plan.toRead).toEqual([2, 3, 4]);
  });

  test("a fence closed by the edit of its closing line: every line below it is entered in code otherwise, and all of them are handed over", () => {
    const before = tagged(FENCED);
    const plan = planFontify(keptOf(before), tagged(["# top #todo", "", "```", "#in block", "not the end", "after #next", "last #doing"]), "markdown");
    expect(plan.toRead).toEqual([4, 5, 6]);
    expect(plan.states.map((state) => state < 0)).toEqual([false, false, false, true, true, true, true]);
  });

  test("an edit inside a fence: the edited line alone (the lines around it are entered as they were)", () => {
    const before = tagged(FENCED);
    const plan = planFontify(keptOf(before), right(before.insert({ line: 3, column: 0 }, "x")), "markdown");
    expect(plan.toRead).toEqual([3]);
  });

  test("a span of inline code opened on the edited line: the lines to the blank line that ends it, that line included", () => {
    const before = tagged(["a #one", "b #two", "c #three", "", "d #four"]);
    const after = tagged(["a `#one", "b #two", "c #three", "", "d #four"]);
    expect(planFontify(keptOf(before), after, "markdown").toRead).toEqual([0, 1, 2, 3]);
  });
});

describe("#840 buffer-fontify: the door", () => {
  const FONTIFIER = "editor/commands/markdown/tags/markdown-tags-fontify";

  /** A door on a witness: what it evaluates, what it says, and what it is shown. */
  const harness = (initial: TextBuffer, during?: (door: BufferFontify, form: string) => void) => {
    let current: TextBuffer | null = initial;
    let name: string | undefined = "notes.md";
    let mode = "markdown";
    const forms: string[] = [];
    const reports: string[] = [];
    const live = new Set<string>(["notes.md"]);
    let failing: string | undefined;
    const door = new BufferFontify({
      buffer: () => current,
      name: () => name,
      mode: () => mode,
      isLive: (n) => live.has(n),
      fontifier: (m) => (m === "markdown" ? FONTIFIER : undefined),
      evaluate: (form) => {
        forms.push(form);
        during?.(door, form);
        return failing === undefined ? Either.right(createNil()) : Either.left({ type: "EvalError", variant: "RuntimeError", message: failing });
      },
      report: (message) => { reports.push(message); },
    });
    return {
      door, forms, reports,
      frame: (): void => door.beforeFrame(),
      shown: (): TextBuffer | null => current,
      set: (buffer: TextBuffer): void => { current = buffer; },
      rename: (n: string | undefined): void => { name = n; },
      setMode: (m: string): void => { mode = m; },
      kill: (): void => { live.delete("notes.md"); },
      failWith: (message: string): void => { failing = message; },
    };
  };

  test("the first frame hands the whole buffer to the fontifier of the mode; the frames after it, while the buffer does not change, evaluate nothing and read no line", () => {
    const counted = counting(tagged(KEPT_LINES));
    const s = harness(counted.buffer);
    s.frame();
    expect(counted.reads()).toBe(KEPT_LINES.length);
    for (let i = 0; i < 20; i++) s.frame();
    expect(s.forms).toEqual([`(${FONTIFIER} t)`]);
    // an idle frame costs one comparison: not one line of the buffer is read
    expect(counted.reads()).toBe(KEPT_LINES.length);
  });

  test("an edit, then a frame: the lines that changed, as a list; then nothing again", () => {
    const s = harness(tagged(KEPT_LINES));
    s.frame();
    s.set(right(tagged(KEPT_LINES).insert({ line: 1, column: 0 }, "x")));
    s.frame();
    s.frame();
    expect(s.forms).toEqual([`(${FONTIFIER} t)`, `(${FONTIFIER} (list 1))`]);
    s.set(right(s.shown()!.insert({ line: 3, column: 0 }, "x\ny")));
    s.frame();
    expect(s.forms[2]).toBe(`(${FONTIFIER} (list 3 4))`);
  });

  test("the buffer remembered is the one the fontifier LEFT: a fontifier that sets a face makes another buffer, and the next frame reads nothing", () => {
    const first = tagged(KEPT_LINES);
    let faces = first instanceof TextBufferImpl ? first.getFaces() : [];
    const s = harness(first, (_door, _form) => {
      faces = [...faces, { start: { line: 0, column: 0 }, end: { line: 0, column: 1 }, face: "help-key" }];
      s.set((s.shown() as TextBufferImpl).withFaces(faces));
    });
    s.frame();
    expect(s.shown()).not.toBe(first);
    expect(facesValue(s.shown()!).length).toBe(5);
    s.frame();
    s.frame();
    expect(s.forms).toEqual([`(${FONTIFIER} t)`]);
  });

  test("buffer-fontify-request: the next frame hands the whole buffer again", () => {
    const s = harness(tagged(KEPT_LINES));
    s.frame();
    s.door.request();
    s.frame();
    s.frame();
    expect(s.forms).toEqual([`(${FONTIFIER} t)`, `(${FONTIFIER} t)`]);
  });

  test("a major mode without a fontifier evaluates nothing, and a buffer shown in it is forgotten: shown again in markdown it is read whole", () => {
    const s = harness(tagged(KEPT_LINES));
    s.setMode("text");
    s.frame();
    expect(s.forms).toEqual([]);
    s.setMode("markdown");
    s.frame();
    s.frame();
    s.setMode("text");
    s.frame();
    s.setMode("markdown");
    s.frame();
    expect(s.forms).toEqual([`(${FONTIFIER} t)`, `(${FONTIFIER} t)`]);
  });

  test("no buffer shown, or a buffer without a name: nothing is evaluated", () => {
    const s = harness(tagged(KEPT_LINES));
    s.rename(undefined);
    s.frame();
    expect(s.forms).toEqual([]);
  });

  test("the code of a line is answered while the fontifier runs, and is undefined outside a pass", () => {
    const lines = ["a `", "b #two` #x", "```", "#in", "```"];
    const seen: string[][] = [];
    const s = harness(tagged(lines), (door) => {
      seen.push(lines.map((_, i) => { const spans = door.codeSpansOf(i); return spans === undefined ? "none" : Array.from(spans, (span) => `${span[0]}-${span[1]}`).join(","); }));
    });
    expect(s.door.codeSpansOf(1)).toBeUndefined();
    s.frame();
    s.frame();
    expect(seen).toEqual([["2-3", "0-7", "", "0-3", "0-3"]]);
    expect(s.door.codeSpansOf(1)).toBeUndefined();
  });

  test("an error of the fontifier is said once by buffer read: the frames after it, while the buffer does not change, say nothing and evaluate nothing; an edit makes it run again", () => {
    const s = harness(tagged(KEPT_LINES));
    s.failWith("nope");
    s.frame();
    s.frame();
    s.frame();
    expect(s.forms.length).toBe(1);
    expect(s.reports).toEqual([`${FONTIFIER}: nope`]);
    s.set(right(tagged(KEPT_LINES).insert({ line: 1, column: 0 }, "x")));
    s.frame();
    expect(s.forms.length).toBe(2);
    expect(s.reports.length).toBe(2);
  });

  test("a frame read while the fontifier runs does not run it again", () => {
    let nested = 0;
    const s = harness(tagged(KEPT_LINES), (door) => { door.beforeFrame(); nested++; });
    s.frame();
    expect(nested).toBe(1);
    s.frame();
    expect(nested).toBe(1);
  });

  test("the record of a buffer that is gone is dropped when another buffer is remembered", () => {
    const s = harness(tagged(KEPT_LINES));
    s.frame();
    expect(s.door.remembered).toBe(1);
    s.kill();
    s.set(tagged(["another #buffer"]));
    s.frame();
    expect(s.forms.length).toBe(2);
    expect(s.door.remembered).toBe(1);
  });

  test("a fontifier that switches the buffer shown: nothing is remembered under the name it was given", () => {
    const first = tagged(KEPT_LINES);
    const other = tagged(["other #one"]);
    let current: TextBuffer | null = first;
    const door = new BufferFontify({
      buffer: () => current,
      name: () => (current === first ? "notes.md" : "other.md"),
      mode: () => "markdown",
      isLive: () => true,
      fontifier: () => FONTIFIER,
      evaluate: () => { current = other; return Either.right(createNil()); },
      report: () => {},
    });
    door.beforeFrame();
    expect(door.remembered).toBe(0);
    door.beforeFrame();
    expect(door.remembered).toBe(1);
  });
});
