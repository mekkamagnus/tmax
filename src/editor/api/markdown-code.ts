/**
 * @file markdown-code.ts
 * @description #840: the code of a Markdown buffer, line by line: the one answer to "which columns of
 *              this line are code?". A line is code in a fenced code block, and so are the cells of a
 *              span of inline code. Pure functions on the lines of a buffer; nothing here decides what
 *              the editor does: T-Lisp decides that a tag in code is not coloured (`markdown/tags.tlisp`).
 *
 * The rule of a fence is the one of the scanner of the headings (`markdown-headings.ts`): a line of
 * three or more backticks or tildes opens a block, a line of as many of the same marks closes it, and
 * a line of backticks whose information holds a backtick opens none. It is imported, never copied.
 *
 * A span of inline code opens with a run of backticks and closes with a run of the same length. It
 * can cross the lines of a paragraph, so the state in which a line is entered says whether a run is
 * waiting for its close. A span that nothing closes before the end of the paragraph (a blank line, a
 * fence, the end of the buffer) is not code: its backticks are letters of the text. The end of a
 * paragraph is read as a blank line alone (a heading, a list item or a quote that starts under an
 * open span does not end it here: SPEC-840, Q-5). A block of lines indented by four spaces is not
 * read as code, as no scanner of the editor reads it (SPEC-840, Q-2).
 */

import { closesFence, fenceOpened, type Fence } from "./markdown-headings.ts";

/**
 * The state in which a line is entered: `OUTSIDE` (in no code); a negative number inside a fence
 * (the number of its marks and its character); a positive number in a span of inline code (the
 * length of the run of backticks that waits for its close).
 */
export type CodeState = number;

/** Entered in no code. */
export const OUTSIDE: CodeState = 0;

const BACKTICK = 96;

const fenceState = (fence: Fence): CodeState => -(fence.marks * 2 + (fence.char === "~" ? 1 : 0));

const fenceOf = (state: CodeState): Fence => ({ char: -state % 2 === 1 ? "~" : "`", marks: Math.floor(-state / 2) });

/** Whether a line entered in STATE is inside a fenced code block. */
export const isFenced = (state: CodeState): boolean => state < 0;

/** A span of cells: from its first column up to, and not including, its end. Columns are code units. */
export type Span = readonly [number, number];

/** What one line holds of code, read from the state it is entered in. */
export interface CodeLine {
  /** The state in which the next line is entered. */
  readonly next: CodeState;
  /** The spans of code closed on this line. */
  readonly spans: ReadonlyArray<Span>;
  /** The cells from the last run that nothing closed on this line to the end of the line, or null
   * when no run waits. They are code only if a line of the same paragraph closes the run (`codeSpans`). */
  readonly open: Span | null;
}

/**
 * Read one line of code: the state it leaves and the spans it closes, from the state it is entered in.
 * A line inside a fence is code whole, and only a line that closes the fence ends it. A line that
 * opens a fence is not code itself, whatever span waits: a fence ends a paragraph. On any other line
 * a run of backticks opens a span when none waits, and closes it when a run of the same length
 * comes; a run of another length inside a span is a letter of the text. A blank line leaves no span
 * waiting.
 */
export function codeOfLine(text: string, state: CodeState): CodeLine {
  if (state < 0) {
    return { next: closesFence(text, fenceOf(state)) ? OUTSIDE : state, spans: text.length > 0 ? [[0, text.length]] : [], open: null };
  }
  const opened = fenceOpened(text);
  if (opened !== undefined) return { next: fenceState(opened), spans: [], open: null };
  const spans: Span[] = [];
  let run = state;
  let start = run > 0 ? 0 : -1;
  let i = 0;
  while (i < text.length) {
    if (text.charCodeAt(i) !== BACKTICK) {
      i++;
      continue;
    }
    let end = i;
    while (end < text.length && text.charCodeAt(end) === BACKTICK) end++;
    if (run > 0) {
      if (end - i === run) {
        spans.push([start, end]);
        run = OUTSIDE;
      }
    } else {
      run = end - i;
      start = i;
    }
    i = end;
  }
  if (run === OUTSIDE || text.trim().length === 0) return { next: OUTSIDE, spans, open: null };
  return { next: run, spans, open: [start, text.length] };
}

/**
 * The state each line of LINES is entered in, read from the first line on.
 */
export function codeStates(lines: readonly string[]): CodeState[] {
  const states = new Array<CodeState>(lines.length);
  let state = OUTSIDE;
  for (let i = 0; i < lines.length; i++) {
    states[i] = state;
    state = codeOfLine(lines[i]!, state).next;
  }
  return states;
}

/**
 * The state each line of LINES is entered in, when LINES is the buffer after an edit: every line
 * before FIRST has the text of the line at its place in the buffer before the edit. PREVIOUS is the
 * answer for that buffer; FIRST to LAST are its lines whose text is another (the answer of
 * `changedLines`); DELTA is how many lines the buffer gained. The walk reads from FIRST on and
 * stops at the first line past LAST that is entered as the old line at its place was: from there the
 * lines are the old ones. A line past LAST that is entered otherwise is read too, and so on to the
 * end of the buffer when the states never meet again (a fence that stays open). So the answer is the
 * one `codeStates` gives, at the cost of the lines that changed.
 */
export function codeStatesAfter(
  lines: readonly string[],
  previous: readonly CodeState[],
  first: number,
  last: number,
  delta: number,
): CodeState[] {
  const count = lines.length;
  const states = new Array<CodeState>(count);
  const kept = Math.min(first, previous.length);
  for (let i = 0; i < kept; i++) states[i] = previous[i]!;
  let state: CodeState;
  if (first === 0) state = OUTSIDE;
  else if (first < previous.length) state = previous[first]!;
  else state = codeOfLine(lines[first - 1]!, previous[first - 1]!).next; // lines added at the end of the buffer
  for (let i = first; i < count; i++) {
    states[i] = state;
    const before = i - delta;
    if (i > last && before >= 0 && before < previous.length && previous[before] === state) {
      for (let k = i; k < count; k++) states[k] = previous[k - delta]!;
      return states;
    }
    state = codeOfLine(lines[i]!, state).next;
  }
  return states;
}

/** The lines of a buffer that are not those of the buffer before an edit: from FIRST to LAST. */
export interface ChangedLines {
  readonly first: number;
  readonly last: number;
}

/**
 * The lines of AFTER whose text is not that of the line at the same place in BEFORE: from FIRST to
 * LAST. null when every line of AFTER has the text of the line of BEFORE at its place. The lines of a
 * buffer are compared one by one, from the top up to the first that differs and from the end up to
 * the last: an edit of a buffer keeps the lines it did not touch, so the two walks are short. A
 * buffer is never compared by a text longer than a line.
 */
export function changedLines(before: readonly string[], after: readonly string[]): ChangedLines | null {
  const count = after.length;
  let first = 0;
  while (first < count && before[first] === after[first]) first++;
  if (first === count) return null;
  let suffix = 0;
  while (suffix < count - first - 1 && before[before.length - 1 - suffix] === after[count - 1 - suffix]) suffix++;
  return { first, last: count - 1 - suffix };
}

/**
 * Whether the run of backticks of length RUN, open at the end of LINE, is closed by a line of the same
 * paragraph: a blank line, a fence or the end of the buffer before its close leaves it a letter.
 */
function closesInParagraph(lines: readonly string[], line: number, run: CodeState): boolean {
  for (let i = line + 1; i < lines.length; i++) {
    const text = lines[i]!;
    if (text.trim().length === 0 || fenceOpened(text) !== undefined) return false;
    const next = codeOfLine(text, run).next;
    if (next === OUTSIDE) return true;
    run = next;
  }
  return false;
}

/**
 * The spans of LINE that are code: the whole line inside a fence; on any other line the spans of
 * inline code closed there, and the cells of a run closed on a line of the same paragraph. STATES is
 * the answer of `codeStates` (or `codeStatesAfter`) for LINES; the columns are code units, as the
 * columns of a range with a face are.
 */
export function codeSpans(lines: readonly string[], states: readonly CodeState[], line: number): ReadonlyArray<Span> {
  const state = states[line] ?? OUTSIDE;
  const text = lines[line] ?? "";
  if (state < 0) return text.length > 0 ? [[0, text.length]] : [];
  const code = codeOfLine(text, state);
  if (code.open === null) return code.spans;
  return closesInParagraph(lines, line, code.next) ? [...code.spans, code.open] : code.spans;
}
