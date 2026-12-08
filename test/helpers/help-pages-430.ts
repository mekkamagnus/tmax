/**
 * @file help-pages-430.ts
 * @description The one delta of #430 (SPEC-430) in the pages that the tests of #424, #425 and #428 compare
 * with the record of `main` (`test/fixtures/help-424/pages-of-main.json`,
 * `test/fixtures/help-428/pages-of-main.json`): the page of a mode shows the first line of the docstring
 * beside each key bound to the bare cell `(name)` of a name that #430 gave a docstring, where `main`
 * showed the key and the command only. A key bound to a form gets no docstring on that page, on `main`
 * as here, so it is not a delta.
 *
 * The tests of those issues state the delta with `withoutDocstringsOf430`: on the code that has the
 * docstrings every entry is exactly `KEY  →  [(name)]  ; ` and the description, and on the record of
 * `main` every entry is exactly `KEY  →  [(name)]`. Both sides then read as the record of `main`.
 */

import { expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getDocumentation } from "../../src/editor/api/documentation.ts";

const PIECES = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/pieces.json"), "utf8")) as Record<string, string[]>;
const MAIN = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/without-docstring-of-main.json"), "utf8")) as { daemon: { name: string; keys: string[] }[] };
const DOCUMENTED = new Set(Object.values(PIECES).flat());

/** Every name that #430 documented, with each key bound to its bare cell (the keys of the list of `main`). */
export const KEYS_OF_430: readonly (readonly [key: string, name: string])[] = MAIN.daemon
  .filter((entry) => DOCUMENTED.has(entry.name))
  .flatMap((entry) => entry.keys.map((key) => [key, entry.name] as const));

/** The entry of a key as `main` wrote it. */
const bareOf = (key: string, name: string): string => `${key}  →  [(${name})]`;
/** The entry of a key with the description, as the page writes the first line of a docstring. */
const withDocOf = (key: string, name: string): string => `${bareOf(key, name)}  ; ${getDocumentation(name)?.description}`;

/**
 * The lines of a page of a mode without the docstrings of #430. DOCUMENTED is true on the code that has
 * them: each entry of `KEYS_OF_430` is then exactly the entry with the description, and it is written as
 * `main` wrote it. False on the record of `main`: each entry is exactly the bare entry. A line of such an
 * entry that is not the one expected fails here: bare on the code that has the docstrings, with a
 * docstring on the record, or the entry twice. A page that lists none of these keys passes: the page of
 * each mode is asked for every key of that mode in test/unit/docstrings-430.test.ts (S-4). No other line
 * is read or cut.
 */
export function withoutDocstringsOf430(lines: string[], documented: boolean): string[] {
  const problems: string[] = [];
  const cut = new Map<string, string>();
  for (const [key, name] of KEYS_OF_430) {
    const bare = bareOf(key, name);
    const withDoc = withDocOf(key, name);
    cut.set(withDoc, bare);
    const expected = documented ? withDoc : bare;
    const found = lines.filter((line) => line === bare || line === withDoc);
    if (found.length > 1) problems.push(`${key}: ${found.length} entries`);
    else if (found.length === 1 && found[0] !== expected) problems.push(`${key}: ${documented ? "bare, without its docstring" : "with a docstring on the record of main"}`);
  }
  expect({ documented, problems }).toEqual({ documented, problems: [] });
  return lines.map((line) => cut.get(line) ?? line);
}
