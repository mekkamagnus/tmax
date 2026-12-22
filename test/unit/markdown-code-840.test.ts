/**
 * @file markdown-code-840.test.ts
 * @description #840: the code of a Markdown buffer, line by line (`src/editor/api/markdown-code.ts`).
 *
 * The scanner answers two facts and decides nothing: which columns of a line are code (a line of a
 * fenced code block, a span of inline code), and the state in which each line is entered. T-Lisp
 * decides that a tag there is not coloured (`markdown/tags.tlisp`); these rows read the scanner alone.
 *
 * The expected values are written HERE, apart from the scanner: every span and every state by hand.
 * A column is that of the text of the line as the buffer holds it (a code unit), as the columns of
 * `buffer-set-face` are.
 */

import { describe, expect, test } from "bun:test";
import { changedLines, codeOfLine, codeSpans, codeStates, codeStatesAfter, isFenced, OUTSIDE } from "../../src/editor/api/markdown-code.ts";

/** The spans of code of each of LINES, written `start-end` (nothing for a line with none). */
const spansText = (...lines: string[]): string[] => {
  const states = codeStates(lines);
  return lines.map((line, i) => Array.from(codeSpans(lines, states, i), (span) => `${span[0]}-${span[1]}`).join(" "));
};

/** Whether each of LINES is entered inside a fence. */
const fenced = (...lines: string[]): boolean[] => codeStates(lines).map((state) => isFenced(state));

/** LINES behind a counter of the lines read. */
const counted = (lines: string[]): { lines: string[]; read: () => number } => {
  let reads = 0;
  const proxy = new Proxy(lines, {
    get(target, key) {
      if (key === "length") return target.length;
      if (typeof key === "string" && /^\d+$/.test(key)) reads++;
      return target[Number(key)];
    },
  });
  return { lines: proxy, read: () => reads };
};

describe("#840 markdown-code: a line entered in no code", () => {
  test("a line without a backtick is not code and leaves the next line in no code", () => {
    const line = codeOfLine("call the bank #next", OUTSIDE);
    expect(Array.from(line.spans)).toEqual([]);
    expect(line.open).toBeNull();
    expect(line.next).toBe(OUTSIDE);
  });

  test("a span of inline code on its line: from its first backtick to the end of its closing run", () => {
    expect(Array.from(codeOfLine("use `#todo` and #next", OUTSIDE).spans)).toEqual([[4, 11]]);
    expect(Array.from(codeOfLine("``a ` b`` #next", OUTSIDE).spans)).toEqual([[0, 9]]);
    expect(Array.from(codeOfLine("` #todo `", OUTSIDE).spans)).toEqual([[0, 9]]);
  });

  test("the columns are those of the text of the line as the buffer holds it (code units): an emoji is two", () => {
    expect(spansText("😀 `#todo` x #next")).toEqual(["3-10"]);
    expect(spansText("é `#todo` x #next")).toEqual(["2-9"]);
  });

  test("a run of backticks is closed by a run of the same length: one of another length inside is literal", () => {
    expect(Array.from(codeOfLine("`` ` #todo `` #next", OUTSIDE).spans)).toEqual([[0, 13]]);
    expect(Array.from(codeOfLine("`a `` b` #next", OUTSIDE).spans)).toEqual([[0, 8]]);
  });

  test("two spans on one line: the cells between them are not code", () => {
    expect(Array.from(codeOfLine("`a` #todo `b`", OUTSIDE).spans)).toEqual([[0, 3], [10, 13]]);
  });
});

describe("#840 markdown-code: a span that is not closed on its line", () => {
  test("a run that nothing closes on the line is left open at its end: the next line is entered in that span", () => {
    const line = codeOfLine("`a ` b`", OUTSIDE);
    expect(Array.from(line.spans)).toEqual([[0, 4]]);
    expect(line.open).toEqual([6, 7]);
    expect(line.next).toBe(1);
    expect(codeOfLine("a `", OUTSIDE).open).toEqual([2, 3]);
    expect(codeOfLine("a ``", OUTSIDE).next).toBe(2);
  });

  test("a span that crosses the lines of a paragraph is code on each of them: on the line below from its first column to its close", () => {
    expect(spansText("a `b", "#todo c` #next", "", "x #doing")).toEqual(["2-4", "0-8", "", ""]);
    expect(codeStates(["a `b", "#todo c` #next", "", "x #doing"]).map((state) => state === OUTSIDE)).toEqual([true, false, true, true]);
    expect(spansText("a `", "b", "#todo`")).toEqual(["2-3", "0-1", "0-6"]);
    expect(spansText("a ``", "b ` c", "d #todo `` e")).toEqual(["2-4", "0-5", "0-10"]);
  });

  test("a blank line ends a span that is not closed: the open cells are not code and the line after the blank is entered in no code", () => {
    expect(spansText("a `b #todo", "", "#next")).toEqual(["", "", ""]);
    expect(spansText("a `", "   ", "#todo` x")).toEqual(["", "", ""]);
    expect(spansText("a `", "b", "", "#todo")).toEqual(["", "", "", ""]);
  });

  test("a span that nothing closes before the end of the buffer is not code either", () => {
    expect(spansText("a #todo `")).toEqual([""]);
    expect(spansText("a `", "b #todo")).toEqual(["", ""]);
  });

  test("a fence under an open span ends the paragraph: the open cells are not code", () => {
    expect(spansText("a `b #todo", "```", "x", "```")).toEqual(["", "", "0-1", "0-3"]);
  });
});

describe("#840 markdown-code: a fenced code block", () => {
  test("a line of backticks opens a fence: the lines after it are entered inside it until a line closes it", () => {
    expect(fenced("a #x", "```", "#todo", "```", "#next")).toEqual([false, false, true, true, false]);
    expect(fenced("a #x", "```ts", "#todo", "````", "#next")).toEqual([false, false, true, true, false]);
    expect(fenced("a #x", "~~~", "#todo", "~~~~~", "#next")).toEqual([false, false, true, true, false]);
    // up to three spaces before the marks, as the scanner of the headings reads them; four make a line of text
    expect(fenced("a #x", "   ```", "#todo", "   ```", "#next")).toEqual([false, false, true, true, false]);
    expect(fenced("a #x", "    ```", "#todo")).toEqual([false, false, false]);
  });

  test("a fence is closed by its own character and at least as many marks; anything else does not close it", () => {
    expect(fenced("```", "~~~", "#todo", "``", "x", "#next")).toEqual([false, true, true, true, true, true]);
    expect(fenced("````", "#todo", "```", "#next")).toEqual([false, true, true, true]);
    expect(fenced("```", "#todo", "``` after", "#next")).toEqual([false, true, true, true]);
    expect(fenced("```", "#todo", "```   ", "#next")).toEqual([false, true, true, false]);
    expect(fenced("```", "#todo", "\t```", "#next")).toEqual([false, true, true, true]);
  });

  test("a line of backticks whose information holds a backtick opens no fence (the rule of the scanner of the headings)", () => {
    expect(fenced("``` a`b", "#todo")).toEqual([false, false]);
    expect(fenced("~~~ a`b", "#todo")).toEqual([false, true]);
  });

  test("inside a fence no fence opens and no span of inline code is read: the whole line is code", () => {
    expect(spansText("```", "`x` #todo", "~~~", "#next")).toEqual(["", "0-9", "0-3", "0-5"]);
  });

  test("the opening line of a fence is not code (its information is not code either); a line inside is code whole, the line that closes it and an empty line alike", () => {
    expect(spansText("``` python", "#todo", "", "```")).toEqual(["", "0-5", "", "0-3"]);
  });
});

describe("#840 markdown-code: the lines that are not those read before", () => {
  const a = "alpha #a";
  const b = "beta #b";
  const c = "gamma #c";

  test("the same lines by object: no line to read again", () => {
    expect(changedLines([a, b, c], [a, b, c])).toBeNull();
    expect(changedLines([], [])).toBeNull();
  });

  test("one line replaced in the middle: that line, alone", () => {
    expect(changedLines([a, b, c], [a, "beta #b x", c])).toEqual({ first: 1, last: 1 });
  });

  test("a line inserted: the inserted line (the lines after it are the same objects)", () => {
    expect(changedLines([a, b, c], [a, "new", b, c])).toEqual({ first: 1, last: 1 });
  });

  test("a line deleted: the line that stands where it stood (none when the last line goes)", () => {
    expect(changedLines([a, b, c], [a, c])).toEqual({ first: 1, last: 1 });
    expect(changedLines([a, b, c], [a, b])).toBeNull();
  });

  test("lines added at the end: the added lines", () => {
    expect(changedLines([a, b], [a, b, c, "delta"])).toEqual({ first: 2, last: 3 });
  });

  test("several lines replaced at once: from the first to the last", () => {
    const [x, y] = "x".split("\n");
    expect(changedLines([a, b, c, a, b], [a, x!, y!, b, b])).toEqual({ first: 1, last: 3 });
  });

  test("a line is compared by its text: a buffer made again from the same text has no line to read again, and a line rewritten with the same text is not read", () => {
    const again = [a, b, c].map((line) => line.concat(""));
    expect(changedLines([a, b, c], again)).toBeNull();
    expect(changedLines([a, b, c], [a.concat(""), b, c])).toBeNull();
    expect(changedLines([a, b, c], [a, "beta  #b", c])).toEqual({ first: 1, last: 1 });
  });
});

describe("#840 markdown-code: the states after an edit are the states of the whole buffer", () => {
  const words = ["", "#next", "```", "~~~", "`open", "close`", "`` x", "    ```", "a #b", "   ", "x ` y `` z"];

  /** A buffer of 700 lines of chance under a seed: fences, spans across lines, blanks, tags. */
  const buffer = (seed0: number): string[] => {
    let seed = seed0;
    const chance = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    return Array.from({ length: 700 }, (_, i) => (i % 3 === 0 ? `line ${i} #todo` : words[chance(words.length)]!));
  };

  test("on 300 edits of chance by each of four buffers (lines replaced, inserted, deleted, many at once) the answer built from the line that changed is the answer built from the top", () => {
    for (const seed0 of [840, 1, 77, 2026]) {
      let seed = seed0;
      const chance = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
      let lines = buffer(seed0);
      let states = codeStates(lines);
      for (let edit = 0; edit < 300; edit++) {
        const before = lines;
        const from = chance(before.length);
        const count = chance(7);
        const inserted = Array.from({ length: chance(5) }, () => words[chance(words.length)]!);
        lines = [...before.slice(0, from), ...inserted, ...before.slice(from + count)];
        const changed = changedLines(before, lines);
        const next = codeStates(lines);
        if (changed === null) {
          // the lines before the edit are the same objects and are entered as they were
          expect(next.slice(0, from)).toEqual(states.slice(0, from));
        } else {
          expect(codeStatesAfter(lines, states, changed.first, changed.last, lines.length - before.length)).toEqual(next);
        }
        states = next;
      }
    }
  });

  test("the spans of every line after an edit are the spans read from the states built from the top", () => {
    const lines = ["a `", "#todo b`", "", "```", "`x` #next", "```", "done #todo `here", "and ` there #doing", "", "#next `", "last"];
    const states = codeStates(lines);
    const edited = [...lines.slice(0, 3), "~~~", ...lines.slice(4)];
    const changed = changedLines(lines, edited);
    const built = codeStatesAfter(edited, states, changed!.first, changed!.last, 0);
    const full = codeStates(edited);
    expect(built).toEqual(full);
    expect(edited.map((_, i) => Array.from(codeSpans(edited, built, i)))).toEqual(edited.map((_, i) => Array.from(codeSpans(edited, full, i))));
    expect(edited.map((_, i) => Array.from(codeSpans(edited, built, i), (span) => `${span[0]}-${span[1]}`).join(" "))).toEqual([
      "2-3", "0-8", "", "", "0-9", "0-3", "0-16", "0-18", "", "0-7", "0-4",
    ]);
  });

  test("an edit far below a fence reads the lines from the one that changed and stops where the state is the one kept: the lines above are not read", () => {
    const lines: string[] = [];
    for (let i = 0; i < 1000; i++) lines.push(i === 100 || i === 110 ? "```" : `line ${i}`);
    const before = counted(lines);
    const states = codeStates(before.lines);
    const after = [...lines];
    after[500] = "line 500 edited";
    const read = counted(after);
    const changed = changedLines(before.lines, read.lines);
    expect(changed).toEqual({ first: 500, last: 500 });
    const beforeTheWalk = read.read();
    const built = codeStatesAfter(read.lines, states, 500, 500, 0);
    expect(read.read() - beforeTheWalk).toBeLessThanOrEqual(4);
    expect(built).toEqual(codeStates(after));
    expect(isFenced(built[105]!)).toBe(true);
    expect(built[500]).toBe(OUTSIDE);
  });

  test("a fence opened on the edited line: the lines of the block are read, and the walk stops at the line entered as it was before", () => {
    const lines: string[] = [];
    for (let i = 0; i < 1000; i++) lines.push(`line ${i}`);
    const states = codeStates(lines);
    const after = [...lines];
    after[500] = "```";
    after[530] = "```";
    const read = counted(after);
    const beforeTheWalk = read.read();
    const built = codeStatesAfter(read.lines, states, 500, 500, 0);
    expect(read.read() - beforeTheWalk).toBeLessThanOrEqual(34);
    expect(built).toEqual(codeStates(after));
    expect(isFenced(built[515]!)).toBe(true);
    expect(built[531]).toBe(OUTSIDE);
  });

  test("a fence that is not closed: the walk reads to the end of the buffer", () => {
    const lines: string[] = [];
    for (let i = 0; i < 300; i++) lines.push(`line ${i}`);
    const states = codeStates(lines);
    const after = [...lines];
    after[10] = "```";
    const read = counted(after);
    const beforeTheWalk = read.read();
    const built = codeStatesAfter(read.lines, states, 10, 10, 0);
    expect(built).toEqual(codeStates(after));
    expect(read.read() - beforeTheWalk).toBe(290);
    expect(isFenced(built[299]!)).toBe(true);
  });

  test("with no state kept the whole buffer is read from its first line", () => {
    const lines = ["a `", "b #todo", "", "```", "#x", "```"];
    const read = counted(lines);
    expect(codeStatesAfter(read.lines, [], 0, lines.length - 1, lines.length)).toEqual(codeStates(lines));
    expect(read.read()).toBe(lines.length);
  });
});
