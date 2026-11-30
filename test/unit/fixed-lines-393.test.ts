import { describe, test, expect } from "bun:test";
import { appendFileSync } from "node:fs";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import { Either } from "../../src/utils/task-either.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createEditorFixture, createStartedEditor, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { workspaceToData, dataToWorkspace, deserializeBufferList } from "../../src/server/serialize.ts";
import { WorkspaceManager } from "../../src/core/workspace.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import type { WorkspaceState, WorkspaceData } from "../../src/core/types.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Run one T-Lisp form on an editor and say whether the editor took it (true) or refused it (false). */
const runOn = (ed: Editor, code: string): boolean => (ed.getInterpreter().execute(code) as unknown as { _tag: string })._tag === "Right";
import type { Editor } from "../../src/editor/editor.ts";
import { OPERATORS_393 } from "../fixtures/operators-393.ts";

/**
 * #393, piece 1a — a buffer with FIXED LINES.
 *
 * The REPL buffer needs a half-fixed buffer: the text above the prompt must resist every
 * key of the editor; the prompt line can change. Read-only is whole-buffer (it has no line);
 * a rule by line is enforced where every change of text passes, whoever asks for it: the
 * buffer object's `insert`, `delete` and `replace`. ADR-0334.
 *
 * The rule (the spec, P1-1): a buffer has a number of fixed lines, 0 for every buffer that
 * exists today. The fixed lines keep their text and the line breaks between them: a change
 * that would alter either is refused, whichever way round it is asked. The break after the
 * LAST fixed line may go with the whole line that follows it. The buffer is not changed by
 * a refused one, the error says what was asked, and a buffer that an allowed edit makes
 * keeps the number.
 *
 * Three doors: the buffer object (every position, text and range, for every count); the
 * editor's primitives and keys (more than a hundred and seventy operators, on a fixed line
 * and on a free line); and the number kept where a buffer is made again from its text.
 */

type Plain = { ok: boolean; value?: unknown; error?: string };

/** What a result of the buffer is, as a plain value. */
const plain = (result: Either<string, unknown>): Plain =>
  Either.isLeft(result) ? { ok: false, error: result.left } : { ok: true, value: result.right };
/** The text a change gives: the new buffer's text, or (in a test) the refusal as an error. */
const text = (result: Either<string, TextBuffer>): string => {
  if (Either.isLeft(result)) throw new Error(`the change was refused: ${result.left}`);
  const inner = result.right.getContent();
  if (Either.isLeft(inner)) throw new Error(inner.left);
  return inner.right;
};
/** The text of a buffer. */
const content = (buffer: TextBuffer): string => text(Either.right(buffer));

/** A T-Lisp value as a plain JavaScript value. */
const js = (value: TLispValue): unknown => {
  const v = value as unknown as { type: string; value: unknown };
  if (v.type === "nil") return null;
  if (v.type === "list") return (v.value as TLispValue[]).map(js);
  if (v.type === "hashmap") return Object.fromEntries([...(v.value as Map<TLispValue, TLispValue>)].map(([k, x]) => [js(k), js(x)]));
  return v.value;
};

describe("#393 piece 1a — the buffer object", () => {
  const SOURCE = "ab\ncd\nef\n";
  const LINES = ["ab", "cd", "ef", ""];
  const made = (source: string, fixedLines = 0): TextBuffer => {
    const r = plain(TextBufferImpl.create(source).withFixedLines(fixedLines));
    if (!r.ok) throw new Error(r.error);
    return r.value as TextBuffer;
  };

  test("red first: every buffer that exists today has no fixed lines, and behaves as before", () => {
    expect(TextBufferImpl.create("").getFixedLines()).toBe(0);
    expect(TextBufferImpl.create(SOURCE).getFixedLines()).toBe(0);
    const buffer = TextBufferImpl.create(SOURCE);
    expect(text(buffer.insert({ line: 0, column: 0 }, "X"))).toBe("Xab\ncd\nef\n");
    expect(text(buffer.delete({ start: { line: 0, column: 0 }, end: { line: 1, column: 1 } }))).toBe("d\nef\n");
    // (A replace is a delete and an insert: the line break of the last line went with the delete.)
    expect(text(buffer.replace({ start: { line: 2, column: 0 }, end: { line: 3, column: 0 } }, "Z"))).toBe("ab\ncd\nZ");
  });

  test("red first: the number is set, read, and kept by an edit that is allowed", () => {
    const two = made(SOURCE, 2);
    expect(two.getFixedLines()).toBe(2);
    const edited = plain(two.insert({ line: 2, column: 1 }, "XY\nZW"));
    expect(edited.ok).toBe(true);
    const after = edited.value as TextBuffer;
    expect(content(after)).toBe("ab\ncd\neXY\nZWf\n");
    expect(after.getFixedLines()).toBe(2);
    // A refused change leaves the buffer it was asked of whole, number included.
    const refused = plain(two.insert({ line: 1, column: 2 }, "!"));
    expect([refused.ok, content(two), two.getFixedLines()]).toEqual([false, SOURCE, 2]);
  });

  test("a number that is not a count of this buffer's lines is refused", () => {
    const buffer = TextBufferImpl.create(SOURCE);
    for (const wrong of [-1, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect([wrong, plain(buffer.withFixedLines(wrong)).ok]).toEqual([wrong, false]);
    }
    expect(buffer.getFixedLines()).toBe(0);
    // Every line fixed: nothing at all can change.
    const all = made(SOURCE, 3);
    expect([all.getFixedLines(), plain(all.insert({ line: 2, column: 0 }, "x")).ok, plain(all.delete({ start: { line: 2, column: 0 }, end: { line: 3, column: 0 } })).ok]).toEqual([3, false, false]);
  });

  test("a refused change says which line and how many are fixed", () => {
    const refused = plain(made(SOURCE, 2).insert({ line: 1, column: 0 }, "x")) ;
    const message = refused.error ?? "";
    expect([refused.ok, message.includes("An insert at 1:0"), message.includes("first 2 lines"), message.includes("lines 0 to 1")]).toEqual([false, true, true, true]);
    const refusedDelete = plain(made(SOURCE, 2).delete({ start: { line: 1, column: 0 }, end: { line: 2, column: 1 } }));
    expect([refusedDelete.ok, (refusedDelete.error ?? "").includes("A delete from 1:0 to 2:1")]).toEqual([false, true]);
  });

  test("the break after the LAST fixed line: it may go with the whole line that follows it, and not otherwise", () => {
    const two = made(SOURCE, 2);
    // A linewise delete of the free lines to the end of the buffer takes that break.
    const whole = plain(two.delete({ start: { line: 1, column: 2 }, end: { line: 2, column: 2 } }));
    expect([whole.ok, content(whole.value as TextBuffer), (whole.value as TextBuffer).getFixedLines()]).toEqual([true, "ab\ncd\n", 2]);
    // The same range, given the other way round.
    expect(plain(two.delete({ start: { line: 2, column: 2 }, end: { line: 1, column: 2 } })).ok).toBe(true);
    // With one line fixed, the free line after it may go with both breaks only when nothing
    // follows it; with a line after it, the fixed line would be joined to that line.
    expect(plain(made("ab\ncd\nef\n", 1).delete({ start: { line: 0, column: 2 }, end: { line: 2, column: 0 } })).ok).toBe(false);
    expect(content(made("ab\ncd\nef\n", 1))).toBe("ab\ncd\nef\n");
    // Two free lines after two fixed ones: both may go, and the first alone when a line break
    // is left before the second.
    const joined = plain(made("ab\ncd\nef\ngh\n", 2).delete({ start: { line: 1, column: 2 }, end: { line: 2, column: 2 } }));
    expect([joined.ok, content(joined.value as TextBuffer)]).toEqual([true, "ab\ncd\ngh\n"]);
    // Not alone (a join), and not with part of the next line.
    for (const end of [{ line: 2, column: 0 }, { line: 2, column: 1 }]) {
      expect(plain(two.delete({ start: { line: 1, column: 2 }, end })).ok).toBe(false);
    }
    expect(content(two)).toBe(SOURCE);
    // Text may be added at the end of the last fixed line when it begins with a line break; not otherwise.
    expect(plain(two.insert({ line: 1, column: 2 }, "\nX")).ok).toBe(true);
    expect(plain(two.insert({ line: 1, column: 9 }, "\nX")).ok).toBe(true); // a column past the end is the end
    expect(plain(two.insert({ line: 1, column: 2 }, "X\n")).ok).toBe(false);
    expect(plain(two.insert({ line: 1, column: 2 }, "X")).ok).toBe(false);
    // Every line fixed: a line may be added below, nothing in them.
    const all = made(SOURCE, 3);
    expect([plain(all.insert({ line: 3, column: 0 }, "\nX")).ok, plain(all.insert({ line: 2, column: 2 }, "\nX")).ok, plain(all.insert({ line: 2, column: 2 }, "X")).ok]).toEqual([true, true, false]);
  });

  /** Where each line of SOURCE starts. */
  const STARTS = [0, 3, 6, 9];
  const offsetOf = (position: { line: number; column: number }): number => STARTS[position.line]! + Math.min(position.column, LINES[position.line]!.length);
  /** Where the text of the first `count` lines ends: the line break after the last is not part of it. */
  const endOfFixed = (count: number): number => (count === 0 ? 0 : STARTS[count - 1]! + LINES[count - 1]!.length);
  /** May TEXT go in at POSITION when `count` lines are fixed? (The rule, written a second time.) */
  const insertAllowed = (position: { line: number; column: number }, text: string, count: number): boolean => {
    const end = endOfFixed(count);
    const at = offsetOf(position);
    // (Nothing inserted changes nothing: allowed anywhere.)
    return !(end > 0 && text !== "" && at <= end && (at < end || !text.startsWith("\n")));
  };
  /** May the RANGE go when `count` lines are fixed? Whichever way round it is given. */
  const deleteAllowed = (range: { start: { line: number; column: number }; end: { line: number; column: number } }, count: number): boolean => {
    const end = endOfFixed(count);
    const low = Math.min(offsetOf(range.start), offsetOf(range.end));
    const high = Math.max(offsetOf(range.start), offsetOf(range.end));
    // …only when what remains begins on a line of its own: the deletion ends where a free line ends.
    const endsALine = count >= LINES.length || LINES.slice(count).some((line, k) => STARTS[count + k]! + line.length === high);
    return !(end > 0 && low <= end && (low < end || !endsALine));
  };

  test("every position a change can start, against every kind of change, for every count of fixed lines", () => {
    // Every position of a buffer of four lines (the last one empty), every text to insert
    // there, and every range that can be deleted: for 0 to 4 fixed lines.
    const positions = LINES.flatMap((line, l) => Array.from({ length: line.length + 1 }, (_c, column) => ({ line: l, column })));
    expect(positions).toHaveLength(3 + 3 + 3 + 1);
    const inserts = ["", "x", "\n", "x\ny", "\n\n"];
    const ranges = positions.flatMap((start) => positions.map((end) => ({ start, end })));
    expect(ranges).toHaveLength(100);
    let cells = 0;
    for (let count = 0; count <= LINES.length; count += 1) {
      const buffer = made(SOURCE, count);
      for (const position of positions) {
        for (const insert of inserts) {
          cells += 1;
          const mine = plain(buffer.insert(position, insert));
          const tag: unknown[] = [count, position.line, position.column, JSON.stringify(insert)];
          if (!insertAllowed(position, insert, count)) {
            // Refused: nothing comes back, and the error says why.
            expect(tag.concat(mine.ok, (mine.error ?? "").includes("fixed"))).toEqual(tag.concat(false, true));
            continue;
          }
          // Allowed: the text a buffer without fixed lines gets, the lines above kept, the number kept.
          const after = mine.value as TextBuffer;
          expect(tag.concat(content(after))).toEqual(tag.concat(text(TextBufferImpl.create(SOURCE).insert(position, insert))));
          expect(tag.concat(content(after).split("\n").slice(0, count), after.getFixedLines())).toEqual(tag.concat(LINES.slice(0, count), count));
        }
      }
      for (const range of ranges) {
        cells += 1;
        const mine = plain(buffer.delete(range));
        const allowed = deleteAllowed(range, count);
        const tag: unknown[] = [count, range.start.line, range.start.column, range.end.line, range.end.column];
        const unfixed = plain(TextBufferImpl.create(SOURCE).delete(range));
        if (!allowed) {
          // Refused for the fixed lines, where a buffer without them gives an answer (or its own refusal).
          expect(tag.concat(mine.ok, (mine.error ?? "").includes("fixed"))).toEqual(tag.concat(false, true));
          continue;
        }
        // Allowed: exactly what a buffer without fixed lines gives — a new buffer or its own refusal.
        expect(tag.concat(mine.ok, mine.ok ? content(mine.value as TextBuffer) : mine.error)).toEqual(tag.concat(unfixed.ok, unfixed.ok ? content(unfixed.value as TextBuffer) : unfixed.error));
        if (!mine.ok) continue; // a range the buffer itself refuses (given the other way round), fixed lines or not
        const after = mine.value as TextBuffer;
        expect(tag.concat(content(after).split("\n").slice(0, count), after.getFixedLines())).toEqual(tag.concat(LINES.slice(0, count), count));
      }
      // Whatever was asked of it, the buffer is whole.
      expect([content(buffer), buffer.getFixedLines()]).toEqual([SOURCE, count]);
    }
    expect(cells).toBe(5 * (10 * 5 + 100));
  });

  test("replace is a delete and an insert: refused when either would be", () => {
    const two = made(SOURCE, 2);
    const refusals = [
      two.replace({ start: { line: 0, column: 0 }, end: { line: 0, column: 2 } }, "X"),
      two.replace({ start: { line: 1, column: 2 }, end: { line: 2, column: 0 } }, "X"),
      two.replace({ start: { line: 2, column: 0 }, end: { line: 1, column: 0 } }, "X"),
    ].map((r) => plain(r).ok);
    expect(refusals).toEqual([false, false, false]);
    expect(content(two)).toBe(SOURCE);
    const allowed = plain(two.replace({ start: { line: 2, column: 0 }, end: { line: 3, column: 0 } }, "XY")) as { value: TextBuffer };
    expect([content(allowed.value as TextBuffer), (allowed.value as TextBuffer).getFixedLines()]).toEqual(["ab\ncd\nXY", 2]);
  });
});

describe("#393 piece 1a — through the editor's primitives and keys", () => {
  const LINES = ["L0 one", "L1 two", "L2 three", "L3 four", "L4 five"];
  const SOURCE = LINES.join("\n");
  const N = 2; // lines 0 and 1 are fixed; 2, 3 and 4 are free
  const MODES = ["normal", "insert", "visual", "command", "replace"];

  /** A started editor with SOURCE, its first `fixedCount` lines fixed, the cursor at LINE. */
  const opened = async (line: number, fixedCount = N): Promise<Editor> => {
    const ed = await createStartedEditor(SOURCE);
    js(executeTlisp(ed, `(buffer-set-fixed-lines ${fixedCount})`));
    js(executeTlisp(ed, `(cursor-move ${line} 0)`));
    return ed;
  };
  const linesOf = (ed: Editor): string[] => js(executeTlisp(ed, "(buffer-lines)")) as string[];
  const fixedOf = (ed: Editor): unknown => js(executeTlisp(ed, "(buffer-fixed-lines)"));
  const modeOf = (ed: Editor): string => ed.getEditorState().mode;
  /** Run one T-Lisp form and say whether the editor took it (true) or refused it (false). */
  const run = (ed: Editor, code: string): boolean => {
    const result = ed.getInterpreter().execute(code) as unknown as { _tag: string };
    return result._tag === "Right";
  };
  const type = async (ed: Editor, keys: readonly string[]): Promise<void> => {
    for (const key of keys) await ed.handleKey(key);
  };

  test("red first: the primitive sets the number and reads it back; an edit below keeps it", async () => {
    const ed = await createStartedEditor(SOURCE);
    expect(fixedOf(ed)).toBe(0);
    expect(js(executeTlisp(ed, "(buffer-set-fixed-lines 2)"))).toBe(2);
    expect(fixedOf(ed)).toBe(2);
    js(executeTlisp(ed, "(cursor-move 4 0)"));
    run(ed, '(buffer-insert "x")');
    expect(linesOf(ed)).toEqual([...LINES.slice(0, 4), "xL4 five"]);
    expect(fixedOf(ed)).toBe(2);
  });

  test("red first: the primitives that change text are refused on a fixed line", async () => {
    const ed = await opened(0);
    const before = linesOf(ed);
    const refused = [
      '(buffer-insert "x")',
      '(buffer-insert-at-position 0 0 "x")',
      '(buffer-insert-at-position 1 4 "x")',
      '(buffer-insert-at-position 1 5 "\\n")',
      "(buffer-delete-range 0 0 0 1)",
      "(buffer-delete-range 1 6 2 0)",
      '(buffer-replace-range 0 0 0 2 "x")',
      '(buffer-replace-range 1 0 1 6 "x")',
      "(buffer-delete-range 3 0 0 0)",
      '(buffer-replace-range 3 0 1 0 "x")',
      "(delete-line)",
      "(buffer-set-line-indent 1 4)",
    ];
    for (const code of refused) {
      expect([code, linesOf(ed)]).toEqual([code, before]);
      expect([code, run(ed, code), linesOf(ed)]).toEqual([code, false, before]);
    }
    expect(fixedOf(ed)).toBe(N);
  });

  /**
   * One editor for each operator (a fresh one costs about half a second, and there are more
   * than a hundred and seventy); its six cells reuse it, each from the same text again.
   * It is disposed, and dropped, as soon as its cells are done: an editor kept alive costs
   * memory (it has the whole core in its own interpreter), and with dozens of them retained
   * the start of the next one takes seconds, and then never returns.
   */
  const editors = new Map<string, Promise<EditorFixture>>();
  const editorFor = (name: string): Promise<EditorFixture> => {
    let fixture = editors.get(name);
    if (!fixture) {
      fixture = createEditorFixture({ initialContent: SOURCE });
      editors.set(name, fixture);
    }
    return fixture;
  };
  type Cell = { lines: string[]; fixed: unknown; mode: string };
  /** Compare two cells as JSON, and print both whole when they differ (bun's diff cuts them). */
  const check = (actual: unknown, expected: unknown): void => {
    const a = JSON.stringify(actual);
    const b = JSON.stringify(expected);
    if (a !== b) {
      console.error(`CELL DIFFERS\n  got:      ${a}\n  expected: ${b}`);
      expect(a).toBe(b);
    }
  };
  const cellsOf = (name: string): Promise<Cell[]> => {
    let cells = CELLS.get(name);
    if (!cells) {
      cells = runCells(name);
      CELLS.set(name, cells);
    }
    return cells;
  };
  const CELLS = new Map<string, Promise<Cell[]>>();
  let cellsMade = 0;
  /** With TRACE_393 set to a file: one line per step, written at once (to see where a run waits). */
  const trace = (step: string): void => {
    if (process.env.TRACE_393) appendFileSync(process.env.TRACE_393, `${step} ${new Date().toISOString().slice(11, 19)}\n`);
  };
  const runCells = async (name: string): Promise<Cell[]> => {
    trace(`START operator ${JSON.stringify(name)}`);
    const fixture = await editorFor(name);
    const ed = fixture.editor;
    trace(`EDITOR ${JSON.stringify(name)}`);
    const keys = OPERATORS_393[name]!;
    const out: Cell[] = [];
    for (const [line, fixedCount] of [[0, N], [1, N], [N, 0], [N, N], [LINES.length - 1, 0], [LINES.length - 1, N]] as const) {
      if (out.length > 0) {
        await ed.handleKey("Escape");
        // A brand-new buffer for the cell (an operator may leave none, or one line): nothing
        // fixed, no history, normal mode, the text again.
        cellsMade += 1;
        js(executeTlisp(ed, "(progn (undo-history-clear) (editor-set-mode \"normal\") (buffer-set-fixed-lines 0) "
          + `(buffer-create "cell-${cellsMade}") (switch-to-buffer "cell-${cellsMade}") (buffer-insert-at-position 0 0 ${JSON.stringify(SOURCE)}) t)`));
        check([name, "the reset", modeOf(ed), linesOf(ed)], [name, "the reset", "normal", LINES]);
      }
      js(executeTlisp(ed, `(buffer-set-fixed-lines ${fixedCount})`));
      js(executeTlisp(ed, `(cursor-move ${line} 0)`));
      trace(`CELL ${JSON.stringify(name)} ${line} ${fixedCount}: typing`);
      await type(ed, keys);
      trace(`CELL ${JSON.stringify(name)} ${line} ${fixedCount}: typed`);
      await ed.handleKey("Escape"); // leaves a mode the operator opened; throws only if the editor quits
      trace(`CELL ${JSON.stringify(name)} ${line} ${fixedCount}: escaped`);
      out.push({ lines: linesOf(ed), fixed: fixedOf(ed), mode: modeOf(ed) });
    }
    fixture.dispose();
    editors.delete(name);
    return out;
  };
  const OPERATOR_NAMES = Object.keys(OPERATORS_393);

  // The operators in groups of forty, so that a failure names a smaller group.
  const CHUNK = 40;
  /** The operators whose change, from a free line, reaches the lines above (named in the report). */
  const REACHING = new Set<string>();
  const CHUNKS: string[][] = [];
  for (let at = 0; at < OPERATOR_NAMES.length; at += CHUNK) CHUNKS.push(OPERATOR_NAMES.slice(at, at + CHUNK));
  expect(CHUNKS.length).toBeGreaterThanOrEqual(4);

  for (const [index, names] of CHUNKS.entries()) {
    test(`every operator, group ${index + 1} of ${CHUNKS.length} (${names.length} operators): on a fixed line the fixed lines stay whole; on a free line nothing changes`, async () => {
      for (const name of names) {
        const [first, second, free0, freeN, last0, lastN] = await cellsOf(name);
        // On a fixed line: the two fixed lines are whole and the number is kept; the editor is in one of its modes.
        for (const [line, got] of [[0, first!], [1, second!]] as const) {
          check([name, line, "on a fixed line", JSON.stringify(got.lines.slice(0, N)) === JSON.stringify(LINES.slice(0, N)), got.fixed, MODES.includes(got.mode), got.lines, got.mode],
                [name, line, "on a fixed line", true, N, true, got.lines, got.mode]);
        }
        // On a free line (the first, the last). When the operator leaves the fixed lines alone in
        // a buffer that has none, the count changes nothing there: the same text and the same
        // mode, and the number kept. When its change reaches into them (an operator that goes
        // up from a free line, a command over the whole buffer), the fixed buffer keeps them:
        // they are whole and the number is kept; what becomes of the free lines is the
        // operator's (a refused change changes nothing; a command over many lines may stop).
        for (const [line, without, withFixed] of [[N, free0!, freeN!], [LINES.length - 1, last0!, lastN!]] as const) {
          const reaches = JSON.stringify(without.lines.slice(0, N)) !== JSON.stringify(LINES.slice(0, N));
          if (!reaches) {
            check([name, line, "on a free line, not reaching", withFixed.lines, withFixed.mode, withFixed.fixed],
                  [name, line, "on a free line, not reaching", without.lines, without.mode, N]);
          } else {
            REACHING.add(name);
            check([name, line, "on a free line, reaching upward", JSON.stringify(withFixed.lines.slice(0, N)) === JSON.stringify(LINES.slice(0, N)), withFixed.fixed, MODES.includes(withFixed.mode)],
                  [name, line, "on a free line, reaching upward", true, N, true]);
          }
        }
      }
    }, 600_000);
  }

  test("undo of an allowed edit keeps the fixed lines and their number", async () => {
    const ed = await opened(4);
    await type(ed, ["x"]);
    expect(linesOf(ed)).toEqual([...LINES.slice(0, 4), "4 five"]);
    expect(fixedOf(ed)).toBe(N);
    await type(ed, ["u"]);
    expect([linesOf(ed), fixedOf(ed)]).toEqual([LINES, N]);
  });

  test("the count can be lowered and raised; a count past the end is refused and changes nothing", async () => {
    const ed = await opened(0);
    const refused = executeTlisp(ed, "(condition-case nil (progn (buffer-set-fixed-lines 9) 'set) (error () 'refused))");
    expect(js(refused)).toBe("refused");
    expect(fixedOf(ed)).toBe(N);
    js(executeTlisp(ed, "(buffer-set-fixed-lines 0)"));
    expect(fixedOf(ed)).toBe(0);
    run(ed, '(buffer-insert-at-position 0 0 "x")');
    expect(linesOf(ed)[0]).toBe("xL0 one");
    js(executeTlisp(ed, "(buffer-set-fixed-lines 3)"));
    expect(fixedOf(ed)).toBe(3);
  });
});

describe("#393 piece 1a — the number goes with the text wherever a buffer is made again from its text", () => {
  const NAME = "*tlisp-repl*";
  const TEXT = "TLISP> (+ 1 2)\n=> 3\nTLISP> ";
  const COUNT = 2; // the two lines above the prompt

  /** A workspace whose REPL buffer has COUNT fixed lines. */
  const workspace = (): WorkspaceState => {
    const fixed = TextBufferImpl.create(TEXT).withFixedLines(COUNT);
    if (Either.isLeft(fixed)) throw new Error(fixed.left);
    return {
      metadata: { id: crypto.randomUUID(), name: "repl-fixed", createdAt: new Date().toISOString(), lastAccessed: new Date().toISOString(), formatVersion: 1 },
      buffers: new Map([["*scratch*", TextBufferImpl.create("")], [NAME, fixed.right]]),
      bufferMetadata: new Map([
        ["*scratch*", { name: "*scratch*", modified: false, cursorLine: 0, cursorColumn: 0 }],
        [NAME, { name: NAME, modified: false, majorMode: "tlisp-repl", cursorLine: 2, cursorColumn: 0 }],
      ]),
      bufferModeStates: new Map([["*scratch*", {}], [NAME, { majorMode: "tlisp-repl" }]]),
      windows: [],
      tabs: [],
      cursorState: { line: 0, column: 0 },
      viewportState: { top: 0 },
      currentBufferName: NAME,
    };
  };
  const countIn = (buffers: Map<string, TextBuffer>, name: string): unknown[] => {
    const buffer = buffers.get(name);
    return buffer ? [buffer.getFixedLines(), content(buffer)] : ["no buffer"];
  };

  test("red first: saved as data and read back (the daemon's serializer)", () => {
    const data = workspaceToData(workspace());
    expect(data.buffers.find((b) => b.name === NAME)?.fixedLines).toBe(COUNT);
    expect(data.buffers.find((b) => b.name === "*scratch*")?.fixedLines).toBe(0);
    expect(countIn(dataToWorkspace(data).buffers, NAME)).toEqual([COUNT, TEXT]);
    expect(countIn(dataToWorkspace(data).buffers, "*scratch*")).toEqual([0, ""]);
    // Data saved before this change has no such field: no fixed lines.
    const old = { ...data, buffers: data.buffers.map(({ fixedLines: _drop, ...rest }) => rest) };
    expect(countIn(dataToWorkspace(old as WorkspaceData).buffers, NAME)).toEqual([0, TEXT]);
    // …and the older list form.
    expect(deserializeBufferList([{ name: NAME, content: TEXT }, { name: "b", content: "x", fixedLines: 1 }, { name: "c", content: "y", fixedLines: "1" }]).get("b")?.getFixedLines()).toBe(1);
    expect(deserializeBufferList([{ name: NAME, content: TEXT }]).get(NAME)?.getFixedLines()).toBe(0);
  });

  test("red first: saved to disk by the workspace manager and loaded again", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fixed-lines-ws-"));
    try {
      const manager = new WorkspaceManager(dir);
      const started = await manager.init().run();
      expect(started._tag).toBe("Right");
      const ws = workspace();
      const saved = await manager.save(ws).run();
      expect(saved._tag).toBe("Right");
      const loaded = await manager.load("repl-fixed").run();
      expect(loaded._tag).toBe("Right");
      expect(countIn((loaded as { right: WorkspaceState }).right.buffers, NAME)).toEqual([COUNT, TEXT]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("red first: a workspace brought into the editor, and one taken out of it", async () => {
    const ed = await createStartedEditor("");
    ed.applyWorkspace(workspace());
    expect(js(executeTlisp(ed, `(buffer-fixed-lines "${NAME}")`))).toBe(COUNT);
    // …and the rule holds there: the text above is refused, the prompt line can change.
    runOn(ed, `(buffer-switch "${NAME}")`);
    js(executeTlisp(ed, "(cursor-move 2 7)"));
    expect(runOn(ed, '(buffer-insert "x")')).toBe(true);
    expect(runOn(ed, '(buffer-insert-at-position 0 0 "x")')).toBe(false);
    const out = ed.exportWorkspace();
    expect(countIn(out.buffers, NAME)).toEqual([COUNT, "TLISP> (+ 1 2)\n=> 3\nTLISP> x"]);
  });

  test("red first: a workspace cloned in the daemon", () => {
    const server = new TmaxServer(testSocketPath("fixed-lines-clone"), true) as unknown as { cloneWorkspace: (ws: WorkspaceState) => WorkspaceState };
    const clone = server.cloneWorkspace(workspace());
    expect(countIn(clone.buffers, NAME)).toEqual([COUNT, TEXT]);
  });
});

/**
 * The live half, by rule A of the lead (2026-11-30): codex cannot open a socket, so the tab
 * runs this door itself behind its guard and gives codex the log and the script. It is the
 * path of `tmax -e` and of a key pressed in the real editor: through the daemon's socket.
 */
describe("#393 piece 1a — through the daemon's socket (keys pressed as the TUI client presses them)", () => {
  const NAME = "repl-demo";
  const TEXT = "TLISP> (+ 1 2)\n=> 3\nTLISP> ";
  type Rpc = (method: string, params: Record<string, unknown>) => Promise<unknown>;

  test("keys pressed through the daemon change nothing above the fixed lines, and change the prompt line", async () => {
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    const server = new TmaxServer(testSocketPath("fixed-lines-daemon"), true);
    await server.start();
    try {
      const remote = new RemoteEditor((server as unknown as { socketPath: string }).socketPath);
      await remote.start();
      const rpc = (remote as unknown as { sendRequest: Rpc }).sendRequest.bind(remote);
      /** The text a T-Lisp form answers, through the `eval` request (the way of `tmax -e`). */
      const lisp = async (code: string): Promise<string> => String(await rpc("eval", { code }));
      const press = async (keys: readonly string[]): Promise<void> => {
        for (const key of keys) await rpc("keypress", { key });
      };

      await lisp(`(progn (buffer-create "${NAME}") (switch-to-buffer "${NAME}") (buffer-insert-at-position 0 0 ${JSON.stringify(TEXT)}) (buffer-set-fixed-lines 2) t)`);
      expect(await lisp(`(number-to-string (buffer-fixed-lines "${NAME}"))`)).toBe("2");

      // The cursor on the first line; what a user may try there.
      for (const keys of [["x"], ["d", "d"], ["i", "z", "Escape"], ["a", "z", "Escape"], ["r", "z"], ["~"], ["J"], ["0", "D"], ["y", "y", "p"]]) {
        await lisp("(cursor-move 0 0)");
        await press(keys);
        expect([keys.join(""), await lisp("(buffer-text)")]).toEqual([keys.join(""), TEXT]);
      }
      expect(await lisp(`(number-to-string (buffer-fixed-lines "${NAME}"))`)).toBe("2");

      // The cursor on the prompt line: it can change.
      await lisp("(cursor-move 2 7)");
      await press(["a", "z", "Escape"]);
      expect(await lisp("(buffer-text)")).toBe("TLISP> (+ 1 2)\n=> 3\nTLISP> z");
      expect(await lisp(`(number-to-string (buffer-fixed-lines "${NAME}"))`)).toBe("2");
      // A form evaluated by `tmax -e` meets the same rule.
      expect(await lisp(`(condition-case nil (progn (buffer-insert-at-position 0 0 "!") 'took) (error () 'refused))`)).toBe("refused");
      expect(await lisp("(buffer-text)")).toBe("TLISP> (+ 1 2)\n=> 3\nTLISP> z");
    } finally {
      await (server as unknown as { shutdown?: () => Promise<void> }).shutdown?.();
    }
  }, 60_000);
});
