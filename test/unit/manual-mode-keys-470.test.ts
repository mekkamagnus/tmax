/**
 * @file manual-mode-keys-470.test.ts
 * @description #470: a major mode that has keys of its own has its section in the manual of the editor
 * (`docs/tmax/tmax.texinfo`), and every one of its keys is an item there with the command it runs.
 *
 * A key is a key OF A MAJOR MODE in two ways, both read from the code:
 * - by a binding that names the mode: `(key-bind "KEY" "FORM" "STATE" "MAJOR-MODE")` in a file `*.tlisp` under
 *   `src/tlisp/core`, on a line that is not a comment (every call of a line is read);
 * - by the buffer-local keymap that the buffer of the mode carries: `(keymap-init "NAME")` then
 *   `(keymap-set-key kmap "KEY" "FORM")` lines below it in the same function. Which keymaps belong to which mode is
 *   read in the code and written once in `KEYMAPS_OF_A_SECTION` (the buffer a mode fills is the buffer the keymap is
 *   attached to); row 5 refuses a keymap of `src` that is classed nowhere.
 *
 * A key is NAMED IN A MODE when it is an item of a table in the SECTION of that mode. The section of a mode is the span
 * of a heading (`@chapter`, `@section`, `@subsection`, `@subsubsection`, or the `…heading` forms) that holds its
 * STATEMENT — the words `major mode` followed by `@code{MODE}` — up to the next heading of the same or a higher
 * level; of the spans that hold the statement the deepest one is the section, there is ONE, and no shallower heading
 * holds a statement of its own outside it. A line of comment of texinfo (`@c …`) is read neither as a statement nor as
 * the description of an item. A key is written whole between `@kbd{…}` or `@key{…}` (`@item @kbd{C-c C-c}`,
 * `@item @key{RET}`), or as the first word of the item; a line `@itemx` continues the item before it, and its key is
 * a key of that item. Three keys are read under one name whatever their spelling in the code or in the manual: Enter
 * (`Enter`, `RET`, `Return`), Tab (`Tab`, `TAB`) and Escape (`Escape`, `ESC`, `Esc`). Every other key keeps its case:
 * `S` and `s` are two keys.
 *
 * Rows:
 * - Row 1: the search finds the modes, the bindings, the keymaps and the sections (the row cannot pass on nothing), and
 *   the reader keeps the case of a key.
 * - Row 2: every major mode that has a key of its own, save the modes of `MODES_WITH_KEYS_NOT_LANDED`, has one section.
 * - Row 3: every key of such a mode is an item of its section, and EVERY item that names the key names, in `@code{…}`, a
 *   function that a form bound to that key in that mode calls, by its name as the code spells it or by its short name.
 *   What the item SAYS of the command is read by a reader, not by this test.
 * - Row 4: no item of the section of a mode names a key that is not a key of that mode: a table that is not a table
 *   of its keys cannot stand there.
 * - Row 5: every keymap initialised under `src` is classed exactly once: a keymap of the section of a mode, one of the
 *   states of the editor, or one of `KEYMAPS_OF_NO_MAJOR_MODE`; and every name the tables hold is in the code.
 */

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const REPO = join(import.meta.dir, "../..");
const MANUAL_LINES = readFileSync(join(REPO, "docs/tmax/tmax.texinfo"), "utf8").split("\n");

/**
 * The major modes that have keys of their own and whose section the piece of the row that is not landed writes (the
 * keys a binding of the mode names: the help pages, the Info reader, the man page, the REPL, markdown and the `g =`
 * of four languages; the ADW view). They alone may miss their section.
 */
const MODES_WITH_KEYS_NOT_LANDED: string[] = [
  "adw",
  "go",
  "help",
  "help-source",
  "helpgrep",
  "info",
  "lisp",
  "man",
  "markdown",
  "python",
  "tlisp-repl-mode",
  "typescript",
];

/**
 * The keymaps of the buffers whose keys the section of a mode documents, by mode. `dired-delete-plan` is the keymap
 * of the plan buffer that `x` opens from the listing of `dired` (that buffer is in no major mode of its own).
 */
const KEYMAPS_OF_A_SECTION: Readonly<Record<string, readonly string[]>> = {
  backtrace: ["backtrace"],
  dired: ["dired", "dired-delete-plan"],
  grep: ["grep-results"],
  "stagehand-commit": ["stagehand-commit"],
  "stagehand-diff": ["stagehand-diff"],
  "stagehand-log": ["stagehand-log"],
  "stagehand-show": ["stagehand-show"],
  "stagehand-stash": ["stagehand-stash"],
  "stagehand-status": ["stagehand-status"],
};

/** The keymaps of the buffers of no major mode (the buffers of fikra, of capture, of the source block of markdown): their keys are told with their features. */
const KEYMAPS_OF_NO_MAJOR_MODE: string[] = [
  "capture",
  "fikra-capture",
  "fikra-chat",
  "fikra-diff",
  "fikra-plan",
  "fikra-threads",
  "fikra-worktree-review",
  "src-edit",
];

/** The keymaps of the four states of the editor, filled by the bindings of every buffer (`keymaps.tlisp`): their keys are the items of the chapter "Key Bindings". */
const KEYMAPS_OF_THE_STATES: string[] = ["normal", "insert", "visual", "command"];

/** Every file under a folder of the repository, by a walk. */
function walk(rel: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(REPO, rel))) {
    const p = `${rel}/${name}`;
    if (statSync(join(REPO, p)).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

type Place = { file: string; line: number };
const CORE_FILES = walk("src/tlisp/core").filter((f) => f.endsWith(".tlisp"));
const SOURCE_FILES = walk("src").filter((f) => f.endsWith(".tlisp") || f.endsWith(".ts"));

/** The lines of a file of the repository, its lines of comment removed (a line whose first character is `;`), with the number of each line kept. */
function sourceLines(rel: string): { text: string; line: number }[] {
  return readFileSync(join(REPO, rel), "utf8").split("\n").map((text, i) => ({ text, line: i + 1 })).filter((l) => !/^\s*;/.test(l.text));
}

const STRING = `"((?:[^"\\\\]|\\\\.)*)"`;
const BINDING = new RegExp(`\\(key-bind ${STRING}\\s+${STRING}(?:\\s+"([^"]*)")?(?:\\s+"([^"]*)")?`, "g");
const fromSource = (s: string): string => s.replace(/\\(.)/g, "$1");

/** Every binding of the core that names a major mode: the key, the form, the state, the mode. */
type ModeBinding = { key: string; form: string; state: string; mode: string } & Place;
const MODE_BINDINGS: ModeBinding[] = CORE_FILES.flatMap((file) =>
  sourceLines(file).flatMap(({ text, line }) =>
    [...text.matchAll(BINDING)].flatMap((m) => (m[4] ? [{ key: fromSource(m[1]!), form: m[2]!, state: m[3] ?? "", mode: m[4], file, line }] : [])),
  ),
);

/** Every major mode registered in the source. */
const REGISTERED_MODES: string[] = [...new Set(SOURCE_FILES.flatMap((f) => [...sourceLines(f).flatMap(({ text }) => [...text.matchAll(/\(major-mode-register "([a-z0-9-]+)"/g)].map((m) => m[1] ?? ""))]))].sort();

/** Every keymap initialised under `src`, with the keys set in it: a `keymap-set-key` line belongs to the nearest `keymap-init` above it in the file. */
type Key = { key: string; form: string } & Place;
type Keymap = { name: string; keys: Key[] } & Place;
const KEYMAPS: Keymap[] = (() => {
  const out = new Map<string, Keymap>();
  for (const file of SOURCE_FILES) {
    let current: Keymap | undefined;
    for (const { text, line } of sourceLines(file)) {
      if (/^\s*\(defun /.test(text)) current = undefined;
      const init = text.match(/keymap-init "([^"]*)"/);
      if (init) {
        const name = init[1]!;
        if (!out.has(name)) out.set(name, { name, file, line, keys: [] });
        current = out.get(name);
        continue;
      }
      const set = text.match(/\((?:editor\/keymaps\/)?keymap-set-key\s+[a-zA-Z0-9_/?*-]+\s+(.*)$/);
      if (set && current) {
        const m = set[1]!.match(new RegExp(`^${STRING}\\s+${STRING}`));
        if (m) current.keys.push({ key: fromSource(m[1]!), form: m[2]!, file, line });
      }
    }
  }
  return [...out.values()];
})();
const keymapNamed = (name: string): Keymap | undefined => KEYMAPS.find((k) => k.name === name);

/** One key of a mode: its spelling as the code spells it, the form it runs, the state it is bound in ("" for the key of a buffer-local keymap). */
type ModeKey = { key: string; form: string; state: string; mode: string };
const keymapsOf = (mode: string): readonly string[] => KEYMAPS_OF_A_SECTION[mode] ?? [];
/** Every key of a major mode: the keys of its keymaps and the bindings that name it. */
const keysOf = (mode: string): ModeKey[] => [
  ...keymapsOf(mode).flatMap((name) => (keymapNamed(name)?.keys ?? []).map((k) => ({ key: k.key, form: k.form, state: "", mode }))),
  ...MODE_BINDINGS.filter((b) => b.mode === mode).map((b) => ({ key: b.key, form: b.form, state: b.state, mode })),
];
/** Every major mode that has a key of its own. */
const MODES_WITH_KEYS: string[] = REGISTERED_MODES.filter((mode) => keysOf(mode).length > 0);

/** The keys the manual and the code spell under one name; every other key keeps its case (`S` is not `s`). */
const sameKey = (key: string): string => {
  const k = key.replace(/^<|>$/g, "");
  if (k === "Enter" || k === "RET" || k === "Return") return "Enter";
  if (k === "Tab" || k === "TAB") return "Tab";
  if (k === "Escape" || k === "ESC" || k === "Esc") return "Escape";
  return k;
};

/** The spelling of texinfo read back: `@@` is `@`, `@{` is `{`, `@}` is `}`. */
const fromTexinfo = (s: string): string => s.replace(/@([@{}])/g, "$1");
/** A line of comment of texinfo (`@c …`): it is read neither as a statement nor as the description of an item. */
const isComment = (l: string): boolean => /^@c\s/.test(l);

/** The level of a heading of the manual; a line that is no heading gives 0. */
const LEVELS: Readonly<Record<string, number>> = {
  chapter: 1,
  section: 2,
  heading: 2,
  subsection: 3,
  subheading: 3,
  subsubsection: 4,
  subsubheading: 4,
};
type Span = { level: number; title: string; start: number; end: number };
/** Every heading of the manual with its span: its line up to the line before the next heading of the same or a higher level. */
const SPANS: Span[] = (() => {
  const headings: { level: number; title: string; line: number }[] = [];
  MANUAL_LINES.forEach((l, n) => {
    const m = l.match(/^@(chapter|section|subsection|subsubsection|heading|subheading|subsubheading) (.*)$/);
    if (m) headings.push({ level: LEVELS[m[1]!]!, title: m[2]!, line: n });
  });
  return headings.map((h, i) => {
    let end = MANUAL_LINES.length;
    for (const next of headings.slice(i + 1)) {
      if (next.level <= h.level) { end = next.line; break; }
    }
    return { level: h.level, title: h.title, start: h.line, end };
  });
})();
/** The statement of a mode: the words `major mode` followed by `@code{MODE}`, on the lines of a span that are not comments. */
const statementOf = (mode: string): RegExp => new RegExp(`major mode\\s+@code\\{${mode.replace(/[-]/g, "\\-")}\\}`);
const linesOf = (span: Span): string[] => MANUAL_LINES.slice(span.start, span.end).filter((l) => !isComment(l));
/** The section of a mode: the deepest span that holds its statement, when exactly one does and no shallower heading holds a statement of its own; else undefined (and `why` says which). */
function sectionOf(mode: string): { span: Span | undefined; why: string } {
  const re = statementOf(mode);
  const holding = SPANS.filter((s) => re.test(linesOf(s).join("\n")));
  if (holding.length === 0) return { span: undefined, why: "no heading of the manual holds the statement of the mode" };
  const deepest = Math.max(...holding.map((s) => s.level));
  const found = holding.filter((s) => s.level === deepest);
  if (found.length !== 1) return { span: undefined, why: `${found.length} headings hold the statement of the mode (${found.map((s) => `@ ${s.title} (line ${String(s.start + 1)})`).join("; ")})` };
  const span = found[0]!;
  // a shallower heading that holds a statement OUTSIDE the section: a second statement of its own
  const own = holding.find((s) => s.end > s.start && MANUAL_LINES.slice(s.start, s.end).some((l, i) => !isComment(l) && re.test(l) && !(s.start + i >= span.start && s.start + i < span.end)));
  if (own) return { span: undefined, why: `the statement stands also under the shallower heading "@ ${own.title}" (line ${String(own.start + 1)})` };
  return { span, why: "" };
}

/** One line `@item …` or `@itemx …` of the manual: the key it names (under one name with the spellings of the code) and whether it continues the item before it. */
const itemLine = (n: number): { key: string; continues: boolean } | undefined => {
  const m = MANUAL_LINES[n]!.match(/^@(itemx?)\s+(.*)$/);
  if (!m) return undefined;
  const rest = (m[2] ?? "").trim();
  const braced = rest.match(/^@(?:kbd|key)\{((?:@.|[^}])*)\}(\s.*)?$/);
  const spelled = braced ? (braced[1] ?? "") : rest.includes(" ") ? rest.slice(0, rest.indexOf(" ")) : rest;
  return { key: sameKey(fromTexinfo(spelled)), continues: m[1] === "itemx" };
};

/** An item of a table of the manual: the keys it names and the names it gives between the braces of `@code`. A line `@itemx` continues the item before it: its key is one of the keys of that item, and the description after the last of these lines is the item's. An `@item` that stands outside a table (`@table … @end table`) is no item. */
type Item = { keys: string[]; codeNames: string[]; line: number };
const itemsOf = (span: Span): Item[] => {
  const out: Item[] = [];
  let inTable = false;
  for (let n = span.start; n < span.end; n++) {
    if (/^@table\b/.test(MANUAL_LINES[n]!)) inTable = true;
    if (/^@end table\b/.test(MANUAL_LINES[n]!)) inTable = false;
    const line = itemLine(n);
    if (!inTable || !line || line.continues) continue;
    const keys = [line.key];
    let last = n;
    while (last + 1 < span.end && itemLine(last + 1)?.continues) { last++; keys.push(itemLine(last)!.key); }
    let end = last + 1;
    while (end < span.end && !/^@item|^@end table/.test(MANUAL_LINES[end]!)) end++;
    const body = MANUAL_LINES.slice(last + 1, end).filter((l) => !isComment(l)).join("\n");
    out.push({ keys, codeNames: [...body.matchAll(/@code\{([^}]+)\}/g)].map((x) => fromTexinfo(x[1] ?? "")), line: n + 1 });
  }
  return out;
};

/** The words that begin a form of T-Lisp and are no function called. */
const NOT_A_FUNCTION_CALLED: ReadonlySet<string> = new Set([
  "progn", "if", "let", "let*", "cond", "when", "unless", "while", "set!", "setq", "condition-case", "unwind-protect",
  "and", "or", "quote", "lambda", "function", "dolist", "async-let", "assert-type", "return-from", "else",
]);
/** Every function a form calls: the head of each list in it, its strings of characters left out. */
const functionsCalledIn = (form: string): string[] =>
  [...form.replace(/"(?:[^"\\]|\\.)*"/g, '""').matchAll(/\(([a-zA-Z0-9_?<>=*+/.!-]+)/g)].map((m) => m[1] ?? "").filter((head) => head !== "" && !NOT_A_FUNCTION_CALLED.has(head));

/** The short name of a function of a module: `stagehand/status/stagehand-status-next` is `stagehand-status-next`. The manual names a command by its short name. */
const shortName = (fn: string): string => fn.slice(fn.lastIndexOf("/") + 1);
/** Whether a list of names holds a function of a form, by its name as the code spells it or by its short name. */
const namesAFunctionOf = (names: string[], forms: string[]): boolean => forms.some((form) => functionsCalledIn(form).some((fn) => names.includes(fn) || names.includes(shortName(fn))));

/** The major modes whose section this piece writes: those with a key of their own that are not of the list of the pieces not landed. */
const LANDED_MODES: string[] = MODES_WITH_KEYS.filter((mode) => !MODES_WITH_KEYS_NOT_LANDED.includes(mode));

describe("#470 — a major mode that has keys of its own has its section in the manual, and its keys are items there", () => {
  test("row 1: the search finds the modes, the bindings, the keymaps and the sections, and the reader keeps the case of a key", () => {
    expect(REGISTERED_MODES.length).toBeGreaterThan(30);
    expect(MODE_BINDINGS.length).toBeGreaterThan(100);
    expect(KEYMAPS.length).toBeGreaterThan(15);
    for (const name of Object.values(KEYMAPS_OF_A_SECTION).flat()) expect(keymapNamed(name)?.keys.length, `the keys of the keymap ${name}`).toBeGreaterThan(0);
    expect(LANDED_MODES).toEqual([...LANDED_MODES].sort());
    expect(LANDED_MODES.length).toBeGreaterThan(5);
    expect(MODES_WITH_KEYS_NOT_LANDED.length).toBeGreaterThan(0);
    expect(sameKey("S"), "S is not s").not.toBe(sameKey("s"));
    expect(sameKey("RET"), "RET is Enter").toBe(sameKey("Enter"));
    expect(itemsOf(sectionOf("grep").span!).map((i) => i.keys.join("/")), "the items of the table of the search").toEqual(["Enter", "n", "p", "g", "q"]);
  });

  test("row 2: every major mode that has a key of its own has ONE section in the manual, save the modes of the piece not landed", () => {
    const missing = LANDED_MODES.map((mode) => ({ mode, ...sectionOf(mode) })).filter((s) => !s.span).map((s) => `${s.mode}: ${s.why}`);
    expect(missing, "major modes with keys of their own and no section").toEqual([]);
    expect(MODES_WITH_KEYS_NOT_LANDED.filter((mode) => !MODES_WITH_KEYS.includes(mode)), "modes of MODES_WITH_KEYS_NOT_LANDED that have no key of their own: the list is to be shortened").toEqual([]);
    const keyless = [...Object.keys(KEYMAPS_OF_A_SECTION), ...MODES_WITH_KEYS_NOT_LANDED].filter((mode) => !REGISTERED_MODES.includes(mode));
    expect(keyless, "names of the tables that are no major mode registered").toEqual([]);
  });

  test("row 3: every key of such a mode is an item of its section, and every item that names the key names a function that a form bound to the key calls", () => {
    const wrong: string[] = [];
    let count = 0;
    for (const mode of LANDED_MODES) {
      const items = itemsOf(sectionOf(mode).span!);
      for (const k of keysOf(mode)) {
        count++;
        const mine = items.filter((i) => i.keys.includes(sameKey(k.key)));
        if (mine.length === 0) wrong.push(`${mode} ${k.key}: no item of its section`);
        else {
          const forms = keysOf(mode).filter((x) => sameKey(x.key) === sameKey(k.key)).map((x) => x.form);
          for (const item of mine) if (!namesAFunctionOf(item.codeNames, forms)) wrong.push(`${mode} ${k.key} (line ${String(item.line)}): its item names none of ${forms.flatMap(functionsCalledIn).join(", ")}`);
        }
      }
    }
    expect(count, "the keys of the modes whose section is written").toBeGreaterThan(60);
    expect(wrong).toEqual([]);
  });

  test("row 4: no item of the section of a mode names a key that is not a key of that mode", () => {
    const stray: string[] = [];
    for (const mode of LANDED_MODES) {
      const bound = new Set(keysOf(mode).map((k) => sameKey(k.key)));
      for (const item of itemsOf(sectionOf(mode).span!)) for (const key of item.keys) if (!bound.has(key)) stray.push(`${mode} line ${String(item.line)}: ${key}`);
    }
    expect(stray, "items of the sections of the modes that name no key of their mode").toEqual([]);
  });

  test("row 5: every keymap initialised under src is classed exactly once, and every name of the tables is in the code", () => {
    const initialised = KEYMAPS.map((k) => k.name);
    const classed = (name: string): number => [...Object.values(KEYMAPS_OF_A_SECTION).flat(), ...KEYMAPS_OF_THE_STATES, ...KEYMAPS_OF_NO_MAJOR_MODE].filter((n) => n === name).length;
    expect(initialised.filter((n) => classed(n) === 0), "keymaps of the source classed nowhere").toEqual([]);
    expect(initialised.filter((n) => classed(n) > 1), "keymaps classed more than once").toEqual([]);
    const stale = [...Object.values(KEYMAPS_OF_A_SECTION).flat(), ...KEYMAPS_OF_THE_STATES, ...KEYMAPS_OF_NO_MAJOR_MODE].filter((n) => !initialised.includes(n));
    expect(stale, "names of the tables that the source does not initialise").toEqual([]);
  });
});
