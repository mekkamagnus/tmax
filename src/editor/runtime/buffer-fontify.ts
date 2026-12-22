/**
 * @file buffer-fontify.ts
 * @description #840: the faces a fontifier of a major mode puts on a buffer are brought up to date
 *              when a frame is read from that buffer.
 *
 * A major mode names its fontifier with `major-mode-fontify-set`: a T-Lisp function that colours the
 * buffer shown. The ranges with a face live on the buffer and follow its text (SPEC-423), so they are
 * made once and read at every frame. This door decides nothing about the colours: it says which
 * lines of the buffer are not those the fontifier read before, and it hands them to the fontifier.
 * What a tag is and which face it has is the fontifier's (`markdown/tags.tlisp`).
 *
 * The door remembers, by buffer, the buffer the fontifier left and the state of code of each of its
 * lines. At a frame it compares the buffer shown with that one:
 *  - the same buffer, the same mode: nothing is done (the case of every idle poll);
 *  - a line whose text is another: that line is handed over, with every line after it that is
 *    entered in code otherwise than before (a fence opened or closed above it), and every line
 *    above it whose run of code is open at its end when the change closes or opens that run;
 *  - the whole buffer, for one of six causes: the buffer is read for the first time; the mode is
 *    not the one it was read in; `buffer-fontify-request` was called (the command of M-x, a new
 *    list of faces, a fontifier named again); the ranges with a face outside the lines that
 *    changed are not those the fontifier left — a buffer made again, a range set by hand
 *    (`buffer-set-face`), the ranges cleared (`buffer-face-clear`). So a range set by hand in a
 *    buffer whose mode has a fontifier stands until the next frame, and a clear is undone there:
 *    the frame reads the buffer whole and the fontifier leaves the tags alone on every line.
 *
 * While the fontifier runs, the door answers the code of a line of the buffer it reads
 * (`markdown-code-spans`). An error of the fontifier is said once by buffer read.
 */

import type { EvalError } from "../../error/types.ts";
import { facesOf, type FaceRange, type TextBuffer } from "../../core/contracts/buffer.ts";
import { Either } from "../../utils/task-either.ts";
import type { TLispValue } from "../../tlisp/types.ts";
import { changedLines, codeSpans, codeStates, codeStatesAfter, type CodeState, type Span } from "../api/markdown-code.ts";

/** What the door is given by the editor. */
export interface BufferFontifyDeps {
  /** The buffer shown. */
  buffer: () => TextBuffer | null;
  /** The name of the buffer shown. */
  name: () => string | undefined;
  /** The major mode of the buffer shown. */
  mode: () => string;
  /** Whether a buffer of that name is still open (the record of a buffer that is gone is dropped). */
  isLive: (name: string) => boolean;
  /** The name of the T-Lisp function that colours a buffer in that major mode, or undefined. */
  fontifier: (mode: string) => string | undefined;
  /** Evaluate a form in the interpreter of the editor. */
  evaluate: (form: string) => Either<EvalError, TLispValue>;
  /** Say an error of a fontifier. */
  report: (message: string) => void;
}

/** What the door keeps of the last buffer a fontifier read, by buffer. */
export interface FontifyKept {
  /** The buffer the fontifier left. */
  readonly value: TextBuffer;
  readonly lines: readonly string[];
  readonly states: readonly CodeState[];
  readonly mode: string;
}

/** What is to be read of a buffer, and the state of code of each of its lines. */
export interface FontifyPlan {
  readonly lines: readonly string[];
  readonly states: readonly CodeState[];
  /** The lines the fontifier is handed: every line of the buffer when `whole`. */
  readonly toRead: readonly number[];
  /** Whether every line is handed: the fontifier is told so, and walks them itself. */
  readonly whole: boolean;
}

/** The lines of a buffer, from the first to the last. */
const linesOf = (buffer: TextBuffer): string[] => {
  const count = buffer.getLineCount();
  const total = Either.isRight(count) ? count.right : 0;
  const lines = new Array<string>(total);
  for (let i = 0; i < total; i++) {
    const line = buffer.getLine(i);
    lines[i] = Either.isRight(line) ? line.right : "";
  }
  return lines;
};

const wholePlan = (lines: readonly string[]): FontifyPlan => ({ lines, states: codeStates(lines), toRead: lines.map((_, i) => i), whole: true });

/** Where a range with a face stands against the lines that changed: before them, in them, or after them. */
const place = (range: FaceRange, first: number, last: number): 0 | 1 | 2 => (range.end.line < first ? 0 : range.start.line > last ? 2 : 1);

/**
 * Whether the ranges with a face of AFTER are those of BEFORE outside the lines that changed (FIRST
 * to LAST, in the lines of AFTER; they took the place of the lines FIRST to LAST - DELTA of BEFORE):
 * the same ranges, in the same order, at the same columns; a range after them stands DELTA lines
 * further in AFTER than in BEFORE. A range that touches one of those lines is left out on both
 * sides: the fontifier reads those lines again. So an edit of the text, which moves every range
 * with its text, keeps them; a buffer made again, a range set by hand or the ranges cleared does not.
 */
export function rangesKept(before: TextBuffer, after: TextBuffer, first: number, last: number, delta: number): boolean {
  const old = facesOf(before);
  const now = facesOf(after);
  const lastBefore = last - delta;
  let i = 0;
  let j = 0;
  for (;;) {
    while (i < old.length && place(old[i]!, first, lastBefore) === 1) i++;
    while (j < now.length && place(now[j]!, first, last) === 1) j++;
    if (i === old.length || j === now.length) return i === old.length && j === now.length;
    const a = old[i++]!;
    const b = now[j++]!;
    const where = place(a, first, lastBefore);
    if (where !== place(b, first, last)) return false;
    const shift = where === 2 ? delta : 0;
    if (a.face !== b.face || a.start.line + shift !== b.start.line || a.end.line + shift !== b.end.line) return false;
    if (a.start.column !== b.start.column || a.end.column !== b.end.column) return false;
  }
}

/**
 * The lines above the lines that changed whose code is decided by the lines below them (round 1 of
 * #840). The cells of a line after a run of backticks that nothing closes on it are code only if a
 * line of the same paragraph closes the run: a line that ENDS with a run open (the state its next
 * line is entered in is positive) is code or not by the lines under it. So when the close of a run
 * is taken away or typed some lines below its opening, every line from the opening to the line
 * above the edit is handed over again, whether their text changed or not. The walk goes up while
 * the lines end with the run open and stops at the line that closed it: on ordinary text it reads
 * no line.
 */
function openAbove(states: readonly CodeState[], first: number): number[] {
  const out: number[] = [];
  for (let line = first - 1; line >= 0 && states[line + 1]! > 0; line--) out.push(line);
  return out.reverse();
}

/**
 * What is to be read of BUFFER shown in MODE: the whole of it, the lines that are not those of the
 * buffer the fontifier left (KEPT), or nothing.
 */
export function planFontify(kept: FontifyKept | undefined, buffer: TextBuffer, mode: string): FontifyPlan {
  // the buffer the fontifier left is the one shown: one comparison, and not a line of it is read (the idle polls)
  if (kept !== undefined && kept.mode === mode && kept.value === buffer) return { lines: kept.lines, states: kept.states, toRead: [], whole: false };
  const lines = linesOf(buffer);
  if (kept === undefined || kept.mode !== mode) return wholePlan(lines);
  const changed = changedLines(kept.lines, lines);
  const delta = lines.length - kept.lines.length;
  // when no line changed the window is empty and every range is compared — but for the lines that went: they
  // stand at the end of the buffer before (changedLines answers null for lines removed there), and a range with a
  // face on one of them went with its line
  const first = changed === null ? lines.length : changed.first;
  const last = changed === null ? kept.lines.length - 1 : changed.last;
  if (!rangesKept(kept.value, buffer, first, last, delta)) return wholePlan(lines);
  if (changed === null) {
    // lines gone at the end of the buffer: a run they closed is open now, and the line above is code no more. The
    // state entering the first line that went is read in the states of the buffer before, which still hold it.
    const states = kept.states.length === lines.length ? kept.states : kept.states.slice(0, lines.length);
    return { lines, states, toRead: openAbove(kept.states, first), whole: false };
  }
  const states = codeStatesAfter(lines, kept.states, changed.first, changed.last, delta);
  const toRead: number[] = openAbove(states, first);
  for (let i = changed.first; i <= changed.last; i++) toRead.push(i);
  for (let i = changed.last + 1; i < lines.length; i++) if (states[i] !== kept.states[i - delta]) toRead.push(i);
  return { lines, states, toRead, whole: false };
}

/** What the primitives of T-Lisp reach: `buffer-fontify-request` and `markdown-code-spans`. */
export interface BufferFontifyService {
  /** Every buffer is read again at its next frame. */
  request(): void;
  /** The spans of LINE that are code, while a fontifier reads the buffer; undefined outside a pass. */
  codeSpansOf(line: number): ReadonlyArray<Span> | undefined;
}

export class BufferFontify implements BufferFontifyService {
  private readonly kept = new Map<string, FontifyKept>();
  private working: { lines: readonly string[]; states: readonly CodeState[] } | null = null;
  private running = false;

  constructor(private readonly deps: BufferFontifyDeps) {}

  request(): void {
    this.kept.clear();
  }

  codeSpansOf(line: number): ReadonlyArray<Span> | undefined {
    return this.working === null ? undefined : codeSpans(this.working.lines, this.working.states, line);
  }

  /**
   * Bring the faces of the buffer shown up to date, before a frame is made from it. A buffer whose
   * major mode has no fontifier, a buffer that did not change since its fontifier read it, and a
   * frame read while a fontifier runs are left alone.
   */
  /** How many buffers the door remembers. */
  get remembered(): number {
    return this.kept.size;
  }

  beforeFrame(): void {
    if (this.running) return;
    const buffer = this.deps.buffer();
    const name = this.deps.name();
    if (buffer === null || name === undefined) return;
    const mode = this.deps.mode();
    const fontifier = this.deps.fontifier(mode);
    // a buffer shown in a mode without a fontifier is forgotten: it can change there, and it is read whole
    // when it is shown in a mode that has one
    if (fontifier === undefined) {
      this.kept.delete(name);
      return;
    }
    const plan = planFontify(this.kept.get(name), buffer, mode);
    let failed: EvalError | undefined;
    this.running = true;
    try {
      if (plan.toRead.length > 0) {
        this.working = { lines: plan.lines, states: plan.states };
        const result = this.deps.evaluate(`(${fontifier} ${plan.whole ? "t" : `(list ${plan.toRead.join(" ")})`})`);
        if (Either.isLeft(result)) failed = result.left;
      }
      // the buffer is remembered even when the fontifier failed (its error is said once by this buffer), and
      // BEFORE the error is said: the message wakes the listeners of the editor, and a frame they read must
      // find the buffer remembered. A fontifier that switched the buffer shown leaves nothing under this name.
      if (this.deps.name() === name) {
        const left = this.deps.buffer();
        if (left !== null) {
          const live = this.deps.isLive;
          for (const remembered of this.kept.keys()) if (!live(remembered)) this.kept.delete(remembered);
          this.kept.set(name, { value: left, lines: plan.lines, states: plan.states, mode });
        }
      }
    } finally {
      this.running = false;
      this.working = null;
    }
    if (failed !== undefined) this.deps.report(`${fontifier}: ${failed.message}`);
  }
}
