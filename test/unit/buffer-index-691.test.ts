/**
 * @file buffer-index-691.test.ts
 * @description #691 / SPEC-691: `(buffer-index)` answers the named places of the current buffer by asking its
 * major mode. A mode names one function, `<mode>-index`, and `(buffer-index)` calls it. An entry carries its
 * name, its line and column, its kind or its level, and its children.
 *
 * The editor is a daemon of the process of this test on a private socket, with a private HOME, a private temp
 * folder and a private working folder made BEFORE the editor (never the default socket of the machine). The
 * setup proves itself: the editor is on the file it opened.
 *
 * Two readers are written HERE, apart from the code of the editor, and are the expected values of the rows:
 * - `headingsOf`: the rule of CommonMark for a heading and a fenced block (the decision of the user on Q-8),
 *   on the text of the buffer as the editor holds it;
 * - `indexOfTree`: the table of kinds of the spec, read on the tree the parser of the language gives. The tree
 *   is parsed in this process AFTER the editor parsed the same file: a parser that does not answer cannot be
 *   stopped, so every sample is a file the parser was seen to answer alone, in a child (RECORD-691).
 *
 * Rows, by criterion of the spec:
 * - C-1 the major mode of the buffer decides; a mode without `<mode>-index` answers nil.
 * - C-2 the shape of an entry, by the predicates of T-Lisp and on the wire.
 * - C-3 the ten real Markdown files of the measure: the index is the headings of the buffer.
 * - C-4 one definition of a heading: the fold, the outline and the sources of the editor.
 * - C-5 the motions `] h`, `[ h`, `] H`, `[ H` and `g h`, by the real keys through the socket.
 * - C-6 the five parsed languages: the index is the named nodes of the tree; five trees are pinned by hand.
 * - C-7 no tree in the cache: nil, and no parse started; a parse that fails: nil.
 * - C-8 a language without a parser, and the scratch buffer: nil.
 * - C-9 `(document-symbols)` stays flat and its description in the reference says what it is.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ASTNode } from "../../src/syntax/ast/types.ts";
import { getText } from "../../src/syntax/ast/tree-ops.ts";
import { getLanguageForFile, getParserForFile } from "../../src/syntax/ast/registry.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

const REPO = join(import.meta.dir, "../..");
const FIXTURE = join(REPO, "test/fixtures/index-691");
const fixture = (...parts: string[]): string => join(FIXTURE, ...parts);

/** An entry as the wire gives it: `kind` on an entry of code alone. */
type Entry = { name: string; line: number; column: number; level: number; kind?: string; children: Entry[] };
/** An entry of code. */
const e = (name: string, kind: string, line: number, column: number, children: Entry[] = []): Entry => ({ name, kind, line, column, level: 1, children });
/** An entry of Markdown: LEVEL is the number of its hashes. */
const h = (name: string, line: number, column: number, level: number, children: Entry[] = []): Entry => ({ name, line, column, level, children });
/** Gives every entry its level: 1 at the top, one more under its parent. */
const withLevels = (entries: Entry[], level = 1): Entry[] => entries.map((entry) => ({ ...entry, level, children: withLevels(entry.children, level + 1) }));
const flatten = (entries: Entry[]): Entry[] => entries.flatMap((entry) => [entry, ...flatten(entry.children)]);
const leaves = (entries: Entry[]): string[] => flatten(entries).map((entry) => `${entry.name}@${entry.line}`);

// ── the reader of Markdown: the rule of CommonMark for a heading and a fenced block ────────────────────────
type Heading = { line: number; column: number; level: number; name: string };
/** A line with up to three spaces and three or more backticks or tildes opens a fence; a line of as many of the
 *  same character and nothing else closes it. A heading is a line with up to three spaces, one to six hashes and
 *  a space, a tab or the end of the line, outside every fence; its name is what follows without the closing
 *  hashes. A heading underlined with a line of `=` or `-` is not read (as today). */
function readMarkdown(text: string): { headings: Heading[]; fencedHashes: number[] } {
  const out: Heading[] = [];
  const fenced: number[] = [];
  let fence: { char: string; length: number } | undefined;
  text.split("\n").forEach((raw, line) => {
    if (fence) {
      if (/^ {0,3}#/.test(raw)) fenced.push(line);
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(raw);
      if (close && close[1]![0] === fence.char && close[1]!.length >= fence.length) fence = undefined;
      return;
    }
    const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(raw);
    if (open && !(open[1]![0] === "`" && open[2]!.includes("`"))) {
      fence = { char: open[1]!.charAt(0), length: open[1]!.length };
      return;
    }
    const heading = /^ {0,3}(#{1,6})(?:[ \t]+|$)(.*)$/.exec(raw);
    if (!heading) return;
    out.push({ line, column: raw.indexOf("#"), level: heading[1]!.length, name: heading[2]!.trim().replace(/(?:^|\s+)#+[ \t]*$/, "").trim() });
  });
  return { headings: out, fencedHashes: fenced };
}
const headingsOf = (text: string): Heading[] => readMarkdown(text).headings;
/** The headings nested: a heading is a child of the last heading before it with fewer hashes. */
function nest(headings: Heading[]): Entry[] {
  const roots: Entry[] = [];
  const stack: Entry[] = [];
  for (const heading of headings) {
    const entry = h(heading.name, heading.line, heading.column, heading.level);
    while (stack.length > 0 && stack[stack.length - 1]!.level >= heading.level) stack.pop();
    (stack.length > 0 ? stack[stack.length - 1]!.children : roots).push(entry);
    stack.push(entry);
  }
  return roots;
}

// ── the reader of code: the table of kinds of the spec on the tree the parser gives ────────────────────────
/** The kinds kept by language of the tree; a node kept carries a label. */
const KINDS: Record<string, readonly string[]> = {
  typescript: ["function", "class", "interface", "type-alias", "enum"],
  python: ["function", "class"],
  tlisp: ["function"],
  go: ["function", "method", "struct", "interface"],
  c: ["function", "struct", "union", "enum"],
};
/** Labels the parsers give by themselves: to a function without a name, and to the keyword that wraps a
 *  declaration of TypeScript (`const`, `let`, the `;` of a block of export). None is a name a person reads. */
const NO_NAME = new Set(["lambda", "fn", "func-literal", "generator", "async", "const", "let", "var", ";"]);
const isFunction = (kind: string): boolean => kind === "function" || kind === "arrow-function";
/** The kind of the entry a node gives, or none when the node is passed and its descendants are read. */
function kindOf(node: ASTNode, language: string, source: string): string | undefined {
  if (!node.label || NO_NAME.has(node.label)) return undefined;
  if (KINDS[language]?.includes(node.kind)) {
    // in C a struct, a union or an enum NAMED in a declaration (`struct parser *p`) is a reference: it has no body
    if (language === "c" && ["struct", "union", "enum"].includes(node.kind) && !getText(node, source).includes("{")) return undefined;
    return node.kind;
  }
  if (node.kind === "variable") {
    // the way a function is named in TypeScript: `const f = function () {}` (the parser gives no node to an arrow
    // without `async`: out of this piece, issue #714)
    if (language === "typescript" && node.children.some((child) => isFunction(child.kind))) return "function";
    // the shape the parser of C gives a typedef: the declaration that begins with the keyword
    if (language === "c" && getText(node, source).startsWith("typedef")) return "typedef";
  }
  return undefined;
}
/** The named nodes of the tree, nested as the tree nests them: an entry holds the nodes kept among its own
 *  children and their descendants down to the next kept node. */
function indexOfTree(root: ASTNode, language: string, source: string, level = 1): Entry[] {
  const out: Entry[] = [];
  for (const child of root.children) {
    const kind = kindOf(child, language, source);
    if (kind === undefined) out.push(...indexOfTree(child, language, source, level));
    else out.push({ name: child.label!, kind, line: child.span.start.line, column: child.span.start.column, level, children: indexOfTree(child, language, source, level + 1) });
  }
  return out;
}
/** The index the table gives for a file: parsed here, after the editor parsed the same file (RECORD-691). */
function indexOfFile(path: string, text: string): Entry[] {
  const language = getLanguageForFile(path);
  const parsed = getParserForFile(path)!.parse(text, path) as unknown as { _tag: "Left" | "Right"; right?: ASTNode };
  if (parsed._tag !== "Right") throw new Error(`the parser of ${language} gives no tree for ${path}`);
  return indexOfTree(parsed.right!, language!, text);
}

// ── the files ─────────────────────────────────────────────────────────────────────────────────────────────
/** The ten real Markdown files of the measure (RECORD-691, M-30). */
const MARKDOWN_FILES = [
  "docs/rfcs/RFC-002-server-client-architecture.md",
  "docs/specs/SPEC-022-fix-character-insertion-bug.md",
  "docs/tmux-send-keys-guide.md",
  "docs/adr-workflow.md",
  "README.md",
  "adws/engine/README.md",
  "CLAUDE.md",
  "docs/rfcs/RFC-005-tlisp-module-system.md",
  "docs/ROADMAP.md",
  "docs/specs/SPEC-056-browse-url.md",
];
/** Five samples by language, under `test/fixtures/index-691/` for four; the five real files of T-Lisp of the
 *  measure after the sample of T-Lisp. Each is a file the parser was seen to answer alone (RECORD-691). */
const CODE_SAMPLES: Record<string, string[]> = {
  typescript: ["geometry.ts", "handlers.ts", "grid.ts", "text.ts", "scores.ts"].map((f) => fixture("typescript", f)),
  python: ["shapes.py", "stack.py", "csv_report.py", "memo.py", "test_stack.py"].map((f) => fixture("python", f)),
  tlisp: [
    fixture("tlisp", "commands.tlisp"),
    join(REPO, "src/tlisp/core/commands/markdown/navigation.tlisp"),
    join(REPO, "src/tlisp/core/commands/markdown/formatting.tlisp"),
    join(REPO, "src/tlisp/core/commands/markdown/knowledge.tlisp"),
    join(REPO, "src/tlisp/core/modes/markdown-mode.tlisp"),
    join(REPO, "src/tlisp/core/commands/dired.tlisp"),
  ],
  c: ["list.c", "hash.c", "parser.c", "test_list.c", "main.c"].map((f) => fixture("c", f)),
  // `go/main.go` is not a sample: its first line is a comment and the parser of Go answers an error (C-7)
  go: ["server.go", "pool.go", "config.go", "handler_test.go", "main.go"].slice(0, 4).map((f) => fixture("go", f)),
};
/** The files of a language without a parser, and the scratch buffer (C-8). */
const NO_PARSER_FILES = [join(REPO, "package.json"), join(REPO, "tsconfig.json"), join(REPO, "website/app/globals.css"), join(REPO, "adws/engine/build.sh")];
/** A Markdown file written for the rows: every rule of a heading and of a fence, once. */
const SHAPES = [
  "# Title", //
  "",
  "   ### Deep, three spaces",
  "    #### Four spaces: not a heading",
  "####### Seven hashes: not a heading",
  "#tag: not a heading",
  "## Closed ###",
  "## Hash inside #5",
  "#",
  "",
  "```sh",
  "# not a heading",
  "#### nor this",
  "```",
  "",
  "~~~",
  "## not in a tilde fence",
  "```",
  "~~~",
  "",
  "  ```js",
  "# in an indented fence",
  "  ```",
  "",
  "## After the fences",
  "",
  "Text with # a hash.",
  "\\# Escaped: not a heading",
  "",
  "# Last",
].join("\n");
/** What `headingsOf` reads in SHAPES, by hand: the headings, and the lines of a fence that are shaped like one. */
const SHAPES_HEADINGS: Heading[] = [
  { line: 0, column: 0, level: 1, name: "Title" },
  { line: 2, column: 3, level: 3, name: "Deep, three spaces" },
  { line: 6, column: 0, level: 2, name: "Closed" },
  { line: 7, column: 0, level: 2, name: "Hash inside #5" },
  { line: 8, column: 0, level: 1, name: "" },
  { line: 24, column: 0, level: 2, name: "After the fences" },
  { line: 29, column: 0, level: 1, name: "Last" },
];
const SHAPES_TREE: Entry[] = [
  h("Title", 0, 0, 1, [h("Deep, three spaces", 2, 3, 3), h("Closed", 6, 0, 2), h("Hash inside #5", 7, 0, 2)]),
  h("", 8, 0, 1, [h("After the fences", 24, 0, 2)]),
  h("Last", 29, 0, 1),
];

// ── the editor: a daemon of this process on a private socket ─────────────────────────────────────────────
const envBefore = { HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS };
const LIMIT = { timeout: 240_000 };
let base: string | undefined;
let vault: string | undefined;
let cwdBefore: string | undefined;
let server: TmaxServer | undefined;
let send: (method: string, params: Record<string, unknown>) => Promise<unknown>;
/** Evaluates a form; what is refused is an error that says what was. */
const ev = async (code: string): Promise<unknown> => send("eval", { code });
/** The message of the refusal of a form, or "" when the editor answered. */
const refusal = async (code: string): Promise<string> => {
  try { await ev(code); return ""; } catch (error) { return String(error); }
};
/** Opens a file and proves that the editor is on it. */
const open = async (path: string): Promise<void> => {
  await send("open", { filepath: path });
  expect(await ev("(buffer-current)")).toBe(path);
};
/** Writes a file of the private working folder and opens it. */
const openText = async (name: string, text: string): Promise<string> => {
  const path = join(vault!, name);
  writeFileSync(path, text);
  await open(path);
  return path;
};
/** The keys through the socket, as a client sends them; answers with the line of the cursor and what the status said. */
const press = async (...keys: string[]): Promise<{ line: number; said: string }> => {
  let state: { cursorPosition: { line: number }; statusMessage: string } | undefined;
  for (const key of keys) state = (await send("keypress", { key })) as typeof state;
  return { line: state!.cursorPosition.line, said: state!.statusMessage };
};
const moveTo = (line: number): Promise<unknown> => ev(`(cursor-move ${line} 0)`);
const index = async (): Promise<Entry[] | null> => (await ev("(buffer-index)")) as Entry[] | null;
/** Parses the buffer of the editor and proves that its tree is in the cache. */
const parse = async (): Promise<void> => {
  expect(String(await ev("(ast-parse-buffer)"))).toMatch(/^(ast|cached-ast):/);
};

beforeAll(async () => {
  base = mkdtempSync(join(tmpdir(), "r691-"));
  vault = join(base, "vault");
  const home = join(base, "home");
  const temp = join(base, "tmp");
  for (const folder of [vault, home, temp]) mkdirSync(folder);
  cwdBefore = process.cwd();
  process.env.HOME = home;
  process.env.TMPDIR = temp;
  process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
  process.chdir(vault);
  server = new TmaxServer(join(base, "s"), true);
  await server.start();
  const client = new RemoteEditor(join(base, "s"));
  await client.start();
  send = (method, params) => (client as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(method, params);
});

afterAll(async () => {
  try {
    await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
    server = undefined;
    if (cwdBefore) process.chdir(cwdBefore);
    if (envBefore.HOME === undefined) delete process.env.HOME; else process.env.HOME = envBefore.HOME;
    if (envBefore.TMPDIR === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = envBefore.TMPDIR;
    if (envBefore.autosave === undefined) delete process.env.TMAX_WORKSPACE_AUTOSAVE_MS; else process.env.TMAX_WORKSPACE_AUTOSAVE_MS = envBefore.autosave;
  } finally {
    // the folder this file made, by the name it made it under (read before the call: never a computed operand)
    if (base !== undefined && base.startsWith(join(tmpdir(), "r691-")) && base !== join(tmpdir(), "r691-")) rmSync(base, { recursive: true, force: true });
  }
});

describe("#691 — (buffer-index) answers the named places of the current buffer by asking its major mode", () => {
  test("C-1 a mode without a function <mode>-index answers nil; a function of that name makes the index: the major mode of the buffer decides", LIMIT, async () => {
    await openText("note.txt", "## a line shaped like a heading\n");
    expect(await ev("(major-mode-get)")).toBe("text");
    expect(await index()).toBeNull(); // no `text-index`: nil
    expect(await refusal("(defun text-index () nil)")).toBe("");
    expect(await index()).toBeNull(); // a function that answers nil: nil
    expect(await refusal('(defun text-index () (markdown-headings))')).toBe("");
    expect(leaves((await index())!)).toEqual(["a line shaped like a heading@0"]);
    // the mode of the buffer decides, not the end of the name of its file: a buffer without a file, then in markdown
    expect(await refusal('(progn (buffer-create "probe-691") (switch-to-buffer "probe-691") (buffer-insert-at-position 0 0 "## only a heading\\n") nil)')).toBe("");
    expect(await ev("(major-mode-get)")).toBe("fundamental");
    expect(await index()).toBeNull();
    expect(await refusal('(major-mode-set "markdown")')).toBe("");
    expect(await ev("(major-mode-get)")).toBe("markdown");
    expect(leaves((await index())!)).toEqual(["only a heading@0"]);
    // and it takes no argument: the refusal speaks of the argument
    expect(await refusal("(buffer-index 1)")).toMatch(/argument/);
  });

  test("C-2 an entry is a hashmap with a name, a line, a column, a level and children; kind on an entry of code, and a string", LIMIT, async () => {
    await openText("shapes.md", SHAPES);
    expect(await ev("(hashmapp (car (buffer-index)))")).toBe(true);
    expect(await ev('(stringp (hashmap-get (car (buffer-index)) "name"))')).toBe(true);
    expect(await ev('(numberp (hashmap-get (car (buffer-index)) "line"))')).toBe(true);
    expect(await ev('(numberp (hashmap-get (car (buffer-index)) "column"))')).toBe(true);
    expect(await ev('(numberp (hashmap-get (car (buffer-index)) "level"))')).toBe(true);
    expect(await ev('(listp (hashmap-get (car (buffer-index)) "children"))')).toBe(true);
    // an entry of Markdown has no kind; an entry of code has one, a string
    expect(await ev('(null (hashmap-get (car (buffer-index)) "kind"))')).toBe(true);
    expect(await ev("(buffer-index)")).toEqual(SHAPES_TREE);
    await open(fixture("tlisp", "commands.tlisp"));
    await parse();
    expect(await ev('(stringp (hashmap-get (car (buffer-index)) "kind"))')).toBe(true);
  });

  test("C-3 on each of the ten real Markdown files the index is the headings of the buffer: every heading once, none in a fence, nested, with the levels of its hashes", LIMIT, async () => {
    const seen: Record<string, number> = {};
    for (const file of MARKDOWN_FILES) {
      await open(join(REPO, file));
      expect(await ev("(major-mode-get)")).toBe("markdown");
      const text = String(await ev("(buffer-text)"));
      const headings = headingsOf(text);
      seen[file] = headings.length;
      expect({ file, index: await index() }).toEqual({ file, index: nest(headings) });
    }
    // the setup proves itself: every file has headings. Their SUM is not pinned: these files live, and a landing
    // elsewhere adds a heading to one of them (511 on the head of the measure, 516 on main five landings later)
    expect(Object.values(seen).every((n) => n >= 10)).toBe(true);
  });

  test("C-3 two rules of a fence: a fence is closed by a line of as many of the same marks and nothing else, and a line of backticks with a backtick after them opens none", LIMIT, async () => {
    // the line 2 opens a fence of four marks; the line 3 (three marks) does not close it; the line 5 closes it.
    // The line 7 is not a fence (a backtick in what follows the marks): the line 8 is a heading.
    await openText("fences-2.md", ["# Title", "", "````", "```", "# inside still", "````", "", "``` not a fence: a backtick `x` here", "## After the line of backticks", ""].join("\n"));
    expect(await index()).toEqual([h("Title", 0, 0, 1, [h("After the line of backticks", 8, 0, 2)])]);
    expect(await ev("(markdown-headings-flat)")).toEqual([[0, 0, 1, "Title"], [8, 0, 2, "After the line of backticks"]]);
  });

  test("C-3 the index is made again at each call: a heading typed after one call is in the next (Q-2)", LIMIT, async () => {
    await openText("added.md", "# One\n\ntext\n");
    expect(leaves((await index())!)).toEqual(["One@0"]);
    expect(await refusal('(buffer-insert-at-position 0 0 "## Added\\n")')).toBe("");
    expect(await index()).toEqual([h("Added", 0, 0, 2), h("One", 1, 0, 1)]);
  });

  test("C-3 a Markdown buffer without a heading answers nil", LIMIT, async () => {
    await openText("plain.md", "no heading here\n\n#tag: a tag, not a heading\n");
    expect(await index()).toBeNull();
  });

  test("C-4 the fold tree has the headings of the buffer, which C-3 makes the index: on each of the ten files (find-heading-ranges) starts a range at every heading and at no other line, with its level", LIMIT, async () => {
    for (const file of MARKDOWN_FILES) {
      await open(join(REPO, file));
      const ranges = ((await ev("(find-heading-ranges)")) as [number, number, number][]).map(([start, , level]) => [start, level]);
      expect({ file, ranges }).toEqual({ file, ranges: flatten(nest(headingsOf(String(await ev("(buffer-text)"))))).map((entry) => [entry.line, entry.level]) });
    }
  });

  test("C-4 the outline has the headings of the buffer, which C-3 make the index: on each of the ten files (markdown-heading-outline) lists every heading and no line inside a fence", LIMIT, async () => {
    for (const file of MARKDOWN_FILES) {
      await open(join(REPO, file));
      // Since #690 the outline is a pick-list (#690): the rows are read from the session of the prompt it
      // opens, and the value of a row is the place of its entry, LINE:COLUMN from 1
      await ev("(markdown-heading-outline)");
      const rows = (await ev('(hashmap-get (minibuffer-state-get) "matches")')) as { value: string }[];
      await ev("(minibuffer-cancel)");
      const lines = rows.map((row) => Number(row.value.split(":")[0]) - 1);
      expect({ file, lines }).toEqual({ file, lines: headingsOf(String(await ev("(buffer-text)"))).map((heading) => heading.line) });
    }
  });

  test("C-4 one definition of a heading in the sources: no string and no regexp of the outline, of the fold and of the heading motions matches a heading", LIMIT, async () => {
    const stringsOf = (source: string): string[] => [...source.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => match[1]!);
    // a string of T-Lisp that begins with a caret and a hash, then its end, a space, an escaped whitespace or a bound; a string
    // that begins with a caret, a hash and an escaped parenthesis matches a fragment of a URL and is not a heading. The patterns are
    // built from strings because their backslashes are many.
    const BS = String.fromCharCode(92);
    const withHashes = new RegExp("^" + BS + "^#(?:$|[+" + BS + "s]|" + BS + BS + "s|" + BS + "{)");
    const groupOfHashes = new RegExp("^" + BS + "^" + BS + BS + BS + "(#" + BS + "+" + BS + BS + BS + ")");
    const matchesHeading = (body: string): boolean => withHashes.test(body) || groupOfHashes.test(body);
    // the four files of the commands of Markdown that decide whether a line is a heading (the census of the spec)
    const FILES = ["src/tlisp/core/commands/markdown/navigation.tlisp", "src/tlisp/core/commands/markdown/formatting.tlisp", "src/tlisp/core/commands/markdown/knowledge.tlisp", "src/tlisp/core/commands/markdown/links.tlisp"];
    const found: Record<string, string[]> = {};
    for (const file of FILES) {
      found[file] = [];
      // a line that tests a link (a url, a target, an anchor) that begins with a hash tests a link, not a line of the buffer
      readFileSync(join(REPO, file), "utf8").split("\n").forEach((line, i) => {
        if (line.includes("url") || line.includes("target") || line.includes("anchor")) return;
        for (const body of stringsOf(line)) if (matchesHeading(body)) found[file]!.push(`${i + 1}: ${body}`);
      });
    }
    expect(found).toEqual(Object.fromEntries(FILES.map((file) => [file, []])));
    // the match of the fold, in TypeScript: `/^(#{1,6})\\s/`
    const fold = readFileSync(join(REPO, "src/editor/api/fold-ops.ts"), "utf8");
    expect({ file: "src/editor/api/fold-ops.ts", found: /#\{1,6\}/.test(fold) }).toEqual({ file: "src/editor/api/fold-ops.ts", found: false });
  });

  /** A file for the edits of a subtree: a heading written with two spaces before its hashes, and lines shaped like a heading in two fences. */
  const SUBTREE = [
    "# Top", //
    "## Child A",
    "```sh",
    "# in a fence",
    "#### also in the fence",
    "```",
    "  ### Indented child",
    "text",
    "~~~",
    "## in the tilde fence",
    "~~~",
    "###### Six hashes",
    "# Next",
  ].join("\n");
  /** A file for the table of contents and the jump by an anchor: one line shaped like a heading, inside a fence. */
  const TOC = ["# Title", "", "```sh", "# not a heading", "```", "", "## Part One", "", "### Details"].join("\n");
  /** Presses keys on a line: what the status said, then the text of the line after. */
  const act = async (line: number, ...keys: string[]): Promise<[string, string]> => {
    await moveTo(line);
    const got = await press(...keys);
    return [got.said, String(await ev(`(buffer-get-line ${line})`))];
  };
  /** The first `count` lines of the buffer. */
  const linesOf = async (count: number): Promise<string[]> => {
    const out: string[] = [];
    for (let i = 0; i < count; i++) out.push(String(await ev(`(buffer-get-line ${i})`)));
    return out;
  };

  test("C-4 the promote and the demote of one heading (, h and , H) read the headings of the index: a heading changes by one level and keeps the spaces before its hashes and the rest of its line; a line shaped like a heading inside a fence changes nothing; one hash and six are the ends", LIMIT, async () => {
    // an edit is read on the last line of the buffer: on this head the two keys join the line after the heading to it
    // (the spec, "Out of this piece")
    await openText("indented.md", "# Top\n\n   ### Deep, three spaces");
    expect([await act(2, ",", "H"), await act(2, ",", "h"), await act(2, ",", "h"), await act(2, ",", "h"), await ev("(markdown-heading-level 2)")])
      .toEqual([["Demoted to level 4", "   #### Deep, three spaces"], ["Promoted to level 3", "   ### Deep, three spaces"], ["Promoted to level 2", "   ## Deep, three spaces"], ["Promoted to level 1", "   # Deep, three spaces"], 1]);
    await openText("closed.md", "text\n\n## Closed ###");
    expect([await act(2, ",", "h"), await act(2, ",", "H")]).toEqual([["Promoted to level 1", "# Closed ###"], ["Demoted to level 2", "## Closed ###"]]);
    await openText("ends.md", "###### Six\n\n##### Five");
    expect([await act(0, ",", "H"), await act(2, ",", "H")]).toEqual([["Already at level 6", "###### Six"], ["Demoted to level 6", "###### Five"]]);
    // the lines 11, 12, 16 and 21 are shaped like a heading and are inside a fence (SHAPES_HEADINGS names no heading there): nothing changes
    await openText("fences.md", SHAPES);
    expect([await act(11, ",", "h"), await act(11, ",", "H"), await act(12, ",", "h"), await act(16, ",", "H"), await act(21, ",", "H"), String(await ev("(buffer-text)"))])
      .toEqual([["Not on a heading", "# not a heading"], ["Not on a heading", "# not a heading"], ["Not on a heading", "#### nor this"], ["Not on a heading", "## not in a tilde fence"], ["Not on a heading", "# in an indented fence"], SHAPES]);
  });

  test("C-4 the promote and the demote of a subtree (, p s and , d s) read the headings of the index: every heading of the subtree changes by one level and keeps the rest of its line; a line shaped like a heading inside a fence changes nothing", LIMIT, async () => {
    await openText("promote.md", SUBTREE);
    // the subtree of the first heading is the lines 0 to 11, before its sibling "# Next": "## Child A" and "  ### Indented child" change
    // by one level; "# Top" is not promoted (one hash) and "###### Six hashes" is not demoted (six); the four lines of the two fences do not
    expect([(await act(0, ",", "p", "s"))[0], await linesOf(13)]).toEqual(["Promoted subtree", [
      "# Top", "# Child A", "```sh", "# in a fence", "#### also in the fence", "```", "  ## Indented child", "text", "~~~", "## in the tilde fence", "~~~", "##### Six hashes", "# Next",
    ]]);
    await openText("demote.md", SUBTREE);
    expect([(await act(0, ",", "d", "s"))[0], await linesOf(13)]).toEqual(["Demoted subtree", [
      "## Top", "### Child A", "```sh", "# in a fence", "#### also in the fence", "```", "  #### Indented child", "text", "~~~", "## in the tilde fence", "~~~", "###### Six hashes", "# Next",
    ]]);
  });

  test("C-4 the table of contents (, T) lists the headings of the index and no line inside a fence; the jump by an anchor lands on a heading of the index and refuses the anchor of a line inside a fence", LIMIT, async () => {
    await openText("toc.md", TOC);
    await moveTo(6);
    // the details are on the line 8; the line 3 is shaped like a heading and is inside the fence: the cursor stays
    expect([await ev('(editor/commands/markdown/links/markdown-open-anchor "#details")'), await ev("(cursor-line)"), await ev('(editor/commands/markdown/links/markdown-open-anchor "#not-a-heading")'), await ev("(cursor-line)")]).toEqual(["Jumped to heading at line 9", 8, "No heading matching #not-a-heading", 8]);
    // the table is written before the first line: its three lines are the headings by their level (two spaces by level) and
    // the line of the fence is not among them; the anchor of a link of the table is not read here (the spec, "Out of this piece")
    expect([(await act(0, ",", "T"))[0], (await linesOf(3)).map((line) => /^( *)- \[(.*)\]\(#.*\)$/.exec(line)!.slice(1))]).toEqual(["Generated TOC with 3 entries", [["", "Title"], ["  ", "Part One"], ["    ", "Details"]]]);
    expect(String(await ev("(buffer-text)")).includes("not-a-heading")).toBe(false);
  });

  test("C-4 the context key (g x) and Tab fold a heading of the index and act on no heading on a line shaped like one inside a fence", LIMIT, async () => {
    await openText("do.md", SHAPES);
    // the line 11 is shaped like a heading and is inside a fence: the context key and the cycle of visibility (Tab) read no heading
    await moveTo(11);
    expect([(await press("g", "x")).said, String(await ev("(fold-is-collapsed 11)")), (await press("Tab")).said]).toEqual(["Nothing to do at point", "false", "Not on a heading"]);
    await moveTo(0);
    await press("g", "x");
    expect(String(await ev("(fold-is-collapsed 0)"))).toBe("true");
  });

  test("C-5 the motions by their keys on a file with fences: ] h and [ h land on a heading and never on a line inside a fence; ] H, [ H and g h use the levels", LIMIT, async () => {
    await openText("shapes.md", SHAPES);
    expect(headingsOf(SHAPES)).toEqual(SHAPES_HEADINGS); // the reader reads the file as it was written
    const land = async (from: number, ...keys: string[]): Promise<number> => { await moveTo(from); return (await press(...keys)).line; };
    // ] h: the next heading; the lines 11, 12, 16 and 21 are shaped like one and are inside a fence
    expect([await land(1, "]", "h"), await land(10, "]", "h"), await land(24, "]", "h"), await land(29, "]", "h")]).toEqual([2, 24, 29, 29]);
    // [ h: the heading before
    expect([await land(11, "[", "h"), await land(5, "[", "h"), await land(2, "[", "h"), await land(0, "[", "h")]).toEqual([8, 2, 0, 0]);
    // ] H and [ H: the next and the previous heading of the same level or a higher one
    expect([await land(2, "]", "H"), await land(6, "]", "H"), await land(7, "]", "H"), await land(8, "]", "H"), await land(29, "]", "H")]).toEqual([6, 7, 8, 29, 29]);
    expect([await land(24, "[", "H"), await land(7, "[", "H"), await land(6, "[", "H"), await land(8, "[", "H")]).toEqual([8, 6, 0, 0]);
    // g h: the parent, a heading with fewer hashes; none above a heading of one hash
    expect([await land(24, "g", "h"), await land(2, "g", "h"), await land(7, "g", "h"), await land(8, "g", "h")]).toEqual([8, 0, 0, 8]);
  });

  test("C-5 the motions by their keys on the ten real Markdown files: every one of the five lands where the headings of the buffer say, on one heading in seventeen", LIMIT, async () => {
    const wrong: string[] = [];
    let tried = 0;
    for (const file of MARKDOWN_FILES) {
      await open(join(REPO, file));
      const headings = headingsOf(String(await ev("(buffer-text)")));
      for (let i = 0; i < headings.length; i += 17) {
        const here = headings[i]!;
        const nextSame = headings.slice(i + 1).find((heading) => heading.level <= here.level);
        const before = headings.slice(0, i);
        const prevSame = [...before].reverse().find((heading) => heading.level <= here.level);
        const parent = [...before].reverse().find((heading) => heading.level < here.level);
        const next = headings[i + 1];
        const cases: [string, number, string[], number][] = [
          ["] h from the line before", here.line - 1, ["]", "h"], here.line],
          ["] H", here.line, ["]", "H"], nextSame?.line ?? here.line],
          ["[ H", here.line, ["[", "H"], prevSame?.line ?? here.line],
          ["g h", here.line, ["g", "h"], parent?.line ?? here.line],
        ];
        if (next === undefined || next.line > here.line + 1) cases.push(["[ h from the line after", here.line + 1, ["[", "h"], here.line]);
        for (const [motion, from, keys, wanted] of cases) {
          if (from < 0) continue;
          tried += 1;
          await moveTo(from);
          const got = await press(...keys);
          if (got.line !== wanted) wrong.push(`${file} ${motion} from the line ${from + 1}: the cursor is on the line ${got.line + 1}, not ${wanted + 1} (${got.said})`);
        }
      }
    }
    expect({ tried, wrong }).toEqual({ tried, wrong: [] });
  });

  test("C-5 on one line shaped like a heading inside every fence of the ten real Markdown files: ] h from the line before and [ h from the line after never land on it, and land on a heading", LIMIT, async () => {
    const wrong: string[] = [];
    let lines = 0;
    for (const file of MARKDOWN_FILES) {
      await open(join(REPO, file));
      const text = String(await ev("(buffer-text)"));
      const headings = headingsOf(text);
      for (const line of readMarkdown(text).fencedHashes) {
        lines += 1;
        // ] h from the line before lands on the next heading after the line; [ h from the line after on the heading before it
        const next = headings.find((heading) => heading.line > line);
        const prev = [...headings].reverse().find((heading) => heading.line < line);
        const cases: [string, number, string[], number][] = [["] h", line - 1, ["]", "h"], next?.line ?? line - 1], ["[ h", line + 1, ["[", "h"], prev?.line ?? line + 1]];
        for (const [motion, from, keys, wanted] of cases) {
          await moveTo(from);
          const got = await press(...keys);
          if (got.line !== wanted) wrong.push(`${file} the line ${line + 1}, ${motion} from the line ${from + 1}: the cursor is on the line ${got.line + 1}, not ${wanted + 1} (${got.said})`);
        }
      }
    }
    // the setup proves itself: the ten files hold lines shaped like a heading inside a fence (305 at the measure, M-30)
    expect(lines).toBeGreaterThan(250);
    expect({ lines, wrong }).toEqual({ lines, wrong: [] });
  });

  test("C-6 T-Lisp: a defun and a defmacro are entries of the kind function; a defvar, a lambda and a deftest are not", LIMIT, async () => {
    await open(fixture("tlisp", "commands.tlisp"));
    await parse();
    expect(await index()).toEqual(withLevels([
      e("sample-add", "function", 8, 0),
      e("sample-scale", "function", 12, 0), // the lambda in its body is not a named place
      e("make-counter", "function", 17, 0),
      e("sample-twice", "function", 23, 0), // a defmacro: the parser gives it the kind function
    ]));
  });

  test("C-6 TypeScript: a function, an interface, a type, an enum and a class are entries; the methods of a class and of an interface are its children; a variable whose value is a function is an entry of the kind function", LIMIT, async () => {
    await open(fixture("typescript", "handlers.ts"));
    await parse();
    expect(await index()).toEqual(withLevels([
      e("Reply", "interface", 4, 7),
      e("ok", "function", 9, 7),
      e("notFound", "function", 13, 7),
      e("readShape", "function", 17, 7),
      e("describe", "function", 22, 13), // `export const describe = async () => {}`
      e("handle", "function", 27, 7),
      e("send", "function", 37, 6), // `const send = function () {}`
    ]));
    await open(fixture("typescript", "geometry.ts"));
    await parse();
    expect(await index()).toEqual(withLevels([
      e("Color", "enum", 2, 7),
      e("Shape", "interface", 8, 7, [e("area", "function", 10, 2), e("name", "function", 13, 2)]),
      e("Kind", "type-alias", 16, 12),
      e("Circle", "class", 18, 7, [e("constructor", "function", 19, 2), e("area", "function", 24, 2), e("name", "function", 28, 2), e("unit", "function", 32, 2)]),
      e("Square", "class", 37, 7, [e("constructor", "function", 38, 2), e("area", "function", 40, 2), e("name", "function", 44, 2)]),
      e("kindOf", "function", 49, 7),
    ]));
  });

  test("C-6 Python: a class holds its methods; a function holds the function defined in its body", LIMIT, async () => {
    await open(fixture("python", "memo.py"));
    await parse();
    expect(await index()).toEqual(withLevels([
      e("Cache", "class", 3, 0, [e("__init__", "function", 6, 4), e("known", "function", 11, 4), e("get", "function", 14, 4), e("put", "function", 21, 4), e("stats", "function", 24, 4)]),
      e("LimitedCache", "class", 28, 0, [e("__init__", "function", 31, 4), e("put", "function", 36, 4)]),
      e("memoize", "function", 45, 0, [e("wrapped", "function", 49, 4)]),
      e("slow_square", "function", 59, 0),
      e("fib", "function", 67, 0),
    ]));
  });

  test("C-6 C: a typedef is an entry of the kind typedef that holds the struct it names; a struct, a union, an enum and a function are entries; a struct named in a declaration is not", LIMIT, async () => {
    await open(fixture("c", "list.c"));
    await parse();
    expect(await index()).toEqual(withLevels([
      e("node_t", "typedef", 9, 0, [e("node", "struct", 9, 8)]),
      e("list", "struct", 14, 0),
      e("list_new", "function", 20, 0),
      e("check", "function", 32, 0),
      e("list_push", "function", 37, 0),
      e("list_pop", "function", 54, 0),
      e("list_length", "function", 70, 0),
      e("list_free", "function", 75, 0),
    ]));
    await open(fixture("c", "hash.c"));
    await parse();
    expect(leaves((await index())!)).toEqual(["slot_state@4", "slot_value@6", "entry_t@11", "hash_table@17", "hash_key@23", "hash_new@33", "hash_put@45", "hash_get@67"]);
  });

  test("C-6 Go: a struct, an interface, a function and a method are entries at the top, as the tree gives them; a method of an interface is its child; a function without a name is not", LIMIT, async () => {
    await open(fixture("go", "server.go"));
    await parse();
    expect(await index()).toEqual(withLevels([
      e("Request", "struct", 15, 0),
      e("Response", "struct", 22, 0),
      e("Handler", "interface", 29, 0, [e("Handle", "method", 30, 1)]),
      e("Server", "struct", 34, 0),
      e("New", "function", 46, 0),
      e("Addr", "method", 55, 0),
      e("Serve", "method", 60, 0),
      e("ServeHTTP", "method", 69, 0),
      e("remember", "method", 84, 0),
      e("Count", "method", 91, 0),
    ]));
  });

  for (const [language, files] of Object.entries(CODE_SAMPLES)) {
    test(`C-6 ${language}: on each sample file the index is the named nodes of the tree the parser gives, by the table of kinds, nested as the tree nests them (${files.length} files)`, LIMIT, async () => {
      for (const path of files) {
        await open(path);
        await parse();
        expect({ file: path.slice(REPO.length + 1), index: await index() }).toEqual({ file: path.slice(REPO.length + 1), index: indexOfFile(path, readFileSync(path, "utf8")) });
      }
    });
  }

  test("C-6 (markdown-headings) and (ast-definitions) answer the entries the index is made of, whatever the mode of the buffer", LIMIT, async () => {
    await openText("note-index.md", SHAPES);
    expect(await ev("(markdown-headings)")).toEqual(SHAPES_TREE);
    expect(await index()).toEqual((await ev("(markdown-headings)")) as Entry[]);
    await open(fixture("tlisp", "commands.tlisp"));
    // the cache holds no tree (the rows before may have left one): nothing named
    expect(await refusal("(ast-invalidate)")).toBe("");
    expect(await ev("(ast-count-nodes)")).toBe(0);
    expect(await index()).toBeNull();
    expect(await ev("(ast-definitions)")).toBeNull();
    await parse();
    expect(await index()).toEqual((await ev("(ast-definitions)")) as Entry[]);
    expect(await refusal('(defun text-index () (ast-definitions))')).toBe("");
    await openText("note.txt", "nothing named here\n");
    expect(await index()).toBeNull(); // a buffer of text has no tree: no entry
  });

  test("C-7 a buffer of code with no tree in the cache answers nil, and (buffer-index) starts no parse; a parse that fails leaves nil and the editor whole", LIMIT, async () => {
    await open(fixture("python", "shapes.py"));
    // the cache holds no tree (the rows before may have left one)
    expect(await refusal("(ast-invalidate)")).toBe("");
    expect(await ev("(ast-count-nodes)")).toBe(0);
    expect(await index()).toBeNull();
    // and (buffer-index) started no parse: the answer of the first parse says `ast:` and not `cached-ast:`
    expect(String(await ev("(ast-parse-buffer)")).match(/^([a-z-]+):/)?.[1]).toBe("ast");
    expect(leaves((await index())!)).toEqual(["Point@3", "__init__@6", "moved@10", "distance_to@13", "Rectangle@17", "__init__@20", "area@25", "perimeter@28", "contains@31", "total_area@37", "bounding_box@42"]);
    await open(fixture("go", "main.go")); // its first line is a comment: the parser of Go answers an error
    expect(await refusal("(ast-parse-buffer)")).toContain("Expected identifier after package");
    expect(await index()).toBeNull();
    expect(await ev("(buffer-current)")).toBe(fixture("go", "main.go"));
  });

  test("C-7 a tree older than the buffer is not read: after one character on a parsed file the index is nil while the tree is still in the cache, and it comes back with the next parse", LIMIT, async () => {
    await open(fixture("python", "shapes.py"));
    await parse();
    const before = leaves((await index())!);
    expect(before.length).toBeGreaterThan(0);
    expect(await refusal('(progn (cursor-move 0 0) (buffer-insert "x") nil)')).toBe("");
    // the tree of the text before the character is in the cache still (its count is not 0): its lines are not those of the buffer
    expect([Number(await ev("(ast-count-nodes)")) > 0, await index()]).toEqual([true, null]);
    // the next parse reads the text of now: the index is back, a line lower nowhere
    expect(String(await ev("(ast-parse-buffer)")).match(/^([a-z-]+):/)?.[1]).toBe("ast");
    expect(leaves((await index())!)).toEqual(before);
  });

  test("C-8 a buffer of a language without a parser (JSON, CSS, shell, text) answers nil, and so does the scratch buffer: its interaction mode (#805) has a parser, but the buffer holds nothing but the comment lines of its message", LIMIT, async () => {
    const modes: Record<string, unknown> = {};
    const plain = await openText("note-plain.txt", "{\"not\": \"code\"}\n");
    for (const path of [...NO_PARSER_FILES, plain]) {
      await open(path);
      modes[path.startsWith(REPO) ? path.slice(REPO.length + 1) : path] = [await ev("(major-mode-get)"), await index()];
    }
    expect(await refusal('(switch-to-buffer "*scratch*")')).toBe("");
    modes["*scratch*"] = [await ev("(major-mode-get)"), await index()];
    expect(modes).toEqual({
      "package.json": ["json", null],
      "tsconfig.json": ["json", null],
      "website/app/globals.css": ["css", null],
      "adws/engine/build.sh": ["shell", null],
      [plain]: ["text", null],
      "*scratch*": ["lisp-interaction", null],
    });
  });

  test("C-9 (document-symbols) answers what it answered before: the bindings of the root scope, flat, a variable among them; and its description in the reference says so", LIMIT, async () => {
    await open(fixture("tlisp", "commands.tlisp"));
    await parse();
    const symbols = (await ev("(document-symbols)")) as Record<string, unknown>[];
    // flat: four fields and neither `level` nor `children`; a defvar is listed beside the defuns
    expect([...new Set(symbols.map((symbol) => Object.keys(symbol).sort().join(",")))]).toEqual(["column,kind,line,name"]);
    expect(new Set(symbols.map((symbol) => symbol.name))).toEqual(new Set(["sample-ring", "sample-add", "sample-scale", "make-counter", "sample-twice"]));
    // the entry of the reference, from its head to its end
    const lines = readFileSync(join(REPO, "docs/tmax/tlisp.texinfo"), "utf8").split("\n");
    const head = lines.findIndex((line) => /^@deffn \w+ document-symbols$/.test(line));
    expect(head).toBeGreaterThanOrEqual(0);
    const end = lines.indexOf("@end deffn", head);
    const entry = lines.slice(head, end).join("\n");
    expect({ hasTheWords: /bindings of the root scope/.test(entry) && /flat/.test(entry), namesTheIndex: /buffer-index/.test(entry) }).toEqual({ hasTheWords: true, namesTheIndex: true });
  });
});
