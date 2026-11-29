/**
 * @file json-duplicate-keys.ts
 * @description The keys a JSON text writes twice, each with the keys that lead to it (#298).
 *
 * `JSON.parse` keeps the LAST value of a repeated key and drops the others, so a reader
 * built on it (`json-read-from-string`) cannot show them. For most texts that is the
 * usual reading of a repeated key. A file the editor must refuse as a whole when it
 * cannot use it — a thread record at its door (`fikra-thread-record-open`) — has to be
 * asked about the text: otherwise the door checks one value, takes the record, and the
 * next save rewrites it without the other.
 *
 * The answer is a PATH per repeated key: the keys that lead from the root to the object
 * that repeats it (`["backend"]`, `["approval-allow-list", "tool"]`). An array adds
 * nothing to a path. The caller decides what a path means to it: the door of a thread
 * record refuses the record when the first key of a path is a field the editor knows —
 * what lies under a field it never reads is not its business.
 *
 * The text must be JSON (`JSON.parse` must have accepted it); the caller sees to that.
 * On a text that is not JSON the answer means nothing, but the walk never throws: it
 * reads characters only. A string is a key exactly when the next character that is not
 * white space is a colon, and only an object can hold one. A key is compared after its
 * escapes are read (`"a"` and `"a"` are the same key).
 */

/** One object or array of the text that is open at the moment. */
type OpenValue = {
  /** The keys met so far when this is an object; `null` for an array. */
  readonly keys: Set<string> | null;
  /** The keys that lead from the root to this value. */
  readonly path: readonly string[];
  /** The key of the value that will open next, when this is an object. */
  pending: string | null;
};

/**
 * The keys a JSON text writes twice.
 *
 * @param text - the JSON text.
 * @returns one path per repeated key, in the order they are met (a key written three
 *   times gives its path twice).
 */
export const jsonDuplicateKeys = (text: string): string[][] => {
  /** White space as JSON defines it. */
  const isWhiteSpace = (c: string | undefined): boolean => c === " " || c === "\t" || c === "\n" || c === "\r";
  /** The values open at the moment; the last one is the innermost. */
  const open: OpenValue[] = [];
  const duplicates: string[][] = [];

  /** The path of a value that opens inside the innermost open value. */
  const pathInside = (): string[] => {
    const parent = open[open.length - 1];
    if (!parent || parent.pending === null) return parent ? [...parent.path] : [];
    return [...parent.path, parent.pending];
  };

  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]!;
    if (c === '"') {
      // The whole string literal, from its opening quote to its closing one: an
      // escaped character is skipped with its backslash, so a quote inside the
      // string never ends it.
      let end = i + 1;
      while (end < text.length && text[end] !== '"') {
        end += text[end] === "\\" ? 2 : 1;
      }
      const literal = text.slice(i, end + 1);
      // A key is followed by a colon (white space may come between).
      let after = end + 1;
      while (isWhiteSpace(text[after])) after += 1;
      const innermost = open[open.length - 1];
      if (text[after] === ":" && innermost && innermost.keys) {
        const key = JSON.parse(literal) as string;
        if (innermost.keys.has(key)) {
          duplicates.push([...innermost.path, key]);
        } else {
          innermost.keys.add(key);
        }
        innermost.pending = key;
      }
      i = end;
    } else if (c === "{") {
      open.push({ keys: new Set<string>(), path: pathInside(), pending: null });
    } else if (c === "[") {
      open.push({ keys: null, path: pathInside(), pending: null });
    } else if (c === "}" || c === "]") {
      open.pop();
    }
  }
  return duplicates;
};
