import { describe, test, expect } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import { Either } from "../../src/utils/task-either.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, createStartedEditor, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { SCENARIOS_393, OPERATOR_NAMES_393, type OperatorScenario393 } from "../fixtures/operators-393.ts";
import { workspaceToData, dataToWorkspace, deserializeBufferList } from "../../src/server/serialize.ts";
import { WorkspaceManager } from "../../src/core/workspace.ts";
import type { WorkspaceState, WorkspaceData } from "../../src/core/types.ts";
import { WorkspaceRuntime } from "../../src/editor/runtime/workspace-runtime.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";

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
 * that would alter either is refused, whichever way round it is asked; a change that alters
 * nothing is allowed. The break after the LAST fixed line may go when the free lines taken
 * with it end where a line ends. The buffer is not changed by a refused one, the error says
 * what was asked, and a buffer that an allowed edit makes keeps the number.
 *
 * Four doors:
 * 1. THE BUFFER OBJECT. The spec is stated a second time here, not the rule's predicate: a
 *    change is made as if nothing were fixed, and the first N lines of what it gives must
 *    be the first N lines of the buffer. Eight shapes of buffer — an empty one, one line,
 *    empty lines first, every line empty… — every position, every text, every range, every
 *    count; then a fuzz with a fixed seed.
 * 2. THE EDITOR'S KEYS. Every key of the editor that changes text and exists (the scenarios
 *    of test/fixtures/operators-393.ts), on a fixed line and on a free line. A cell proves
 *    nothing when the key does nothing there: so every cell has a CONTROL, the same keys in
 *    a buffer with nothing fixed, which must act — or the cell is declared inert in the
 *    scenario, with its reason. Pairs are two editors that have lived the same life.
 * 3. THE NUMBER WHERE A BUFFER IS MADE AGAIN. Saved, loaded, brought in, cloned, written
 *    again from the log's render.
 * 4. THE DAEMON'S SOCKET. Keys pressed as the TUI client presses them (the live half).
 */

type Plain = { ok: boolean; value?: unknown; error?: string };

/** What a result of the buffer is, as a plain value. */
const plain = (result: Either<string, unknown>): Plain =>
  Either.isLeft(result) ? { ok: false, error: result.left } : { ok: true, value: result.right };
/** The text of a buffer (a result that is a refusal throws: in a test that is a mistake). */
const content = (buffer: TextBuffer): string => {
  const inner = buffer.getContent();
  if (Either.isLeft(inner)) throw new Error(inner.left);
  return inner.right;
};
/** A T-Lisp value as a plain JavaScript value. */
const js = (value: TLispValue): unknown => {
  const v = value as unknown as { type: string; value: unknown };
  if (v.type === "nil") return null;
  if (v.type === "list") return (v.value as TLispValue[]).map(js);
  if (v.type === "hashmap") return Object.fromEntries([...(v.value as Map<TLispValue, TLispValue>)].map(([k, x]) => [js(k), js(x)]));
  return v.value;
};
/** Run one T-Lisp form on an editor and say whether the editor took it (true) or refused it (false). */
const runOn = (ed: Editor, code: string): boolean => (ed.getInterpreter().execute(code) as unknown as { _tag: string })._tag === "Right";
/** What a T-Lisp form answers when it is asked with care: the value, or the message of its error. */
const answered = (ed: Editor, code: string): unknown =>
  js(executeTlisp(ed, `(condition-case nil (list 'answer ${code}) (error (e) (list 'refused e)))`));

/** Compare two values as JSON, and print both whole when they differ (bun's diff cuts them). */
const check = (actual: unknown, expected: unknown, context?: unknown): void => {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) {
    console.error(`CELL DIFFERS\n  got:      ${a}\n  expected: ${b}${context === undefined ? "" : `\n  where:    ${JSON.stringify(context)}`}`);
    expect(a).toBe(b);
  }
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

describe("#393 piece 1a — 1. the buffer object", () => {
  /** A buffer of SOURCE with COUNT fixed lines (the count must be valid: a test mistake otherwise). */
  const made = (source: string, count = 0): TextBuffer => {
    const r = plain(TextBufferImpl.create(source).withFixedLines(count));
    if (!r.ok) throw new Error(`the test asked for ${count} fixed lines on ${JSON.stringify(source)}: ${r.error}`);
    return r.value as TextBuffer;
  };
  const SOURCE = "ab\ncd\nef\n";

  type Pos = { line: number; column: number };
  type Range = { start: Pos; end: Pos };
  type Trial =
    | { kind: "insert"; at: Pos; text: string }
    | { kind: "delete"; range: Range }
    | { kind: "replace"; range: Range; text: string };
  /** Ask a buffer for one change. */
  const ask = (buffer: TextBuffer, trial: Trial): Plain =>
    trial.kind === "insert" ? plain(buffer.insert(trial.at, trial.text))
      : trial.kind === "delete" ? plain(buffer.delete(trial.range))
        : plain(buffer.replace(trial.range, trial.text));

  /**
   * THE SPEC, on plain strings: the first COUNT lines of the result are the first COUNT
   * lines of the buffer — their text and the breaks between them. Nothing here reads the
   * rule's predicate: the change is made as if nothing were fixed, and its result is looked at.
   */
  const keepsHead = (before: string, result: string, count: number): boolean =>
    same(result.split("\n").slice(0, count), before.split("\n").slice(0, count));

  const BY_THE_RULE = "refused by the fixed lines";
  /** Where each line of a text starts in it. */
  const startsOf = (lines: readonly string[]): number[] => {
    const starts: number[] = [];
    let at = 0;
    for (const line of lines) {
      starts.push(at);
      at += line.length + 1;
    }
    return starts;
  };
  /** A place as an offset in the text: a column past the end of its line is the end of the line. */
  const offsetOf = (source: string, at: Pos): number => {
    const lines = source.split("\n");
    if (at.line < 0 || at.line >= lines.length) return Number.NaN;
    return startsOf(lines)[at.line]! + Math.min(at.column, lines[at.line]!.length);
  };
  /** The end of the text of the first COUNT lines: the breaks BETWEEN them counted, the break after the last not. */
  const endOfFixed = (source: string, count: number): number => source.split("\n").slice(0, count).join("\n").length;

  /**
   * THE SPEC for one insertion, in three of its own sentences:
   *  (a) "text that goes in before the end of the text of the fixed lines" is refused — also
   *      where it would not be seen, as an empty line among empty fixed lines;
   *  (c) a change that would not keep the first COUNT lines (the last fixed line grows, or is
   *      split) is refused.
   * A change that alters nothing is allowed. When the buffer itself refuses (a place that is
   * not in it), the refusal is the buffer's.
   */
  const mustInsert = (source: string, at: Pos, text: string, count: number): Plain => {
    const unfixed = ask(TextBufferImpl.create(source), { kind: "insert", at, text });
    if (!unfixed.ok || count === 0) return unfixed;
    if (offsetOf(source, at) < endOfFixed(source, count) && text !== "") return { ok: false, error: BY_THE_RULE };
    return keepsHead(source, content(unfixed.value as TextBuffer), count) ? unfixed : { ok: false, error: BY_THE_RULE };
  };
  /**
   * THE SPEC for one deletion:
   *  (b) "a delete that takes a character of the fixed lines' text, or the break between two
   *      fixed lines" is refused — also where it would not be seen. A range that takes nothing
   *      is allowed: its two ends are the same place, or it is given the other way round (the
   *      buffer makes nothing of that, fixed lines or not).
   *  (c) as above: what remains must keep the first COUNT lines.
   */
  const mustDelete = (source: string, range: Range, count: number): Plain => {
    const unfixed = ask(TextBufferImpl.create(source), { kind: "delete", range });
    if (!unfixed.ok || count === 0) return unfixed;
    const from = offsetOf(source, range.start);
    const to = offsetOf(source, range.end);
    if (from < endOfFixed(source, count) && to > from) return { ok: false, error: BY_THE_RULE };
    return keepsHead(source, content(unfixed.value as TextBuffer), count) ? unfixed : { ok: false, error: BY_THE_RULE };
  };
  /**
   * THE SPEC for one replacement — a deletion, then an insertion where the deletion began —
   * each by its own sentences. (The content compared is what the whole replacement gives in a
   * buffer without fixed lines: an allowed change gives what it gives there.)
   */
  const mustReplace = (source: string, range: Range, text: string, count: number): Plain => {
    const unfixed = ask(TextBufferImpl.create(source), { kind: "replace", range, text });
    if (!unfixed.ok || count === 0) return unfixed;
    const deleted = mustDelete(source, range, count);
    if (!deleted.ok) return deleted;
    // (a) for the insertion, where it is made: in what the deletion left.
    const left = content(deleted.value as TextBuffer);
    if (offsetOf(left, range.start) < endOfFixed(left, count) && text !== "") return { ok: false, error: BY_THE_RULE };
    // (c) on what the whole replacement gives.
    return keepsHead(source, content(unfixed.value as TextBuffer), count) ? unfixed : { ok: false, error: BY_THE_RULE };
  };
  /** What a buffer with COUNT fixed lines must answer to TRIAL, by the spec. */
  const mustAnswer = (source: string, trial: Trial, count: number): Plain =>
    trial.kind === "insert" ? mustInsert(source, trial.at, trial.text, count)
      : trial.kind === "delete" ? mustDelete(source, trial.range, count)
        : mustReplace(source, trial.range, trial.text, count);

  /** Is MINE what a buffer with COUNT fixed lines must answer, and is its number kept? */
  const expectAnswer = (tag: unknown[], mine: Plain, expected: Plain, count: number): void => {
    if (expected.error === BY_THE_RULE) {
      // Refused by the rule: nothing comes back, and the error says that the lines are fixed.
      check(
        tag.concat(mine.ok, mine.ok ? `accepted, giving ${JSON.stringify(content(mine.value as TextBuffer))}` : mine.error?.includes("fixed")),
        tag.concat(false, true),
        tag,
      );
      return;
    }
    if (!expected.ok) {
      // The buffer's own refusal: a refusal here too.
      check(tag.concat(mine.ok), tag.concat(false), tag);
      return;
    }
    check(
      tag.concat(mine.ok, mine.ok ? content(mine.value as TextBuffer) : mine.error, mine.ok ? (mine.value as TextBuffer).getFixedLines() : null),
      tag.concat(true, content(expected.value as TextBuffer), count),
      tag,
    );
  };

  test("red first: every buffer that exists today has no fixed lines, and behaves as before", () => {
    expect(TextBufferImpl.create("").getFixedLines()).toBe(0);
    expect(TextBufferImpl.create(SOURCE).getFixedLines()).toBe(0);
    const buffer = TextBufferImpl.create(SOURCE);
    const insert = plain(buffer.insert({ line: 0, column: 0 }, "X"));
    check(insert.ok ? content(insert.value as TextBuffer) : insert.error, "Xab\ncd\nef\n");
    const remove = plain(buffer.delete({ start: { line: 0, column: 0 }, end: { line: 1, column: 1 } }));
    check(remove.ok ? content(remove.value as TextBuffer) : remove.error, "d\nef\n");
    const replace = plain(buffer.replace({ start: { line: 2, column: 0 }, end: { line: 3, column: 0 } }, "Z"));
    check(replace.ok ? content(replace.value as TextBuffer) : replace.error, "ab\ncd\nZ");
  });

  test("red first: the number is set, read, and kept by an edit that is allowed; a refused one leaves the buffer whole", () => {
    const two = made(SOURCE, 2);
    expect(two.getFixedLines()).toBe(2);
    const edited = plain(two.insert({ line: 2, column: 1 }, "XY\nZW"));
    check(edited.ok ? [content(edited.value as TextBuffer), (edited.value as TextBuffer).getFixedLines()] : edited.error, ["ab\ncd\neXY\nZWf\n", 2]);
    check(plain(two.insert({ line: 1, column: 2 }, "!")).ok, false);
    check([content(two), two.getFixedLines()], [SOURCE, 2]);
  });

  test("red first: an EMPTY fixed line is fixed (the first grading round let every insert through)", () => {
    // An offset of 0 is the end of the text of the fixed lines both when no line is fixed and
    // when the first fixed line is empty: whether a buffer has fixed lines is the count's to say.
    const one = made("", 1);
    check(one.getFixedLines(), 1);
    check(plain(one.insert({ line: 0, column: 0 }, "X")).ok, false);
    check(plain(one.replace({ start: { line: 0, column: 0 }, end: { line: 0, column: 0 } }, "X")).ok, false);
    check([content(one), one.getFixedLines()], ["", 1]);
    // …and a line may be opened below it.
    const below = plain(one.insert({ line: 0, column: 0 }, "\nX"));
    check(below.ok ? [content(below.value as TextBuffer), (below.value as TextBuffer).getFixedLines()] : below.error, ["\nX", 1]);

    const firstEmpty = made("\nabc", 1);
    // The range from the empty fixed line into the free line, forward: refused.
    const forward = { start: { line: 0, column: 0 }, end: { line: 1, column: 0 } };
    check([plain(firstEmpty.delete(forward)).ok, plain(firstEmpty.replace(forward, "X")).ok], [false, false]);
    // The same range given the other way round takes nothing: a delete of it changes nothing, and a
    // replacement of it is an insertion where it began — in the free line: allowed.
    const backward = { start: { line: 1, column: 0 }, end: { line: 0, column: 0 } };
    const nothing = plain(firstEmpty.delete(backward));
    const inserted = plain(firstEmpty.replace(backward, "X"));
    check([nothing.ok ? content(nothing.value as TextBuffer) : nothing.error, inserted.ok ? content(inserted.value as TextBuffer) : inserted.error], ["\nabc", "\nXabc"]);
    check(plain(firstEmpty.insert({ line: 0, column: 0 }, "X")).ok, false);
    check([content(firstEmpty), firstEmpty.getFixedLines()], ["\nabc", 1]);
    // The free line after it may go with the break that follows the empty fixed line…
    const gone = plain(made("\nabc\nz", 1).delete({ start: { line: 0, column: 0 }, end: { line: 1, column: 3 } }));
    check(gone.ok ? [content(gone.value as TextBuffer), (gone.value as TextBuffer).getFixedLines()] : gone.error, ["\nz", 1]);
    // …not the first character of it.
    check(plain(made("\nabc\nz", 1).delete({ start: { line: 0, column: 0 }, end: { line: 1, column: 1 } })).ok, false);
  });

  test("red first: a change that is nothing is allowed anywhere, and so is one that begins right after the fixed lines", () => {
    const one = made("ab\ncd", 1);
    const nothing = plain(one.delete({ start: { line: 0, column: 1 }, end: { line: 0, column: 1 } }));
    check(nothing.ok ? [content(nothing.value as TextBuffer), (nothing.value as TextBuffer).getFixedLines()] : nothing.error, ["ab\ncd", 1]);
    const emptyText = plain(one.insert({ line: 0, column: 1 }, ""));
    check(emptyText.ok ? content(emptyText.value as TextBuffer) : emptyText.error, "ab\ncd");
    // A lone half of a surrogate enters as a replacement character (#381): it is text, and the
    // fixed text refuses it like any other.
    const halfOnPlain = plain(TextBufferImpl.create("ab").insert({ line: 0, column: 0 }, "\uD800"));
    check(halfOnPlain.ok ? content(halfOnPlain.value as TextBuffer) : halfOnPlain.error, "\uFFFDab");
    check(plain(made("ab", 1).insert({ line: 0, column: 0 }, "\uD800")).ok, false);
    // A zero-width replace is an insert: the fixed text refuses it; the end of the last fixed line takes a line break.
    check(plain(one.replace({ start: { line: 0, column: 2 }, end: { line: 0, column: 2 } }, "\nX")).ok, true);
    check(plain(one.replace({ start: { line: 0, column: 1 }, end: { line: 0, column: 1 } }, "\nX")).ok, false);
  });

  test("a number that is not a count of this buffer's lines is refused", () => {
    const buffer = TextBufferImpl.create(SOURCE);
    for (const wrong of [-1, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      check([wrong, plain(buffer.withFixedLines(wrong)).ok], [wrong, false]);
    }
    check(buffer.getFixedLines(), 0);
    // Every line fixed (the buffer has four lines, the last one empty): nothing in them changes; a line may still be opened below.
    const all = made(SOURCE, 4);
    const none = TextBufferImpl.create(SOURCE);
    check([all.getFixedLines(), plain(all.insert({ line: 3, column: 0 }, "x")).ok, plain(all.insert({ line: 2, column: 2 }, "\nX")).ok], [4, false, false]);
    // A range that is nothing is allowed wherever the buffer itself allows it, and refused wherever the buffer itself refuses it.
    for (const at of [{ line: 0, column: 0 }, { line: 1, column: 1 }, { line: 3, column: 0 }]) {
      check([JSON.stringify(at), plain(all.delete({ start: at, end: at })).ok], [JSON.stringify(at), plain(none.delete({ start: at, end: at })).ok]);
    }
    const below = plain(all.insert({ line: 3, column: 0 }, "\nX"));
    check(below.ok ? [content(below.value as TextBuffer), (below.value as TextBuffer).getFixedLines()] : below.error, ["ab\ncd\nef\n\nX", 4]);
  });

  test("a refused change says what was asked and why it is refused", () => {
    const refused = plain(made(SOURCE, 2).insert({ line: 1, column: 0 }, "x"));
    const message = refused.error ?? "";
    check([refused.ok, message.includes("An insert at 1:0"), message.includes("first 2 lines"), message.includes("lines 0 to 1")], [false, true, true, true]);
    const refusedDelete = plain(made(SOURCE, 2).delete({ start: { line: 1, column: 0 }, end: { line: 2, column: 1 } }));
    check([refusedDelete.ok, (refusedDelete.error ?? "").includes("A delete from 1:0 to 2:1")], [false, true]);
  });

  /** The shapes of buffer the matrix runs on: the empty one, one line, empty lines first, all empty, and the plain one. */
  const SOURCES: readonly string[] = ["", "a", "\n", "\nabc", "a\n", "\n\n", "ab\ncd\nef\n", "\n\n\n"];
  /** What is inserted: nothing, a letter, line breaks, a line below, and a lone half of a surrogate. */
  const TEXTS: readonly string[] = ["", "x", "\n", "x\ny", "\nx", "\n\n", "\uD800", "\uD800\nx"];

  /** Every position of a source: each line, each column from 0 to one past its end. */
  const positionsOf = (lines: readonly string[]): Pos[] =>
    lines.flatMap((line, l) => Array.from({ length: line.length + 2 }, (_unused, column) => ({ line: l, column })));

  test("every position, every text, every range, every count — on eight shapes of buffer, by the spec", () => {
    let cells = 0;
    let counted = 0;
    for (const source of SOURCES) {
      const lines = source.split("\n");
      const positions = positionsOf(lines);
      const ranges = positions.flatMap((start) => positions.map((end) => ({ start, end })));
      // The size of the domain, computed before it is run: for each count, every text at every
      // position, every range, and every text in every range.
      counted += (lines.length + 1) * (TEXTS.length * positions.length + ranges.length + TEXTS.length * ranges.length);
      for (let count = 0; count <= lines.length; count += 1) {
        const buffer = made(source, count);
        const tag: unknown[] = [JSON.stringify(source), count];
        for (const at of positions) {
          for (const text of TEXTS) {
            cells += 1;
            expectAnswer(tag.concat("insert", at.line, at.column, JSON.stringify(text)), plain(buffer.insert(at, text)), mustInsert(source, at, text, count), count);
          }
        }
        for (const range of ranges) {
          cells += 1;
          expectAnswer(tag.concat("delete", range.start.line, range.start.column, range.end.line, range.end.column), plain(buffer.delete(range)), mustDelete(source, range, count), count);
          for (const text of TEXTS) {
            cells += 1;
            expectAnswer(tag.concat("replace", range.start.line, range.start.column, range.end.line, range.end.column, JSON.stringify(text)), plain(buffer.replace(range, text)), mustReplace(source, range, text, count), count);
          }
        }
        // Whatever was asked of it, the buffer is whole, number included.
        check([JSON.stringify(source), count, content(buffer), buffer.getFixedLines()], [JSON.stringify(source), count, source, count]);
      }
    }
    // Every cell of the domain was run: (lines + 1) × (8 P + P² + 8 P²) for each of the eight sources.
    check([cells, counted], [cells, cells]);
    console.error(`LEDGER of the buffer object: ${cells} cells in the matrix (eight shapes of buffer).`);
    expect(cells).toBeGreaterThan(16_000);
  });

  test("a fuzz with a fixed seed: six thousand random changes on random buffers, by the same spec", () => {
    // A small deterministic generator (mulberry32): the same seed gives the same six thousand.
    let seed = 393;
    const next = (): number => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pick = <T>(from: readonly T[]): T => from[Math.floor(next() * from.length)]!;
    const ALPHABET = ["a", "b", "", "", "x", "ab"];
    const randomText = (): string => Array.from({ length: Math.floor(next() * 4) }, () => pick(ALPHABET)).join("");
    let refused = 0;
    let accepted = 0;
    for (let trial = 0; trial < 6_000; trial += 1) {
      const lines = Array.from({ length: 1 + Math.floor(next() * 4) }, randomText);
      const source = lines.join("\n");
      const count = Math.floor(next() * (lines.length + 1));
      const buffer = made(source, count);
      const at = (): Pos => ({ line: Math.floor(next() * lines.length), column: Math.floor(next() * 5) });
      const kind = Math.floor(next() * 3);
      const change: Trial = kind === 0 ? { kind: "insert", at: at(), text: randomText() }
        : kind === 1 ? { kind: "delete", range: { start: at(), end: at() } }
          : { kind: "replace", range: { start: at(), end: at() }, text: randomText() };
      const expected = mustAnswer(source, change, count);
      const mine = ask(buffer, change);
      const tag = [trial, JSON.stringify(source), count, change.kind];
      expectAnswer(tag, mine, expected, count);
      if (mine.ok) accepted += 1; else refused += 1;
      check(tag.concat(content(buffer), buffer.getFixedLines()), tag.concat(source, count));
    }
    // Both answers were met, so the fuzz asked both questions.
    check([accepted > 1_000, refused > 1_000], [true, true]);
  });

  test("the break after the LAST fixed line: it goes with the free lines taken with it when they end where a line ends, and not otherwise", () => {
    const two = made(SOURCE, 2);
    // A linewise delete of the free lines to the end of the buffer takes that break.
    const whole = plain(two.delete({ start: { line: 1, column: 2 }, end: { line: 2, column: 2 } }));
    check(whole.ok ? [content(whole.value as TextBuffer), (whole.value as TextBuffer).getFixedLines()] : whole.error, ["ab\ncd\n", 2]);
    // The same range, given the other way round.
    check(plain(two.delete({ start: { line: 2, column: 2 }, end: { line: 1, column: 2 } })).ok, true);
    // Not alone (a join), and not with part of the next line.
    for (const end of [{ line: 2, column: 0 }, { line: 2, column: 1 }]) {
      check(plain(two.delete({ start: { line: 1, column: 2 }, end })).ok, false);
    }
    check(content(two), SOURCE);
    // Text may be added at the end of the last fixed line when it begins with a line break; not otherwise.
    check(plain(two.insert({ line: 1, column: 2 }, "\nX")).ok, true);
    check(plain(two.insert({ line: 1, column: 9 }, "\nX")).ok, true); // a column past the end is the end
    check(plain(two.insert({ line: 1, column: 2 }, "X\n")).ok, false);
    check(plain(two.insert({ line: 1, column: 2 }, "X")).ok, false);
    // With ONE line fixed, the free line after it may go with both breaks only when nothing
    // follows it: with a line after it, the fixed line would be joined to that line.
    check(plain(made("ab\ncd\nef\n", 1).delete({ start: { line: 0, column: 2 }, end: { line: 2, column: 0 } })).ok, false);
    check(content(made("ab\ncd\nef\n", 1)), "ab\ncd\nef\n");
    // Two free lines after two fixed ones: both may go, and the first alone when a line break is left before the second.
    const joined = plain(made("ab\ncd\nef\ngh\n", 2).delete({ start: { line: 1, column: 2 }, end: { line: 2, column: 2 } }));
    check(joined.ok ? content(joined.value as TextBuffer) : joined.error, "ab\ncd\ngh\n");
  });

  test("red first: a buffer made again WITH a count keeps at most the lines of THAT text; a number that is no count is none", () => {
    // (The editor writes its log buffers again from a render that may be shorter than the text before.)
    check([content(TextBufferImpl.create("only", 2)), TextBufferImpl.create("only", 2).getFixedLines()], ["only", 1]);
    check([content(TextBufferImpl.create("", 2)), TextBufferImpl.create("", 2).getFixedLines()], ["", 1]);
    check(TextBufferImpl.create("x\ny\nz", 9).getFixedLines(), 3);
    check(TextBufferImpl.create("x\ny\nz", 3).getFixedLines(), 3);
    for (const none of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) check(TextBufferImpl.create("x\ny\nz", none).getFixedLines(), 0);
    check(TextBufferImpl.create("x\ny\nz").getFixedLines(), 0);
  });
});

describe("#393 piece 1a — 2. the editor's primitives and keys", () => {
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
  /** The lines of a buffer BY NAME, read without changing the buffer shown. */
  const linesOf = (ed: Editor, name?: string): string[] => {
    if (name === undefined) return js(executeTlisp(ed, "(buffer-lines)")) as string[];
    const shown = js(executeTlisp(ed, "(buffer-current)")) as string;
    const lines = js(executeTlisp(ed, `(progn (buffer-switch "${name}") (let ((lines (buffer-lines))) (buffer-switch "${shown === name ? "" : shown}") lines))`));
    if (shown === name) js(executeTlisp(ed, `(buffer-switch "${name}")`));
    return lines as string[];
  };
  const fixedOf = (ed: Editor, name?: string): unknown => js(executeTlisp(ed, name ? `(buffer-fixed-lines "${name}")` : "(buffer-fixed-lines)"));
  const modeOf = (ed: Editor): string => ed.getEditorState().mode;
  const type = async (ed: Editor, keys: readonly string[]): Promise<void> => {
    for (const key of keys) await ed.handleKey(key);
  };

  test("red first: the two primitives — the current buffer, a buffer by name, what is refused", async () => {
    const ed = await createStartedEditor(SOURCE);
    check(fixedOf(ed), 0);
    check([answered(ed, "(buffer-set-fixed-lines 2)"), fixedOf(ed), modeOf(ed)], [["answer", 2], 2, "normal"]);
    // An edit below keeps the number.
    js(executeTlisp(ed, "(cursor-move 4 0)"));
    runOn(ed, '(buffer-insert "x")');
    check([linesOf(ed), fixedOf(ed)], [[...LINES.slice(0, 4), "xL4 five"], 2]);
    // The same buffer by name is the same buffer.
    const name = js(executeTlisp(ed, "(buffer-current)")) as string;
    check([answered(ed, `(buffer-set-fixed-lines 2 "${name}")`), fixedOf(ed, name), fixedOf(ed)], [["answer", 2], 2, 2]);
    // Another buffer by name, and the current one left alone.
    js(executeTlisp(ed, '(buffer-create "other")'));
    check([answered(ed, '(buffer-set-fixed-lines 1 "other")'), fixedOf(ed, "other"), fixedOf(ed), linesOf(ed, "other")], [["answer", 1], 1, 2, [""]]);
    // No buffer of that name: refused, and nothing changes.
    check([answered(ed, '(buffer-set-fixed-lines 1 "no-such-buffer")'), fixedOf(ed), fixedOf(ed, "other")], [["refused", "No buffer named no-such-buffer"], 2, 1]);
    check(answered(ed, '(buffer-fixed-lines "no-such-buffer")'), ["refused", "No buffer named no-such-buffer"]);
    // A count that is no count of the lines: refused, and the number it had stays.
    for (const wrong of ["-1", "1.5", "25", '"2"', "t", "nil"]) {
      check([wrong, Array.isArray(answered(ed, `(buffer-set-fixed-lines ${wrong})`)) && (answered(ed, `(buffer-set-fixed-lines ${wrong})`) as unknown[])[0], fixedOf(ed)], [wrong, "refused", 2]);
    }
    // Lowered, and raised again.
    js(executeTlisp(ed, "(buffer-set-fixed-lines 0)"));
    check(fixedOf(ed), 0);
    runOn(ed, '(buffer-insert-at-position 0 0 "x")');
    check(linesOf(ed)[0], "xL0 one");
    js(executeTlisp(ed, "(buffer-set-fixed-lines 4)"));
    check(fixedOf(ed), 4);
  });

  test("red first: on an EMPTY buffer one line can be fixed (there is one: the empty one), not two", async () => {
    const ed = await createStartedEditor("");
    check(linesOf(ed), [""]);
    check([answered(ed, "(buffer-set-fixed-lines 1)"), fixedOf(ed)], [["answer", 1], 1]);
    js(executeTlisp(ed, "(cursor-move 0 0)"));
    check([runOn(ed, '(buffer-insert "x")'), linesOf(ed)], [false, [""]]);
    js(executeTlisp(ed, '(editor-set-mode "insert")'));
    await type(ed, ["z", "Escape"]);
    check([linesOf(ed), modeOf(ed), fixedOf(ed)], [[""], "normal", 1]);
    check(answered(ed, "(buffer-set-fixed-lines 2)"), ["refused", "The number of fixed lines is 2: this buffer has 1 lines"]);
    check(fixedOf(ed), 1);
    check(modeOf(ed), "normal");
    // A line may be opened below the fixed one, and typed in.
    await type(ed, ["o", "z", "Escape"]);
    check([linesOf(ed), modeOf(ed), fixedOf(ed)], [["", "z"], "normal", 1]);
  });

  test("red first: the primitives that change text are refused on a fixed line, and answered below it", async () => {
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
      check([code, runOn(ed, code), linesOf(ed), fixedOf(ed)], [code, false, before, N]);
    }
    // The same primitives below the fixed lines are answered.
    const below = [
      ['(buffer-insert-at-position 2 0 "x")', [...LINES.slice(0, 2), "xL2 three", ...LINES.slice(3)]],
      ['(buffer-replace-range 4 0 4 7 "x")', [...LINES.slice(0, 4), "x"]],
      ["(buffer-delete-range 2 0 3 0)", [LINES[0], LINES[1], LINES[3], LINES[4]]],
    ] as const;
    for (const [code, lines] of below) {
      const fresh = await opened(0);
      check([code, runOn(fresh, code), linesOf(fresh), fixedOf(fresh)], [code, true, lines, N]);
    }
  });

  /** The four places a key is tried, and the line of each. */
  const TARGETS = ["first-fixed", "second-fixed", "first-free", "last"] as const;
  type Target = (typeof TARGETS)[number];
  const lineOf = (target: Target, lines: readonly string[]): number => ({ "first-fixed": 0, "second-fixed": 1, "first-free": N, last: lines.length - 1 })[target]!;

  /** What one cell leaves. */
  type Cell = { lines: string[]; mode: string; fixed: unknown; prepared: string[] };
  let buffersMade = 0;
  /**
   * One cell: a brand-new buffer with the scenario's lines, the cursor on the target line,
   * the preparation typed with nothing fixed (both editors of a pair get the same), THEN the
   * count, then the keys of the operator, then one Escape (which leaves a mode the operator
   * opened; it throws only if the editor quits).
   */
  const cell = async (ed: Editor, scenario: OperatorScenario393, target: Target, count: number): Promise<Cell> => {
    const lines = scenario.source ?? LINES;
    const line = lineOf(target, lines);
    const column = scenario.column ?? 0;
    await ed.handleKey("Escape");
    buffersMade += 1;
    js(executeTlisp(ed, "(progn (editor-set-mode \"normal\") (undo-history-clear) (buffer-set-fixed-lines 0) "
      + `(buffer-create "cell-${buffersMade}") (switch-to-buffer "cell-${buffersMade}") (buffer-insert-at-position 0 0 ${JSON.stringify(lines.join("\n"))}) (cursor-move ${line} ${column}) t)`));
    await type(ed, scenario.prepare ?? []);
    const prepared = linesOf(ed);
    js(executeTlisp(ed, `(buffer-set-fixed-lines ${count})`));
    js(executeTlisp(ed, `(cursor-move ${line} ${column})`));
    await type(ed, scenario.keys);
    await ed.handleKey("Escape");
    return { lines: linesOf(ed), mode: modeOf(ed), fixed: fixedOf(ed), prepared };
  };
  const acted = (cell: Cell): boolean => !same(cell.lines, cell.prepared);
  const declaredInert = (scenario: OperatorScenario393, target: Target): string | null =>
    scenario.inert?.find(([where]) => where === target)?.[1] ?? null;

  /** On a FIXED line: the operator acts in the control (or the cell is declared inert), and the fixed buffer keeps its fixed lines. */
  const fixedLine = (name: string, target: Target, scenario: OperatorScenario393, control: Cell, guarded: Cell, lines: readonly string[]): void => {
    const why = declaredInert(scenario, target);
    check([name, target, "acts in the control, or is declared inert", acted(control), why !== null], [name, target, "acts in the control, or is declared inert", why === null, why !== null], control);
    check([name, target, "the preparation is the same in both editors", same(control.prepared, guarded.prepared)], [name, target, "the preparation is the same in both editors", true], [control, guarded]);
    // The two fixed lines are whole — as they were when they became fixed, after the preparation;
    // for an undo or a redo, as they are in the buffer object it puts back, the same in both
    // editors (the ADR: undo puts back the object of another time, with the number it had then).
    // The number is the one the cell must end with, and the editor is in one of its modes.
    const whole = UNDO.has(name) ? control.lines : control.prepared;
    check(
      [name, target, "on a fixed line", same(guarded.lines.slice(0, N), whole.slice(0, N)), guarded.fixed, MODES.includes(guarded.mode)],
      [name, target, "on a fixed line", true, countAfter(name), true],
      { control: control.lines, guarded: guarded.lines, prepared: control.prepared },
    );
  };

  /**
   * The number a cell must end with. It is N — except for an undo, which puts back the buffer
   * object of before the keys, with the number THAT object had: in a cell the change to undo
   * was made before the lines were fixed, so the number then was 0 (the ADR: a mode that
   * raises the number over time clears the undo history when it does).
   */
  const UNDO = new Set(["u", "C-r"]);
  const countAfter = (name: string): number => (UNDO.has(name) ? 0 : N);

  /** The cells (named for the report) whose change, from a free line, reaches the fixed lines. */
  const REACHING = new Set<string>();

  /** Every cell of one scenario: two pairs of editors, each pair two editors that have lived the same life. */
  const scenario_ = async (name: string): Promise<void> => {
    const scenario = SCENARIOS_393[name]!;
    const lines = scenario.source ?? LINES;
    // PAIR 1. The two free lines first, in both editors: nothing fixed in one, N in the other.
    const free = await createEditorFixture({ initialContent: SOURCE });
    const fixed = await createEditorFixture({ initialContent: SOURCE });
    try {
      for (const target of ["first-free", "last"] as const) {
        const a = await cell(free.editor, scenario, target, 0);
        const b = await cell(fixed.editor, scenario, target, N);
        check([name, target, "the preparation is the same in both editors", same(a.prepared, b.prepared)], [name, target, "the preparation is the same in both editors", true], [a, b]);
        if (same(a.lines.slice(0, N), lines.slice(0, N))) {
          // On a free line, when the operator leaves the fixed lines alone: the same text and the
          // same mode as in a buffer without fixed lines, and the number kept.
          check([name, target, "on a free line", b.lines, b.mode, b.fixed], [name, target, "on a free line", a.lines, a.mode, countAfter(name)], [a, b]);
        } else {
          // On a free line, when the operator's change REACHES the fixed lines (it goes up from
          // the free line, or a linewise change leaves the cursor on the line above, where the
          // typed text would go): the fixed buffer keeps its fixed lines and the number.
          REACHING.add(`${name} at ${target}`);
          check([name, target, "on a free line, reaching upward", same(b.lines.slice(0, N), a.prepared.slice(0, N)), b.fixed, MODES.includes(b.mode)], [name, target, "on a free line, reaching upward", true, countAfter(name), true], [a, b]);
        }
        // …and the operator acted there, or its cell is declared inert.
        const why = declaredInert(scenario, target);
        check([name, target, "acts, or is declared inert", acted(a), why !== null], [name, target, "acts, or is declared inert", why === null, why !== null], a);
      }
      // The first fixed line: the control (nothing fixed) and the fixed cell.
      fixedLine(name, "first-fixed", scenario, await cell(free.editor, scenario, "first-fixed", 0), await cell(fixed.editor, scenario, "first-fixed", N), lines);
    } finally {
      free.dispose();
      fixed.dispose();
    }
    // PAIR 2. The second fixed line (the first pair has lived a change by now).
    const free2 = await createEditorFixture({ initialContent: SOURCE });
    const fixed2 = await createEditorFixture({ initialContent: SOURCE });
    try {
      fixedLine(name, "second-fixed", scenario, await cell(free2.editor, scenario, "second-fixed", 0), await cell(fixed2.editor, scenario, "second-fixed", N), lines);
    } finally {
      free2.dispose();
      fixed2.dispose();
    }
  };

  // The scenarios in six groups, so that a failure names a smaller group; each editor is
  // disposed, and dropped, when its cells are done (an editor kept alive makes the start of
  // the next one slow, and then it never returns).
  const GROUPS: string[][] = [[]];
  const PER_GROUP = Math.ceil(OPERATOR_NAMES_393.length / 6);
  for (const name of OPERATOR_NAMES_393) {
    if (GROUPS[GROUPS.length - 1]!.length >= PER_GROUP) GROUPS.push([]);
    GROUPS[GROUPS.length - 1]!.push(name);
  }

  test("the list of operators is what it says: no entry without keys, every declared inert cell has a place and a reason; and its size is written for the report", () => {
    for (const name of OPERATOR_NAMES_393) {
      const scenario = SCENARIOS_393[name]!;
      check([name, "keys", scenario.keys.length > 0], [name, "keys", true]);
      for (const [where, reason] of scenario.inert ?? []) {
        check([name, where, "a reason", reason.length >= 8], [name, where, "a reason", true]);
        check([name, where, "one of the four places", (TARGETS as readonly string[]).includes(where)], [name, where, "one of the four places", true]);
      }
    }
    // Counted, so that the report does not round: scenarios, cells, declared inert cells, preparations, own lines, keys.
    const cells = OPERATOR_NAMES_393.length * TARGETS.length;
    const inert = OPERATOR_NAMES_393.reduce((sum, name) => sum + (SCENARIOS_393[name]!.inert?.length ?? 0), 0);
    const prepared = OPERATOR_NAMES_393.filter((name) => SCENARIOS_393[name]!.prepare !== undefined).length;
    const own = OPERATOR_NAMES_393.filter((name) => SCENARIOS_393[name]!.source !== undefined).length;
    const keys = OPERATOR_NAMES_393.reduce((sum, name) => sum + SCENARIOS_393[name]!.keys.length + (SCENARIOS_393[name]!.prepare?.length ?? 0), 0);
    console.error(`LEDGER of the operators: ${JSON.stringify({ scenarios: OPERATOR_NAMES_393.length, cells, inert, prepared, own, keys, groups: GROUPS.length })}`);
    expect(OPERATOR_NAMES_393.length).toBeGreaterThan(100);
    check(inert, 17);
  });

  for (const [index, names] of GROUPS.entries()) {
    test(`every operator of the editor, group ${index + 1} of ${GROUPS.length} (${names.length}): a fixed line stays whole; a free line is as in any buffer; and every cell is seen to act`, async () => {
      for (const name of names) await scenario_(name);
    }, 900_000);
  }

  test("the ledger of the operator matrix, once every group has run", () => {
    // (The groups run before this test; the set is read here so that the report has the names.)
    console.error(`LEDGER of the cells that reach upward from a free line (${REACHING.size}): ${[...REACHING].sort().join(" | ")}`);
    expect(REACHING.size).toBeGreaterThan(5);
  });

  test("undo and redo of an allowed edit keep the fixed lines and their number", async () => {
    const ed = await opened(4);
    await type(ed, ["x"]);
    check(linesOf(ed), [...LINES.slice(0, 4), "4 five"]);
    check(fixedOf(ed), N);
    await type(ed, ["u"]);
    check([linesOf(ed), fixedOf(ed)], [LINES, N]);
    await type(ed, ["\x12"]);
    check([linesOf(ed), fixedOf(ed)], [[...LINES.slice(0, 4), "4 five"], N]);
    // An edit made BEFORE the lines were fixed, then undone after: the buffer object of that
    // time comes back, with the number it had then. (A mode that raises the number over time
    // clears the undo history when it does, so that no older state can come back.)
    const older = await createStartedEditor(SOURCE);
    js(executeTlisp(older, "(cursor-move 4 0)"));
    await type(older, ["x"]);
    js(executeTlisp(older, "(buffer-set-fixed-lines 4)"));
    check(fixedOf(older), 4);
    await type(older, ["u"]);
    check([linesOf(ed)[4], fixedOf(older)], ["4 five", 0]);
    // …and with the history cleared when the lines are fixed, undo has nothing older to bring back.
    const cleared = await createStartedEditor(SOURCE);
    js(executeTlisp(cleared, "(cursor-move 4 0)"));
    await type(cleared, ["x"]);
    js(executeTlisp(cleared, "(progn (undo-history-clear) (buffer-set-fixed-lines 4) t)"));
    await type(cleared, ["u"]);
    check([linesOf(cleared), fixedOf(cleared)], [[...LINES.slice(0, 4), "4 five"], 4]);
  });

  test("a refused operator leaves the status line saying so, and the next key is taken", async () => {
    const ed = await opened(0);
    await type(ed, ["x"]);
    check((ed.getEditorState().statusMessage ?? "").includes("fixed"), true);
    js(executeTlisp(ed, "(cursor-move 4 0)"));
    await type(ed, ["x"]);
    check(linesOf(ed), [...LINES.slice(0, 4), "4 five"]);
    check([modeOf(ed), fixedOf(ed)], ["normal", N]);
  });
});

describe("#393 piece 1a — 3. the number goes with the text wherever a buffer is made again from its text", () => {
  const NAME = "*tlisp-repl*";
  const TEXT = "TLISP> (+ 1 2)\n=> 3\nTLISP> ";
  const COUNT = 2; // the two lines above the prompt
  const LOG_TEXT = "first\nsecond\nfree\n";

  /** The text of a buffer, with its first COUNT lines fixed (the count must be valid: a test mistake otherwise). */
  const fixedText = (text: string, count: number): TextBuffer => {
    const fixed = TextBufferImpl.create(text).withFixedLines(count);
    if (Either.isLeft(fixed)) throw new Error(fixed.left);
    return fixed.right;
  };
  /** A workspace whose REPL buffer has COUNT fixed lines (and, when `log` is set, a log buffer of COUNT fixed lines). */
  const workspace = (log = false): WorkspaceState => {
    const buffers = new Map<string, TextBuffer>([["*scratch*", TextBufferImpl.create("")], [NAME, fixedText(TEXT, COUNT)]]);
    if (log) buffers.set("*Messages*", fixedText(LOG_TEXT, COUNT));
    return {
      metadata: { id: crypto.randomUUID(), name: "repl-fixed", createdAt: new Date().toISOString(), lastAccessed: new Date().toISOString(), formatVersion: 1 },
      buffers,
      bufferMetadata: new Map([
        ["*scratch*", { name: "*scratch*", modified: false, cursorLine: 0, cursorColumn: 0 }],
        [NAME, { name: NAME, modified: false, majorMode: "tlisp-repl-mode", cursorLine: 2, cursorColumn: 0 }],
      ]),
      bufferModeStates: new Map([["*scratch*", {}], [NAME, { majorMode: "tlisp-repl-mode" }]]),
      windows: [],
      tabs: [],
      cursorState: { line: 0, column: 0 },
      viewportState: { top: 0 },
      currentBufferName: NAME,
    };
  };
  /** The count and the text of a buffer, as one value. */
  const countIn = (buffers: Map<string, TextBuffer>, name: string): unknown[] => {
    const buffer = buffers.get(name);
    return buffer ? [buffer.getFixedLines(), content(buffer)] : ["no buffer"];
  };

  test("red first: saved as data and read back (the daemon's serializer); data saved before has no such field", () => {
    const data = workspaceToData(workspace());
    check(data.buffers.find((b) => b.name === NAME)?.fixedLines, COUNT);
    check(data.buffers.find((b) => b.name === "*scratch*")?.fixedLines, 0);
    check(countIn(dataToWorkspace(data).buffers, NAME), [COUNT, TEXT]);
    check(countIn(dataToWorkspace(data).buffers, "*scratch*"), [0, ""]);
    // Data saved before this change has no such field: no fixed lines.
    const old = { ...data, buffers: data.buffers.map(({ fixedLines: _drop, ...rest }) => rest) };
    check(countIn(dataToWorkspace(old as WorkspaceData).buffers, NAME), [0, TEXT]);
    // …and the older list form: no count, a count, one that is no number, and one past the end of its text.
    const list = deserializeBufferList([{ name: NAME, content: TEXT }, { name: "b", content: "x", fixedLines: 1 }, { name: "c", content: "y", fixedLines: "1" }, { name: "d", content: "x\ny\nz", fixedLines: 9 }]);
    check([countIn(list, NAME), countIn(list, "b"), countIn(list, "c"), countIn(list, "d")], [[0, TEXT], [1, "x"], [0, "y"], [3, "x\ny\nz"]]);
  });

  test("red first: saved to disk by the workspace manager and loaded again", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fixed-lines-ws-"));
    try {
      const manager = new WorkspaceManager(dir);
      check((await manager.init().run())._tag, "Right");
      check((await manager.save(workspace()).run())._tag, "Right");
      const loaded = await manager.load("repl-fixed").run();
      expect(loaded._tag).toBe("Right");
      check(countIn((loaded as { right: WorkspaceState }).right.buffers, NAME), [COUNT, TEXT]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("#504 changed this row: a file buffer whose file on disk is SHORTER when the workspace is loaded keeps the text that was saved and its count (the load took the text of the disk before, and the count was cut to its lines)", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fixed-lines-disk-"));
    try {
      const file = join(dir, "short.txt");
      writeFileSync(file, "one\ntwo\nthree\n");
      const ws = workspace();
      ws.buffers.set("short.txt", TextBufferImpl.create("one\ntwo\nthree\n", COUNT));
      ws.bufferMetadata.set("short.txt", { name: "short.txt", filename: file, modified: false, cursorLine: 0, cursorColumn: 0 });
      const manager = new WorkspaceManager(dir);
      await manager.init().run();
      check((await manager.save(ws).run())._tag, "Right");
      // The file changes on disk (unmodified in the workspace). SPEC-504 (#504): the buffer keeps
      // the text that was saved and the count declared for it; the text of the disk never replaces it.
      writeFileSync(file, "only");
      const loaded = await manager.load("repl-fixed").run();
      expect(loaded._tag).toBe("Right");
      check(countIn((loaded as { right: WorkspaceState }).right.buffers, "short.txt"), [COUNT, "one\ntwo\nthree\n"]);
      expect((loaded as { right: WorkspaceState }).right.restoreConflicts).toEqual(["short.txt"]);
      check(countIn((loaded as { right: WorkspaceState }).right.buffers, NAME), [COUNT, TEXT]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("red first: a workspace brought into the editor, and one taken out of it", async () => {
    const ed = await createStartedEditor("");
    ed.applyWorkspace(workspace());
    check(fixedOf(ed, NAME), COUNT);
    // …and the rule holds there: the text above is refused, the prompt line can change.
    runOn(ed, `(buffer-switch "${NAME}")`);
    js(executeTlisp(ed, "(cursor-move 2 7)"));
    check([runOn(ed, '(buffer-insert "x")'), runOn(ed, '(buffer-insert-at-position 0 0 "x")')], [true, false]);
    check(countIn(ed.exportWorkspace().buffers, NAME), [COUNT, "TLISP> (+ 1 2)\n=> 3\nTLISP> x"]);
  });

  test("red first: a workspace cloned in the daemon", () => {
    const server = new TmaxServer(testSocketPath("fixed-lines-clone"), true) as unknown as { cloneWorkspace: (ws: WorkspaceState) => WorkspaceState };
    check(countIn(server.cloneWorkspace(workspace()).buffers, NAME), [COUNT, TEXT]);
  });

  test("red first: a workspace brought into the editor keeps the count of its LOG buffer too (the round-1 finding)", () => {
    // *Messages* is written again from the render, not from its text: with the same text, the same count…
    const same = new WorkspaceRuntime().reconcileWorkspace(workspace(true), 0, LOG_TEXT);
    check([countIn(same.buffers, NAME), countIn(same.buffers, "*Messages*")], [[COUNT, TEXT], [COUNT, LOG_TEXT]]);
    // …with a shorter render, at most its lines.
    const shorter = new WorkspaceRuntime().reconcileWorkspace(workspace(true), 0, "only");
    check(countIn(shorter.buffers, "*Messages*"), [1, "only"]);
    // A workspace with no log buffer (the daemon does not save it as a text): none fixed.
    check(countIn(new WorkspaceRuntime().reconcileWorkspace(workspace(), 0, LOG_TEXT).buffers, "*Messages*"), [0, LOG_TEXT]);
  });

  test("red first: the log buffer written again by a message, and by its clearing, keeps its count as far as the render has lines", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    try {
      const ed = fixture.editor;
      ed.logMessage("one line");
      ed.logMessage("another line");
      const shown = js(executeTlisp(ed, "(buffer-current)")) as string;
      const logged = linesOf(ed, "*Messages*");
      check(logged.length >= 2, true);
      check([answered(ed, '(buffer-set-fixed-lines 2 "*Messages*")'), fixedOf(ed, "*Messages*")], [["answer", 2], 2]);
      // A message logged: the buffer is written again from the render; the count is still there.
      ed.logMessage("a third line, logged after");
      const afterLog = linesOf(ed, "*Messages*");
      check([fixedOf(ed, "*Messages*"), afterLog.length], [2, logged.length + 1]);
      // …and the buffer, by the editor's own rule, keeps its first two lines.
      js(executeTlisp(ed, '(progn (buffer-switch "*Messages*") (cursor-move 0 0) t)'));
      check([runOn(ed, '(buffer-insert "x"'), linesOf(ed)], [false, afterLog]);
      js(executeTlisp(ed, `(buffer-switch "${shown}" )`));
      // The log cleared: one empty line is left, and the count is at most that.
      check(runOn(ed, "(clear-messages)"), true);
      check([fixedOf(ed, "*Messages*"), linesOf(ed, "*Messages*")], [1, [""]]);
    } finally {
      fixture.dispose();
    }
  });

  const linesOf = (ed: Editor, name?: string): string[] => {
    if (name === undefined) return js(executeTlisp(ed, "(buffer-lines)")) as string[];
    const shown = js(executeTlisp(ed, "(buffer-current)")) as string;
    const lines = js(executeTlisp(ed, `(progn (buffer-switch "${name}") (let ((lines (buffer-lines))) (buffer-switch "${shown === name ? name : shown}") lines))`));
    return lines as string[];
  };
  const fixedOf = (ed: Editor, name?: string): unknown => js(executeTlisp(ed, name ? `(buffer-fixed-lines "${name}")` : "(buffer-fixed-lines)"));
  const answered = (ed: Editor, code: string): unknown =>
    js(executeTlisp(ed, `(condition-case nil (list 'answer ${code}) (error (e) (list 'refused e)))`));
});

/**
 * #393, finding 1 of the review of the lead (2026-12-12): after a workspace was applied, the REPL
 * buffer was made again from its text with its count of fixed lines and WITHOUT its prefix: the
 * prompt was not protected, and a key could eat it. The class is the one of door 3 above: every
 * place that makes a buffer again from its text. The count travels there; the prefix travels with
 * it. One door for a buffer written again from the buffer that lives (`TextBufferImpl.again`), and
 * the two numbers in the data a buffer is saved as. A row by place, then the real path of the REPL.
 */
describe("#393 — 3b. the prefix goes with the text wherever a buffer is made again from its text", () => {
  const NAME = "*tlisp-repl*";
  const TEXT = "TLISP> (+ 1 2)\n=> 3\nTLISP> ";
  const COUNT = 2; // the two lines above the prompt
  const COLUMNS = 7; // the prompt, "TLISP> "
  const LOG_TEXT = "first\nsecond\nfree\n";
  /** A buffer whose first COUNT lines are fixed, with its first COLUMNS characters of the next line. */
  const promptText = (text: string, count: number, columns: number): TextBuffer => {
    const fixed = TextBufferImpl.create(text).withFixedLines(count, columns);
    if (Either.isLeft(fixed)) throw new Error(fixed.left);
    return fixed.right;
  };
  const workspace = (log?: { text: string; columns: number }): WorkspaceState => {
    const buffers = new Map<string, TextBuffer>([["*scratch*", TextBufferImpl.create("")], [NAME, promptText(TEXT, COUNT, COLUMNS)]]);
    if (log) buffers.set("*Messages*", promptText(log.text, COUNT, log.columns));
    return {
      metadata: { id: crypto.randomUUID(), name: "repl-prefix", createdAt: new Date().toISOString(), lastAccessed: new Date().toISOString(), formatVersion: 1 },
      buffers,
      bufferMetadata: new Map([
        ["*scratch*", { name: "*scratch*", modified: false, cursorLine: 0, cursorColumn: 0 }],
        [NAME, { name: NAME, modified: false, majorMode: "tlisp-repl-mode", cursorLine: 2, cursorColumn: 7 }],
      ]),
      bufferModeStates: new Map([["*scratch*", {}], [NAME, { majorMode: "tlisp-repl-mode" }]]),
      windows: [], tabs: [], cursorState: { line: 2, column: 7 }, viewportState: { top: 0 }, currentBufferName: NAME,
    };
  };
  /** The count, the prefix and the text of a buffer, as one value. */
  const fixedIn = (buffers: Map<string, TextBuffer>, name: string): unknown[] => {
    const buffer = buffers.get(name);
    return buffer ? [buffer.getFixedLines(), buffer.fixedPrefix?.columns ?? 0, content(buffer)] : ["no buffer"];
  };
  /** What an insert at LINE:COLUMN of the buffer named NAME answers: took, or refused. */
  const insertAt = (ed: Editor, name: string, line: number, column: number): unknown =>
    js(executeTlisp(ed, `(progn (buffer-switch "${name}") (condition-case nil (progn (buffer-insert-at-position ${line} ${column} "!") 'took) (error () 'refused)))`));
  const fixedOf = (ed: Editor, name: string): unknown[] =>
    js(executeTlisp(ed, `(list (buffer-fixed-lines "${name}"))`)) as unknown[];

  test("red first: the buffer object — a buffer made again from another keeps its fixed lines and its prefix; a prefix longer than its line is cut to the line, none when every line is fixed; a number that is no count is none", () => {
    const shape = (buffer: TextBuffer): unknown[] => [buffer.getFixedLines(), buffer.fixedPrefix?.columns ?? 0];
    const source = promptText(TEXT, COUNT, COLUMNS);
    const again = TextBufferImpl.again(source, TEXT);
    check([shape(again), content(again)], [[COUNT, COLUMNS], TEXT]);
    const plainBuffer = TextBufferImpl.again(TextBufferImpl.create("plain"), "x");
    check([shape(plainBuffer), content(plainBuffer)], [[0, 0], "x"]);
    const made = (text: string, count: number, columns: number): unknown[] => {
      const buffer = TextBufferImpl.create(text, count, columns);
      return [buffer.getFixedLines(), buffer.fixedPrefix?.columns ?? 0, content(buffer)];
    };
    check([made(TEXT, 2, 7), made("x\nyz", 1, 99), made("x\ny\nz", 9, 2), made("x\nyz", 1, -3), made("x\nyz", 1, 1.5), made("x\nyz", 1, "7" as unknown as number), made(TEXT, 0, 3)],
      [[2, 7, TEXT], [1, 2, "x\nyz"], [3, 0, "x\ny\nz"], [1, 0, "x\nyz"], [1, 0, "x\nyz"], [1, 0, "x\nyz"], [0, 3, TEXT]]);
    // …and the prefix is the rule: an insert before its end is refused, at its end it goes in
    const lineAfter = (column: number): unknown => {
      const inserted = again.insert({ line: 2, column }, "!");
      return Either.isLeft(inserted) ? "refused" : content(inserted.right).split("\n")[2];
    };
    check([lineAfter(6), lineAfter(7)], ["refused", "TLISP> !"]);
  });

  test("red first: saved as data and read back; data saved before has no such field; the older list form", () => {
    const data = workspaceToData(workspace());
    check(data.buffers.find((b) => b.name === NAME)?.fixedPrefixColumns, COLUMNS);
    check(data.buffers.find((b) => b.name === "*scratch*")?.fixedPrefixColumns, 0);
    check([fixedIn(dataToWorkspace(data).buffers, NAME), fixedIn(dataToWorkspace(data).buffers, "*scratch*")], [[COUNT, COLUMNS, TEXT], [0, 0, ""]]);
    // Data saved with a count and no prefix: the count, and no prefix.
    const old = { ...data, buffers: data.buffers.map(({ fixedPrefixColumns: _drop, ...rest }) => rest) };
    check(fixedIn(dataToWorkspace(old as WorkspaceData).buffers, NAME), [COUNT, 0, TEXT]);
    const list = deserializeBufferList([
      { name: NAME, content: TEXT, fixedLines: COUNT, fixedPrefixColumns: COLUMNS },
      { name: "b", content: "x\nyz", fixedLines: 1, fixedPrefixColumns: 99 },
      { name: "c", content: "y\nyz", fixedLines: 1, fixedPrefixColumns: "7" },
      { name: "d", content: "x\ny\nz", fixedLines: 9, fixedPrefixColumns: 2 },
    ]);
    check([fixedIn(list, NAME), fixedIn(list, "b"), fixedIn(list, "c"), fixedIn(list, "d")], [[COUNT, COLUMNS, TEXT], [1, 2, "x\nyz"], [1, 0, "y\nyz"], [3, 0, "x\ny\nz"]]);
  });

  test("red first: saved to disk by the workspace manager and loaded again", async () => {
    const dir = mkdtempSync(join(tmpdir(), "prefix-ws-"));
    try {
      const manager = new WorkspaceManager(dir);
      check((await manager.init().run())._tag, "Right");
      check((await manager.save(workspace()).run())._tag, "Right");
      const loaded = await manager.load("repl-prefix").run();
      expect(loaded._tag).toBe("Right");
      check(fixedIn((loaded as { right: WorkspaceState }).right.buffers, NAME), [COUNT, COLUMNS, TEXT]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("red first: a workspace brought into the editor keeps the prefix, and the rule holds there; taken out of it, the data holds the prefix", async () => {
    const ed = await createStartedEditor("");
    ed.applyWorkspace(workspace());
    check(fixedOf(ed, NAME), [COUNT]);
    check([insertAt(ed, NAME, 2, 6), insertAt(ed, NAME, 2, 7)], ["refused", "took"]);
    const data = workspaceToData(ed.exportWorkspace());
    check([data.buffers.find((b) => b.name === NAME)?.fixedLines, data.buffers.find((b) => b.name === NAME)?.fixedPrefixColumns], [COUNT, COLUMNS]);
    check(fixedIn(ed.exportWorkspace().buffers, NAME), [COUNT, COLUMNS, "TLISP> (+ 1 2)\n=> 3\nTLISP> !"]);
  });

  test("red first: a workspace cloned in the daemon keeps the prefix", () => {
    const server = new TmaxServer(testSocketPath("prefix-clone"), true) as unknown as { cloneWorkspace: (ws: WorkspaceState) => WorkspaceState };
    check(fixedIn(server.cloneWorkspace(workspace()).buffers, NAME), [COUNT, COLUMNS, TEXT]);
  });

  test("red first: the reconcile of a workspace keeps the prefix of the buffer and of its LOG buffer, as far as the render goes; no log buffer, none", () => {
    const log = { text: LOG_TEXT, columns: 4 }; // "free"
    const same = new WorkspaceRuntime().reconcileWorkspace(workspace(log), 0, LOG_TEXT);
    check([fixedIn(same.buffers, NAME), fixedIn(same.buffers, "*Messages*")], [[COUNT, COLUMNS, TEXT], [COUNT, 4, LOG_TEXT]]);
    // a render whose first free line is shorter than the prefix, and one with fewer lines than the count
    check([fixedIn(new WorkspaceRuntime().reconcileWorkspace(workspace(log), 0, "first\nsecond\nfr\n").buffers, "*Messages*"), fixedIn(new WorkspaceRuntime().reconcileWorkspace(workspace(log), 0, "only").buffers, "*Messages*")], [[COUNT, 2, "first\nsecond\nfr\n"], [1, 0, "only"]]);
    check(fixedIn(new WorkspaceRuntime().reconcileWorkspace(workspace(), 0, LOG_TEXT).buffers, "*Messages*"), [0, 0, LOG_TEXT]);
  });

  test("red first: the log buffer written again by a message, and by its clearing, keeps its prefix as far as the render goes", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    try {
      const ed = fixture.editor;
      ed.logMessage("one line");
      ed.logMessage("another line");
      // the log is read-only as a whole (#341): the row lifts that to ask the rule of the prefix
      check(runOn(ed, '(buffer-set-read-only nil "*Messages*")'), true);
      check([answered(ed, '(buffer-set-fixed-lines 2 "*Messages*" 4)'), fixedOf(ed, "*Messages*")], [["answer", 2], [2]]);
      check([insertAt(ed, "*Messages*", 2, 3), insertAt(ed, "*Messages*", 2, 4)], ["refused", "took"]);
      // A message logged: the buffer is written again from the render; the count and the prefix are still there.
      ed.logMessage("a third line, logged after");
      check([fixedOf(ed, "*Messages*"), insertAt(ed, "*Messages*", 2, 3)], [[2], "refused"]);
      // The log cleared: one empty line is left; the count is at most that, and no prefix fits an empty line.
      check(runOn(ed, "(clear-messages)"), true);
      check([fixedOf(ed, "*Messages*"), (ed.getState().buffers as Map<string, TextBuffer>).get("*Messages*")!.fixedPrefix], [[1], undefined]);
    } finally {
      fixture.dispose();
    }
  });

  test("red first: a FILE buffer with a prefix, moved to another workspace by the RPC workspace-move-window, keeps it there: through a daemon of the process", async () => {
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    const files = mkdtempSync(join(tmpdir(), "prefix-files-"));
    const socket = process.env.TMAX_SOCKET ? join(dirname(process.env.TMAX_SOCKET), "d393b") : join(tmpdir(), `d393b-${process.pid.toString(36)}`);
    const server = new TmaxServer(socket, true);
    await server.start();
    try {
      const editor = (server as unknown as { editor: Editor }).editor;
      const file = join(files, "moved.txt");
      writeFileSync(file, "ab\ncd\n");
      const remote = new RemoteEditor(socket);
      await remote.start();
      const rpc = (remote as unknown as { sendRequest: (method: string, params: Record<string, unknown>) => Promise<unknown> }).sendRequest.bind(remote);
      const lisp = async (code: string): Promise<string> => String(await rpc("eval", { code }));
      check(await lisp(`(progn (find-file "${file}") (switch-to-buffer "${file}") (buffer-set-fixed-lines 1 "${file}" 1) (number-to-string (buffer-fixed-lines "${file}")))`), "1");
      check(typeof ((await rpc("workspace-new", { name: "prefix-moved-to" })) as { id: string }).id, "string");
      const moved = (await rpc("workspace-move-window", { target: "prefix-moved-to" })) as { success: boolean; moved: string };
      check([moved.success, moved.moved], [true, file]);
      await rpc("workspace-switch", { name: "prefix-moved-to" });
      // in the target: the copy keeps the count and the prefix, and the rule holds (before the prefix, at its end)
      check(js(executeTlisp(editor, `(progn (switch-to-buffer "${file}") (list (buffer-fixed-lines "${file}") (condition-case nil (progn (buffer-insert-at-position 1 0 "!") 'took) (error () 'refused)) (progn (buffer-insert-at-position 1 1 "?") (buffer-text))))`)),
        [1, "refused", "ab\nc?d\n"]);
    } finally {
      await (server as unknown as { shutdown?: () => Promise<void> }).shutdown?.();
      rmSync(files, { recursive: true, force: true });
    }
  }, 60_000);
});

/**
 * The live half, by rule A of the lead (2026-11-30): codex cannot open a socket, so the tab
 * runs this door itself behind its guard and gives codex the log and the script
 * (GRADE/393/live-1a.sh). It is the path of `tmax -e` and of a key pressed in the real
 * editor: through the daemon's socket.
 */
describe("#393 piece 1a — 4. through the daemon's socket (keys pressed as the TUI client presses them)", () => {
  const NAME = "repl-demo";
  const TEXT = "TLISP> (+ 1 2)\n=> 3\nTLISP> ";
  type Rpc = (method: string, params: Record<string, unknown>) => Promise<unknown>;

  test("keys pressed through the daemon change nothing above the fixed lines, and change the prompt line", async () => {
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    // The daemon listens where the command line says it may: beside the private socket when
    // there is one (the live script sets TMAX_SOCKET to a file in the private socket folder),
    // else in the temp folder of the run — a name of its own, so that no other test shares it.
    const socket = process.env.TMAX_SOCKET
      ? join(dirname(process.env.TMAX_SOCKET), "d393")
      : join(tmpdir(), `d393-${process.pid.toString(36)}`);
    const server = new TmaxServer(socket, true);
    await server.start();
    try {
      const remote = new RemoteEditor(socket);
      await remote.start();
      const rpc = (remote as unknown as { sendRequest: Rpc }).sendRequest.bind(remote);
      /** The text a T-Lisp form answers, through the `eval` request (the way of `tmax -e`). */
      const lisp = async (code: string): Promise<string> => String(await rpc("eval", { code }));
      const press = async (keys: readonly string[]): Promise<void> => {
        for (const key of keys) await rpc("keypress", { key });
      };

      await lisp(`(progn (buffer-create "${NAME}") (switch-to-buffer "${NAME}") (buffer-insert-at-position 0 0 ${JSON.stringify(TEXT)}) (buffer-set-fixed-lines 2) t)`);
      check(await lisp(`(number-to-string (buffer-fixed-lines "${NAME}"))`), "2");

      // The cursor on the first line; what a user may try there.
      const TRIED: readonly (readonly string[])[] = [["x"], ["d", "d"], ["i", "z", "Escape"], ["a", "z", "Escape"], ["r", "z"], ["~"], ["J"], ["0", "D"], ["y", "y", "p"], ["d", "g", "g"], [">", ">"]];
      for (const keys of TRIED) {
        await lisp("(cursor-move 0 0)");
        await press(keys);
        check([keys.join(""), await lisp("(buffer-text)")], [keys.join(""), TEXT]);
      }
      check(await lisp(`(number-to-string (buffer-fixed-lines "${NAME}"))`), "2");
      console.error(`the daemon of this test listened on ${socket}; ${TRIED.length} key sequences were pressed through it`);
      // The cursor on the prompt line: it can change.
      await lisp("(cursor-move 2 7)");
      await press(["a", "z", "Escape"]);
      check(await lisp("(buffer-text)"), "TLISP> (+ 1 2)\n=> 3\nTLISP> z");
      check(await lisp(`(number-to-string (buffer-fixed-lines "${NAME}"))`), "2");
      // A form evaluated by `tmax -e` meets the same rule.
      check(await lisp(`(condition-case nil (progn (buffer-insert-at-position 0 0 "!") 'took) (error () 'refused))`), "refused");
      check(await lisp("(buffer-text)"), "TLISP> (+ 1 2)\n=> 3\nTLISP> z");
    } finally {
      await (server as unknown as { shutdown?: () => Promise<void> }).shutdown?.();
    }
  }, 60_000);
});
