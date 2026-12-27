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
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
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
