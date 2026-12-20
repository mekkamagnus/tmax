/** text.ts - small operations on strings. */

export interface WrapOptions {
  /** The greatest width of a line. */
  width: number;
  /** What begins every line but the first. */
  indent?: string;
}

export type Case = "lower" | "upper";

export function words(text: string): string[] {
  return text.split(" ").filter((word) => word.length > 0);
}

export function joinWords(words: string[], separator = " "): string {
  return words.join(separator);
}

export function wrap(text: string, options: WrapOptions): string {
  const lines: string[] = [];
  let line = "";
  for (const word of words(text)) {
    if (line.length + word.length > options.width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? line + " " + word : word;
    }
  }
  lines.push(line);
  const indent = options.indent ?? "";
  return lines.join("\n" + indent);
}

export function changeCase(text: string, mode: Case): string {
  if (mode === "lower") {
    return text.toLowerCase();
  }
  return text.toUpperCase();
}

function count(text: string, letter: string): number {
  let seen = 0;
  for (const ch of text) {
    if (ch === letter) {
      seen += 1;
    }
  }
  return seen;
}
