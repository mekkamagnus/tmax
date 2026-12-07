/**
 * @file help-pages-427.ts
 * @description #427 / SPEC-427 (RFC-052, phase 4): the delta of a page of a function against the pages recorded on
 * the source of main (`test/fixtures/help-424/pages-of-main.json`).
 *
 * Since SPEC-427 the page of a function has two sections, Calls and Called by, in the place of the list of the
 * modules that mention the name (decision 3 of RFC-052). A test that compares such a page with its record removes
 * the delta on both sides and compares the rest exactly: here the record without its list of modules, there the
 * page without its two sections. What the two sections say is pinned by `test/unit/callers-callees-427.test.ts`.
 */

/** A section of a page: its title `— Title —`, then its lines up to the next empty line. */
const section = (lines: string[], title: string): { at: number; end: number } | null => {
  const at = lines.indexOf(title);
  if (at < 0) return null;
  let end = at + 1;
  while (end < lines.length && lines[end] !== "") end++;
  return { at, end };
};

/** The Calls and the Called by section of the page of a function, as lines (the title left out); null for a
 *  section the page does not have. */
export function callsSectionsOf427(text: string): { calls: string[] | null; calledBy: string[] | null } {
  const lines = text.split("\n");
  const read = (title: string) => {
    const found = section(lines, title);
    return found ? lines.slice(found.at + 1, found.end) : null;
  };
  return { calls: read("— Calls —"), calledBy: read("— Called by —") };
}

/** A page of a function with one section cut out: the lines of the section, and the empty line that separated it
 *  from what comes before it. The section must be there. */
const cut = (lines: string[], title: string): string[] => {
  const found = section(lines, title);
  if (!found) throw new Error(`the page has no section ${title}:\n${lines.join("\n")}`);
  const before = found.at - 1;
  if (before < 0 || lines[before] !== "") throw new Error(`no empty line before the section ${title}`);
  return [...lines.slice(0, before), ...lines.slice(found.end)];
};

/**
 * The page of a function without what SPEC-427 changed in it. RECORDED is true for a page recorded on the source
 * of main: its section References (the list of the modules that mention the name) is cut when the page has it (a
 * page that says a name is not defined has none). False for a page of this code: its sections Calls and Called by
 * are cut when the page has them.
 */
export function withoutCallsOf427(text: string, recorded: boolean): string {
  let lines = text.split("\n");
  if (recorded) {
    if (section(lines, "— References —")) lines = cut(lines, "— References —");
  } else {
    for (const title of ["— Calls —", "— Called by —"]) {
      if (section(lines, title)) lines = cut(lines, title);
    }
  }
  return lines.join("\n");
}
