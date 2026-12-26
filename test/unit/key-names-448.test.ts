/**
 * @file key-names-448.test.ts
 * @description #448 / SPEC-448 (RFC-054, piece 2): one spelling for each key on a help page — the
 * name the key handler gives it (RFC-054, R6; M6).
 *
 * The names of the handler are read from the handler itself (row A2: raw keys are pressed and the
 * NAME the handler asks the one function for is read). Every page that shows a key shows a name
 * `key-handler-name` gives.
 */

import { afterEach, beforeEach, describe, test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { TLispParser } from "../../src/tlisp/parser.ts";
import { tokenizeTerminalInput as tokenizeClientKeys } from "../../src/frontend/render/input.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;
type Answer = [string, string, string, string?];

const K = "editor/keymaps";
const D = "editor/commands/describe";
const KEYS_TITLE = "— Keys that act in this buffer —";
const OTHERS = "Keys of other major modes: ";

/** A form evaluated in the global scope; its answer as a plain value, or the words of its error. */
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
const str = (ed: Editor, form: string): string => String(ev(ed, form));
/** A key as a literal of T-Lisp, written for the two readings of a string: a backslash is four, a
 *  quote is a backslash, a backslash and a quote; a control character is written as it is. */
const lit = (key: string): string => {
  const B = String.fromCharCode(92);
  return `"${key.split(B).join(B + B + B + B).split('"').join(B + B + B + '"')}"`;
};
const nameOf = (ed: Editor, key: string): unknown => ev(ed, `(key-handler-name ${lit(key)})`);
const pressName = (ed: Editor, key: string): unknown => ev(ed, `(key-press-name-p ${lit(key)})`);
const resolve = (ed: Editor, key: string): Answer | null => ev(ed, `(${K}/key-binding-resolve ${lit(key)})`) as Answer | null;

/** A markdown buffer (the modules of markdown are required first). */
const markdown = (ed: Editor): void => {
  executeTlisp(ed, "(require-module editor/modes/markdown)");
  executeTlisp(ed, "(require-module editor/commands/markdown)");
  executeTlisp(ed, '(major-mode-set "markdown")');
};
/** A buffer of the fundamental mode whose levels hold one key under several spellings: the keymap
 *  of the buffer holds `RET`, `<Tab>`, `gt` and `Enter` (four spellings of three keys), and `C-i`,
 *  a name of its own; a minor mode holds `TAB`. */
const LEVELS = `(progn
  (defun t448-ret () "The binding under RET." nil)
  (defun t448-tab () "The binding under TAB." nil)
  (defun t448-ang () "The binding under <Tab>." nil)
  (defun t448-gt () "The binding under gt." nil)
  (defun t448-ci () "The binding under C-i." nil)
  (defun t448-enter () "The binding under Enter." nil)
  (minor-mode-register "t448mm" "a minor mode of #448" "T448")
  (keymap-register "t448mm-map" (keymap-init "t448mm-map"))
  (${K}/keymap-set-key (keymap-named "t448mm-map") "TAB" "(t448-tab)")
  (${K}/keymap-set-key (keymap-named "t448mm-map") "RET" "(t448-tab)")
  (minor-mode-set-keymap "t448mm" "t448mm-map")
  (minor-mode-set "t448mm" t)
  (${K}/buffer-set-keymap (buffer-current) (keymap-init "t448-local"))
  (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "RET" "(t448-ret)")
  (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "<Tab>" "(t448-ang)")
  (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "gt" "(t448-gt)")
  (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "C-i" "(t448-ci)")
  (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "Enter" "(t448-enter)")
  t)`;

type Buffer = "help" | "markdown" | "levels" | "fundamental";
/** An editor on the buffer NAME (the fixture of the test tears its editors down). */
const open = async (name: Buffer): Promise<Editor> => {
  const ed = await createStartedEditor("one\ntwo\nthree\n");
  if (name === "help") executeTlisp(ed, `(${D}/describe-function "help-follow")`);
  if (name === "markdown") markdown(ed);
  if (name === "levels") { executeTlisp(ed, LEVELS); expect(str(ed, "(major-mode-get)")).toBe("fundamental"); }
  return ed;
};

type Row = { heading: string; key: string; rest: string };
/** Where the cell of the command begins on a row: the same column on every row. It is read from
 *  the rows themselves: the start that the most rows share (`[name]`, `Prefix`, `Unnamed action`
 *  after at least two spaces). */
function columnOf(lines: string[]): number {
  const starts = new Map<number, number>();
  for (const line of lines) {
    for (const m of line.matchAll(/ {2,}(\[[^\[\]]+\]|Prefix|Unnamed action)(?= {2,}|$)/g)) {
      const at = m.index! + m[0].length - m[1]!.length;
      starts.set(at, (starts.get(at) ?? 0) + 1);
    }
  }
  return [...starts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 2;
}
/** The key of a row of the column: its end is trimmed; a column of spaces alone is the space bar. */
const keyAt = (line: string, column: number): string => line.slice(2, column).trimEnd();
/** The rows of the keys of a page of the mode: the key, and what follows it on the line. A heading
 *  is the first line that is not blank after a blank line. */
function rows(page: string): Row[] {
  const lines = page.split("\n");
  const at = lines.indexOf(KEYS_TITLE);
  if (at < 0) throw new Error(`the page has no section of the keys:\n${page.slice(0, 400)}`);
  const end = lines.findIndex((line, i) => i > at && line.startsWith(OTHERS));
  const body: string[] = [];
  const rowLines: string[] = [];
  let heading: string | null = null;
  for (const line of lines.slice(at + 1, end < 0 ? lines.length : end)) {
    if (line.trim() === "") { heading = null; continue; }
    if (heading === null) { heading = line.trim(); continue; }
    body.push({ heading: heading!, line } as never);
    rowLines.push(line);
  }
  const column = columnOf(rowLines);
  return rowLines.map((line, i) => ({ heading: (body[i] as unknown as { heading: string }).heading, key: keyAt(line, column), rest: line.slice(column) }));
}
const modePage = (ed: Editor): string => str(ed, `(${D}/help-mode-text)`);
/** The second spellings that no page may show as a key. */
const SECOND = ["RET", "TAB", "<Tab>", "<Enter>", "gt", "gT", ""];
/** Every row of a page is a name the handler gives, once; t for a row that is not. */
function badlySpelled(page: string): string[] {
  const seen = new Map<string, number>();
  const bad: string[] = [];
  for (const row of rows(page)) {
    seen.set(row.key, (seen.get(row.key) ?? 0) + 1);
    if (SECOND.includes(row.key) || /\s$/.test(row.key)) bad.push(`a second spelling or no key: "${row.key}"`);
    if (/^ |  $|  /.test(row.key) && row.key !== " ") bad.push(`spaces in the key: "${row.key}"`);
  }
  for (const [key, n] of seen) if (n > 1) bad.push(`"${key}" on ${n} rows`);
  return bad;
}

/** Record every command the normal handler asks the editor to run, and run none. */
function record(ed: Editor): string[] {
  const calls: string[] = [];
  ed.executeCommandAsync = async (command: string) => { calls.push(command); return undefined; };
  return calls;
}
/** Leave no prefix and no pending state between two presses. */
async function settle(ed: Editor): Promise<void> {
  if (ed.getState().whichKeyPrefix) await ed.handleKey("Escape");
  executeTlisp(ed, '(editor-set-mode "normal")');
  executeTlisp(ed, "(vim-reset-pending)");
  ed.applyUpdate({ type: "SetWhichKeyPrefix", prefix: "" });
  ed.applyUpdate({ type: "SetWhichKeyActive", active: false });
  ed.applyUpdate({ type: "SetWhichKeyPopup", popup: null });
  ed.applyUpdate({ type: "SetStatusMessage", message: "" });
  ed.spacePressed = false;
}
/** Press a sequence of raw keys through the handler: the commands it asked the editor to run, and
 *  the status after the last press; then nothing is left pending. */
async function press(ed: Editor, calls: string[], keys: string[]): Promise<{ asked: string[]; status: string }> {
  const before = calls.length;
  for (const key of keys) await ed.handleKey(key);
  const asked = calls.slice(before);
  const status = ed.getState().statusMessage ?? "";
  await settle(ed);
  return { asked, status };
}

describe("SPEC-448: one spelling for each key on a help page (M6)", () => {
  let ed: Editor;

  test("A1 the primitive: the names a press of one key can have, and the names that are none", async () => {
    ed = await open("fundamental");
    const yes = ["a", "Z", "5", "é", "😀", " ", "Enter", "Tab", "Escape", "Backspace", "S-TAB", "Up", "Down", "Left", "Right", "PageUp", "PageDown", "Home", "End",
      "F1", "F12", "Ctrl-Up", "Shift-Left", "C-a", "C-z", "C-\\", "C-]", "C-/", "M-x", "M-:", "M-;",
      // a control character the handler keeps as it is is a name (A2 reads them from the handler)
      "\u0000", "\u001e", "\u0085",
      // an escape sequence no table names: the tokenizer of the terminal delivers it as one key, and the
      // handler names it `M-` and the sequence (the last holds a space inside it: an intermediate byte)
      "M-[99~", "M-é", "M-OZ", "M-[1 $p", "M-[[",
      // sequences the table of the client names and the tokenizer of the terminal delivers whole
      "M-[H", "M-OH", "M-OP",
      // the names of Emacs of the control bytes the handler names otherwise: bound under them in the sources
      "C-h", "C-i", "C-j", "C-m"];
    const no = ["RET", "TAB", "SPC", "<Tab>", "<Enter>", "<SPC>", "gt", "gT", "C-1", "M-ab", "Ctrl", "S-x", "Enter ", " Ret", "\r", "\t", "\x1b", "\x7f", "", "SPC h f", "a b",
      // a control character the handler renames is no name
      "\n", "\b", "\x01", "\x1a", "\x1c", "\x1f",
      // the Alt chord of Escape and the space bar: the handler asks `M- `, and no level can hold a name that ends in a space
      "M- ", "M-  x", "SPC M- ",
      // an escape sequence the tokenizers cut into several keys is no name
      "M-foo", "M-[1 ",
      // the bytes of a sequence a tokenizer delivers under another name: `ESC [ A` reaches the handler as `Up`
      "M-[A", "M-[B", "M-[5~", "M-[6~", "M-[Z",
      // the properties every object has are no spellings of a key
      "constructor", "toString", "__proto__", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString",
      "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "RET constructor", "constructor x"];
    expect(yes.filter((key) => pressName(ed, key) !== true)).toEqual([]);
    expect(no.filter((key) => pressName(ed, key) !== false)).toEqual([]);
    expect(String(ev(ed, "(key-press-name-p)"))).toMatch(/^ERROR/);
    expect(String(ev(ed, '(key-press-name-p "a" "b")'))).toMatch(/^ERROR/);
    // a key with a backslash or a quote is read as it is
    expect(pressName(ed, "C-\\")).toBe(true);
    expect(nameOf(ed, '"')).toBe('"');
    expect(resolve(ed, '"')?.[0]).toBe("state"); // the double quote is a key of the state
    expect(String(ev(ed, "(key-press-name-p 5)"))).toMatch(/^ERROR/);
  });

  test("A2 M6: every NAME of ONE KEY the handler asks the one function for is its own name and a name the primitive answers t for; the bare space bar is `SPC` on a page and `M- ` is no name", async () => {
    ed = await open("fundamental");
    const interp = ed.getInterpreter() as unknown as { execute: (source: string, ...rest: unknown[]) => unknown };
    const original = interp.execute.bind(interp);
    const asked: string[] = [];
    interp.execute = ((source: string, ...rest: unknown[]) => {
      const m = typeof source === "string" ? /^\(key-binding-resolve ("(?:[^"\\]|\\.)*")(?: t)?\)$/.exec(source) : null;
      if (m) {
        const read = new TLispParser().parse(m[1]!) as { _tag: "Left" | "Right"; right?: { value?: unknown } };
        asked.push(String(read._tag === "Right" ? read.right?.value : "?"));
      }
      return original(source, ...rest);
    }) as typeof interp.execute;
    const calls = record(ed);
    const raws = [...Array(0x20).keys()].map((c) => String.fromCharCode(c)).concat(["\x7f", "a", "Z", "é", "😀", " ", "\x1b[A", "\x1b[B", "\x1b[C", "\x1b[D", "\x1b[Z", "\x1bx", "\x1b:", "\x1b "]);
    // the raw input of a terminal as the client delivers it: the tokenizer of the client splits it into keys
    const delivered = (raw: string): string[] => tokenizeClientKeys(raw).keys;
    for (const raw of raws) await press(ed, calls, delivered(raw));
    // then two keys, the space bar and an arrow: the second is asked as a sequence
    for (const raw of ["\x1b[A", "x"]) { await ed.handleKey(" "); for (const key of delivered(raw)) await ed.handleKey(key); await settle(ed); }
    // the raw input of a terminal as the tokenizer of the TERMINAL delivers it: a sequence no table
    // names is one key there
    for (const raw of ["\x1b[99~", "\x1bé", "\x1bOZ"]) await press(ed, calls, [raw]);
    const names = [...new Set(asked)];
    expect(asked.length).toBeGreaterThan(40);
    // S-TAB is not among them: the tokenizer of the client splits the sequence of Shift-Tab into three
    // keys (Escape, `[`, `Z`); the handler names the whole sequence only when a front-end delivers it so
    expect(names.sort()).toEqual(expect.arrayContaining(["Enter", "Tab", "Escape", "Backspace", "C-a", "C-\\", "Up", "M-x", "M-:", " "]));
    // each name is its own name by the one function; a name of one key is one a press can give
    // the bare space bar, which the handler asks by one space, is `SPC` on a page; `M- ` is no name (just below)
    expect(names.filter((key) => nameOf(ed, key) !== key && key !== " " && key !== "M- ")).toEqual([]);
    // the Alt chord of Escape and the space bar: the handler asks `M- `; it is no name a level can hold
    // the names the tokenizer of the terminal gave: one key each, and each its own name
    expect(names.filter((key) => key.startsWith("M-[") || key === "M-é" || key === "M-OZ").sort()).toEqual(["M-OZ", "M-[99~", "M-é"]);
    expect(names.includes("M- ")).toBe(true);
    expect({ name: nameOf(ed, "M- "), press: pressName(ed, "M- ") }).toEqual({ name: null, press: false });
    // a name of one key: no space inside it; the bare space bar is one, and `M- ` is no name
    const singles = names.filter((key) => key !== "M- " && (!key.includes(" ") || key === " "));
    expect(singles.filter((key) => pressName(ed, key) !== true).map((key) => [...key].map((c) => c.codePointAt(0)))).toEqual([]);
    expect(singles.length).toBeGreaterThan(40);
  });

  test("A3 key-handler-name: the name of the handler for each spelling a level holds", async () => {
    ed = await open("fundamental");
    const same = ["Enter", "Tab", "Escape", "S-TAB", "Up", "C-a", "M-x", "a", "SPC", "SPC h f", "g t", "é"];
    expect(same.filter((key) => nameOf(ed, key) !== key)).toEqual([]);
    // an escape sequence no table names is recognized whole: alone, in brackets, and as a key of a sequence;
    // a key that holds a space inside it is one key there too
    for (const key of ["M-[99~", "M-é", "M-OZ", "M-[1 $p", "M-é x", "SPC M-[99~", "M-[1 $p x", "SPC M-[1 $p", "SPC M-[1 $p x"]) expect(nameOf(ed, key), key).toBe(key);
    expect(nameOf(ed, "<M-é>")).toBe("M-é");
    expect(nameOf(ed, "<M-[1 $p>")).toBe("M-[1 $p");
    expect(nameOf(ed, "<M-é> x")).toBe("M-é x");
    const table: Record<string, string> = { RET: "Enter", TAB: "Tab", "<Tab>": "Tab", "<Enter>": "Enter", "<Up>": "Up", " ": "SPC", "RET x": "Enter x", "<Tab> x": "Tab x", "SPC <Tab>": "SPC Tab" };
    for (const [held, named] of Object.entries(table)) expect(nameOf(ed, held), held).toBe(named);
    const none = ["gt", "gT", "SPCX", "<gt>", "<SPC>", "<>", "", " x", "y ", "x  y", "RET gt", "<Tab> gt",
      "M- ", "M-  x", "<M- >", "SPC M- ",
      // the properties every object has are no spellings: alone, and in a sequence
      "constructor", "toString", "__proto__", "valueOf", "hasOwnProperty", "RET valueOf", "constructor x",
      "M-foo", "M-foo x", "M-[A", "M-[A x"];
    expect(none.filter((key) => nameOf(ed, key) !== null)).toEqual([]);
    // the popup of which-key spells the last key of each candidate as the handler names it, and a candidate
    // whose last key no press gives a name to is no candidate
    executeTlisp(ed, `(${K}/buffer-set-keymap (buffer-current) (${K}/keymap-init "t448-wk"))`);
    executeTlisp(ed, `(${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "C-w RET" "(t448-wk)")`);
    executeTlisp(ed, `(${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "C-w gt" "(t448-wk)")`);
    executeTlisp(ed, `(${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "C-w TAB x" "(t448-wk)")`);
    expect(ev(ed, `(${K}/keymap-prefix-bindings (${K}/buffer-keymap (buffer-current)) "C-w")`)).toEqual([["C-w Enter", "(t448-wk)"], ["C-w Tab", "..prefix.."]]);
  });

  test("A4 the one function answers for the name of the handler: nil for a spelling no press gives, the answer of the key for a second spelling", async () => {
    ed = await open("levels");
    // the levels hold these spellings (read from the keymaps themselves)
    const own = (form: string): string[] => (ev(ed, form) ?? []) as string[];
    const held = [...own(`(mapcar (lambda (p) (car p)) (${K}/keymap-bindings-local (${K}/buffer-keymap (buffer-current))))`), ...own('(mapcar (lambda (p) (car p)) (keymap-bindings-local (keymap-named "t448mm-map")))')];
    expect(held.sort()).toEqual(["<Tab>", "C-i", "Enter", "RET", "RET", "TAB", "gt"].sort());
    const ofEnter: Answer = ["buffer", "t448-local", "command", "(t448-enter)"];
    expect(resolve(ed, "Enter")).toEqual(ofEnter);
    // RET is the Enter key: the answer is the answer of Enter, whatever level holds under RET
    expect(resolve(ed, "RET")).toEqual(ofEnter);
    // no level holds Tab: the bindings under TAB and <Tab> are reached by no press
    expect(["TAB", "<Tab>", "Tab"].map((key) => resolve(ed, key))).toEqual([null, null, null]);
    expect(resolve(ed, "gt")).toBeNull();
    expect(resolve(ed, "C-i")).toEqual(["buffer", "t448-local", "command", "(t448-ci)"]);
  });

  test("A5 M6: every row of the page of the mode is the name of the handler, and each key is on one row", async () => {
    for (const buffer of ["help", "markdown", "levels", "fundamental"] as const) {
      ed = await open(buffer);
      const page = modePage(ed);
      expect(badlySpelled(page), buffer).toEqual([]);
      expect(new Set(rows(page).map((row) => row.key)).size, buffer).toBe(rows(page).length); // each key is on one row
      // the name of each row is the row's key
      for (const row of rows(page)) expect(nameOf(ed, row.key), `${buffer}: ${row.key}`).toBe(row.key);
    }
    ed = await open("help");
    const help = rows(modePage(ed));
    const command = (rowsOf: Row[], key: string): string[] => rowsOf.filter((row) => row.key === key).map((row) => row.rest.split(/\s{2,}/)[0]!);
    expect(command(help, "Enter")).toEqual(["[help-follow]"]);
    expect(command(help, "g t")).toEqual(["[tab-next]"]);
    expect(command(help, "Tab")).toEqual(["[help-next-ref]"]);
    expect(command(help, "Escape")).toEqual(["[help-escape]"]); // RFC-054, O-6: Escape leaves the search of a page first
    ed = await open("fundamental");
    const fundamental = rows(modePage(ed));
    expect(fundamental.filter((row) => ["Enter", "RET"].includes(row.key))).toEqual([]);
    expect(command(fundamental, "g t")).toEqual(["[tab-next]"]);
    ed = await open("levels");
    // of the spellings the keymap of the buffer and the minor mode hold, two keys act: Enter (once) and C-i
    expect(rows(modePage(ed)).filter((row) => /t448-/.test(row.rest)).map((row) => `${row.key} ${row.rest.split(/\s{2,}/)[0]}`)).toEqual(["C-i [t448-ci]", "Enter [t448-enter]"]);
    ed = await open("markdown");
    expect(command(rows(modePage(ed)), "Tab")).toEqual(["[markdown-tab]"]);
    // (measured 2026-12-14: about 6.5 s — five editors started, five pages of a mode and the name of each of their
    // rows; the default of 5 s of Bun ends it first. The code before RFC-054 took as long: 8.5 s with the start.)
  }, 30_000);

  test("A6 the space bar: one row, SPC, a prefix; a press of it runs editor-handle-space and begins the sequence", async () => {
    ed = await open("fundamental");
    const page = rows(modePage(ed));
    expect(page.filter((row) => row.key.trim() === "").map((row) => JSON.stringify(row))).toEqual([]);
    expect(page.filter((row) => row.key === "SPC").map((row) => row.rest.split(/\s{2,}/)[0])).toEqual(["Prefix"]);
    // the command of the space bar runs for real (it is the leader); every other command is recorded and runs not
    const run = ed.executeCommandAsync.bind(ed);
    const calls: string[] = [];
    ed.executeCommandAsync = async (command: string) => {
      if (command !== "(editor-handle-space)") { calls.push(command); return undefined; }
      return run(command);
    };
    await ed.handleKey(" ");
    expect(ed.spacePressed).toBe(true);
    await ed.handleKey("h"); await ed.handleKey("f");
    expect(calls).toEqual(["(describe-function-at-point)"]);
    await settle(ed);
  });

  test("A7 the list of the other modes spells each of its keys, and the count is the number of its rows", async () => {
    ed = await open("help");
    executeTlisp(ed, `(${D}/describe-mode)`); // the page of the mode is the page shown: v is the key of its list
    const hidden = modePage(ed);
    const count = Number(/Keys of other major modes: (\d+)/.exec(hidden)![1]);
    // a row of another mode under a name no press gives is on no list and in no count
    executeTlisp(ed, '(progn (defun t448-other () "A row of another mode under a name no press gives." nil) (key-bind "SPC t9" "(t448-other)" "normal" "markdown") t)');
    executeTlisp(ed, "(help-value-toggle)");
    const shown = modePage(ed);
    const lines = shown.split("\n");
    const at = lines.findIndex((line) => line.startsWith(OTHERS));
    expect(lines[at]).toBe(`Keys of other major modes: ${count}   (v hides them)`);
    const list = lines.slice(at + 1).filter((line) => line.trim() !== "" && !/^\d/.test(line));
    expect(list.length).toBe(count);
    expect(list.filter((line) => /<Tab>|  RET |  gt /.test(line))).toEqual([]);
    expect(list.filter((line) => keyAt(line, columnOf(list)) === "Tab" && line.includes("[markdown-tab]")).length).toBe(1);
    expect(list.filter((line) => line.includes("t448-other"))).toEqual([]);
    const column = columnOf(list);
    for (const line of list) expect(nameOf(ed, keyAt(line, column)), line).toBe(keyAt(line, column));
  });

  test("A8 the page of a function names each of its keys once, spelled as the handler names it", async () => {
    ed = await open("help");
    const bindings = (name: string): string => {
      const text = str(ed, `(${D}/help-function-text "${name}")`);
      const lines = text.split("\n");
      const at = lines.indexOf("— Key bindings —");
      return at < 0 ? "" : lines.slice(at + 1).find((line) => line.trim() !== "") ?? "";
    };
    // the keys the page of a function names under its title, as an array (none when the title names none)
    const pageKeys = (name: string): string[] => (/— Key bindings —\n([^\n]*)/.exec(str(ed, `(${D}/help-function-text "${name}")`))?.[1] ?? "").split(", ").filter((key) => key !== "");
    expect(bindings("tab-next")).toBe("g t");
    expect(bindings("tab-prev")).toBe("g T");
    expect(bindings("markdown-tab")).toBe("Tab");
    expect(bindings("help-follow")).toBe("Enter");
    expect(bindings("help-next-ref")).toBe("Tab");
    for (const name of ["tab-next", "tab-prev", "markdown-tab", "help-follow", "help-next-ref", "describe-mode", "shell-start"]) {
      for (const key of bindings(name).split(", ")) expect(nameOf(ed, key), `${name}: ${key}`).toBe(key);
    }
    // #869: Enter is a key of the keymap of *Occur* (occur-ensure-keymap), which the page of a function does not
    // show: the row the state held under RET, a name no press gives, is gone, so the page names no key for occur-jump
    expect(pageKeys("occur-jump")).toEqual([]);
    // a command bound under two spellings of one key has that key once (no command of the sources is: one is made)
    executeTlisp(ed, '(progn (defun t448-twice () "Bound twice." (interactive) nil) (key-bind "RET" "(t448-twice)" "normal") (key-bind "Enter" "(t448-twice)" "normal") t)');
    expect(bindings("t448-twice")).toBe("Enter");
    expect(bindings("help-follow")).toBe("Enter");
  });

  test("A9 the page of a key is written for the name of the handler", async () => {
    ed = await open("help");
    const ret = str(ed, `(${D}/help-key-text "RET")`);
    expect(ret.split("\n")[0]).toBe("Key: Enter");
    expect(ret).toContain("Enter runs the command [(help-follow)]");
    // the two first lines are the naming of the page itself: no second spelling there (the text of a
    // description is the piece of #447)
    expect(ret.split("\n").slice(0, 3).join("\n")).not.toMatch(/\bRET\b/);
    expect(str(ed, `(${D}/help-key-text "TAB")`).split("\n").slice(0, 3).join("|")).toBe("Key: Tab||Tab runs the command [(help-next-ref)] (in normal mode).");
    const gt = str(ed, `(${D}/help-key-text "gt")`);
    // a name no press gives keeps the name it was asked for: no level answers it
    expect(gt.split("\n").slice(0, 3).join("|")).toBe("Key: gt||gt is unbound in this mode.");
    // in another state than the normal one the page is what the table answers for the name it was asked for
    executeTlisp(ed, '(editor-set-mode "insert")');
    const inInsert = str(ed, `(${D}/help-key-text "gt")`);
    expect(inInsert.split("\n")[0]).toBe("Key: gt");
    expect(inInsert).toContain("tab-next"); // the row of the table for that spelling (the normal state bound it so)
    executeTlisp(ed, '(editor-set-mode "normal")');
    ed = await open("markdown");
    const tab = str(ed, `(${D}/help-key-text "<Tab>")`);
    expect(tab.split("\n")[0]).toBe("Key: Tab");
    expect(tab).toContain("Tab runs the command [(markdown-tab)]");
    expect(str(ed, `(${D}/help-key-text "Tab")`)).toBe(tab); // the same page, whole
  });

  test("A12 the list of M-x names each key of a command as the handler names it", async () => {
    ed = await open("fundamental");
    const entry = (name: string): Record<string, unknown> => (ev(ed, `(car (filter (lambda (d) (string= (hashmap-get d "name") "${name}")) (callable-command-details)))`) as Record<string, unknown>);
    expect(entry("tab-next")["bindings"]).toEqual(["g t"]);
    expect(entry("tab-prev")["bindings"]).toEqual(["g T"]);
    // #869: the key of occur-jump is a key of the keymap of *Occur*, which this list does not read: no key is named
    expect(entry("occur-jump")["bindings"]).toEqual([]);
    expect(entry("markdown-tab")["bindings"]).toEqual(["Tab"]);
    expect(entry("shell-start")["bindings"]).toEqual(["SPC !"]);
    // the line the list writes: the first binding in brackets, then the first line of the docstring
    const annotation = (name: string): string => String(ev(ed, `(let ((c (car (marginalia-annotate-builtin-candidates "command" (list (hashmap "value" "${name}" "metadata" (car (filter (lambda (d) (string= (hashmap-get d "name") "${name}")) (callable-command-details))))) 0)))) (hashmap-get c "annotation"))`));
    expect(annotation("tab-next")).toBe("  [g t] Switch to the tab after the current one; after the last tab, the first. Does nothing when the editor has no tab.");
    // a command with no key the list knows: the first line of the docstring alone
    expect(annotation("occur-jump")).toMatch(/^ {2}Jump from/);
    for (const name of ["tab-next", "tab-prev", "markdown-tab"]) {
      for (const key of (entry(name)["bindings"] as string[])) expect(nameOf(ed, key), `${name}: ${key}`).toBe(key);
    }
    // a command bound under two spellings of one key has that key once (no command of the sources is: one is made)
    executeTlisp(ed, '(progn (defun t448-twice () "Bound twice." (interactive) nil) (key-bind "RET" "(t448-twice)" "normal") (key-bind "Enter" "(t448-twice)" "normal") (key-bind "gt" "(t448-twice)" "normal") t)');
    expect(entry("t448-twice")["bindings"]).toEqual(["Enter"]);
  });

  test("A13 the page of apropos names the keys of a command as the handler names it", async () => {
    ed = await open("fundamental");
    // apropos matches a command that the table holds under its bare name: one is made
    executeTlisp(ed, '(progn (defun t448-bare () "A command bound under its bare name." (interactive) nil) (key-bind "RET" "t448-bare" "normal") (key-bind "gt" "t448-bare" "normal") t)');
    // bound under the second spelling only: the page names the key as the handler names it, with its mode as apropos writes it
    const page = str(ed, `(${D}/apropos-text "t448-bare")`);
    expect(page.split("\n").slice(0, 4).join("|")).toBe("Apropos: t448-bare||[t448-bare]  (Enter (normal))|  A command bound under its bare name.");
    expect(page.split("\n")[2]).not.toMatch(/\bRET\b/);
    // bound under both spellings of one key: the key is named once
    executeTlisp(ed, '(key-bind "Enter" "t448-bare" "normal")');
    expect(str(ed, `(${D}/apropos-text "t448-bare")`).split("\n")[2]).toBe("[t448-bare]  (Enter (normal))");
    // a command the table holds under `(name)`, with its parentheses, gets no key on the page of apropos: the
    // page matches the bare name only (a limit of main); it shows no second spelling either
    expect(str(ed, `(${D}/apropos-text "shell-start")`).split("\n").slice(0, 3).join("|")).toBe("Apropos: shell-start||[shell-start]");
  });

  test("A14 the space bar bound in a keymap of the buffer: a press runs that binding, and the one row of the space bar says so", async () => {
    ed = await open("fundamental");
    executeTlisp(ed, `(progn (defun t448-space () "The space bar in this buffer." nil)
                            (${K}/buffer-set-keymap (buffer-current) (${K}/keymap-init "t448-space"))
                            (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) " " "(t448-space)") t)`);
    const ofSpace: Answer = ["buffer", "t448-space", "command", "(t448-space)"];
    expect(resolve(ed, " ")).toEqual(ofSpace); // the name the handler asks
    expect(resolve(ed, "SPC")).toEqual(ofSpace); // the name of the row
    expect(rows(modePage(ed)).filter((row) => row.key === "SPC").map((row) => row.rest.split(/\s{2,}/)[0])).toEqual(["[t448-space]"]);
    expect((await press(ed, record(ed), [" "])).asked).toEqual(["(t448-space)"]);
    // the sequences of the leader are answered as before: their beginning is asked of the levels, not of the row
    expect(resolve(ed, "SPC")).toEqual(ofSpace);
    expect(resolve(ed, "SPC h f")).toEqual(["state", "normal", "command", "(describe-function-at-point)"]);
  });

  test("A11 the editor outside the help: the binding under the name of the handler acts; a press reaches no binding under the bindings held under a second spelling (Enter, Tab)", async () => {
    // the rows C-h, C-i and C-m of the state are on the page as on main: tests of the dispatch press them by name
    ed = await open("levels");
    const calls = record(ed);
    expect((await press(ed, calls, ["Enter"])).asked).toEqual(["(t448-enter)"]);
    calls.length = 0;
    // Tab: no level answers it; the bindings under TAB and <Tab> are not reached by it (C-i is a name of its own)
    for (const keys of [["Tab"], ["\t"]]) {
      const { asked, status } = await press(ed, calls, keys);
      expect(asked, keys.join("")).toEqual([]);
      expect(status, keys.join("")).toMatch(/^Unbound key/);
    }
    // a binding under a name that is an escape sequence no table names acts, as on main: the lookup answers it
    executeTlisp(ed, `(progn (defun t448-me () "Bound under M-é." nil) (defun t448-csi () "Bound under a sequence." nil)
                            (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "M-é" "(t448-me)")
                            (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "M-[99~" "(t448-csi)") t)`);
    expect(resolve(ed, "M-é")).toEqual(["buffer", "t448-local", "command", "(t448-me)"]);
    expect((await press(ed, calls, ["\u001bé"])).asked).toEqual(["(t448-me)"]);
    expect((await press(ed, calls, ["\u001b[99~"])).asked).toEqual(["(t448-csi)"]);
    // a binding under a name that holds a space inside it acts, as on main: the lookup asks no beginning of it
    executeTlisp(ed, `(progn (defun t448-sp () "Bound under a key with a space inside." nil)
                            (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "M-[1 $p" "(t448-sp)") t)`);
    expect(resolve(ed, "M-[1 $p")).toEqual(["buffer", "t448-local", "command", "(t448-sp)"]);
    expect((await press(ed, calls, ["\u001b[1 $p"])).asked).toEqual(["(t448-sp)"]);
    expect(rows(modePage(ed)).filter((row) => row.key === "M-[1 $p").map((row) => row.rest.split(/\s{2,}/)[0])).toEqual(["[t448-sp]"]);
    // the cut `M-[1` is no beginning: it is on no row and among the keys of no list
    expect((ev(ed, `(${K}/keymap-all-keys)`) as string[]).filter((key) => key === "M-[1" || key === "M-[1 $p")).toEqual(["M-[1 $p"]);
    // g then t reaches the binding of `g t` of the state (tab-next), never the binding held under `gt`
    expect((await press(ed, calls, ["g", "t"])).asked).toEqual(["(tab-next)"]);
    expect(calls.filter((command) => /^\(t448-(ret|tab|ang|gt|ci)\)$/.test(command))).toEqual([]);
  });
});

describe("SPEC-448: one spelling for each key on a help page, through a real client", () => {
  const COLS = 100, ROWS = 40;
  const lines = (frame: ScreenFrame): string[] => frame.text.split("\n").map((line) => line.replace(/^ *\d+ *│/, "").trimEnd());
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i448-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("key-names-448-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });
  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
  });

  test("A10 on the screen: on the page of the mode Tab reaches the reference of a row and Enter opens its page; the page of RET is the page of Enter", async () => {
    const editor = (server as unknown as { editor: Editor }).editor;
    // a buffer of three lines is on the screen when the client starts (the witness key of takeKeys moves on its first line)
    executeTlisp(editor, '(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 "one two\nthree\nfour\n") (cursor-move 0 0) nil)');
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys();
    const press = async (keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
      const mark = client!.mark();
      client!.write(keys);
      return client!.waitForFrame(predicate, what, mark, 30_000);
    };
    const cursor = (f: ScreenFrame): [number, number] => { const m = /L(\d+) C(\d+)/.exec(f.text); return [Number(m![1]), Number(m![2])]; };
    // SPC h m shows the page of the mode of the plain buffer in *Help*; the client is then in a help buffer
    const first = await press(" hm", "the page of the mode of the plain buffer on the screen", (f) => lines(f).includes("Mode: fundamental") && /\*Help\*/.test(f.text));
    // a plain buffer has no row for Enter: no second spelling stands in its place
    expect(lines(first).filter((line) => /^  (Enter|RET|Tab|TAB|gt) /.test(line))).toEqual([]);
    // SPC h m again, in that help buffer: the page of the help mode, the cursor on its first row
    const mode = await press(" hm", "the page of the mode of the help buffer on the screen", (f) => lines(f).includes("Mode: help"));
    const page = lines(mode);
    const screenKey = (line: string): string => line.slice(2, line.search(/ {2,}(\[|Prefix)/)).trimEnd();
    expect(page.filter((line) => / {2,}(\[|Prefix)/.test(line) && /^  (Enter|Tab|Escape)(?![a-zA-Z-])/.test(line)).map(screenKey).sort()).toEqual(["Enter", "Escape", "Tab"]);
    expect(page.filter((line) => /^  (RET|TAB|gt) /.test(line))).toEqual([]);
    // Tab moves the cursor to a reference of the page: the name in brackets at the cursor
    const tabbed = await press("\t", "the cursor on a reference", (f) => cursor(f)[1] > 1);
    const [line, column] = cursor(tabbed);
    // The page wraps in its window (RFC-054, 3.5): a long line of the buffer is on more rows of the screen than
    // one, so the line of the cursor is found by the number in the gutter, with the rows of its wrap after it
    // (the mark `~`), and its text is put together again; a column of the buffer is then an index of that text.
    const rows = tabbed.text.split("\n");
    const at = rows.findIndex((row) => new RegExp(`^ *${line} *│`).test(row));
    expect(at, `no row of the screen has the number ${line} in its gutter`).toBeGreaterThanOrEqual(0);
    const rowText = [rows[at]!.replace(/^ *\d+ *│/, "")];
    for (let i = at + 1; /^ *~ *│/.test(rows[i] ?? ""); i++) rowText.push(rows[i]!.replace(/^ *~ *│/, ""));
    const text = rowText.join("");
    // the reference of that line nearest the cursor (the column of the mode line counts the gutter)
    const reference = [...text.matchAll(/\[([^\]]+)\]/g)]
      .map((m) => [Math.abs(m.index! - (column - 1)), m[1]!] as [number, string])
      .sort((a, b) => a[0] - b[0])[0]?.[1];
    expect(reference, `the cursor is on line ${line}, column ${column}: ${text.trimEnd()}`).toMatch(/^[a-zA-Z0-9/?+\-=*]+$/);
    // Enter opens the page of that command
    const opened = await press("\r", "the page of the command opened by Enter", (f) => lines(f)[0]!.startsWith("Function: "));
    expect(lines(opened)[0]).toBe(`Function: ${reference}`);
    // in that help buffer the page of the key RET is the page of Enter
    executeTlisp(editor, `(${D}/describe-key "RET")`);
    const key = await client.waitForFrame((f) => lines(f).some((l) => l.startsWith("Key: ")), "the page of the key on the screen", client.mark(), 30_000);
    expect(lines(key).find((l) => l.startsWith("Key: "))).toBe("Key: Enter");
    expect(lines(key).some((l) => l.includes("Enter runs the command [(help-follow)]"))).toBe(true);
    // the text of the description under it is the piece of #447: the naming of the page is its two first lines
    expect(lines(key).slice(0, 3).filter((l) => /\bRET\b/.test(l))).toEqual([]);
}, 120_000);
});
