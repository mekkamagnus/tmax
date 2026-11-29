/**
 * @file json-keeping-duplicates.ts
 * @description A JSON reader that keeps every member of an object (#298).
 *
 * `JSON.parse` keeps the LAST member of a repeated key and drops the others, so the
 * reader built on it (`json-read-from-string`) cannot show them. For most texts that is
 * the usual reading of a repeated key. A file the editor must refuse as a whole when it
 * cannot use it — a thread record at its door (`fikra-thread-record-open`) — has to be
 * seen whole: a record with one field written twice has two values for one field, and
 * the editor cannot say which the file means. If the reader showed only one, the door
 * would check that one, take the record, and the next save would rewrite it without the
 * other.
 *
 * So the door reads its text with this reader. It gives the same values as
 * `JSON.parse`, with one difference: an object is its list of members (`JsonMembers`),
 * each member a (key value) pair, in the order the text has them — and a key that is
 * written twice is two members. The caller turns a `JsonMembers` into what its language
 * holds for an object; for T-Lisp that is a list of (key value) pairs, which is what the
 * plain reader gives too. Nothing else is changed for the other callers of the plain
 * reader.
 *
 * THE TEXT MUST BE JSON. `JSON.parse` must have accepted it before this is called: the
 * walk does not check the grammar. It reads literals (strings, numbers, `true`,
 * `false`, `null`) by handing each one to `JSON.parse`, so a value is read exactly as
 * the plain reader reads it — escapes, surrogate pairs, the forms of a number.
 */

/** An object of the text as its members, in the order the text has them. A member that
 *  is written twice is here twice. */
export class JsonMembers {
  constructor(readonly members: ReadonlyArray<readonly [string, unknown]>) {}
}

/** White space as JSON defines it. */
const isWhiteSpace = (c: string | undefined): boolean => c === " " || c === "\t" || c === "\n" || c === "\r";

/** The characters that end a literal that is not a string: a number, `true`, `false`, `null`. */
const endsLiteral = (c: string | undefined): boolean => c === undefined || isWhiteSpace(c) || c === "," || c === "]" || c === "}";

/**
 * Reads a JSON text into plain values, an object as its members (every member kept).
 *
 * @param text - a JSON text that `JSON.parse` accepts.
 * @returns the value of the text: `null`, a boolean, a number, a string, an array (as
 *   an array), or an object (as `JsonMembers`).
 * @throws whatever `JSON.parse` throws on a literal — which it cannot on text it has
 *   accepted as a whole; the caller treats a throw as "not read".
 */
export const parseJsonKeepingDuplicates = (text: string): unknown => {
  let at = 0;

  /** Moves past the white space that starts at `at`. */
  const skipWhiteSpace = (): void => {
    while (at < text.length && isWhiteSpace(text[at])) at += 1;
  };

  /** Reads the string literal that starts at `at` (its opening quote), as the plain
   *  reader reads it: the literal is handed to `JSON.parse`. */
  const readString = (): string => {
    let end = at + 1;
    // An escaped character is skipped with its backslash, so a quote inside the string
    // never ends it.
    while (end < text.length && text[end] !== '"') {
      end += text[end] === "\\" ? 2 : 1;
    }
    const literal = text.slice(at, end + 1);
    at = end + 1;
    return JSON.parse(literal) as string;
  };

  /** Reads the value that starts at `at`. */
  const readValue = (): unknown => {
    skipWhiteSpace();
    const c = text[at]!;
    if (c === '"') {
      return readString();
    }
    if (c === "{") {
      at += 1;
      const members: [string, unknown][] = [];
      skipWhiteSpace();
      // The empty object.
      if (text[at] === "}") {
        at += 1;
        return new JsonMembers(members);
      }
      for (;;) {
        skipWhiteSpace();
        const key = readString();
        skipWhiteSpace();
        // The colon between a key and its value.
        at += 1;
        members.push([key, readValue()]);
        skipWhiteSpace();
        // A comma: another member follows. Anything else is the closing brace.
        if (text[at] === ",") {
          at += 1;
          continue;
        }
        at += 1;
        return new JsonMembers(members);
      }
    }
    if (c === "[") {
      at += 1;
      const items: unknown[] = [];
      skipWhiteSpace();
      // The empty array.
      if (text[at] === "]") {
        at += 1;
        return items;
      }
      for (;;) {
        items.push(readValue());
        skipWhiteSpace();
        if (text[at] === ",") {
          at += 1;
          continue;
        }
        at += 1;
        return items;
      }
    }
    // A literal that is not a string: up to the character that ends it.
    let end = at;
    while (!endsLiteral(text[end])) end += 1;
    const literal = text.slice(at, end);
    at = end;
    return JSON.parse(literal);
  };

  const value = readValue();
  return value;
};
