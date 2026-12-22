/**
 * @file markdown-headings.ts
 * @description The one scanner of the headings of a Markdown buffer (issue #691): the outline, the fold and the
 *              heading motions all ask it. Pure functions on the lines of a buffer; nothing here decides what
 *              the editor does.
 */

/** A heading as the scanner reads it. Lines and columns start at 0. */
export interface MarkdownHeading {
  line: number;
  /** The column of the first hash (a heading may begin with up to three spaces). */
  column: number;
  /** The number of hashes. */
  level: number;
  /** The text after the hashes, without the closing hashes. */
  name: string;
}

/** A fence, while a scanner is inside one: its character and the number of its marks. */
export interface Fence {
  char: string;
  marks: number;
}

const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+|$)(.*)$/;
const CLOSING_HASHES = /(?:^|\s+)#+[ \t]*$/;

/**
 * Whether the line closes the fence the scanner is in: as many of the same marks and nothing else.
 * Exported for the scanner of the code of a buffer (markdown-code.ts, #840): the rule of a fence is
 * read here alone.
 */
export const closesFence = (text: string, fence: Fence): boolean => {
  const match = FENCE_CLOSE.exec(text);
  return match !== null && match[1]!.charAt(0) === fence.char && match[1]!.length >= fence.marks;
};

/**
 * The fence the line opens, or undefined when it opens none. A line of backticks whose information
 * string holds a backtick is not a fence. Exported for the scanner of the code of a buffer, as
 * closesFence is.
 */
export const fenceOpened = (text: string): Fence | undefined => {
  const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
  if (match === null) return undefined;
  const marks = match[1]!;
  if (marks.charAt(0) === "`" && match[2]!.includes("`")) return undefined;
  return { char: marks.charAt(0), marks: marks.length };
};

/**
 * Reads the headings of the lines of a buffer by the rule of CommonMark: a heading is a line with up
 * to three spaces, one to six hashes, then a space, a tab or the end of the line, outside every fenced
 * code block; its name is what follows without the closing hashes. A heading underlined with a line of
 * `=` or `-` is not read.
 */
export const scanHeadings = (lines: readonly string[]): MarkdownHeading[] => {
  const headings: MarkdownHeading[] = [];
  let fence: Fence | undefined;
  lines.forEach((raw, line) => {
    const text = raw ?? "";
    if (fence !== undefined) {
      if (closesFence(text, fence)) fence = undefined;
      return;
    }
    const opened = fenceOpened(text);
    if (opened !== undefined) {
      fence = opened;
      return;
    }
    const match = HEADING.exec(text);
    if (match === null) return;
    headings.push({
      line,
      column: text.indexOf("#"),
      level: match[1]!.length,
      name: match[2]!.trim().replace(CLOSING_HASHES, "").trim(),
    });
  });
  return headings;
};

/** A heading with the headings it holds: a heading is a child of the last heading before it with fewer hashes. */
export interface NestedHeading extends MarkdownHeading {
  children: NestedHeading[];
}

/**
 * Nests the headings of a buffer. A heading of level 3 under a heading of level 1 keeps its level: it
 * is its child.
 */
export const nestHeadings = (headings: readonly MarkdownHeading[]): NestedHeading[] => {
  const roots: NestedHeading[] = [];
  const stack: NestedHeading[] = [];
  for (const heading of headings) {
    const entry: NestedHeading = { ...heading, children: [] };
    while (stack.length > 0 && stack[stack.length - 1]!.level >= heading.level) stack.pop();
    (stack.length > 0 ? stack[stack.length - 1]!.children : roots).push(entry);
    stack.push(entry);
  }
  return roots;
};
