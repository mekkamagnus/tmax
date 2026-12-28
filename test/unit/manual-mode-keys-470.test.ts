/**
 * @file manual-mode-keys-470.test.ts
 * @description #470: a major mode that has keys of its own has its section in the manual of the editor
 * (`docs/tmax/tmax.texinfo`), every one of its keys is an item there with the command it runs, and every message an item
 * quotes is a message the code prints.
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
 * holds a statement of its own outside it. A statement that stands in an item of a table (from a line `@item` to the
 * line before the next `@item` or `@end table`) is read as nothing there: it is the note of a key of a state, which
 * says how the key behaves in a buffer of that mode, not the section of the mode. A comment of texinfo (`@c …` or
 * `@comment …`, a whole line or the end of a line) is read as nothing. A TABLE OF KEYS is introduced by `@table @kbd`
 * (or `@table @key`); a table introduced by another mark (`@table @samp`, `@table @code`) tells no key: its items are
 * not read.
 * A key is written whole between `@kbd{…}` or `@key{…}` (`@item @kbd{C-c C-c}`, `@item @key{RET}`), or as the first
 * word of the item, and keeps its case and its characters (`S` is not `s`); a line `@itemx` that follows an item line
 * at once continues that item, and its key is a key of it. Three keys are read under one name whatever their spelling
 * in the code or in the manual: Enter (`Enter`, `RET`, `Return`), Tab (`Tab`, `TAB`) and Escape (`Escape`, `ESC`,
 * `Esc`).
 * A binding that names a mode names also the STATE of the editor it is bound in. A table tells the keys of ONE place
 * (a keymap of the mode, or the bindings that name the mode) in ONE state; when that state is not `normal`, the text
 * that leads into the table (from the end of the table before it, or of the heading of the section, to the line
 * `@table`) says the state: `@code{STATE} state`; and a table that says a state tells the keys of that state alone.
 *
 * A MESSAGE is what the section of a mode quotes in `@code{…}` and what begins with one of the words of
 * `MESSAGE_STARTS`: a note of the status line, a question of the minibuffer, a line of a buffer. The code prints a
 * message by a call of `editor-set-status`, `message`, `completing-read`, `read-from-minibuffer`, `read-string` or
 * `buffer-append` in a file `*.tlisp` under `src/tlisp/core`: a message is PRINTED when it equals a sequence of the
 * literals of one call (each kept or left out: a call with branches prints several messages), and between two parts
 * of the manual that a `@var{…}` separates stands exactly one GAP (a value the call computes); a `@var{…}` at an end
 * of the manual's message stands for a GAP or for nothing, and after a space of a part a GAP can stand (a branch of
 * the call can hold the next word whole). A directive `%s` or `%d` of a literal is a GAP too: the call computes the
 * value it prints there (the reader knows these two directives alone). The reader cannot tell two literals of two
 * branches apart: that limit is named here.
 *
 * Rows:
 * - Row 1: the search finds the modes, the bindings, the keymaps, the sections and the messages of the code (the row
 *   cannot pass on nothing), and the reader keeps the case of a key.
 * - Row 2: every major mode that has a key of its own has ONE section in the manual (the twenty-three since #805 added the interaction mode of the scratch; the twenty-two on `main` `2c65b6c5`).
 * - Row 3: every key of such a mode is an item of its section; each table of the section tells the keys of ONE keymap
 *   of the mode in ONE state, and says the state when it is not `normal`; EVERY item that names a key names, in
 *   `@code{…}`, a function that a form bound to that key in that keymap or in that state calls (by its name as the
 *   code spells it or by its short name); and each key of each keymap has an item that names a function of ITS form.  When the form
 *   of a key calls more than one function, the item names THE command of the key (`THE_COMMAND_OF`), not a function the form calls in
 *   passing.  A table whose items tell the keys of two states is refused; so is a table that says a state which is not that of its
 *   keys.  A mode whose section has several tables that tell the same keys (`SAME_KEYS_IN_EVERY_TABLE`) has every key of it in
 *   EACH of them.  What the item SAYS of the command is read by a reader, not by this test.
 * - Row 4: no item of the section of a mode names a key that is not a key of that mode; no item stands outside a
 *   table, no `@itemx` stands apart from every item, and no words stand after the key on the line of an item (a key is
 *   written whole on its line: a description begins on the next line).
 * - Row 5: every keymap initialised under `src` is classed exactly once: a keymap of the section of a mode, one of the
 *   states of the editor, or one of `KEYMAPS_OF_NO_MAJOR_MODE`; and every name the tables hold is in the code.
 * - Row 6: every message the section of such a mode quotes is printed by the code (a sequence of the literals of ONE call
 *   that prints, each `@var{…}` of the manual standing for a value the call computes); a message built in another function
 *   than the call that prints it stands in `WRITTEN_ELSEWHERE` with its file, and each part of it is held by a literal of
 *   that file.  A prompt the section quotes in `@samp{…}` (a text that ends with a colon) is a literal of a call that asks; a
 *   prompt built around a value, quoted after `asks`, is printed by a call that asks.  WHAT IS READ as a message is said in the
 *   comment of `messagesOf`: a quote that begins with a word of `MESSAGE_STARTS`, or that comes right after `says`.  The reader
 *   does not tell which command prints a message it recognises, and a quote it does not recognise is not read: a reader reads
 *   those, not this test.
 */

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const REPO = join(import.meta.dir, "../..");
const MANUAL_LINES = readFileSync(join(REPO, "docs/tmax/tmax.texinfo"), "utf8").split("\n");

/**
 * The keymaps of the buffers whose keys the section of a mode documents, by mode. `dired-delete-plan` is the keymap
 * of the plan buffer that `x` opens from the listing of `dired` (that buffer is in no major mode of its own).
 */
const KEYMAPS_OF_A_SECTION: Readonly<Record<string, readonly string[]>> = {
  "agent-buffer-mode": ["agent-buffer"],
  backtrace: ["backtrace"],
  "comint-mode": ["comint"],
  datatable: ["datatable"],
  dired: ["dired", "dired-delete-plan"],
  grep: ["grep-results"],
  "stagehand-commit": ["stagehand-commit"],
  "stagehand-diff": ["stagehand-diff"],
  "stagehand-log": ["stagehand-log"],
  "stagehand-show": ["stagehand-show"],
  "stagehand-stash": ["stagehand-stash"],
  "stagehand-status": ["stagehand-status"],
  // SPEC-863 (piece 2): the listing of occur is a list of rows in the major mode occur; its keymap is the section "The Occur List"
  occur: ["occur"],
  // SPEC-863 (piece 3): the results of the project search are a list of rows in the major mode search-results; their keymap is the section "The Results of the Project Search"
  "search-results": ["search-results"],
};

/** The keymaps of the buffers of no major mode (the buffers of fikra, of capture, of the source block of markdown): their keys are told with their features. (Before SPEC-863, piece 2, the keymap `occur` was classed here: the listing of occur was in no major mode.) */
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

/** The words a message quoted in the manual begins with: a note of the status line, a question of the minibuffer, a line of a buffer. */
const MESSAGE_STARTS = /^(Stagehand|grep|dired|untracked|checked|detached|cherry|revert|applied|nothing|no |empty|resolve|refusing|Discard|Checkout|Cherry|Revert|Drop|Delete|Make directory|Created|Renamed|Copy|Copied|Not |Deleted|Deletion|mkdir|unborn|HEAD |commit |No |Source|WIP|binary|rename hunks|copy hunks|mode-only|— |Opened|ADW: |That run |Nothing|This page|Every row|Rows that hold|Buffer is read-only|Info: |info: |Heading |Parent heading|Headings: |All headings|All folds|Folded headings|Table |Collapsed|Subheadings visible|Wrapped in|Removed code|Promoted|Demoted|Already at level|Cursor not on|Backlinks|Returned to|Generated TOC|Killed subtree|Copied subtree|Moved subtree|Sparse tree|Tag: |Executed|Unsupported language|Cleared results|Evaluated|Inserted formula|Export|Daily note|Link: \[\[|Frontmatter: |Preview: |Error: |The program of this view|Invalid formula|Column |Row )/;
/** A message the manual quotes that no ONE call of the core prints, with the file whose literals hold each word of it and why; a message written by the code of TypeScript or by another program names no file. */
const WRITTEN_ELSEWHERE: Readonly<Record<string, { file: string; why: string }>> = {
  "WIP on @var{branch}: @var{sha} @var{subject}": { file: "", why: "the subject of a stash is written by git: the code prints it as it came (stagehand-stash-emit)" },
  "Opened @var{path}": { file: "", why: "the note of a file opened is written by the code of TypeScript (find-file-open), not by a call of T-Lisp" },
  "Buffer is read-only": { file: "", why: "the refusal of a change in a read-only buffer is written by the code of TypeScript (buffer-ops), not by a call of T-Lisp" },
  "Unbound key: =": { file: "", why: "the note of a key that is bound to nothing is written by the code of TypeScript (the handler of the normal state), not by a call of T-Lisp" },
  "Unbound key: g =": { file: "", why: "the note of a key that is bound to nothing is written by the code of TypeScript (the handler of the normal state), not by a call of T-Lisp" },
  "length requires string or list argument": { file: "", why: "an error of the interpreter of T-Lisp is written by the code of TypeScript, not by a call of T-Lisp" },
  "No matches in the doc corpus.": { file: "commands/describe.tlisp", why: "the body of the page of helpgrep is built by helpgrep-text and given to help-show-text, not to a call that prints a message" },
  // SPEC-863 (piece 2): the message of a line that is no row is built around the noun of the face by rows-say-no-record (the datatable says task there, occur says row)
  "No row on this line": { file: "commands/rows.tlisp", why: "the words are joined around the noun of the face by rows-say-no-record (the datatable says task in their place), in another function than the calls of the keys of a list" },
  "Error: @var{message}": { file: "commands/tlisp-repl.tlisp", why: "the line of an error in the REPL is built by tlisp-repl--format and written in the buffer by buffer-insert, not by a call that prints a message" },
  "Renamed @var{source} to @var{dest}": { file: "commands/file-ops.tlisp", why: "the note of a rename is built where the rename is carried out, and messaged by the function of Dired that called it" },
  "Copied @var{source} to @var{dest}": { file: "commands/file-ops.tlisp", why: "the note of a copy is built where the copy is carried out, and messaged by the function of Dired that called it" },
  "no source": { file: "commands/debugger.tlisp", why: "the place of a failure is written by debugger-location-text, in another function than the call that writes the first line" },
  "binary files not supported (hunk ops)": { file: "stagehand/diff.tlisp", why: "the reason of a refusal is returned by stagehand-diff-refusal-reason, and messaged by the operation that called it" },
  "rename hunks: use file-level ops (#287)": { file: "stagehand/diff.tlisp", why: "the reason of a refusal is returned by stagehand-diff-refusal-reason, and messaged by the operation that called it" },
  "Stagehand: Apply this stash? (may conflict) (y/n)": { file: "stagehand/stash.tlisp", why: "the words of the question are a literal given to stagehand-stash-act, which builds the prompt in another function" },
  "Stagehand: Pop this stash? (may conflict) (y/n)": { file: "stagehand/stash.tlisp", why: "the words of the question are a literal given to stagehand-stash-act, which builds the prompt in another function" },
  "Stagehand: Drop this stash? <@var{ref}> (y/n)": { file: "stagehand/stash.tlisp", why: "the words of the question are a literal given to stagehand-stash-act, which builds the prompt in another function" },
  "unborn: @var{branch}": { file: "stagehand/status.tlisp", why: "the second line of the status buffer is built by stagehand-head-line, in another function than the call that appends it" },
  "HEAD detached at @var{sha}": { file: "stagehand/status.tlisp", why: "the second line of the status buffer is built by stagehand-head-line, in another function than the call that appends it" },
  "Stagehand-Diff: section: @var{name}": { file: "stagehand/status.tlisp", why: "the title of the view of a section is built where d asks for it, and given to stagehand-diff-open" },
};
/** The parts of a message between its placeholders, their ends blank, the empty ones left out. */
const partsOf = (message: string): string[] => message.split(/@var\{[^}]*\}|@dots\{\}/).map((part) => part.replace(/^\s+|\s+$/g, "")).filter((part) => part !== "");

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
const LITERAL = new RegExp(STRING, "g");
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
/** On a line of the core: an initialisation of a keymap, or a key set in a keymap (every one of them is read, in the order of the line). */
const KEYMAP_EVENT = new RegExp(`keymap-init "([^"]*)"|\\((?:editor\\/keymaps\\/)?keymap-set-key\\s+[a-zA-Z0-9_/?*-]+\\s+${STRING}\\s+${STRING}`, "g");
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

/** A key of a mode with the place it comes from: `by` is the name of the keymap of its buffer, or `(key-bind)` for a binding that names the mode. */
type ModeKey = { key: string; form: string; state: string; mode: string; by: string };
const keymapsOf = (mode: string): readonly string[] => KEYMAPS_OF_A_SECTION[mode] ?? [];
/** Every key of a major mode: the keys of its keymaps and the bindings that name it (a key of a keymap is bound in the state of the buffer, told by no binding: its state is ""). */
const keysOf = (mode: string): ModeKey[] => [
  ...keymapsOf(mode).flatMap((name) => (keymapNamed(name)?.keys ?? []).map((k) => ({ key: k.key, form: k.form, state: "", mode, by: name }))),
  ...MODE_BINDINGS.filter((b) => b.mode === mode).map((b) => ({ key: b.key, form: b.form, state: b.state, mode, by: "(key-bind)" })),
];
/** Every major mode that has a key of its own. */
const MODES_WITH_KEYS: string[] = REGISTERED_MODES.filter((mode) => keysOf(mode).length > 0);

/** The keys the manual and the code spell under one name; every other key keeps its case and its characters (`S` is not `s`). */
const sameKey = (key: string): string => {
  if (key === "Enter" || key === "RET" || key === "Return") return "Enter";
  if (key === "Tab" || key === "TAB") return "Tab";
  if (key === "Escape" || key === "ESC" || key === "Esc") return "Escape";
  if (key === " " || key === "SPC" || key === "Space") return "SPC"; // the space bar: the keymap of a buffer binds it under the name of ONE space (#851), the manual writes SPC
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
/** The statement of a mode: the words `major mode` followed by `@code{MODE}` (the words can be cut by the end of a line; `nonmajor mode` is not the words). */
const statementOf = (mode: string): RegExp => new RegExp(`\\bmajor\\s+mode\\s+@code\\{${mode.replace(/[-]/g, "\\-")}\\}`);
/** The lines of a text without their comments, joined: a statement or a message can be cut by the end of a line. */
const textOf = (lines: string[]): string => lines.filter((l) => !isComment(l)).map((l) => l.replace(COMMENT, "")).join("\n");
/** The lines of a text that stand OUTSIDE the items of its tables (an item runs from its line `@item` to the line before the next `@item` or `@end table`): a statement in an item is the note of a key of a state, not the statement of a mode. */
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
/** The section of a mode: the deepest span that holds its statement, when exactly one does and no shallower heading holds a statement of its own outside it; else undefined (and `why` says which). */
function sectionOf(mode: string): { span: Span | undefined; why: string } {
  const re = statementOf(mode);
  const holding = SPANS.filter((s) => re.test(textOf(outsideItems(MANUAL_LINES.slice(s.start, s.end)))));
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
 * line). Words after the key are refused by row 4: a description on the line of the item is read by no row.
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

/** An item of a table of the manual: the keys it names, the names it gives between the braces of `@code`, the number of its table in the section (-1 outside a table), the text that leads into its table ("" outside a table), and what is wrong with its place ("" when nothing). A line `@itemx` that follows an item line at once continues that item: its key is one of the keys of the item, and the description after the last of these lines is the item's. */
type Item = { keys: string[]; codeNames: string[]; line: number; table: number; leadIn: string; wrong: string };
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
    out.push({ keys, codeNames: [...body.matchAll(/@code\{([^}]+)\}/g)].map((x) => fromTexinfo(x[1] ?? "")), line: n + 1, table: inTable, leadIn: inTable < 0 ? "" : textOf(MANUAL_LINES.slice(leadFrom, n)), wrong });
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
/**
 * The command of a key whose form calls more than one function, by mode and by key as the code spells it: its item names THAT command
 * (by its name as the code spells it or by its short name), not a function the form calls in passing (`set-prefix`, `cursor-line`,
 * `read-string`). A form that calls more than one function and is not here fails row 1.
 */
const THE_COMMAND_OF: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  markdown: {
    "z 1": "markdown-fold-by-level", "z 2": "markdown-fold-by-level", "z 3": "markdown-fold-by-level", "z 4": "markdown-fold-by-level", "z 5": "markdown-fold-by-level", "z 6": "markdown-fold-by-level",
    "z o": "fold-open",
    ", f": "markdown-sparse-tree-regex",
    ", N d": "markdown-new-from-template",
    ", N m": "markdown-new-from-template",
  },
  "tlisp-repl-mode": { "C-j": "buffer-insert" },
};
/**
 * The modes whose section has SEVERAL tables of keys that tell the same keys, by mode with their number: every key of the mode is
 * an item of EACH of them (the chapter of the ADW view tells its five keys with the list and again with a run). A key of the mode
 * found anywhere in the section would else satisfy row 3 when one of the tables loses it.
 */
const SAME_KEYS_IN_EVERY_TABLE: Readonly<Record<string, number>> = { adw: 2 };
/** Whether a list of names holds a function of a form, by its name as the code spells it or by its short name. */
const namesAFunctionOf = (names: string[], forms: string[]): boolean => forms.some((form) => functionsCalledIn(form).some((fn) => names.includes(fn) || names.includes(shortName(fn))));

/** Every major mode that has a key of its own: each has its section in the manual (pieces 3 and 4 wrote them; a mode that binds a key later cannot appear without one). */
const LANDED_MODES: string[] = MODES_WITH_KEYS;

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
      const literals = [...formAt(text, from).matchAll(LITERAL)].map((m) => literalOf(m[1]!).replace(/\n/g, "").replace(/%[sd]/g, GAP));
      if (literals.length > 12) {
        for (let i = 0; i < literals.length; i++) for (let j = i; j < Math.min(literals.length, i + 6); j++) out.push(literals.slice(i, j + 1).join(GAP));
        continue;
      }
      for (let mask = 1; mask < 2 ** literals.length; mask++) out.push(literals.filter((_, k) => (mask & (1 << k)) !== 0).join(GAP));
    }
    return out;
  });
});
/** The literals of the files named by WRITTEN_ELSEWHERE, as the reader reads them, their line breaks left out. */
const LITERALS_OF: Readonly<Record<string, string[]>> = Object.fromEntries(
  [...new Set(Object.values(WRITTEN_ELSEWHERE).map((w) => w.file))].filter((file) => file !== "").map((file) => [file, [...readFileSync(join(REPO, "src/tlisp/core", file), "utf8").matchAll(LITERAL)].map((m) => literalOf(m[1]!).replace(/\n/g, ""))]),
);
/** Whether a message of the code (a sequence of literals of one call) says what the manual quotes: each `@var{…}` or `@dots{}` of the manual stands for a GAP or for nothing, and a GAP can stand between two parts of the manual too (a branch of the call holds the value). */
const PLACEHOLDER = /@var\{[^}]*\}|@dots\{\}/;
/** Whether a message of the code (a sequence of the literals of one call) says what the manual quotes: between two parts of the manual stands exactly one GAP (a value the call computes); a placeholder at the END of the manual's message stands for a GAP or for nothing. */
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
/**
 * Every message the span quotes, its lines joined by a space (a message can be cut by the end of a line). Two ways of recognising
 * one: (1) a quote in `@code{…}` that begins with a word of `MESSAGE_STARTS` (one word of several, or one word alone that begins
 * with a capital: `Collapsed`); (2) a quote in `@code{…}` or in `@samp{…}`, of one word or of several, that comes right after the word
 * `says` or `saying`: the manual writes a note of the status line so, whatever its first word (a note of TypeScript, an error of the
 * interpreter, a prompt built around a value); a word that a ROW or a LINE of a buffer holds is written in the manual as what it
 * `reads` or `shows`, never as what it `says`. A sample quoted otherwise (a token, a row) is not read.
 */
const messagesOf = (span: Span): string[] => {
  const text = textOf(MANUAL_LINES.slice(span.start, span.end)).replace(/\s+/g, " ");
  const byItsFirstWord = [...text.matchAll(/@code\{((?:@var\{[^}]*\}|@dots\{\}|@.|[^{}])*)\}/g)]
    .map((m) => fromTexinfo(m[1] ?? "").replace(/^\s+/, ""))
    .filter((c) => (c.includes(" ") || /^[A-Z]/.test(c)) && MESSAGE_STARTS.test(c));
  const afterSays = [...text.matchAll(/\bsay(?:s|ing) @(?:code|samp)\{((?:@var\{[^}]*\}|@.|[^{}])*)\}/g)].map((m) => fromTexinfo(m[1] ?? "").replace(/^\s+/, ""));
  return [...byItsFirstWord, ...afterSays];
};
/** The heads of the calls that ask a question in the minibuffer. */
const ASKING_HEADS = ["(completing-read", "(read-from-minibuffer", "(read-string "];
/**
 * Whether `at` stands inside a string of its line. The form a key runs is written in the string of its key-bind
 * (`"(read-string \"Filter: \" …)"`): read there as the code, its escaped quotes give no literal of a call.
 */
const inStringOfLine = (text: string, at: number): boolean => {
  let inside = false;
  for (let i = text.lastIndexOf("\n", at) + 1; i < at; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] === '"') inside = !inside;
  }
  return inside;
};
/** The literals of every call that asks in `text`, their ends blank. A head that stands inside a string (the form of a key-bind) is no call of the code: `formsOfKeys` reads it. */
const promptsIn = (text: string): string[] =>
  ASKING_HEADS.flatMap((head) => {
    const out: string[] = [];
    for (let from = text.indexOf(head); from >= 0; from = text.indexOf(head, from + head.length)) {
      if (inStringOfLine(text, from)) continue;
      out.push(...[...formAt(text, from).matchAll(LITERAL)].map((m) => literalOf(m[1]!).replace(/\s+$/, "")));
    }
    return out;
  });
/** The forms the keys of the core run, each read as the reader reads the string of its key-bind (`\"` is a quote again): a call bound to a key is written there with its quotes escaped (`"(read-string \"Filter: \" …)"`). */
const formsOfKeys = (text: string): string[] => [...text.matchAll(BINDING)].map((m) => fromSource(m[2]!));
/** Every literal of the calls of the core that ask a question, their ends blank: the prompts the code opens, by a call of the code or by a key whose form is that call. */
const PROMPT_LITERALS: string[] = CORE_FILES.flatMap((file) => {
  const text = readFileSync(join(REPO, file), "utf8");
  return [...promptsIn(text), ...formsOfKeys(text).flatMap(promptsIn)];
});
/**
 * Every prompt the span quotes in `@samp{…}`: a text that ends with a colon and the blank the code prints after it (the manual
 * writes a question of the minibuffer so; a sample such as `* Name::` is no prompt). Two kinds: a prompt of one literal of the code
 * (`Search man: `) is read wherever it stands; a prompt built around a value (`Follow or create [@var{target}]: `) is read after
 * the word `asks`.
 */
const literalPromptsOf = (span: Span): string[] => [...textOf(MANUAL_LINES.slice(span.start, span.end)).replace(/\s+/g, " ").matchAll(/@samp\{([^{}]*: )\}/g)].map((m) => fromTexinfo(m[1] ?? "").replace(/\s+$/, ""));
/** Every prompt built around a value that the span quotes after `asks` (`Follow or create [@var{target}]: `). */
const builtPromptsOf = (span: Span): string[] => [...textOf(MANUAL_LINES.slice(span.start, span.end)).replace(/\s+/g, " ").matchAll(/\basks (@samp\{((?:@var\{[^}]*\}|[^{}])*: )\})/g)].map((m) => fromTexinfo(m[2] ?? ""));
/** Whether the code prints a message the manual quotes. */
const printedSomewhere = (quoted: string): boolean => {
  // the first word of the message (with the space after it): every literal of the code that begins a such message begins with it
  const first = quoted.split(/@var\{|@dots\{/)[0] ?? "";
  const word = first.includes(" ") ? first.slice(0, first.indexOf(" ") + 1) : first;
  return PRINTED.some((p) => p.startsWith(word) && says(p, quoted));
};

describe("#470 — a major mode that has keys of its own has its section in the manual, its keys are items there, and its messages are printed by the code", () => {
  test("row 1: the search finds the modes, the bindings, the keymaps, the sections and the messages of the code, and the reader keeps the case of a key", () => {
    expect(REGISTERED_MODES.length).toBeGreaterThan(30);
    expect(MODE_BINDINGS.length).toBeGreaterThan(100);
    expect(KEYMAPS.length).toBeGreaterThan(15);
    expect(PRINTED.length).toBeGreaterThan(1000);
    for (const name of Object.values(KEYMAPS_OF_A_SECTION).flat()) expect(keymapNamed(name)?.keys.length, `the keys of the keymap ${name}`).toBeGreaterThan(0);
    expect(LANDED_MODES).toEqual([...LANDED_MODES].sort());
    expect(LANDED_MODES.length).toBeGreaterThan(5);
    expect(sameKey("S"), "S is not s").not.toBe(sameKey("s"));
    expect(sameKey("RET"), "RET is Enter").toBe(sameKey("Enter"));
    expect(itemsOf(sectionOf("grep").span!).map((i) => i.keys.join("/")), "the items of the table of the search").toEqual(["Enter", "n", "p", "g", "q"]);
    // the reader of the messages proves itself: one message the code prints, one with a value it computes, and two it does not
    expect(printedSomewhere("Stagehand: done"), "the code prints Stagehand: done").toBe(true);
    expect(printedSomewhere("Stagehand: nothing to do for @var{name}"), "the code prints Stagehand: nothing to do for with a value after").toBe(true);
    expect(printedSomewhere("Stagehand: done now"), "the code does not print Stagehand: done now").toBe(false);
    expect(printedSomewhere("Stagehand: nothing to do for"), "a message that stops before the value of the code is not printed").toBe(false);
    expect(printedSomewhere("Stagehand: git failed () @var{line}"), "a message that leaves out the exit code the code prints is not printed").toBe(false);
    expect(printedSomewhere("Stagehand: git failed (@var{exit}) @var{line}"), "the code prints Stagehand: git failed with its exit code and its line").toBe(true);
    // a directive of a literal is a value the call computes
    expect(printedSomewhere("No next heading at level @var{level}"), "the %d of a literal stands for the @var of the manual").toBe(true);
    expect(printedSomewhere("No next heading at level"), "a message that stops before the value the directive prints is not printed").toBe(false);
    expect(printedSomewhere("No next heading at level @var{level} @var{more}"), "a second value that the call does not print is not printed").toBe(false);
    expect(messagesOf(sectionOf("grep").span!).length, "the messages the section of the search quotes").toBeGreaterThan(5);
    // the reader of the comments and of the statement proves itself
    expect(textOf(["No action. @c @code{grep-next}", "@comment a whole line", "@code{x}"]), "a comment at the end of a line, and a line of comment, are read as nothing").toBe("No action. \n@code{x}");
    expect(statementOf("grep").test("major\nmode @code{grep}"), "the words of a statement can be cut by the end of a line").toBe(true);
    expect(statementOf("grep").test("nonmajor mode @code{grep}"), "nonmajor mode is not the words").toBe(false);
    // the reader of the items proves itself: a statement in an item is read as nothing, a statement outside an item is read
    const itemLines = ["The buffer is in the major mode @code{man}.", "@table @kbd", "@item q", "In the major mode @code{info}, @kbd{q} leaves.", "@end table"];
    expect(itemLines.filter((l) => statementOf("man").test(l) || statementOf("info").test(l)).length, "the two statements are there").toBe(2);
    expect(textOf(outsideItems(itemLines)).includes("major mode @code{man}"), "a statement before a table is read").toBe(true);
    expect(textOf(outsideItems(itemLines)).includes("major mode @code{info}"), "a statement in the body of an item is not").toBe(false);
    // the reader of the keymaps proves itself: two events on one line are both read
    expect(KEYMAP_EVENT.test === KEYMAP_EVENT.test && [...'(keymap-init "a") (keymap-set-key k "j" "(x)")'.matchAll(KEYMAP_EVENT)].length, "an initialisation and a key on one line").toBe(2);
    // the reader of the prompts proves itself: every literal of a call that asks is read where the code calls it and where a KEY runs it (in the string of a key-bind its quotes are escaped, which the reader of the code alone cannot pass)
    const bound = '(key-bind ", q" "(read-string \\"Q key: \\" \\"\\" \\"fn\\")" "normal" "markdown")';
    expect(promptsIn('(read-string "Q here: " "" nil "fn")'), "a call of the code").toEqual(["Q here:", "", "fn"]);
    expect(promptsIn(bound), "the line of the key-bind, read as the code").toEqual([]);
    expect(formsOfKeys(bound).flatMap(promptsIn), "the form the key runs").toEqual(["Q key:", "", "fn"]);
    expect(PROMPT_LITERALS, "the prompt of `, f`, a question opened by the form of a key").toContain("Filter:");
    // every key whose form calls more than one function has its command in THE_COMMAND_OF, and that command is one of the functions of the form
    const several = LANDED_MODES.flatMap((mode) => keysOf(mode).filter((k) => functionsCalledIn(k.form).length > 1).map((k) => ({ mode, k })));
    expect(several.length, "the keys whose form calls more than one function").toBeGreaterThan(6);
    for (const { mode, k } of several) {
      const command = THE_COMMAND_OF[mode]?.[k.key];
      expect(command, `${mode} ${k.key}: its form calls ${functionsCalledIn(k.form).join(", ")}, and THE_COMMAND_OF names no command`).toBeDefined();
      expect(namesAFunctionOf([command!], [k.form]), `${mode} ${k.key}: ${command} is not a function of its form`).toBe(true);
    }
  });

  test("row 2: every major mode that has a key of its own has ONE section in the manual", () => {
    const missing = LANDED_MODES.map((mode) => ({ mode, ...sectionOf(mode) })).filter((s) => !s.span).map((s) => `${s.mode}: ${s.why}`);
    expect(missing, "major modes with keys of their own and no section").toEqual([]);
    const keyless = Object.keys(KEYMAPS_OF_A_SECTION).filter((mode) => !REGISTERED_MODES.includes(mode));
    expect(keyless, "names of the tables that are no major mode registered").toEqual([]);
  });

  test("row 3: every key of such a mode is an item of its section; each table tells the keys of one keymap in one state and says a state that is not normal; every item of a key names its command, and each key of each keymap has an item that names its form", () => {
    const wrong: string[] = [];
    let count = 0;
    for (const mode of LANDED_MODES) {
      const items = itemsOf(sectionOf(mode).span!);
      const keys = keysOf(mode);
      for (const table of new Set(items.map((i) => i.table))) {
        const ofTable = items.filter((i) => i.table === table);
        // the places the keys of this table come from, told by the command each item names: ONE place in ONE state
        const origins = new Set<string>();
        const states = new Set<string>();
        for (const item of ofTable) for (const key of item.keys) {
          const fitting = keys.filter((x) => sameKey(x.key) === key && namesAFunctionOf(item.codeNames, [x.form]));
          if (fitting.length === 0) wrong.push(`${mode} ${key} (line ${String(item.line)}): its item names none of ${keys.filter((x) => sameKey(x.key) === key).flatMap((x) => functionsCalledIn(x.form)).join(", ")}`);
          for (const x of fitting) { origins.add(x.by); states.add(x.state); }
        }
        if (origins.size > 1) wrong.push(`${mode} (the table of the line ${String(ofTable[0]!.line)}): its items tell the keys of ${origins.size} places (${[...origins].join(", ")})`);
        if (states.size > 1) wrong.push(`${mode} (the table of the line ${String(ofTable[0]!.line)}): its items tell the keys of ${states.size} states (${[...states].join(", ")})`);
        // the command of a key whose form calls more than one function: its item names THAT command, not a function the form calls in passing
        for (const item of ofTable) for (const key of item.keys) {
          const commands = keys.filter((x) => sameKey(x.key) === key).map((x) => THE_COMMAND_OF[mode]?.[x.key]).filter((c): c is string => c !== undefined);
          for (const command of commands) if (!item.codeNames.includes(command)) wrong.push(`${mode} ${key} (line ${String(item.line)}): its item does not name ${command}, the command of its form`);
        }
        // a table of keys bound in a state that is not the normal state says its state
        for (const state of states) if (state !== "" && state !== "normal" && !new RegExp(`@code\\{${state}\\}\\s+state\\b`).test(ofTable[0]!.leadIn)) wrong.push(`${mode} (the table of the line ${String(ofTable[0]!.line)}): its keys are bound in the state ${state}, which the text before the table does not say`);
        // a table that says a state tells the keys of that state alone
        const said = ofTable[0]!.leadIn.match(/@code\{([a-z]+)\}\s+state\b/);
        const told = [...states];
        if (said && told.length === 1 && told[0] !== "" && told[0] !== said[1]) wrong.push(`${mode} (the table of the line ${String(ofTable[0]!.line)}): it says the ${said[1]} state and tells the keys of the ${told[0]} state`);
      }
      // a mode whose section has several tables of keys that tell the same keys (the view of the ADW: the list and a run): EACH table
      // tells every key of the mode, so that a key taken out of one of them is seen
      if (mode in SAME_KEYS_IN_EVERY_TABLE) {
        const tables = new Set(items.map((i) => i.table));
        if (tables.size !== SAME_KEYS_IN_EVERY_TABLE[mode]) wrong.push(`${mode}: ${String(tables.size)} tables of keys in its section (${String(SAME_KEYS_IN_EVERY_TABLE[mode])} measured)`);
        for (const table of tables) for (const k of keys) {
          if (!items.some((i) => i.table === table && i.keys.includes(sameKey(k.key)) && namesAFunctionOf(i.codeNames, [k.form]))) wrong.push(`${mode} ${k.key} (of ${k.by}): the table of the line ${String(items.find((i) => i.table === table)?.line)} tells it not`);
        }
      }
      for (const k of keys) {
        count++;
        const mine = items.filter((i) => i.keys.includes(sameKey(k.key)));
        if (mine.length === 0) wrong.push(`${mode} ${k.key}: no item of its section`);
        else if (!mine.some((i) => namesAFunctionOf(i.codeNames, [k.form]))) wrong.push(`${mode} ${k.key} (of ${k.by}): no item names a function of its form ${functionsCalledIn(k.form).join(", ")}`);
      }
    }
    expect(count, "the keys of the modes whose section is written").toBeGreaterThan(60);
    expect(wrong).toEqual([]);
  });

  test("row 4: no item of the section of a mode names a key that is not a key of that mode; no item stands outside a table or apart from every item", () => {
    const stray: string[] = [];
    for (const mode of LANDED_MODES) {
      const bound = new Set(keysOf(mode).map((k) => sameKey(k.key)));
      for (const item of itemsOf(sectionOf(mode).span!)) {
        if (item.wrong !== "") stray.push(`${mode} line ${String(item.line)}: ${item.wrong}`);
        for (const key of item.keys) if (!bound.has(key)) stray.push(`${mode} line ${String(item.line)}: ${key}`);
      }
    }
    expect(stray, "items of the sections of the modes that name no key of their mode, or that stand in a wrong place").toEqual([]);
  });

  test("row 5: every keymap initialised under src is classed exactly once, and every name of the tables is in the code", () => {
    const initialised = KEYMAPS.map((k) => k.name);
    const classed = (name: string): number => [...Object.values(KEYMAPS_OF_A_SECTION).flat(), ...KEYMAPS_OF_THE_STATES, ...KEYMAPS_OF_NO_MAJOR_MODE].filter((n) => n === name).length;
    expect(initialised.filter((n) => classed(n) === 0), "keymaps of the source classed nowhere").toEqual([]);
    expect(initialised.filter((n) => classed(n) > 1), "keymaps classed more than once").toEqual([]);
    const stale = [...Object.values(KEYMAPS_OF_A_SECTION).flat(), ...KEYMAPS_OF_THE_STATES, ...KEYMAPS_OF_NO_MAJOR_MODE].filter((n) => !initialised.includes(n));
    expect(stale, "names of the tables that the source does not initialise").toEqual([]);
  });

  test("row 6: every message the section of such a mode quotes is printed by the code, or is held by the literals of the file it names", () => {
    const notPrinted: string[] = [];
    let count = 0;
    for (const mode of LANDED_MODES) {
      for (const message of new Set(messagesOf(sectionOf(mode).span!))) {
        if (message in WRITTEN_ELSEWHERE) continue;
        count++;
        if (!printedSomewhere(message)) notPrinted.push(`${mode}: ${message}`);
      }
      // a prompt the section quotes in @samp{…} is a literal of a call of the core that asks
      for (const prompt of new Set(literalPromptsOf(sectionOf(mode).span!))) if (!PROMPT_LITERALS.includes(prompt)) notPrinted.push(`${mode}: the prompt "${prompt}" is no literal of a call that asks`);
      for (const prompt of new Set(builtPromptsOf(sectionOf(mode).span!))) if (!printedSomewhere(prompt)) notPrinted.push(`${mode}: the prompt "${prompt}" is printed by no call that asks`);
    }
    const sections = new Map(LANDED_MODES.map((mode) => [mode, messagesOf(sectionOf(mode).span!)]));
    for (const [message, where] of Object.entries(WRITTEN_ELSEWHERE)) {
      expect(where.why.length, `the reason of "${message}"`).toBeGreaterThan(20);
      expect([...sections.values()].some((messages) => messages.includes(message)), `"${message}" is quoted in the manual`).toBe(true);
      if (where.file === "") {
        expect(/git|TypeScript/.test(where.why), `the reason of "${message}" names who writes it (git, or the code of TypeScript)`).toBe(true);
        continue;
      }
      // the parts of such a message are cut by the literals of the file: each WORD of a part is held by a literal of it
      expect(partsOf(message).flatMap((part) => part.split(" ")).filter((word) => word !== "" && !(LITERALS_OF[where.file] ?? []).some((literal) => literal.includes(word))), `the words of "${message}" that no literal of ${where.file} holds`).toEqual([]);
    }
    expect(count, "the messages the sections quote").toBeGreaterThan(80);
    expect(notPrinted, "messages quoted that no call of the core prints").toEqual([]);
  });
});
