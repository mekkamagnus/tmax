/**
 * @file manual-minor-modes-470.test.ts
 * @description #470: every minor mode defined in the source has its section in the manual of the editor
 * (`docs/tmax/tmax.texinfo`), with the command that turns it on and off, the lighter the status line shows, and each
 * of its keys as an item that names its command; and every message a section quotes is a message the code prints.
 *
 * A MINOR MODE is defined in the source by `(define-minor-mode "NAME" "DESCRIPTION" ["LIGHTER" [GLOBAL]])` in a file `*.tlisp`
 * or `*.ts` under `src`, on a line that is not a comment (the reader of row 4 of `manual-keys-470.test.ts`): its LIGHTER is the
 * third argument, or its name when none is given. The FILE of a mode is the file of that call; its COMMANDS are the functions the
 * file defines (`(defun NAME` …): the one that turns it on and off is `NAME-mode`, and `global-NAME-mode`, when the file defines
 * it, turns it on and off in every buffer.
 *
 * A KEY OF A MODE is read from the code in two ways:
 * - by a binding whose form calls a function the file of the mode defines: `(key-bind "KEY" "FORM" "STATE" ["MAJOR-MODE"])` in
 *   a file `*.tlisp` under `src/tlisp/core`, on a line that is not a comment (every call of a line is read); a form names a function
 *   by its name as the code spells it or by its short name (`fikra-start` for `fikra/skills/fikra-start`). The COMMANDS of the key
 *   are the functions of its form that the file of the mode defines;
 * - by the keymap a call `(minor-mode-set-keymap "NAME" "KEYMAP")` attaches to it (none on `main` `730030b7`): a key of such a
 *   keymap (`keymap-init "KEYMAP"` then `keymap-set-key` lines below it in the same function) is bound in the state of the buffer,
 *   which no binding tells (its state is "").
 *
 * A mode has a SECTION in the manual when the deepest span of a heading (`@chapter`, `@section`, `@subsection`, …) that holds its
 * STATEMENT — the words `minor mode` followed by `@code{NAME}` — is ONE, and no shallower heading holds a statement of its own
 * outside it. The words can be cut by the end of a line. The statement is read OUTSIDE the items of the tables (from a line `@item`
 * to the line before the next `@item` or `@end table`): a statement in an item of the section "Minor Modes" (a list of the modes and
 * their commands) is not the section of a mode. A comment of texinfo (`@c …`, `@comment …`) is read as nothing. Several modes can
 * share one section (the modes that change how a line is drawn): each has its own paragraph there.
 * In the PARAGRAPHS OF THE MODE — the paragraph that holds its statement and those after it, up to the paragraph that holds the statement
 * of another mode; a blank line or a table ends a paragraph — the manual names the command `@code{NAME-mode}` of every mode and, when the
 * file defines it, `@code{global-NAME-mode}`, and quotes the lighter of the mode in `@samp{…}`. A command or a lighter written in the
 * paragraph of another mode of the same section does not count (round 1 of the piece named that gap). `@code{NAME-mode}` is not
 * `@code{global-NAME-mode}`, and a longer name is neither.
 * A TABLE OF KEYS is introduced by `@table @kbd` (or `@table @key`); a table introduced by another mark tells no key. A key is written
 * whole on the line of its item, between `@kbd{…}` or `@key{…}` or as the first word, and keeps its case and its characters; a line
 * `@itemx` that follows an item line at once continues that item. Enter, Tab and Escape are read under one name whatever their
 * spelling. When the keys of a table are bound in a state that is not `normal`, the text that leads into the table says it
 * (`@code{STATE} state`), and a table that says a state tells the keys of that state alone.
 *
 * A MESSAGE is what a section quotes in `@code{…}` and what begins with one of the words of `MESSAGE_STARTS`, or what comes right
 * after the word `says` (in `@code{…}` or `@samp{…}`): a note of the status line, a question of the minibuffer, a line of a buffer.
 * The code prints a message by a call of `editor-set-status`, `message`, `completing-read`, `read-from-minibuffer`, `read-string` or
 * `buffer-append` in a file `*.tlisp` under `src/tlisp/core`: a message is PRINTED when it equals a sequence of the literals of one
 * call (each kept or left out), and between two parts of the manual that a `@var{…}` separates stands exactly one GAP (a value the
 * call computes); a directive `%s` or `%d` of a literal is a GAP too (the reader knows these two directives alone). A message the
 * code of TypeScript writes stands in `WRITTEN_ELSEWHERE` with the reason. The reader cannot tell two literals of two branches
 * apart, and does not tell which command prints a message: that limit is named here.
 *
 * Rows:
 * - Row 1: the search finds the modes, the bindings, the keymaps, the sections and the messages of the code (the row cannot pass on
 *   nothing); the reader keeps the case of a key, and its readers prove themselves.
 * - Row 2: every minor mode defined under `src` has ONE section in the manual whose paragraphs of the mode name its command, its
 *   command for every buffer when the file defines one, and quote its lighter (the twenty-four on `main` `730030b7`; the four that
 *   were named before this piece are held as the twenty that were not); and a paragraph holds the statement of ONE mode.
 * - Row 4b: every message that `MESSAGES_OF` names by mode is quoted in the paragraphs of that mode right after the act that
 *   prints it (the next `says` after the act), and every message that `MESSAGE_OF_ITEM` names by key is quoted in the item of that
 *   key after its act: a message printed by another command, or by another act of the same mode, does not stand for it (rounds 2
 *   and 3 of the piece named those gaps).
 * - Row 3: every key of a minor mode is an item of a table of keys in the section of its mode, and the item names, in `@code{…}`, the
 *   function of the mode that its key runs; a table says the state of its keys when it is not `normal`, and tells one state; no item
 *   of the section of a mode names a key that is not a key of that mode; no item stands outside a table, no `@itemx` apart from every
 *   item, and no words stand after the key on the line of an item.  What the item SAYS of the command is read by a reader, not by
 *   this test.
 * - Row 4: every message the section of a minor mode quotes is printed by the code, or is written by the code of TypeScript as
 *   `WRITTEN_ELSEWHERE` says; a prompt quoted in `@samp{…}`, and every sample quoted after the verb `asks` (with or without its
 *   colon), is a literal of a call that asks.
 *
 * THE LIMITS OF THIS FILE, named here (round 1 of the piece named them):
 * - The registry of the modes is the SEARCH of the source, as in `manual-keys-470.test.ts`. A mode that the search loses (a definition
 *   rewritten in a shape the pattern does not read) is lost by this file and by that one alike: row 1 holds lower bounds only, and no
 *   row can see what is not there. The registry of a RUNNING editor (`(minor-mode-list-all)`: 23 modes on this head, the file of
 *   `which-key` being loaded by nothing) is read by the census of the piece, not here. A minor mode defined later is seen by both files
 *   until it is named in the manual.
 * - A message is recognised by its first word (`MESSAGE_STARTS`) or by the verb before it (`says`, `gives the error`, `is refused with`);
 *   a quote that begins with another word and follows another verb is not read. The file does not tell WHICH command prints a message
 *   in general: a message printed anywhere in the core satisfies row 4 for a quote. The messages that must stand in the paragraphs of
 *   a mode, or in the item of a key, are the ones named by hand in `MESSAGES_OF` and `MESSAGE_OF_ITEM` (and the mutations of the
 *   script of the piece): a quote outside those lists can be a message of another command.
 */

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const REPO = join(import.meta.dir, "../..");
const MANUAL_LINES = readFileSync(join(REPO, "docs/tmax/tmax.texinfo"), "utf8").split("\n");

/** Every file under a folder of the repository, by a walk. */
function walk(rel: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(REPO, rel))) {
    const p = `${rel}/${name}`;
    if (statSync(join(REPO, p)).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** The lines of a file of the repository, its lines of comment removed (a line whose first character is `;`), with the number of each line kept. */
function sourceLines(rel: string): { text: string; line: number }[] {
  return readFileSync(join(REPO, rel), "utf8").split("\n").map((text, i) => ({ text, line: i + 1 })).filter((l) => !/^\s*;/.test(l.text));
}

const CORE_FILES = walk("src/tlisp/core").filter((f) => f.endsWith(".tlisp"));
const SOURCE_FILES = walk("src").filter((f) => f.endsWith(".tlisp") || f.endsWith(".ts"));

// ---- the modes, their commands and their keys -------------------------------------------------------------------------------------------------
const STRING = `"((?:[^"\\\\]|\\\\.)*)"`;
const fromSource = (s: string): string => s.replace(/\\(.)/g, "$1");

type Mode = { name: string; description: string; lighter: string; global: boolean; file: string; line: number; commands: string[] };
/** Every minor mode defined under `src`; `commands` are the functions its file defines. */
const MODES: Mode[] = SOURCE_FILES.flatMap((file) => {
  const lines = sourceLines(file);
  return lines.flatMap(({ text, line }, i) => {
    if (!/^\(define-minor-mode\s+"/.test(text)) return [];
    // the call is read from its line and the three lines after it (a definition can be cut by the ends of its lines); the description
    // and the lighter are the two strings that follow the name
    const m = lines.slice(i, i + 4).map((l) => l.text).join(" ").match(/\(define-minor-mode\s+"([a-z0-9-]+)"(?:\s+"((?:[^"\\]|\\.)*)")?(?:\s+"((?:[^"\\]|\\.)*)")?/);
    if (!m) return [];
    const name = m[1]!;
    return [{ name, description: fromSource(m[2] ?? ""), lighter: fromSource(m[3] ?? name), global: false, file, line, commands: [] }];
  });
}).sort((a, b) => a.name.localeCompare(b.name));
for (const mode of MODES) {
  mode.commands = sourceLines(mode.file).flatMap(({ text }) => [text.match(/^\(defun ([a-zA-Z0-9_/?-]+)/)?.[1] ?? ""].filter((n) => n !== ""));
}

const NOT_A_FUNCTION_CALLED: ReadonlySet<string> = new Set([
  "progn", "if", "let", "let*", "cond", "when", "unless", "while", "set!", "setq", "condition-case", "unwind-protect",
  "and", "or", "quote", "lambda", "function", "dolist", "async-let", "assert-type", "return-from", "else", "require-module",
]);
/** Every function a form calls: the head of each list in it, its strings of characters left out. */
const functionsCalledIn = (form: string): string[] =>
  [...form.replace(/"(?:[^"\\]|\\.)*"/g, '""').matchAll(/\(([a-zA-Z0-9_?<>=*+/.!-]+)/g)].map((m) => m[1] ?? "").filter((head) => head !== "" && !NOT_A_FUNCTION_CALLED.has(head));
/** The short name of a function of a module: `fikra/skills/fikra-skill-prompt` is `fikra-skill-prompt`. */
const shortName = (fn: string): string => fn.slice(fn.lastIndexOf("/") + 1);
/** The functions of a form that the file of the mode defines. */
const commandsOf = (form: string, mode: Mode): string[] => functionsCalledIn(form).filter((fn) => mode.commands.includes(fn) || mode.commands.includes(shortName(fn)));

const BINDING = new RegExp(`\\(key-bind ${STRING}\\s+${STRING}(?:\\s+"([^"]*)")?(?:\\s+"([^"]*)")?`, "g");
/** Every binding of the core: the key, the form, the state, the major mode ("" when none is named). */
type Binding = { key: string; form: string; state: string; mode: string } & { file: string; line: number };
const MODE_BINDINGS: Binding[] = CORE_FILES.flatMap((file) =>
  sourceLines(file).flatMap(({ text, line }) =>
    [...text.matchAll(BINDING)].map((m) => ({ key: fromSource(m[1]!), form: m[2]!, state: m[3] ?? "", mode: m[4] ?? "", file, line })),
  ),
);

type Key = { key: string; form: string } & { file: string; line: number };
type Keymap = { name: string; keys: Key[] } & { file: string; line: number };
/** On a line of the source: an initialisation of a keymap, or a key set in a keymap (every one of them is read, in the order of the line). */
const KEYMAP_EVENT = new RegExp(`keymap-init "([^"]*)"|\\((?:editor\\/keymaps\\/)?keymap-set-key\\s+[a-zA-Z0-9_/?*-]+\\s+${STRING}\\s+${STRING}`, "g");
/** Every keymap initialised under `src`, with the keys set in it: a `keymap-set-key` line belongs to the nearest `keymap-init` above it in the file. */
const KEYMAPS: Keymap[] = (() => {
  const out = new Map<string, Keymap>();
  for (const file of SOURCE_FILES) {
    let current: Keymap | undefined;
    for (const { text, line } of sourceLines(file)) {
      if (/^\s*\(defun /.test(text)) current = undefined;
      for (const m of text.matchAll(KEYMAP_EVENT)) {
        if (m[1] !== undefined) {
          const name = m[1];
          if (!out.has(name)) out.set(name, { name, file, line, keys: [] });
          current = out.get(name);
          continue;
        }
        if (current) current.keys.push({ key: fromSource(m[2]!), form: m[3]!, file, line });
      }
    }
  }
  return [...out.values()];
})();
const keymapNamed = (name: string): Keymap | undefined => KEYMAPS.find((k) => k.name === name);
/** Every keymap a call `(minor-mode-set-keymap "MODE" "KEYMAP")` under `src` attaches to a minor mode (none on `main` `730030b7`). */
const MINOR_MODE_KEYMAPS: { mode: string; keymap: string }[] = SOURCE_FILES.flatMap((file) =>
  sourceLines(file).flatMap(({ text }) => [text.match(/\((?:editor\/api\/)?minor-mode-set-keymap\s+"([a-z0-9-]+)"\s+"([^"]*)"/)?.slice(1)].filter((m): m is string[] => m !== undefined).map((m) => ({ mode: m[0]!, keymap: m[1]! }))),
);

/** A key of a minor mode with the place it comes from: `by` is the name of its keymap, or `(key-bind)` for a binding that calls a command of the mode. */
type ModeKey = { key: string; form: string; state: string; commands: string[]; by: string };
const keysOf = (mode: Mode): ModeKey[] => [
  ...MODE_BINDINGS.filter((b) => commandsOf(b.form, mode).length > 0).map((b) => ({ key: b.key, form: b.form, state: b.state, commands: commandsOf(b.form, mode), by: "(key-bind)" })),
  ...MINOR_MODE_KEYMAPS.filter((k) => k.mode === mode.name).flatMap((k) => (keymapNamed(k.keymap)?.keys ?? []).map((x) => ({ key: x.key, form: x.form, state: "", commands: commandsOf(x.form, mode), by: k.keymap }))),
];

// ---- the sections of the manual ---------------------------------------------------------------------------------------------------------------
/** The keys the manual and the code spell under one name; every other key keeps its case and its characters (`S` is not `s`). */
const sameKey = (key: string): string => {
  if (key === "Enter" || key === "RET" || key === "Return") return "Enter";
  if (key === "Tab" || key === "TAB") return "Tab";
  if (key === "Escape" || key === "ESC" || key === "Esc") return "Escape";
  return key;
};

/** The spelling of texinfo read back: `@@` is `@`, `@{` is `{`, `@}` is `}`. */
const fromTexinfo = (s: string): string => s.replace(/@([@{}])/g, "$1");
/** A comment of texinfo: `@c …` or `@comment …`, a whole line or the end of a line. A line of comment is read as nothing. */
const COMMENT = /@(c|comment)(\s|$).*$/;
const isComment = (l: string): boolean => /^@(c|comment)(\s|$)/.test(l);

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
/** The lines of a text without their comments, joined: a statement or a message can be cut by the end of a line. */
const textOf = (lines: string[]): string => lines.filter((l) => !isComment(l)).map((l) => l.replace(COMMENT, "")).join("\n");
/** The lines of a text that stand OUTSIDE the items of its tables (an item runs from its line `@item` to the line before the next `@item` or `@end table`): a statement or a command in an item is the line of a list, not the text of the section. */
const outsideItems = (lines: string[]): string[] => {
  const out: string[] = [];
  let inItem = false;
  for (const l of lines) {
    if (/^@end table\b/.test(l)) inItem = false;
    else if (/^@item\b/.test(l)) inItem = true;
    if (!inItem) out.push(l);
  }
  return out;
};
/** The statement of a mode: the words `minor mode` followed by `@code{NAME}` (`minor modes @code{…}` is a list, not the statement; the words can be cut by the end of a line). */
const statementOf = (mode: string): RegExp => new RegExp(`\\bminor\\s+mode\\s+@code\\{${mode}\\}`);
/** The command of a mode in the manual: `@code{NAME-mode}` whole (not `global-NAME-mode`, not a longer name). */
const codeNamed = (name: string): RegExp => new RegExp(`@code\\{${name}\\}`);
/** The text of the span, outside the items of its tables. */
const outsideOf = (span: Span): string => textOf(outsideItems(MANUAL_LINES.slice(span.start, span.end)));
/** The paragraphs of a span outside its tables: the lines between two blank lines, a comment of texinfo being nothing, each joined by one space. A table of keys stands apart. */
const paragraphsOf = (span: Span): string[] => {
  const out: string[] = [];
  let current: string[] = [];
  const flush = (): void => { if (current.length > 0) out.push(textOf(current).replace(/\s+/g, " ")); current = []; };
  let inTable = false;
  for (const l of MANUAL_LINES.slice(span.start, span.end)) {
    if (/^@table\b/.test(l)) { flush(); inTable = true; continue; }
    if (/^@end table\b/.test(l)) { inTable = false; continue; }
    if (inTable) continue;
    if (l.trim() === "") { flush(); continue; }
    if (isComment(l)) continue;
    current.push(l);
  }
  flush();
  return out;
};
/**
 * The text of a mode in its section: the paragraph that holds its statement and the paragraphs after it, up to the paragraph that holds
 * the statement of ANOTHER mode (undefined when the mode has no section). A command or a lighter written in the paragraph of another
 * mode of the same section does not count for this one.
 */
function ownTextOf(mode: string): string | undefined {
  const span = sectionOf(mode).span;
  if (!span) return undefined;
  const paragraphs = paragraphsOf(span);
  const at = paragraphs.findIndex((p) => statementOf(mode).test(p));
  if (at < 0) return "";
  const others = MODES.filter((m) => m.name !== mode).map((m) => statementOf(m.name));
  const end = paragraphs.findIndex((p, i) => i > at && others.some((re) => re.test(p)));
  return paragraphs.slice(at, end < 0 ? undefined : end).join("\n");
}
/** The section of a mode: the deepest span that holds its statement, when exactly one does and no shallower heading holds a statement of its own outside it; else undefined (and `why` says which). */
function sectionOf(mode: string): { span: Span | undefined; why: string } {
  const re = statementOf(mode);
  const holding = SPANS.filter((s) => re.test(outsideOf(s)));
  if (holding.length === 0) return { span: undefined, why: "no heading of the manual holds the statement of the mode" };
  const deepest = Math.max(...holding.map((s) => s.level));
  const found = holding.filter((s) => s.level === deepest);
  if (found.length !== 1) return { span: undefined, why: `${found.length} headings hold the statement of the mode (${found.map((s) => `@ ${s.title} (line ${String(s.start + 1)})`).join("; ")})` };
  const span = found[0]!;
  // a shallower heading that holds a statement of its own: one on a line of its span OUTSIDE the section
  for (const s of holding) {
    if (s.level >= span.level) continue;
    const outside = textOf(outsideItems([...MANUAL_LINES.slice(s.start, span.start), ...MANUAL_LINES.slice(span.end, s.end)]));
    if (re.test(outside)) return { span: undefined, why: `the statement stands also under the shallower heading "@ ${s.title}" (line ${String(s.start + 1)})` };
  }
  return { span, why: "" };
}

/**
 * One line `@item …` or `@itemx …` of the manual: the key it names (under one name with the spellings of the code), whether it
 * continues the item before it, and what stands after the key on the line ("" when nothing). The key is written WHOLE on the line:
 * between `@kbd{…}` or `@key{…}` with nothing after the closing brace, or alone as a bare word (a description begins on the next
 * line). Words after the key are refused by row 3: a description on the line of the item is read by no row.
 */
const itemLine = (n: number): { key: string; continues: boolean; stray: string } | undefined => {
  const m = MANUAL_LINES[n]!.match(/^@(itemx?)\s+(.*)$/);
  if (!m) return undefined;
  const rest = (m[2] ?? "").trim();
  const braced = rest.match(/^@(?:kbd|key)\{((?:@.|[^}])*)\}(\s.*)?$/);
  if (braced) return { key: sameKey(fromTexinfo(braced[1] ?? "")), continues: m[1] === "itemx", stray: (braced[2] ?? "").trim() };
  const cut = rest.indexOf(" ");
  return { key: sameKey(fromTexinfo(cut < 0 ? rest : rest.slice(0, cut))), continues: m[1] === "itemx", stray: cut < 0 ? "" : rest.slice(cut + 1).trim() };
};

/** An item of a table of keys of the manual: the keys it names, the names it gives between the braces of `@code`, the number of its table in the section (-1 outside a table), the text that leads into its table ("" outside a table), what is wrong with its place ("" when nothing), and the text of its body, its blanks made one. */
type Item = { keys: string[]; codeNames: string[]; line: number; table: number; leadIn: string; wrong: string; body: string };
const itemsOf = (span: Span): Item[] => {
  const out: Item[] = [];
  let inTable = -1;
  let table = 0;
  // the first line of the text that leads into the table being read: the line after the table before it, or the heading
  let leadFrom = span.start;
  // whether the line stands in a table that is no table of keys (introduced by another mark): its items are not read
  let otherTable = false;
  for (let n = span.start; n < span.end; n++) {
    if (/^@table\b/.test(MANUAL_LINES[n]!)) { otherTable = !/^@table @(?:kbd|key)\b/.test(MANUAL_LINES[n]!); if (!otherTable) inTable = table++; }
    if (/^@end table\b/.test(MANUAL_LINES[n]!)) { otherTable = false; inTable = -1; leadFrom = n + 1; }
    const line = otherTable ? undefined : itemLine(n);
    if (!line) continue;
    // a continuation that follows an item line at once is read with that item
    if (line.continues && itemLine(n - 1)) continue;
    const keys = [line.key];
    // what stands after the key on the line of the item or on a line that continues it
    const strays = [line.stray];
    let last = n;
    while (last + 1 < span.end && itemLine(last + 1)?.continues) { last++; keys.push(itemLine(last)!.key); strays.push(itemLine(last)!.stray); }
    let end = last + 1;
    while (end < span.end && !/^@item|^@end table/.test(MANUAL_LINES[end]!)) end++;
    const body = textOf(MANUAL_LINES.slice(last + 1, end));
    const wrong = [line.continues ? "an @itemx apart from every item" : "", inTable < 0 ? "an item outside a table" : "", ...strays.filter((s) => s !== "").map((s) => `words after the key on its line: "${s}"`)].filter((w) => w !== "").join(", ");
    out.push({ keys, codeNames: [...body.matchAll(/@code\{([^}]+)\}/g)].map((x) => fromTexinfo(x[1] ?? "")), line: n + 1, table: inTable, leadIn: inTable < 0 ? "" : textOf(MANUAL_LINES.slice(leadFrom, n)), wrong, body: body.replace(/\s+/g, " ") });
  }
  return out;
};

// ---- the messages the code prints -----------------------------------------------------------------------------------------------------
const PRINTING_HEADS = ["(editor-set-status", "(message ", "(completing-read", "(read-from-minibuffer", "(read-string ", "(buffer-append"];
/** The balanced form that begins at `at` in `text` (a string or a comment of a line is skipped). */
function formAt(text: string, at: number): string {
  let depth = 0;
  for (let end = at; end < text.length; end++) {
    const ch = text[end];
    if (ch === '"') { end++; while (end < text.length && text[end] !== '"') end += text[end] === "\\" ? 2 : 1; continue; }
    if (ch === ";") { while (end < text.length && text[end] !== "\n") end++; continue; }
    if (ch === "(") depth++;
    if (ch === ")") { depth--; if (depth === 0) return text.slice(at, end + 1); }
  }
  return text.slice(at);
}
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A literal of T-Lisp as the reader reads it: `\\n` is a line break, `\\t` a tab, another letter after a backslash is that letter. */
const literalOf = (s: string): string => s.replace(/\\(.)/g, (_, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : c));
/** What stands between two literals of a call in the list of the messages of the code: a value the call computes. */
const GAP = "\u0001";
/** Every sequence in order of the literals of every call that prints in the core (each literal kept or left out: a call with branches prints several messages), its literals joined by GAP: what stands between two literals of the code is a value the call computes (a `@var{…}` of the manual stands there). A line break is no part of a message. A call of more than twelve literals gives its runs of six consecutive literals only. */
const PRINTED: string[] = CORE_FILES.flatMap((file) => {
  const text = readFileSync(join(REPO, file), "utf8");
  return PRINTING_HEADS.flatMap((head) => {
    const out: string[] = [];
    for (let from = text.indexOf(head); from >= 0; from = text.indexOf(head, from + head.length)) {
      const literals = [...formAt(text, from).matchAll(new RegExp(STRING, "g"))].map((m) => literalOf(m[1]!).replace(/\n/g, "").replace(/%[sd]/g, GAP));
      if (literals.length > 12) {
        for (let i = 0; i < literals.length; i++) for (let j = i; j < Math.min(literals.length, i + 6); j++) out.push(literals.slice(i, j + 1).join(GAP));
        continue;
      }
      for (let mask = 1; mask < 2 ** literals.length; mask++) out.push(literals.filter((_, k) => (mask & (1 << k)) !== 0).join(GAP));
    }
    return out;
  });
});
/** Whether a message of the code (a sequence of literals of one call) says what the manual quotes: each `@var{…}` or `@dots{}` of the manual stands for a GAP or for nothing, and a GAP can stand between two parts of the manual too (a branch of the call holds the value). */
const PLACEHOLDER = /@var\{[^}]*\}|@dots\{\}/;
/** Whether a message of the code (a sequence of literals of one call) says what the manual quotes: between two parts of the manual stands exactly one GAP (a value the call computes); a placeholder at the END of the manual's message stands for a GAP or for nothing. */
const says = (printed: string, quoted: string): boolean => {
  const parts = quoted.split(PLACEHOLDER);
  // a placeholder at an end leaves an empty part there: it stands for a GAP or for nothing
  const atStart = parts.length > 1 && parts[0] === "";
  const atEnd = parts.length > 1 && parts[parts.length - 1] === "";
  const middle = parts.slice(atStart ? 1 : 0, atEnd ? parts.length - 1 : undefined);
  // after a space of a part of the manual a GAP can stand too: a branch of a call can hold the next word whole
  const pattern = (atStart ? `${GAP}?` : "") + middle.map((part) => escapeRe(part).replace(/ /g, ` ${GAP}?`)).join(GAP) + (atEnd ? `${GAP}?` : "");
  return new RegExp(`^${pattern}$`).test(printed);
};

/** The words a message quoted in the manual begins with: a note of the status line, a refusal of a primitive, a line of a buffer. */
const MESSAGE_STARTS = /^(Fikra|Snippet|Buffer |Unbound |Failed|Welcome|minor-mode-[a-z-]+: |global-minor-mode-[a-z-]+: |No |Not |Undefined|Unknown)/;
/** A message the manual quotes that no ONE call of the core prints, with why; a message written by the code of TypeScript names no file. */
const WRITTEN_ELSEWHERE: Readonly<Record<string, { file: string; why: string }>> = {
  "Buffer is read-only": { file: "", why: "the refusal of a change in a read-only buffer is written by the code of TypeScript (buffer-ops), not by a call of T-Lisp" },
  "[TL1001] Undefined symbol: word-before-cursor": { file: "", why: "the note of an error of the interpreter is written by the code of TypeScript (the evaluator), not by a call of T-Lisp" },
  "[TL1001] Undefined symbol: global-relative-line-numbers-mode": { file: "", why: "the note of an error of the interpreter is written by the code of TypeScript (the evaluator), not by a call of T-Lisp" },
  "Undefined symbol: which-key-mode": { file: "", why: "the error of the interpreter for a name that nothing defines is written by the code of TypeScript (the evaluator), not by a call of T-Lisp" },
  "minor-mode-toggle: unknown mode 'which-key'": { file: "", why: "the refusal of a primitive for a name that is not registered is written by the code of TypeScript (minor-mode-ops), not by a call of T-Lisp" },
};
/**
 * Every message the span quotes, its lines joined by a space (a message can be cut by the end of a line). Two ways of recognising
 * one: (1) a quote in `@code{…}` that begins with a word of `MESSAGE_STARTS` and holds a space or begins with a capital (a name of
 * one command is no message); (2) a quote in `@code{…}` or in `@samp{…}` that comes right after the word `says` or `saying`.
 */
const messagesOf = (span: Span): string[] => {
  const text = textOf(MANUAL_LINES.slice(span.start, span.end)).replace(/\s+/g, " ");
  const byItsFirstWord = [...text.matchAll(/@code\{((?:@var\{[^}]*\}|@dots\{\}|@.|[^{}])*)\}/g)]
    .map((m) => fromTexinfo(m[1] ?? "").replace(/^\s+/, ""))
    .filter((c) => (c.includes(" ") || /^[A-Z]/.test(c)) && MESSAGE_STARTS.test(c));
  // a refusal of a primitive is written in the manual as what a call `is refused with`, an error as what a call `gives`
  const afterSays = [...text.matchAll(/(?:\bsay(?:s|ing)|\bgives the error|\bis refused with) @(?:code|samp)\{((?:@var\{[^}]*\}|@.|[^{}])*)\}/g)].map((m) => fromTexinfo(m[1] ?? "").replace(/^\s+/, ""));
  return [...byItsFirstWord, ...afterSays];
};
/** Whether the code prints a message the manual quotes. */
const printedSomewhere = (quoted: string): boolean => {
  // the first word of the message (with the space after it): every literal of the code that begins a such message begins with it
  const first = quoted.split(/@var\{|@dots\{/)[0] ?? "";
  const word = first.includes(" ") ? first.slice(0, first.indexOf(" ") + 1) : first;
  return PRINTED.some((p) => p.startsWith(word) && says(p, quoted));
};
/** The heads of the calls that ask a question in the minibuffer. */
const ASKING_HEADS = ["(completing-read", "(read-from-minibuffer", "(read-string "];
/** Every literal of the calls of the core that ask a question, their ends blank: the prompts the code opens. */
const PROMPT_LITERALS: string[] = CORE_FILES.flatMap((file) => {
  const text = readFileSync(join(REPO, file), "utf8");
  return ASKING_HEADS.flatMap((head) => {
    const out: string[] = [];
    for (let from = text.indexOf(head); from >= 0; from = text.indexOf(head, from + head.length)) out.push(...[...formAt(text, from).matchAll(new RegExp(STRING, "g"))].map((m) => literalOf(m[1]!).replace(/\s+$/, "")));
    return out;
  });
});
/** Every prompt the span quotes in `@samp{…}`: a text that ends with a colon and the blank the code prints after it (a sample such as `* Name::` is no prompt). */
const literalPromptsOf = (span: Span): string[] => [...textOf(MANUAL_LINES.slice(span.start, span.end)).replace(/\s+/g, " ").matchAll(/@samp\{([^{}]*: )\}/g)].map((m) => fromTexinfo(m[1] ?? "").replace(/\s+$/, ""));
/** Every sample the span quotes in `@samp{…}` right after the verb `asks`, with or without a colon: the manual writes a prompt of the minibuffer so, and a prompt written without its colon must be seen too. */
const askedPromptsOf = (span: Span): string[] => [...textOf(MANUAL_LINES.slice(span.start, span.end)).replace(/\s+/g, " ").matchAll(/\basks (@samp\{((?:@var\{[^}]*\}|[^{}])*)\})/g)].map((m) => fromTexinfo(m[2] ?? "").replace(/\s+$/, ""));
/**
 * The messages a mode must quote in the PARAGRAPHS of the mode, and those an item of its table must quote: a message printed by another
 * command does not stand for one of these (round 2 of the piece: the start message of Fikra replaced by its stop message in an item passed).
 */
/**
 * The messages a mode must quote in the PARAGRAPHS of the mode, and those an item of its table must quote, each tied to the ACT that
 * prints it: the words from the act to the NEXT `says` (a message printed by another command does not stand for one of these, and a
 * message of another act of the same mode does not either: rounds 2 and 3 of the piece named both gaps). Each entry is the pattern and
 * the words of its row when it is not found.
 */
const UNTIL_SAYS = "(?:(?!says )[\\s\\S])*?says ";
const saidAfter = (act: string, quote: string): RegExp => new RegExp(`${act}${UNTIL_SAYS}${quote}`);
const MESSAGES_OF: Readonly<Record<string, readonly [RegExp, string][]>> = {
  "relative-line-numbers": [[saidAfter("@code\\{:set rnu\\} the status line", "@samp\\{\\[TL1001\\] Undefined symbol:\\s+global-relative-line-numbers-mode\\}"), "with :set rnu the status line says the error of the absent function"]],
  snippet: [[saidAfter("@kbd\\{Tab\\} after the abbreviation inserts", "@samp\\{\\[TL1001\\] Undefined symbol: word-before-cursor\\}"), "Tab after the abbreviation, then the error"]],
  "wiki-link-complete": [[saidAfter("@kbd\\{Enter\\} on a note writes a link", "@code\\{Linked: @var\\{name\\}\\}"), "Enter on a note, then Linked"], [saidAfter("@code\\{\\+ Create\\} stands", "@code\\{Created note: @var\\{name\\}\\}"), "+ Create, then Created note"]],
  "read-only": [[saidAfter("write nothing and the status line", "@code\\{Buffer is read-only\\}"), "the keys that write nothing, then Buffer is read-only"]],
  fikra: [[saidAfter("@code\\{fikra-mode\\}: it starts the assistant or stops it", "@code\\{Fikra mode started \\(@var\\{backend\\}\\)\\} and @code\\{Fikra mode stopped\\}"), "fikra-mode, then its two messages"], [saidAfter("When the backend chosen is not on the machine the status line", "@code\\{Fikra: backend @var\\{name\\} not available\\}"), "a backend not on the machine, then its message"], [/with no backend at all @code\{Fikra: no AI backends found\}/, "no backend at all, then its message"]],
  "which-key": [[/@code\{\(which-key-mode\)\} gives the error @code\{Undefined symbol: which-key-mode\}/, "the call, then its error"], [/@code\{\(minor-mode-toggle "which-key"\)\} is refused with @samp\{minor-mode-toggle: unknown mode 'which-key'\}/, "the call refused, then the refusal"]],
};
const MESSAGE_OF_ITEM: Readonly<Record<string, Readonly<Record<string, readonly [RegExp, string]>>>> = {
  fikra: {
    "SPC a a": [saidAfter("Start Fikra and open its conversation buffer \\(@code\\{fikra-start\\}\\): the status line", "@code\\{Fikra mode started \\(@var\\{backend\\}\\)\\}"), "Start Fikra, then the message of the start"],
    "SPC a q": [saidAfter("Stop Fikra \\(@code\\{fikra-stop\\}\\): the status line", "@samp\\{Fikra mode stopped\\}"), "Stop Fikra, then the message of the stop"],
  },
};

describe("#470 — every minor mode has its section in the manual, its keys are items there, and its messages are printed by the code", () => {
  test("row 1: the search finds the modes, the bindings, the keymaps, the sections and the messages of the code, and the reader keeps the case of a key", () => {
    expect(MODES.length).toBeGreaterThan(20);
    expect(MODE_BINDINGS.length).toBeGreaterThan(300);
    expect(KEYMAPS.length).toBeGreaterThan(15);
    expect(PRINTED.length).toBeGreaterThan(1000);
    expect(MODES.map((m) => m.name)).toEqual([...new Set(MODES.map((m) => m.name))]);
    // every mode has its command in its file, and the modes whose file defines a command for every buffer are told apart
    for (const mode of MODES) expect(mode.commands, `${mode.name}: the functions its file defines`).toContain(`${mode.name}-mode`);
    expect(MODES.filter((m) => m.commands.includes(`global-${m.name}-mode`)).length, "the modes with a command for every buffer").toBeGreaterThan(15);
    expect(MODES.filter((m) => !m.commands.includes(`global-${m.name}-mode`)).map((m) => m.name).length, "the modes with no command for every buffer").toBeGreaterThan(1);
    // the keys of the modes: read from the bindings that call a command of the file of a mode
    const keys = MODES.flatMap((mode) => keysOf(mode).map((k) => `${mode.name} ${k.key}`));
    expect(keys.length, "the keys of the minor modes").toBeGreaterThan(2);
    expect(keys).toContain("visual-line SPC v");
    expect(sameKey("S"), "S is not s").not.toBe(sameKey("s"));
    expect(sameKey("RET"), "RET is Enter").toBe(sameKey("Enter"));
    // every keymap attached to a minor mode by a call of the code is read with its keys
    for (const k of MINOR_MODE_KEYMAPS) expect(keymapNamed(k.keymap)?.keys.length, `the keys of the keymap ${k.keymap} of ${k.mode}`).toBeGreaterThan(0);
    // the reader of the messages proves itself: one message the code prints, one with a value it computes, and two it does not
    expect(printedSomewhere("Fikra mode stopped"), "the code prints Fikra mode stopped").toBe(true);
    expect(printedSomewhere("Fikra mode started (@var{backend})"), "the code prints Fikra mode started with a value after").toBe(true);
    expect(printedSomewhere("Fikra mode stopped now"), "the code does not print Fikra mode stopped now").toBe(false);
    expect(printedSomewhere("Fikra mode started ("), "a message that stops before the value the code prints is not printed").toBe(false);
    expect(messagesOf(SPANS.find((s) => s.title === "The Keys SPC a: Fikra")!).length, "the messages the table of the keys of Fikra quotes").toBeGreaterThan(5);
    // the reader of the comments and of the statement proves itself
    expect(textOf(["No action. @c @code{visual-line-mode}", "@comment a whole line", "@code{x}"]), "a comment at the end of a line, and a line of comment, are read as nothing").toBe("No action. \n@code{x}");
    expect(statementOf("overwrite").test("minor\nmode @code{overwrite}"), "the words of a statement can be cut by the end of a line").toBe(true);
    expect(statementOf("overwrite").test("major mode @code{overwrite}"), "a major mode is not the statement of a minor mode").toBe(false);
    expect(statementOf("overwrite").test("The minor modes @code{overwrite} and @code{subword}"), "a list of modes is not the statement of one").toBe(false);
    expect(statementOf("overwrite").test("minor mode @code{overwrite-mode}"), "the command is not the mode").toBe(false);
    // the reader of the command proves itself: the command of the mode is not the command for every buffer, and a longer name is neither
    expect(codeNamed("overwrite-mode").test("The command @code{overwrite-mode} turns it on"), "the command of the mode is named").toBe(true);
    expect(codeNamed("overwrite-mode").test("@code{global-overwrite-mode}"), "the command for every buffer does not name the command of the buffer").toBe(false);
    expect(codeNamed("overwrite-mode").test("@code{overwrite-mode-thing}"), "a longer name names no command").toBe(false);
    // the reader of the paragraphs proves itself: a command or a lighter of another mode of the same section does not count for a mode
    expect(ownTextOf("overwrite"), "the paragraphs of overwrite").toContain("@samp{Ovwrt}");
    expect(ownTextOf("overwrite"), "the paragraphs of overwrite hold not the lighter of electric-pair").not.toContain("@samp{Pair}");
    expect(ownTextOf("overwrite"), "the paragraphs of overwrite hold not the command of electric-pair").not.toContain("@code{electric-pair-mode}");
    expect(ownTextOf("truncate-lines"), "the paragraphs of truncate-lines hold the lighter of auto-fill not").not.toContain("@samp{Fill}");
    // the reader of the items proves itself: a statement in an item is read as nothing, a statement outside an item is read
    const itemLines = ["@table @code", "@item overwrite-mode", "The minor mode @code{overwrite} replaces.", "@end table", "The minor mode @code{subword} stops the motion."];
    expect(textOf(outsideItems(itemLines)).includes("minor mode @code{overwrite}"), "a statement in an item of a list is not read").toBe(false);
    expect(textOf(outsideItems(itemLines)).includes("minor mode @code{subword}"), "a statement after the table is read").toBe(true);
    // the reader of the keymaps proves itself: two events on one line are both read
    expect([...'(keymap-init "a") (keymap-set-key k "j" "(x)")'.matchAll(KEYMAP_EVENT)].length, "an initialisation and a key on one line").toBe(2);
    // every key of a mode names at least one function of the file of its mode
    for (const mode of MODES) for (const k of keysOf(mode)) expect(k.commands.length, `${mode.name} ${k.key}: the functions of its form that the file of the mode defines`).toBeGreaterThan(0);
  });

  test("row 2: every minor mode defined under src has ONE section in the manual that names its command, its command for every buffer when its file defines one, and its lighter", () => {
    const wrong: string[] = [];
    for (const mode of MODES) {
      const { span, why } = sectionOf(mode.name);
      if (!span) { wrong.push(`${mode.name}: ${why}`); continue; }
      // the command, the command for every buffer and the lighter are read in the PARAGRAPHS OF THE MODE, not anywhere in its section
      const own = ownTextOf(mode.name) ?? "";
      if (!codeNamed(`${mode.name}-mode`).test(own)) wrong.push(`${mode.name} (line ${String(span.start + 1)}): its section names no command @code{${mode.name}-mode}`);
      if (mode.commands.includes(`global-${mode.name}-mode`) && !codeNamed(`global-${mode.name}-mode`).test(own)) wrong.push(`${mode.name} (line ${String(span.start + 1)}): its file defines global-${mode.name}-mode and its section names it not`);
      if (!new RegExp(`@samp\\{${escapeRe(mode.lighter)}\\}`).test(own)) wrong.push(`${mode.name} (line ${String(span.start + 1)}): its section does not quote its lighter "${mode.lighter}"`);
    }
    // a paragraph holds the statement of ONE mode: two modes in one paragraph would lend each other their command and their lighter
    for (const span of new Set(MODES.map((mode) => sectionOf(mode.name).span).filter((s): s is Span => s !== undefined))) {
      for (const paragraph of paragraphsOf(span)) {
        const holders = MODES.filter((mode) => statementOf(mode.name).test(paragraph)).map((mode) => mode.name);
        if (holders.length > 1) wrong.push(`${holders.join(", ")}: one paragraph holds the statements of ${String(holders.length)} modes`);
      }
    }
    expect(wrong, "minor modes without their section, or whose section lacks its command or its lighter").toEqual([]);
    // the four modes named before this piece are still held
    for (const name of ["auto-save", "read-only", "which-key", "whitespace"]) expect(sectionOf(name).span, `${name}: its section`).toBeDefined();
  });

  test("row 3: every key of a minor mode is an item of a table of keys in the section of its mode and names the command of the mode it runs; no item names a key that is not a key of the mode", () => {
    const wrong: string[] = [];
    let count = 0;
    for (const mode of MODES) {
      const span = sectionOf(mode.name).span;
      if (!span) continue; // row 2 says it
      const items = itemsOf(span);
      const keys = keysOf(mode);
      for (const table of new Set(items.map((i) => i.table))) {
        const ofTable = items.filter((i) => i.table === table);
        // the states of the keys of this table: ONE
        const states = new Set(keys.filter((x) => ofTable.some((i) => i.keys.includes(sameKey(x.key)))).map((x) => x.state));
        if (states.size > 1) wrong.push(`${mode.name} (the table of the line ${String(ofTable[0]!.line)}): its items tell the keys of ${states.size} states (${[...states].join(", ")})`);
        // a table of keys bound in a state that is not the normal state says its state
        for (const state of states) if (state !== "" && state !== "normal" && !new RegExp(`@code\\{${state}\\}\\s+state\\b`).test(ofTable[0]!.leadIn)) wrong.push(`${mode.name} (the table of the line ${String(ofTable[0]!.line)}): its keys are bound in the state ${state}, which the text before the table does not say`);
        // a table that says a state tells the keys of that state alone
        const said = ofTable[0]!.leadIn.match(/@code\{([a-z]+)\}\s+state\b/);
        const told = [...states];
        if (said && told.length === 1 && told[0] !== "" && told[0] !== said[1]) wrong.push(`${mode.name} (the table of the line ${String(ofTable[0]!.line)}): it says the ${said[1]} state and tells the keys of the ${told[0]} state`);
      }
      for (const item of items) {
        if (item.wrong !== "") wrong.push(`${mode.name} line ${String(item.line)}: ${item.wrong}`);
        for (const key of item.keys) {
          const mine = keys.filter((x) => sameKey(x.key) === key);
          if (mine.length === 0) wrong.push(`${mode.name} line ${String(item.line)}: ${key}`);
          else for (const x of mine) if (!x.commands.every((c) => item.codeNames.includes(c))) wrong.push(`${mode.name} ${key} (line ${String(item.line)}): its item names none of ${x.commands.join(", ")}`);
        }
      }
      for (const k of keys) {
        count++;
        if (!items.some((i) => i.keys.includes(sameKey(k.key)) && k.commands.every((c) => i.codeNames.includes(c)))) wrong.push(`${mode.name} ${k.key} (of ${k.by}): no item of its section names ${k.commands.join(", ")}`);
      }
    }
    expect(count, "the keys of the minor modes").toBeGreaterThan(2);
    expect(wrong, "keys of the modes without their item, items that name no command of their key, or that name no key of their mode").toEqual([]);
    // the two sections that have a table of keys on this head tell the keys of their mode alone
    expect(itemsOf(sectionOf("visual-line").span!).map((i) => i.keys.join("/")), "the items of the section of visual-line").toEqual(["SPC v"]);
    expect(itemsOf(sectionOf("fikra").span!).map((i) => i.keys.join("/")), "the items of the section of fikra").toEqual(["SPC a a", "SPC a q"]);
  });

  test("row 4: every message the section of a minor mode quotes is printed by the code, or is written by the code of TypeScript", () => {
    const notPrinted: string[] = [];
    let count = 0;
    for (const mode of MODES) {
      const span = sectionOf(mode.name).span;
      if (!span) continue; // row 2 says it
      for (const message of new Set(messagesOf(span))) {
        if (message in WRITTEN_ELSEWHERE) continue;
        count++;
        if (!printedSomewhere(message)) notPrinted.push(`${mode.name}: ${message}`);
      }
      for (const prompt of new Set(literalPromptsOf(span))) if (!PROMPT_LITERALS.includes(prompt)) notPrinted.push(`${mode.name}: the prompt "${prompt}" is no literal of a call that asks`);
      for (const prompt of new Set(askedPromptsOf(span))) if (!PROMPT_LITERALS.includes(prompt)) notPrinted.push(`${mode.name}: the prompt "${prompt}" asked is no literal of a call that asks`);
      // the messages the mode must quote are in the PARAGRAPHS of the mode, and those of a key in the item of that key
      for (const [said, what] of MESSAGES_OF[mode.name] ?? []) if (!said.test(ownTextOf(mode.name) ?? "")) notPrinted.push(`${mode.name}: its paragraphs do not say "${what}"`);
      for (const [key, [said, what]] of Object.entries(MESSAGE_OF_ITEM[mode.name] ?? {})) {
        const item = itemsOf(span).find((i) => i.keys.includes(sameKey(key)));
        if (!item || !said.test(item.body)) notPrinted.push(`${mode.name} ${key}: its item does not say "${what}"`);
      }
    }
    const sections = new Map(MODES.map((mode) => [mode.name, sectionOf(mode.name).span ? messagesOf(sectionOf(mode.name).span!) : []]));
    for (const [message, where] of Object.entries(WRITTEN_ELSEWHERE)) {
      expect(where.why.length, `the reason of "${message}"`).toBeGreaterThan(20);
      expect([...sections.values()].some((messages) => messages.includes(message)), `"${message}" is quoted in the manual`).toBe(true);
      if (where.file === "") expect(/git|TypeScript/.test(where.why), `the reason of "${message}" names who writes it (git, or the code of TypeScript)`).toBe(true);
    }
    expect(count, "the messages the sections quote").toBeGreaterThan(5);
    expect(notPrinted, "messages quoted that no call of the core prints").toEqual([]);
  });
});
