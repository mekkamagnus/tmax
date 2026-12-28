/**
 * @file rows-engine-863.test.ts
 * @description The row engine (SPEC-863), piece 1: ONE module holds what the lists of rows share, and the datatable
 * stands on it without changing what it shows.
 *
 * The rows drive an editor of the process, each key by the name the key handler gives it (`handleKey`): the name of
 * the return key is `Enter`, never `RET`.
 *
 * THE FREEZE (C-3). The proof that the extraction changed nothing is the datatable of main `e936bf670` against the
 * datatable of the branch, LINE FOR LINE: the lines of the buffer, the ranges with a face, the place of the cursor and
 * the window that is current after each key. The fixture `test/fixtures/rows-863/datatable-view.txt` was written from
 * main BEFORE the engine existed, through the doors a user has alone (the commands of the datatable and its keys);
 * with `ROWS863_FREEZE=1` this file writes it again and compares nothing. Its lines are produced only by the doors of
 * the datatable, so the same rows run before and after the change. A path of the fixture is written `<folder>`: the
 * folder is made under the private temp folder of the run, and the length of that path is not a thing a row reads.
 *
 * The fixture of the files is made under the private temp folder of the run and removed at the end by an operand that
 * is checked first. The datatable reads the folder of the fixture alone: its folders are set before it opens, so the
 * journal of the editor is never read.
 */

import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";

type Editor = EditorFixture["editor"];
const HERE = dirname(fileURLToPath(import.meta.url));
const M = "editor/commands/markdown/datatable";
const R = "editor/commands/rows";
const VIEW = "*Datatable*";
const FIXTURE = join(HERE, "..", "fixtures", "rows-863", "datatable-view.txt");

/** A form evaluated in the global scope; its answer as a plain value (nil is null, a list an array, a hashmap an object), or the words of its error. */
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plain(w)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plain(r.right);
};
/** A form run in the editor; its error is KEPT for the freeze (a line by error, under the scene) instead of ending the run. */
const errors: string[] = [];
const tl = (ed: Editor, form: string): void => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { message?: string; details?: { failure?: { line?: number } }; variant?: string } };
  if (r._tag === "Left") errors.push(`ERROR ${r.left?.variant ?? ""}: ${r.left?.message ?? ""} (datatable.tlisp or rows.tlisp, line ${r.left?.details?.failure?.line ?? "?"})`);
};
/** A key pressed in the editor; the errors of what it ran are kept by the freeze. */
const press = async (ed: Editor, key: string): Promise<void> => {
  await ed.handleKey(key);
};

const lit = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t")}"`;

// ── the fixture ──────────────────────────────────────────────────────────────────────────────────────────────

const DAILY = [
  "# 2026-12-27",
  "",
  "## Journal",
  "",
  "Some prose under a heading.",
  "",
  "## fix the parser crash on lambdas #todo #tmax",
  "Due: 2026-28",
  "",
  "### write the failing row first, then the row that reads the face of the band of the file, then the rest #todo #urgent",
  "",
  "- [ ] a checkbox with a state tag #next",
  "",
  "## call the bank #next",
  "Sch: 2026-12-22",
  "",
  "### a tab\tin a title #doing",
  "",
  "#### 日本語の見出し and an emoji 😀 in a title of a task #todo #work",
  "",
  "## write the agenda RFC #completed",
  "",
  "## learn C# and look at issue#12 #cancelled",
  "",
];
const LONG_NAME = "a-note-whose-name-is-longer-than-the-band-of-the-file.md";
const NOTE = [
  "# Project",
  "",
  "## Write the renderer spike #tmax #next",
  "",
  "### measure the gathering cost first #todo #tmax",
  "",
  "### file the issue #completed",
  "",
];

let folder = "";
/** Removes the folder of the fixture. The operand is read and compared with what it is expected to be, first. */
const removeFixture = (path: string): void => {
  if (!path.startsWith(join(realpathSync(tmpdir()), "tmax-rows863-"))) throw new Error(`refused to remove "${path}"`);
  rmSync(path, { recursive: true, force: true });
};
beforeAll(() => {
  folder = mkdtempSync(join(realpathSync(tmpdir()), "tmax-rows863-"));
  mkdirSync(join(folder, "project"));
  writeFileSync(join(folder, "daily.md"), `${DAILY.join("\n")}\n`, "utf-8");
  writeFileSync(join(folder, LONG_NAME), `${NOTE.join("\n")}\n`, "utf-8");
  writeFileSync(join(folder, "project", "note.md"), `${NOTE.join("\n")}\n`, "utf-8");
  mkdirSync(join(folder, "empty-set"));
  writeFileSync(join(folder, "empty-set", "none.md"), "No heading in this file.\n", "utf-8");
});
afterAll(() => removeFixture(folder));

const opened: EditorFixture[] = [];
afterEach(() => {
  for (const fixture of opened.splice(0)) fixture.dispose();
});
/** An editor of the process on the first line of the file of the fixture. */
const editor = async (): Promise<Editor> => {
  const fixture = await createEditorFixture({ initialContent: "the buffer the user is in\nsecond line\nthird line\n" });
  opened.push(fixture);
  const ed = fixture.editor;
  tl(ed, `(${M}/markdown-datatable-folders-set (list ${lit(folder)}))`);
  return ed;
};
/** The datatable open in the editor, on the fixture. */
const datatable = async (): Promise<Editor> => {
  const ed = await editor();
  tl(ed, `(${M}/markdown-datatable)`);
  return ed;
};
/** The buffer under the cursor of the editor, the cursor put on LINE, column COLUMN. */
const onLine = (ed: Editor, line: number, column = 0): void => {
  tl(ed, `(cursor-move ${line} ${column})`);
};
/** The number of the first line of the row whose title holds TEXT, read from the buffer. */
const rowOf = (ed: Editor, text: string): number => {
  const lines = String(ev(ed, "(buffer-text)")).split("\n");
  const found = lines.findIndex((line) => line.slice(2).includes(text));
  if (found < 1) throw new Error(`no row holds "${text}": ${JSON.stringify(lines)}`);
  return found;
};

// ── the freeze ───────────────────────────────────────────────────────────────────────────────────────────────

/** What a scene leaves on the screen and in the editor: the buffer, the cursor, the mode, the window, the status line, the lines and the ranges with a face. */
const snap = (ed: Editor): string[] => {
  const path = (text: string): string => [folder, realpathSync(folder)].reduce((out, one) => out.split(one).join("<folder>"), text);
  const head = [
    `buffer ${path(String(ev(ed, "(buffer-current)")))}`,
    `cursor ${String(ev(ed, "(cursor-line)"))}:${String(ev(ed, "(cursor-column)"))}`,
    `mode ${String(ev(ed, "(major-mode-get)"))}`,
    `window ${String(ev(ed, "(window-count)"))}:${String(ev(ed, "(window-current)"))}`,
    `status ${path(String(ev(ed, "(editor-status)")))}`,
  ];
  const lines = String(ev(ed, "(buffer-text)")).split("\n").map((line) => `| ${path(line)}`);
  const faces = (ev(ed, "(buffer-faces)") as [number, number, number, number, string][])
    .map(([line, from, , to, face]) => `face ${line}:${from}-${to}:${face}`);
  return [...head, ...lines, ...faces];
};
type Scene = { name: string; run: (say: (label: string, ed: Editor) => void, ed: Editor) => Promise<void> };
/** A GROUP of scenes on ONE editor of the process (an editor costs seconds under the load of the machine): the groups end where the state of the one before is not what the next begins with. */
type Group = { name: string; open: () => Promise<Editor>; scenes: Scene[] };

/** The scenes of the freeze, in seven groups. */
const GROUPS: Group[] = [
  { name: "the default view, its keys, its marks and its jumps", open: datatable, scenes: [
    { name: "the default view", run: async (say, ed) => { await say("opened", ed); } },
    { name: "the keys of the view", run: async (say, ed) => {
      for (const [key, label] of [["j", "j"], ["j", "j again"], ["k", "k"], ["Home", "Home"], ["End", "End"], ["G", "G"], ["C-d", "C-d"], ["C-u", "C-u"], ["C-l", "C-l"]] as const) {
        await press(ed, key);
        await say(label, ed);
      }
    } },
    { name: "the keys from a line of a wrap and from the lines over the rows", run: async (say, ed) => {
      const row = rowOf(ed, "write the failing row first");
      onLine(ed, row + 1);
      await say("on the second line of a wrapped task", ed);
      await press(ed, "k");
      await say("k", ed);
      onLine(ed, row + 1);
      await press(ed, "j");
      await say("j", ed);
      onLine(ed, 0);
      await press(ed, "j");
      await say("j on the title line", ed);
      await press(ed, "k");
      await say("k on the first row", ed);
      onLine(ed, 1);
      await press(ed, "k");
      await say("k on the blank line", ed);
    } },
    { name: "the marks", run: async (say, ed) => {
      onLine(ed, rowOf(ed, "call the bank"));
      await press(ed, "x");
      await say("x on the first marked task", ed);
      onLine(ed, rowOf(ed, "write the agenda RFC"));
      await press(ed, "x");
      await say("x on the second marked task", ed);
      await press(ed, "x");
      await say("x again on a marked task", ed);
      await press(ed, "X");
      await say("X", ed);
      await press(ed, "X");
      await say("X again on a task not marked", ed);
      onLine(ed, 0);
      await press(ed, "x");
      await say("x on the title line", ed);
    } },
    { name: "the pages right and left at a narrow window, and the columns", run: async (say, ed) => {
      onLine(ed, rowOf(ed, "file the issue"));
      await press(ed, "L");
      await say("L", ed);
      await press(ed, "C-b");
      await say("C-b", ed);
      await press(ed, "C-f");
      await say("C-f", ed);
      await press(ed, "H");
      await say("H", ed);
    } },
    { name: "g reads the files again", run: async (say, ed) => {
      onLine(ed, rowOf(ed, "call the bank"));
      await press(ed, "g");
      await say("g", ed);
    } },
    { name: "the jumps", run: async (say, ed) => {
      // the row is read before the split: at the width of the narrower window its title wraps and is not whole on any line
      const row = rowOf(ed, "measure the gathering cost first");
      await press(ed, "Tab");
      await say("Tab", ed);
      tl(ed, "(window-prev)");
      await say("back in the window of the list", ed);
      onLine(ed, row);
      await press(ed, " ");
      await say("the space bar", ed);
      await press(ed, "Enter");
      await say("Enter", ed);
      tl(ed, `(switch-to-buffer ${lit(VIEW)})`);
      await say("the list again, by switch-to-buffer", ed);
      onLine(ed, 0);
      await press(ed, "Enter");
      await say("Enter on the title line", ed);
    } },
  ] },
  { name: "the filter", open: datatable, scenes: [
    { name: "the filter", run: async (say, ed) => {
      tl(ed, `(${M}/markdown-datatable-filter-accept "tmax")`);
      await say("the filter tmax", ed);
      tl(ed, `(${M}/markdown-datatable-filter-accept "next|doing")`);
      await say("the filter next|doing", ed);
      tl(ed, `(${M}/markdown-datatable-filter-accept "nothing")`);
      await say("a filter that keeps no row", ed);
      tl(ed, `(${M}/markdown-datatable-filter-clear)`);
      await say("cleared", ed);
      tl(ed, `(${M}/markdown-datatable-filter-accept "todo")`);
      onLine(ed, rowOf(ed, "fix the parser crash on lambdas"));
      await press(ed, "x");
      await say("a mark under a filter", ed);
      tl(ed, `(${M}/markdown-datatable-filter-accept "next")`);
      await say("the marked task left out by the filter", ed);
      tl(ed, `(${M}/markdown-datatable-filter-clear)`);
      await say("the filter cleared: the star is back", ed);
    } },
  ] },
  { name: "what is not saved", open: editor, scenes: [
    { name: "what is not saved", run: async (say, ed) => {
      tl(ed, `(find-file-open ${lit(join(folder, "daily.md"))})`);
      tl(ed, '(progn (cursor-move 2 0) (buffer-insert "typed and not saved") t)');
      tl(ed, `(${M}/markdown-datatable)`);
      await say("opened from a buffer with changes not saved", ed);
      onLine(ed, rowOf(ed, "fix the parser crash on lambdas"));
      await press(ed, "Enter");
      await say("Enter on a task of the file not saved", ed);
    } },
  ] },
  { name: "the views", open: editor, scenes: [
    { name: "a view of two blocks, a view of one block, a block that selects nothing", run: async (say, ed) => {
      tl(ed, `(${M}/markdown-datatable-define-view "gtd" "Getting things done" '(("To Refile" "todo") ("Next" "next|doing") ("Done last week" "completed") ("Nothing here" "nothingtag")))`);
      tl(ed, `(${M}/markdown-datatable-define-view "one" "One block" '(("Only the next" "next")))`);
      tl(ed, `(${M}/markdown-datatable "gtd")`);
      await say("the view gtd", ed);
      onLine(ed, rowOf(ed, "measure the gathering cost first"));
      await press(ed, "j");
      await say("j to the line after a block", ed);
      await press(ed, "k");
      await say("k back", ed);
      onLine(ed, 1);
      await press(ed, "x");
      await say("x in a view of blocks", ed);
      tl(ed, `(${M}/markdown-datatable "one")`);
      await say("the view of one block", ed);
      tl(ed, `(${M}/markdown-datatable "nothingtag")`);
      await say("a view whose name no block gives", ed);
    } },
    { name: "two views open at once", run: async (say, ed) => {
      tl(ed, `(${M}/markdown-datatable-define-view "gtd" "Getting things done" '(("To Refile" "todo") ("Next" "next|doing")))`);
      tl(ed, `(${M}/markdown-datatable)`);
      onLine(ed, rowOf(ed, "call the bank"));
      await press(ed, "x");
      await say("the default view, one task marked", ed);
      tl(ed, `(${M}/markdown-datatable "gtd")`);
      onLine(ed, rowOf(ed, "Write the renderer spike"));
      await press(ed, "x");
      await say("the view gtd, another task marked", ed);
      tl(ed, `(switch-to-buffer ${lit(VIEW)})`);
      await say("the default view again", ed);
      await press(ed, "q");
      await say("q in the default view", ed);
      tl(ed, '(switch-to-buffer "*Datatable: gtd*")');
      await say("the view gtd again", ed);
      await press(ed, "q");
      await say("q in the view gtd", ed);
    } },
  ] },
  { name: "the settings: the ellipsis, the state tags, no task", open: editor, scenes: [
    { name: "the ellipsis", run: async (say, ed) => {
      tl(ed, `(${M}/markdown-datatable-ellipsis-toggle)`);
      tl(ed, `(${M}/markdown-datatable)`);
      await say("the view with the ellipsis on", ed);
      tl(ed, `(${M}/markdown-datatable-ellipsis-toggle)`);
      await say("the ellipsis turned off in the view", ed);
    } },
    { name: "the state tags in another order", run: async (say, ed) => {
      tl(ed, `(${M}/markdown-datatable-state-tags-set (list "next" "todo"))`);
      await press(ed, "g");
      await say("two states only, next first", ed);
    } },
    { name: "no task", run: async (say, ed) => {
      tl(ed, `(${M}/markdown-datatable-folders-set (list ${lit(join(folder, "empty-set"))}))`);
      await press(ed, "g");
      await say("a folder with no task", ed);
      tl(ed, `(${M}/markdown-datatable-folders-set (list))`);
      await press(ed, "g");
      await say("no folder at all", ed);
      tl(ed, `(${M}/markdown-datatable-define-view "none" "A view with no task" '(("Nothing" "nothingtag")))`);
      tl(ed, `(${M}/markdown-datatable "none")`);
      await say("a view whose block selects nothing", ed);
    } },
  ] },
  { name: "the help and the keys that are no key", open: datatable, scenes: [
    { name: "the help", run: async (say, ed) => {
      await press(ed, "?");
      await say("the page of the help", ed);
      await press(ed, "q");
      await say("q on the page", ed);
    } },
    { name: "keys that are no key of the view, and the count", run: async (say, ed) => {
      for (const key of ["i", "d", "n", "l", "e", "S", ":"]) {
        await press(ed, key);
        await say(key, ed);
      }
      await press(ed, "3");
      await press(ed, "j");
      await say("3 then j", ed);
    } },
  ] },
  { name: "q", open: editor, scenes: [
    { name: "q", run: async (say, ed) => {
      onLine(ed, 2, 3);
      tl(ed, `(${M}/markdown-datatable)`);
      onLine(ed, rowOf(ed, "call the bank"));
      await press(ed, "Tab");
      tl(ed, "(window-prev)");
      await say("after Tab, back in the window of the list", ed);
      await press(ed, "q");
      await say("q", ed);
    } },
  ] },
];
/** Every scene of the freeze, run through the doors of the datatable: the text of the freeze. */
const freezeText = async (): Promise<string> => {
  const out: string[] = ["# The datatable of main e936bf670 through its doors, frozen before the row engine existed. Written by test/unit/rows-engine-863.test.ts (ROWS863_FREEZE=1); read by the freeze row. A path of the fixture is <folder>. One editor of the process by group of scenes; a scene begins where the one before it in its group ended."];
  for (const group of GROUPS) {
    const ed = await group.open();
    out.push(`# ${group.name}`);
    for (const one of group.scenes) {
      out.push(`== ${one.name}`);
      await one.run(async (label, editor) => {
        out.push(`-- ${label}`);
        out.push(...snap(editor));
        out.push(...errors.splice(0));
      }, ed);
    }
  }
  return `${out.join("\n")}\n`;
};

describe("SPEC-863 piece 1: the freeze of the datatable (C-3)", () => {
  test("the datatable shows what it showed on main e936bf670, line for line: the lines, the faces, the cursor, the window and the status line after each key", async () => {
    const text = await freezeText();
    if (process.env.ROWS863_FREEZE === "1") {
      writeFileSync(FIXTURE, text, "utf-8");
      console.log(`the freeze written: ${FIXTURE} (${text.length} bytes, ${text.split("\n").length} lines)`);
      return;
    }
    // the text of the branch, for a read of every difference (a file under GRADE/, never committed)
    if (process.env.ROWS863_DUMP) writeFileSync(process.env.ROWS863_DUMP, text, "utf-8");
    const frozen = readFileSync(FIXTURE, "utf-8");
    const theirs = snaps(frozen);
    const mine = snaps(text);
    expect(mine.map((one) => `${one.group} / ${one.scene} / ${one.label}`)).toEqual(theirs.map((one) => `${one.group} / ${one.scene} / ${one.label}`)); // the same snaps under the same names, in the same order
    const wrong: string[] = [];
    const changed = new Set<string>();
    mine.forEach((one, i) => {
      const main = theirs[i]!;
      const name = `${one.group} / ${one.scene} / ${one.label}`;
      if (JSON.stringify(one.lines) === JSON.stringify(main.lines)) return;
      const intended = INTENDED[name];
      if (intended && JSON.stringify(intended(main.lines)) === JSON.stringify(one.lines)) changed.add(name);
      else wrong.push(`${name}: main held ${JSON.stringify(main.lines.slice(0, 8))}; the branch holds ${JSON.stringify(one.lines.slice(0, 8))}`);
    });
    // no difference that is not one of the intended ones, and each intended one is there
    expect(wrong).toEqual([]);
    expect([...changed].sort()).toEqual(Object.keys(INTENDED).sort());
  }, 240_000);
});

/** A snap of the freeze: its lines under the label of its scene, of its group. */
type Snap = { group: string; scene: string; label: string; lines: string[] };
const snaps = (text: string): Snap[] => {
  const out: Snap[] = [];
  let group = "";
  let scene = "";
  for (const line of text.split("\n")) {
    if (line.startsWith("# ")) group = line.slice(2);
    else if (line.startsWith("== ")) scene = line.slice(3);
    else if (line.startsWith("-- ")) out.push({ group, scene, label: line.slice(3), lines: [] });
    else if (out.length > 0 && !line.startsWith("#")) out[out.length - 1]!.lines.push(line);
  }
  return out;
};

/**
 * The snaps where the branch DIFFERS from main, each intended and each the whole change: `q` gives the buffer shown
 * before the list back BY ITS IDENTITY, with its cursor where it was when the list opened (the spec, C-5). Main
 * put the cursor at the top of that buffer, and when that buffer was killed meanwhile it left on the screen
 * whatever buffer the editor chose after the kill. Keyed by the group, the scene and the label; each holds the
 * lines of the branch as a function of the lines of main. Every other snap is equal, line for line.
 */
const INTENDED: Record<string, (main: string[]) => string[]> = {
  // the cursor stands where it was in the buffer before (line 2, column 3) when the view opened
  "q / q / q": (main) => main.map((line) => (line.startsWith("cursor ") ? "cursor 2:3" : line)),
  // the view was opened from *Datatable: one*, where the cursor stood on line 2
  "the views / two views open at once / q in the default view": (main) => main.map((line) => (line.startsWith("cursor ") ? "cursor 2:0" : line)),
  // the buffer before (*Datatable*) was killed by the q before it: by its identity it is not *Datatable* rebuilt, and *scratch* is shown
  "the views / two views open at once / q in the view gtd": () => [
    "buffer *scratch*",
    "cursor 0:0",
    "mode lisp-interaction",
    "window 1:0",
    "status ",
    "| ;; This buffer is for text that is not saved, and for T-Lisp evaluation.",
    "| ;; To create a file, visit it with :e FILE and enter text in its buffer.",
    "| ",
  ],
};

// ── the engine (C-1, C-2, C-5, C-6) ───────────────────────────────────────────────────────────────────────

/** The functions of the datatable that left it for the engine (their logic is in the engine now): twenty-four. */
const LEFT = ["pad", "cut", "pieces", "words", "packed", "title-lines", "goto-row", "top-line", "rank-of-line", "place-after", "index-of-line", "line-map",
  "clear-buffer", "window-at", "other-window", "snap", "row-from", "row-until", "room", "widest-line", "take-over", "mark-key", "task-lines", "toggle-mark"];
/** The seventeen commands of the keys of the datatable whose logic is the engine's now. */
const MOVED = ["next-row", "previous-row", "first-row", "last-row", "jump", "display-other-window", "show", "half-page-down", "half-page-up", "page-right",
  "page-left", "first-column", "last-column", "recentre", "mark", "unmark", "quit"];
const CORE = join(HERE, "..", "..", "src", "tlisp", "core");

describe("SPEC-863 piece 1: ONE module holds what the lists share (C-1)", () => {
  test("the module of the engine is loaded before the datatable and every name it exports is a function or a variable of the editor", () => {
    const source = readFileSync(join(CORE, "commands", "rows.tlisp"), "utf8");
    const exports = /\(export ([^)]+)\)/.exec(source)?.[1]?.split(/\s+/) ?? [];
    expect(exports.length).toBeGreaterThan(35);
    expect(source).toMatch(/\(defmodule editor\/commands\/rows/);
    // loaded before the markdown modules, which hold the datatable
    const normal = readFileSync(join(CORE, "bindings", "normal.tlisp"), "utf8");
    expect(normal.indexOf("(require-module editor/commands/rows)")).toBeGreaterThan(0);
    expect(normal.indexOf("(require-module editor/commands/rows)")).toBeLessThan(normal.indexOf("(require-module editor/commands/markdown)"));
    expect(exports.filter((name) => name.startsWith("rows-"))).toEqual(exports); // every name speaks of the engine
  });

  test("no file of TypeScript under src/editor names the engine: nothing of TypeScript was added for it", () => {
    const walk = (dir: string): string[] => readdirSync(join(dir)).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });
    const files = walk(join(HERE, "..", "..", "src", "editor")).filter((path) => path.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(50);
    expect(files.filter((path) => /editor\/commands\/rows|\brows-(open|draw|close|take-over)\b/.test(readFileSync(path, "utf8")))).toEqual([]);
  });
});

describe("SPEC-863 piece 1: the datatable holds no copy (C-2)", () => {
  test("the twenty-four functions that were the layout, the walk by row, a jump, the turn to a window, a mark toggled or the take-over are gone from the datatable by name", () => {
    const source = readFileSync(join(CORE, "commands", "markdown", "datatable.tlisp"), "utf8");
    for (const name of LEFT) {
      expect(source, `${name} still has a form in the datatable`).not.toMatch(new RegExp(`^\\(defun markdown-datatable-${name}(?![a-z0-9!?-])`, "m"));
    }
    expect(source).not.toMatch(/^\(defvar markdown-datatable-(rows|lines|marks|return-buffer|ellipsis|handlers-keys|indent|state-width|file-width|right|title-column)\b/m);
  });

  test("each of the seventeen commands of a key whose logic moved is ONE step: the door of the datatable (its guard when it had one) and ONE call of the engine; it names no primitive of a buffer, of a window or of a keymap", () => {
    const source = readFileSync(join(CORE, "commands", "markdown", "datatable.tlisp"), "utf8");
    expect(MOVED.length).toBe(17);
    for (const name of MOVED) {
      const start = source.indexOf(`(defun markdown-datatable-${name} ()`);
      expect(start, name).toBeGreaterThan(0);
      const end = source.indexOf("\n(defun ", start + 1);
      const body = source.slice(start, end < 0 ? undefined : end).split("\n").slice(2).join("\n"); // the signature and the docstring left out
      expect(body.split("editor/commands/rows/").length - 1, `${name}: the calls of the engine`).toBe(1);
      expect(body, `${name} names a primitive`).not.toMatch(/\((?:buffer|window|viewport|cursor|split|keymap|editor\/keymaps)[a-z\/-]*|\(editor-set-|\(major-mode-|\(minor-mode-/);
      expect(body, `${name} does not pass the door of the datatable`).toContain("(markdown-datatable-enter)");
    }
  });
});

const ENGINE = "editor/commands/rows";
/** An editor of the process kept by the file (it is disposed with the others). */
const fresh = async (content = "the buffer before\nsecond line\n"): Promise<Editor> => {
  const fixture = await createEditorFixture({ initialContent: content });
  opened.push(fixture);
  return fixture.editor;
};

describe("SPEC-863 piece 1: the line format and a list of the engine (C-1)", () => {
  test("a row is laid out from its bands: two blanks, the state in nine cells, the file in fifteen with its colon, a blank, the title flush on one column, the tags flush right; a band that is nil leaves no gap; a mark is a star in the first cell", async () => {
    const ed = await fresh();
    const lines = (form: string): string[] => ev(ed, form) as string[];
    const task = '(hashmap "state" "next")';
    const bands = `(list (${ENGINE}/rows-state-band ${task}) (${ENGINE}/rows-file-band "a.md"))`;
    /** The layout as the numbers of the design write it, apart from the code of the editor: the indent, the state in nine cells, the file in fifteen with its colon, the blank after each band. */
    const B = (count: number): string => " ".repeat(count);
    const stateAndFile = `  NEXT${B(5)} a.md:${B(10)} `; // the title stands on column 28
    const fileOnly = `  a.md:${B(10)} `; // the title stands on column 18
    // the state and the file: the tags end two cells before the last column (60 less 2 less 28 less 6: the room of the title is 24 with its last blank)
    expect(lines(`(${ENGINE}/rows-row-lines ${bands} "title" (list "tmax") 60 nil)`)).toEqual([`${stateAndFile}title${B(19)}:tmax:`]);
    // a mark: a star in the first cell, and the title on the same column
    expect(lines(`(${ENGINE}/rows-row-lines ${bands} "title" (list) 60 t)`)).toEqual([`* NEXT${B(5)} a.md:${B(10)} title`]);
    // no state: the band leaves no gap, and the title stands on column 18
    expect(lines(`(${ENGINE}/rows-row-lines (list nil (${ENGINE}/rows-file-band "a.md")) "title" (list) 60 nil)`)).toEqual([`${fileOnly}title`]);
    // a name longer than its band is cut at its last whole cell before the colon
    expect(lines(`(${ENGINE}/rows-row-lines (list (${ENGINE}/rows-file-band "a-note-longer-than-the-band.md")) "t" (list) 60 nil)`)).toEqual(["  a-note-longer-: t"]); // fourteen cells before the colon
    // the title wraps under its column; the ellipsis, when it is on, cuts it on one line (30 less 2 less 18: a room of 10)
    const wrap = `(${ENGINE}/rows-row-lines (list nil (${ENGINE}/rows-file-band "a.md")) "one two three four" (list) 30 nil)`;
    expect(lines(wrap)).toEqual([`${fileOnly}one two`, `${B(18)}three four`]);
    expect(ev(ed, `(${ENGINE}/rows-ellipsis-toggle)`)).toBe(true);
    expect(lines(wrap)).toEqual([`${fileOnly}one two t…`]);
    expect(ev(ed, `(${ENGINE}/rows-ellipsis-toggle)`)).toBe(false);
    expect(lines(wrap)).toEqual([`${fileOnly}one two`, `${B(18)}three four`]);
  });

  test("the faces of the first line of a row: the band of the state has the face the face gives, the band of the file is grey", async () => {
    const ed = await fresh();
    expect(ev(ed, `(${ENGINE}/rows-row-faces (list (${ENGINE}/rows-state-band (hashmap "state" "next")) (${ENGINE}/rows-file-band "a.md")) "help-link")`)).toEqual([[2, 6, "help-link"], [12, 17, "help-note"]]);
    // no face for the state: the band of the file alone, on the column where it stands
    expect(ev(ed, `(${ENGINE}/rows-row-faces (list (${ENGINE}/rows-state-band (hashmap "state" "next")) (${ENGINE}/rows-file-band "a.md")) nil)`)).toEqual([[12, 17, "help-note"]]);
    expect(ev(ed, `(${ENGINE}/rows-row-faces (list nil (${ENGINE}/rows-file-band "a.md")) "help-link")`)).toEqual([[2, 7, "help-note"]]);
  });

  test("a list of the engine opened by hand, with a face of this test: its rows are kept under its buffer, a jump lands on the column of its record, a mark is a star, and the closing gives the buffer before back with its cursor", async () => {
    const ed = await fresh("the buffer before\nsecond line\n");
    const before = String(ev(ed, "(buffer-current)"));
    const file = join(folder, "engine.md");
    writeFileSync(file, "alpha\nbeta\ngamma\n", "utf-8");
    onLine(ed, 0, 5);
    tl(ed, `(defvar t863-records (list (hashmap "target" ${lit(file)} "line" 1 "col" 3 "text" "beta") (hashmap "target" ${lit(file)} "line" 2 "col" 0 "text" "gamma")) "The two records of the list of the test.")`);
    // the drawing of the face: one line by record, a star before a marked one
    tl(ed, `(defun t863-draw () "Draw the list of the test from its records." (${ENGINE}/rows-draw (mapcar (lambda (record) (list (list (concat (if (${ENGINE}/rows-marked-p (buffer-current) record) "*" " ") " " (nth 1 (${ENGINE}/rows-file-band "engine.md")) (hashmap-get record "text"))) record nil)) t863-records) t))`);
    tl(ed, `(${ENGINE}/rows-open "*t863*" (hashmap "mode" "fundamental" "noun" "row" "draw" "t863-draw"))`);
    tl(ed, "(t863-draw)");
    expect(errors.splice(0)).toEqual([]);
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-text)")]).toEqual(["*t863*", "  engine.md:beta\n  engine.md:gamma\n"]); // the drawing of the TEST pads nothing: the text of the band, then the text of the record
    // the keys are bound by hand on that buffer alone: the engine binds none by itself in this piece
    const kmap = `(editor/keymaps/buffer-keymap "*t863*")`;
    tl(ed, `(progn (editor/keymaps/buffer-set-keymap "*t863*" (editor/keymaps/keymap-init "t863")) (editor/keymaps/keymap-set-key ${kmap} "j" "(editor/commands/rows/rows-next-row)") (editor/keymaps/keymap-set-key ${kmap} "Enter" "(editor/commands/rows/rows-jump)") (editor/keymaps/keymap-set-key ${kmap} "x" "(editor/commands/rows/rows-mark)") t)`);
    expect(ev(ed, `(mapcar (lambda (row) (list (nth 0 row) (nth 1 row) (hashmap-get (nth 2 row) "text"))) (${ENGINE}/rows-rows "*t863*"))`)).toEqual([[0, 0, "beta"], [1, 1, "gamma"]]);
    await press(ed, "j");
    expect(ev(ed, "(cursor-line)")).toBe(1); // the second row
    await press(ed, "x");
    // the mark is the list's, under its own buffer; the keymap is this buffer's alone (three keys, bound by hand)
    expect([ev(ed, "(buffer-line 1)"), ev(ed, `(list (${ENGINE}/rows-marks "*t863*") (${ENGINE}/rows-marks "${before}") (length (hashmap-keys (hashmap-get ${kmap} "bindings"))) (${ENGINE}/rows-rows "${before}"))`)]).toEqual(["* engine.md:gamma", [[[file, 2]], [], 3, []]]); // in the buffer before there is no list
    expect(errors.splice(0)).toEqual([]);
    await press(ed, "Enter");
    // the jump: the file of the record, on its line and on ITS COLUMN
    expect([ev(ed, "(buffer-current)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)")]).toEqual([file, 2, 0]);
    tl(ed, '(buffer-switch "*t863*")');
    onLine(ed, 0, 0);
    await press(ed, "Enter");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)")]).toEqual([file, 1, 3]);
    // the closing: the buffer that was current when the list opened, with the cursor it had there
    tl(ed, '(buffer-switch "*t863*")');
    expect(ev(ed, `(${ENGINE}/rows-close)`)).toBe(true);
    expect([ev(ed, "(buffer-current)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)"), ev(ed, "(editor-status)")]).toEqual([before, 0, 5, ""]);
    expect(ev(ed, `(list (member "*t863*" (buffer-list)) (${ENGINE}/rows-rows "*t863*") (${ENGINE}/rows-marks "*t863*") (${ENGINE}/rows-list))`)).toEqual([null, [], [], null]);
    // outside a list the closing closes nothing
    expect(ev(ed, `(${ENGINE}/rows-close)`)).toBe(null);
    expect(ev(ed, "(buffer-current)")).toBe(before);
  });
});

describe("SPEC-863 piece 1: q and the state of each list (C-5, C-6)", () => {
  test("q gives the buffer before back BY ITS IDENTITY with its cursor: a buffer of the same name made after that one was killed is not it, and *scratch* is shown", async () => {
    const ed = await editor();
    expect(ev(ed, "(buffer-current)")).toBe("test");
    tl(ed, `(${M}/markdown-datatable)`);
    // the buffer before is killed by another way, and another buffer takes its name
    tl(ed, '(buffer-kill "test")');
    tl(ed, '(buffer-create "test")');
    tl(ed, `(switch-to-buffer "${VIEW}")`); // the buffer made took the place of the buffer shown
    expect([ev(ed, "(buffer-current)"), ev(ed, `(member "${VIEW}" (buffer-list))`) !== null]).toEqual([VIEW, true]); // the witnesses: the view is open and it is the buffer shown
    await press(ed, "q");
    expect([ev(ed, "(buffer-current)"), ev(ed, `(member "${VIEW}" (buffer-list))`), ev(ed, `(${ENGINE}/rows-rows "${VIEW}")`)]).toEqual(["*scratch*", null, []]);
  });

  test("q takes the marks and the message of the view with it: the view opened again has no mark, and the status line is empty after q", async () => {
    const ed = await datatable();
    onLine(ed, rowOf(ed, "call the bank"));
    await press(ed, "x");
    expect(String(ev(ed, "(buffer-line 0)"))).toBe("Marked: 1 row"); // the witness: a task is marked
    await press(ed, "q");
    expect(ev(ed, "(editor-status)")).toBe("");
    expect(ev(ed, `(${M}/markdown-datatable-marks)`)).toEqual([]);
    tl(ed, `(${M}/markdown-datatable)`);
    expect(String(ev(ed, "(buffer-line 0)")).startsWith("Datatable: ")).toBe(true); // no line of the marks over the title
  });

  test("each buffer of a view keeps its own rows and its own marks in the engine, under its buffer: two views open at once, and q in one leaves the other whole", async () => {
    const ed = await editor();
    const gtd = "*Datatable: gtd*";
    tl(ed, `(${M}/markdown-datatable-define-view "gtd" "Getting things done" '(("To Refile" "todo") ("Next" "next|doing")))`);
    tl(ed, `(${M}/markdown-datatable)`);
    onLine(ed, rowOf(ed, "call the bank"));
    await press(ed, "x");
    tl(ed, `(${M}/markdown-datatable "gtd")`);
    onLine(ed, rowOf(ed, "Write the renderer spike"));
    await press(ed, "x");
    const first = (name: string): unknown => ev(ed, `(list (length (${ENGINE}/rows-rows ${lit(name)})) (nth 0 (nth 0 (${ENGINE}/rows-rows ${lit(name)}))) (nth 0 (nth 1 (${ENGINE}/rows-rows ${lit(name)}))) (${ENGINE}/rows-marks ${lit(name)}))`);
    const ofDefault = first(VIEW);
    const ofGtd = first(gtd);
    expect([ofDefault, ofGtd]).toEqual([
      [13, 3, 4, [[join(folder, "daily.md"), 13]]], // the line of the marks stands over the rows
      [9, 4, 5, [[join(folder, LONG_NAME), 2]]], // two blocks: the title, a blank line, the header of the first block
    ]);
    // from one to the other and back: nothing moved
    for (const name of [VIEW, gtd, VIEW, gtd]) {
      tl(ed, `(switch-to-buffer ${lit(name)})`);
      expect([first(VIEW), first(gtd)], name).toEqual([ofDefault, ofGtd]);
    }
    await press(ed, "q"); // in gtd
    expect([first(VIEW), ev(ed, `(${ENGINE}/rows-rows ${lit(gtd)})`), ev(ed, `(${ENGINE}/rows-marks ${lit(gtd)})`), ev(ed, "(buffer-current)")]).toEqual([ofDefault, [], [], VIEW]);
  });
});

// ── what round 1-1 asked (F-3, F-5, F-6, F-7; MEMBER-1, MEMBER-4) ──────────────────────────────────────────

describe("SPEC-863 piece 1, after round 1-1: what the round asked", () => {
  test("(F-6, C-2) in an editor the twenty-four names that left the datatable are bound to no function, and the names that are functions now are", async () => {
    const ed = await fresh();
    expect(LEFT.length).toBe(24);
    for (const name of LEFT) expect([ev(ed, `(fboundp (quote markdown-datatable-${name}))`), ev(ed, `(fboundp (quote editor/commands/markdown/datatable/markdown-datatable-${name}))`)], name).toEqual([false, false]); // a name no function is bound to answers false
    for (const name of ["rows", "marks", "redraw", "refit", "forget", "ensure-keymap"]) expect(ev(ed, `(fboundp (quote ${M}/markdown-datatable-${name}))`), name).toBe(true);
    // the helpers the module keeps to itself (bands, task-pieces) and the open that no caller has are reached by no call; the fields of a row stay, a door for the configs
    expect(ev(ed, `(list (fboundp (quote ${M}/markdown-datatable-bands)) (fboundp (quote ${M}/markdown-datatable-task-pieces)))`)).toEqual([false, false]);
    expect(ev(ed, `(list (fboundp (quote ${M}/markdown-datatable-open)) (fboundp (quote ${M}/markdown-datatable-fields-of)))`)).toEqual([false, true]);
  });

  test("(MEMBER-1, C-8) the baseline of the public names of markdown is the inventory of the feature folder: what the row of the boundaries compares after its count, which is red on main and here", () => {
    const featDir = join(CORE, "commands", "markdown");
    const defunsIn = (source: string): string[] => {
      // a line of comment is cut at its first semicolon (for the names of the markdown modules no string holds one before a name)
      const noComments = source.split("\n").map((line) => { const at = line.indexOf(";"); return at >= 0 ? line.slice(0, at) : line; }).join("\n");
      return [...noComments.matchAll(/\(\s*defun\s+\(?\s*([A-Za-z0-9!?_-]+)/g)].map((m) => m[1]!).filter((name): name is string => typeof name === "string" && name.length > 0);
    };
    const sources = [readFileSync(join(CORE, "commands", "markdown.tlisp"), "utf8"), ...readdirSync(featDir).filter((name) => name.endsWith(".tlisp")).map((name) => readFileSync(join(featDir, name), "utf8"))];
    const publicNames = sources.flatMap(defunsIn).filter((name) => name.startsWith("markdown-")).sort();
    const baseline = readFileSync(join(HERE, "..", "..", ".chore44-baseline", "markdown-fns.txt"), "utf8").split("\n").map((line) => line.trim()).filter((line) => line.length > 0 && !line.startsWith("#")).sort();
    expect(publicNames.length).toBeGreaterThan(390);
    expect(publicNames).toEqual(baseline);
    expect(baseline.filter((name) => LEFT.some((left) => name === `markdown-datatable-${left}`))).toEqual([]); // no name that left
    expect(baseline).toContain("markdown-datatable-refit"); // a name that entered
  });

  test("(F-3) with one window, Tab and the space bar read the files again, as they did before the engine: a heading saved after the build is in the view after the split, and a mark on a task gone from its file is dropped", async () => {
    const ed = await datatable();
    const daily = join(folder, "daily.md");
    onLine(ed, rowOf(ed, "call the bank"));
    await press(ed, "x");
    expect(String(ev(ed, "(buffer-line 0)"))).toBe("Marked: 1 row"); // the witness: a task is marked
    // a heading is saved after the view was built; the marked task leaves its file
    const before = readFileSync(daily, "utf8").split("\n").filter((line) => !line.includes("## call the bank #next"));
    writeFileSync(daily, `${[...before.slice(0, -1), "", "## a heading saved after the build #todo", ""].join("\n")}`, "utf-8");
    await press(ed, "<Tab>");
    const linesOf = (): string[] => String(ev(ed, "(buffer-text)")).split("\n");
    expect(ev(ed, "(window-count)")).toBe(2); // the witness: the window was split
    expect(linesOf().some((line) => line.includes("a heading saved after the build"))).toBe(true);
    expect(linesOf()[0]).not.toContain("Marked"); // the mark of the task gone from the file is dropped, as g does
    expect(ev(ed, `(${M}/markdown-datatable-marks)`)).toEqual([]);
    expect(String(ev(ed, "(buffer-current)")).endsWith("daily.md")).toBe(true); // Tab went to the other window
  });

  test("(F-5, C-6) two lists of two faces open at once keep their rows and their marks apart: a mark and the closing in the list of the test leave the view of the datatable whole", async () => {
    const ed = await datatable(); // the face of the datatable, in *Datatable*
    const before = String(ev(ed, "(buffer-current)"));
    const file = join(folder, "engine.md");
    writeFileSync(file, "alpha\nbeta\n", "utf-8");
    tl(ed, `(defvar t863-records (list (hashmap "target" ${lit(file)} "line" 0 "col" 0 "text" "alpha") (hashmap "target" ${lit(file)} "line" 1 "col" 0 "text" "beta")) "The records of the list of the test.")`);
    tl(ed, `(defun t863-draw () "Draw the list of the test from its records." (${ENGINE}/rows-draw (mapcar (lambda (record) (list (list (concat (if (${ENGINE}/rows-marked-p (buffer-current) record) "*" " ") " " (hashmap-get record "text"))) record nil)) t863-records) t))`);
    // the face of the test: another mode, another word
    tl(ed, `(${ENGINE}/rows-open "*t863*" (hashmap "mode" "fundamental" "noun" "line" "draw" "t863-draw"))`);
    tl(ed, "(t863-draw)");
    const kmap = `(editor/keymaps/buffer-keymap "*t863*")`;
    tl(ed, `(progn (editor/keymaps/buffer-set-keymap "*t863*" (editor/keymaps/keymap-init "t863")) (editor/keymaps/keymap-set-key ${kmap} "x" "(editor/commands/rows/rows-mark)") t)`);
    const of = (name: string): unknown => ev(ed, `(list (length (${ENGINE}/rows-rows ${lit(name)})) (nth 0 (nth 0 (${ENGINE}/rows-rows ${lit(name)}))) (${ENGINE}/rows-marks ${lit(name)}))`);
    const viewBefore = of(VIEW);
    expect([viewBefore, of("*t863*")]).toEqual([[13, 2, []], [2, 0, []]]);
    await press(ed, "x"); // in the list of the test
    expect([of("*t863*"), of(VIEW), ev(ed, "(buffer-line 0)")]).toEqual([[2, 0, [[file, 0]]], viewBefore, "* alpha"]);
    tl(ed, '(cursor-move 5 0)');
    tl(ed, `(${ENGINE}/rows-jump)`);
    expect(ev(ed, "(editor-status)")).toBe("No line on this line"); // the noun of the face of the test
    expect(ev(ed, `(${ENGINE}/rows-close)`)).toBe(true);
    expect([of(VIEW), ev(ed, `(${ENGINE}/rows-rows "*t863*")`), ev(ed, `(${ENGINE}/rows-marks "*t863*")`), ev(ed, "(buffer-current)")]).toEqual([viewBefore, [], [], VIEW]);
    void before;
  });

  test("(F-7, C-1) a record whose target is the name of a buffer goes to that buffer, on its line and its column, and opens no file", async () => {
    const ed = await fresh("one\ntwo\nthree\n");
    const target = String(ev(ed, "(buffer-current)")); // the buffer the editor starts in, which has no file
    const buffers = ev(ed, "(length (buffer-list))");
    tl(ed, `(progn (${ENGINE}/rows-open "*t863*" (hashmap "mode" "fundamental" "noun" "row")) (${ENGINE}/rows-draw (list (list (list "  a buffer:  two") (hashmap "target" ${lit(target)} "line" 1 "col" 2 "text" "two") nil)) nil) t)`);
    tl(ed, `(progn (editor/keymaps/buffer-set-keymap "*t863*" (editor/keymaps/keymap-init "t863")) (editor/keymaps/keymap-set-key (editor/keymaps/buffer-keymap "*t863*") "Enter" "(editor/commands/rows/rows-jump)") t)`);
    await press(ed, "Enter");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)"), (ev(ed, "(buffer-list)") as unknown[]).length]).toEqual([target, 1, 2, (buffers as number) + 1]); // one buffer more: the list of the test; no file was opened
  });

  test("(MEMBER-4, C-3) after a drawing the list is in the state normal, as main set it: the major mode of the face is set first, and its hook of activation may set another state", async () => {
    const ed = await fresh();
    tl(ed, '(major-mode-register "t863x" (quote ()) nil)');
    tl(ed, '(add-hook "mode-t863x-activate-hook" (lambda () (editor-set-mode "insert")))');
    expect(errors.splice(0)).toEqual([]);
    tl(ed, `(${ENGINE}/rows-open "*t863*" (hashmap "mode" "t863x" "noun" "row"))`);
    tl(ed, `(${ENGINE}/rows-draw (list (list (list "  one"))) nil)`);
    expect([ev(ed, "(major-mode-get)"), ev(ed, "(editor-mode)")]).toEqual(["t863x", "normal"]);
    expect(errors.splice(0)).toEqual([]);
    // the witness: the hook sets the state when the mode is set alone
    tl(ed, '(editor-set-mode "insert")');
    expect(ev(ed, "(editor-mode)")).toBe("insert");
  });
});

describe("SPEC-863 piece 1: a list belongs to a buffer, never to a name", () => {
  test("a buffer of a view killed by another way than q, whose name another buffer takes, has no list: the engine forgets the list of a buffer that is gone, and the keys of the stale buffer say that no task is on the line", async () => {
    const ed = await datatable();
    expect((ev(ed, `(${ENGINE}/rows-rows "${VIEW}")`) as unknown[]).length).toBe(13); // the witness: the view has its list
    // the buffer of the view is killed by another way than q (the list of it stays in the engine until a list opens)
    tl(ed, `(progn (buffer-kill "${VIEW}") (buffer-create "${VIEW}") (buffer-switch "${VIEW}") (buffer-set-read-only nil) (buffer-insert "  TODO      daily.md:       fix the parser crash on lambdas\n") t)`);
    tl(ed, '(cursor-move 0 0)');
    await press(ed, "Enter");
    // the words of the datatable (the face is known by its mode) and no file opened
    expect([ev(ed, "(buffer-current)"), ev(ed, "(editor-status)"), (ev(ed, "(buffer-list)") as string[]).filter((name) => name.endsWith(".md"))]).toEqual([VIEW, "No task on this line", []]);
    expect(ev(ed, `(${ENGINE}/rows-rows "${VIEW}")`)).toEqual([]);
  });
});

// ── what round 1-2 asked (F-2, F-4, F-5; MEMBER-6, MEMBER-7) ───────────────────────────────────────────────

/** The lines of a module before its first definition (its header). */
const headerOf = (source: string): string => source.slice(0, source.search(/^\((?:defun|defvar|major-mode-register)/m));
/** The docstring of a form of a module: the line after the line that opens it. */
const docstringOf = (source: string, opener: string): string => source.slice(source.indexOf(opener)).split("\n")[1] ?? "";

describe("SPEC-863 piece 1, after round 1-2: what the round asked", () => {
  test("(F-2, MEMBER-6, MEMBER-7) every key of the face of the datatable stands in the header of the engine, in the docstring of rows-open and in the header of the datatable", () => {
    const engine = readFileSync(join(CORE, "commands", "rows.tlisp"), "utf8");
    const datatable = readFileSync(join(CORE, "commands", "markdown", "datatable.tlisp"), "utf8");
    // the keys of the face: one by line of its definition, each a quoted word followed by the name of a function
    const faceAt = datatable.indexOf("(defvar markdown-datatable-face ");
    expect(faceAt).toBeGreaterThan(0);
    const keys = datatable.slice(faceAt).split("\n").slice(0, 7).flatMap((line) => /"([a-z]+)"\s+"[^"]+"/.exec(line)?.[1] ?? []);
    expect(keys).toEqual(["mode", "noun", "draw", "narrow", "keymap", "close"]);
    for (const key of keys) {
      // the docstring shows its quotes without the backslash the file writes them with
      expect([headerOf(engine).includes(`"${key}"`), docstringOf(engine, "(defun rows-open ").split("\\").join("").includes(`"${key}"`), headerOf(datatable).includes(`"${key}"`)], key).toEqual([true, true, true]);
    }
  });

  test("(F-4) the comment above the list of the callables of the piece holds the counts of its list", () => {
    const source = readFileSync(join(HERE, "command-docstrings-429.test.ts"), "utf8");
    const comment = source.slice(source.indexOf("/** The row engine (SPEC-863, piece 1)"), source.indexOf("const COMMANDS_OF_863_P1"));
    const list = source.slice(source.indexOf("const OF_863_P1 = ["), source.indexOf("];", source.indexOf("const OF_863_P1")));
    // the sixteen commands of the engine enter the list by the spread of COMMANDS_OF_863_P1
    const commands = (source.slice(source.indexOf("const COMMANDS_OF_863_P1 = ["), source.indexOf("];", source.indexOf("const COMMANDS_OF_863_P1"))).match(/"rows-[a-z-]+"/g) ?? []).length;
    const ofTheEngine = (list.match(/"rows-[a-z-]+"/g) ?? []).length + commands;
    const whole = (list.match(/"[a-z][a-z0-9-]+"/g) ?? []).length + commands;
    const words: Record<string, number> = { "forty-three": 43, six: 6, "forty-nine": 49 };
    const said = [...comment.matchAll(/\b(forty-three|forty-nine|six)\b/g)].map((m) => words[m[1]!]!);
    expect([ofTheEngine, whole - ofTheEngine, whole]).toEqual([43, 6, 49]);
    expect(said.slice(0, 2)).toEqual([ofTheEngine, whole - ofTheEngine]); // "forty-three functions of the engine" and "the six names of the datatable"
    // the count of main is the one the comment names (it changes at each rebase: 1846 at the base e936bf670, 1850 at ab7f61a35)
    const ofMain = Number(/the (\d+) of main `/.exec(comment)?.[1]);
    expect(Number(/callables are the (\d+)/.exec(comment)?.[1])).toBe(ofMain + whole);
  });

  test("(F-5) the census of the spec counts the two modules as they are: their lines and their defuns", () => {
    const spec = readFileSync(join(HERE, "..", "..", "docs", "specs", "SPEC-863-row-engine.md"), "utf8");
    const engine = readFileSync(join(CORE, "commands", "rows.tlisp"), "utf8");
    const datatable = readFileSync(join(CORE, "commands", "markdown", "datatable.tlisp"), "utf8");
    const lines = (text: string): number => text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
    const defuns = (text: string): number => [...text.matchAll(/^\(defun /gm)].length;
    const row = (prefix: string): string => spec.split("\n").find((line) => line.startsWith(prefix)) ?? "";
    const entered = /The module: [\d,]+ lines and \d+ defuns on main, ([\d,]+) and (\d+) on the branch/.exec(row("| The names that entered the datatable |"));
    const engineRow = /(\d+) defuns and (\d+) variables in `src\/tlisp\/core\/commands\/rows\.tlisp` \((\d+) lines\); (\d+) exported/.exec(row("| The functions of the engine |"));
    expect([entered !== null, engineRow !== null]).toEqual([true, true]);
    expect([Number(entered![1]!.replace(/,/g, "")), Number(entered![2])]).toEqual([lines(datatable), defuns(datatable)]);
    expect([Number(engineRow![1]), Number(engineRow![2]), Number(engineRow![3]), Number(engineRow![4])]).toEqual([defuns(engine), [...engine.matchAll(/^\(defvar /gm)].length, lines(engine), 49]); // 49 exported since round 2-1 of piece 2 (48 before it, 44 before piece 2)
  });
});
