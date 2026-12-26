/**
 * @file mode-page-445.test.ts
 * @description #445 / SPEC-445 (RFC-054, piece 1): the page of `SPC h m` lists one row for each key
 * that acts in the buffer, by level, and the key handler and the page ask ONE function.
 *
 * Four buffers: a help buffer, a markdown buffer, a markdown buffer with a minor mode that binds
 * keys and a keymap of its own (the four levels), and a buffer in `fundamental`.
 *
 * What each proof reads:
 * - THE ONE FUNCTION: answers with the level written by hand (not read from the page).
 * - THE HANDLER: every row of the page is pressed through `handleKey`, with the run of a command
 *   replaced by a record of what the handler asked for.
 * - THE PAGE: the rows are compared with the answers of the one function over every key of the
 *   levels and every beginning of those keys, read from the keymaps and from the table directly.
 */

import { afterEach, beforeEach, describe, test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { spawn as spawnPty, type PTYHandle } from "../../src/core/pty.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

const REPO = join(import.meta.dir, "../..");

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;
type Answer = [string, string, string, string?];

const K = "editor/keymaps";
const D = "editor/commands/describe";
const KEYS_TITLE = "— Keys that act in this buffer —";
const MINORS_TITLE = "— Minor modes —";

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
const list = (ed: Editor, form: string): string[] => ev(ed, form) as string[];
const text = (ed: Editor): string => String(ev(ed, "(buffer-text)"));
const resolve = (ed: Editor, key: string): Answer | null => ev(ed, `(${K}/key-binding-resolve ${JSON.stringify(key)})`) as Answer | null;

/** A markdown buffer (the modules of markdown are required first). */
const markdown = (ed: Editor): void => {
  executeTlisp(ed, "(require-module editor/modes/markdown)");
  executeTlisp(ed, "(require-module editor/commands/markdown)");
  executeTlisp(ed, '(major-mode-set "markdown")');
};
/** A buffer of the fundamental mode in which every level binds: the major mode markdown, a minor
 *  mode `t445mm` with its keymap, and a keymap of the buffer `t445-local`. */
const LEVELS = `(progn
  (defun t445-minor-h () "The key h of the minor mode. A second sentence." nil)
  (defun t445-nodoc () nil)
  (defun t445-local-n () "The key n of the keymap of the buffer. A second sentence." nil)
  (defun t445-minor-ww () "Two w of the minor mode, v2.5 ready. A second sentence." nil)
  (defun t445-major-j () "The key j of the major mode. A second sentence." nil)
  (defun t445-minor-j () "The key j of the minor mode. A second sentence." nil)
  (defun t445mm-mode () "The minor mode of the test. A second sentence." nil)
  (defun t445-minor-comma () "The comma of the minor mode. A second sentence." nil)
  (minor-mode-register "t445mm" "a minor mode of the test" "T445")
  (keymap-register "t445mm-map" (keymap-init "t445mm-map"))
  (keymap-set-key (keymap-named "t445mm-map") "h" "(t445-minor-h)")
  (keymap-set-key (keymap-named "t445mm-map") "n" "(progn (cursor-down))")
  (keymap-set-key (keymap-named "t445mm-map") "k" "(progn (cursor-down))")
  (keymap-set-key (keymap-named "t445mm-map") "m" "(t445-nodoc)")
  (keymap-set-key (keymap-named "t445mm-map") "w w" "(t445-minor-ww)")
  (keymap-set-key (keymap-named "t445mm-map") "," "(t445-minor-comma)")
  (keymap-set-key (keymap-named "t445mm-map") "5" "(t445-minor-h)")
  (keymap-set-key (keymap-named "t445mm-map") "j" "(t445-minor-j)")
  ;; keys the handler cannot name: a keymap holds them, and no press reaches them
  (keymap-set-key (keymap-named "t445mm-map") " x" "(t445-minor-h)")
  (keymap-set-key (keymap-named "t445mm-map") "y " "(t445-minor-h)")
  (keymap-set-key (keymap-named "t445mm-map") "x  y" "(t445-minor-h)")
  ;; sequences that go on with Escape or with C-g: the minor mode holds them, no press reaches them
  (keymap-set-key (keymap-named "t445mm-map") "w Escape" "(t445-minor-h)")
  (keymap-set-key (keymap-named "t445mm-map") "w C-g" "(t445-minor-h)")
  ;; a name of several modules (one name in brackets), and a description with a bracket around words and a notation
  (defun t445-bracket-words () "Press [x y], [...], [1x] or [.hidden] to go. A second sentence." nil)
  (keymap-set-key (keymap-named "t445mm-map") "b" "(t445/namespaced/t445-ns)")
  (keymap-set-key (keymap-named "t445mm-map") "v" "(t445-bracket-words)")
  ;; a command whose name ends with a question mark, defined: its page has its docstring
  (defun t445-ok? () "The question-mark command. A second sentence." nil)
  (keymap-set-key (keymap-named "t445mm-map") "p" "(t445-ok?)")
  ;; actions with a line break, a tab, a carriage return and a no-break space inside their parentheses (the whitespace
  ;; of the reader), and an action whose name has a point: no symbol, so no command name
  (keymap-set-key (keymap-named "t445mm-map") "o" (concat "(message" "\n" "x)"))
  (keymap-set-key (keymap-named "t445mm-map") "c" (concat "(message" "\t" "x)"))
  (keymap-set-key (keymap-named "t445mm-map") "r" (concat "(message" "\r" "x)"))
  (keymap-set-key (keymap-named "t445mm-map") "z" (concat "(message" "\u00a0" "x)"))
  (keymap-set-key (keymap-named "t445mm-map") "d" "(t445.not-a-symbol)")
  ;; keys with a bracket beside the name in brackets of the row
  (keymap-set-key (keymap-named "t445mm-map") "w [" "(t445-minor-h)")
  (keymap-set-key (keymap-named "t445mm-map") "w ]" "(t445-minor-h)")
  ;; the table of the key mappings: a row the major mode markdown declares itself
  (key-bind "j" "(t445-major-j)" "normal" "markdown")
  (key-bind "g =" "(t445-major-j)" "normal" "markdown")
  ;; a minor mode whose function has no docstring
  (minor-mode-register "t445bare" "a minor mode whose function has no docstring" "B445")
  (minor-mode-set "t445bare" t)
  (minor-mode-set-keymap "t445mm" "t445mm-map")
  (minor-mode-set "t445mm" t)
  (${K}/buffer-set-keymap (buffer-current) (keymap-init "t445-local"))
  (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "n" "(t445-local-n)")
  (${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "g l" "(t445-local-n)"))`;

type Buffer = { name: string; open: (ed: Editor) => void };
const BUFFERS: Buffer[] = [
  { name: "help", open: (ed) => void executeTlisp(ed, `(${D}/describe-function "help-follow")`) },
  { name: "markdown", open: markdown },
  { name: "markdown, a minor mode and a keymap of the buffer", open: (ed) => { markdown(ed); executeTlisp(ed, LEVELS); } },
  { name: "fundamental", open: () => undefined },
];
/** An editor on the buffer NAME; the caller disposes it (the fixture keeps it to its own teardown). */
const open = async (name: string): Promise<Editor> => {
  const ed = await createStartedEditor("one\ntwo\nthree\n");
  BUFFERS.find((b) => b.name === name)!.open(ed);
  return ed;
};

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
/** Press KEY (a key as a level spells it, a sequence of keys) through the handler: what the handler
 *  asked the editor to run, the prefix it holds and the line of status after the press; then
 *  nothing is left pending. */
async function press(ed: Editor, calls: string[], key: string): Promise<{ asked: string[]; prefix: string; status: string }> {
  const before = calls.length;
  for (const part of key === " " ? [key] : key.split(" ")) await ed.handleKey(part);
  const asked = calls.slice(before);
  const prefix = ed.getState().whichKeyPrefix ?? "";
  const status = ed.getState().statusMessage ?? "";
  await settle(ed);
  return { asked, prefix, status };
}

type Row = { heading: string; key: string; name: string; description: string; line: string };
type Page = { title: string; doc: string; minors: [string, string][]; rows: Row[]; count: string; text: string };

/** The width of the column of the keys of a page: its longest key and two spaces. */
const keyWidth = (keys: string[]): number => Math.max(...keys.map((key) => key.length)) + 2;

/** The lists of the keys of a page: each block is a heading and its rows. A row begins with its
 *  key, written in the column of the keys; a line that is not a heading and begins with no key of
 *  KEYS is a row this reader cannot name: its key reads "?". */
function readRows(page: string, keys: string[]): Row[] {
  const lines = page.split("\n");
  const keysAt = lines.indexOf(KEYS_TITLE);
  if (keysAt < 0) throw new Error(`the page has no section of the keys:\n${page.slice(0, 600)}`);
  const end = lines.findIndex((line, i) => i > keysAt && line.startsWith("Keys of other major modes"));
  const width = keyWidth(keys);
  const ordered = [...keys].sort((a, b) => b.length - a.length);
  const rows: Row[] = [];
  let heading: string | null = null;
  for (const line of lines.slice(keysAt + 1, end < 0 ? lines.length : end)) {
    if (line.trim() === "") { heading = null; continue; }
    if (heading === null) { heading = line.trim(); continue; }
    const key = ordered.find((k) => line.startsWith(`  ${k.padEnd(width)}`));
    const cells = (key === undefined ? "" : line.slice(2 + width)).split(/\s{2,}/);
    rows.push({ heading, key: key ?? "?", name: cells[0] ?? "", description: cells.slice(1).join("  "), line });
  }
  return rows;
}

/** Read a page as a person reads it: its title, the line under it, the minor modes and the line of
 *  the count. The rows are read with the keys that act (KEYS). */
function readPage(page: string, keys: string[]): Page {
  const lines = page.split("\n");
  const minorsAt = lines.indexOf(MINORS_TITLE);
  const minors: [string, string][] = [];
  if (minorsAt >= 0) {
    for (const line of lines.slice(minorsAt + 1)) {
      if (line.trim() === "") break;
      const cells = line.trimStart().split(/\s{2,}/);
      minors.push([cells[0]!, cells.slice(1).join("  ")]);
    }
  }
  return {
    title: lines[0]!,
    doc: lines[1] === "" ? lines[2]! : "",
    minors,
    rows: readRows(page, keys),
    count: lines.find((line) => line.startsWith("Keys of other major modes")) ?? "",
    text: page,
  };
}

/** The keys the levels hold, read from the keymaps and from the table, with every spelling they have. */
function heldKeys(ed: Editor): string[] {
  const keys = new Set<string>();
  const own = (map: string): void => {
    const pairs = (ev(ed, `(${K}/keymap-bindings-local ${map})`) ?? []) as [string, string][];
    for (const pair of pairs) keys.add(pair[0]!);
  };
  if (ev(ed, `(${K}/buffer-keymap (buffer-current))`)) own(`(${K}/buffer-keymap (buffer-current))`);
  for (const name of list(ed, "(minor-mode-list-active)")) {
    const mapName = String(ev(ed, `(minor-mode-keymap ${JSON.stringify(name)})`));
    if (mapName !== "" && ev(ed, `(keymap-named ${JSON.stringify(mapName)})`)) own(`(keymap-named ${JSON.stringify(mapName)})`);
  }
  own(`(let ((chain (${K}/keymap-chain))) (nth (- (length chain) 1) chain))`);
  for (const row of (ev(ed, "(key-bindings)") as [string, string?][] ?? [])) keys.add(row[0]!);
  return [...keys];
}
/** The keys the levels hold and every beginning of those keys, each spelled as a help page spells it
 *  (#448; by a table written in the function): the oracle of the rows is what the one function answers over
 *  the names, as the page asks it (`keymap-all-keys`). A spelling that no press gives a name to is no candidate. */
function candidates(ed: Editor): string[] {
  const held = heldKeys(ed);
  const all = new Set<string>();
  // The spelling of each key is read from a table written here, not from the primitive the page asks (an
  // oracle of this test does not go through the code under test): the second spellings and the names no
  // press gives that the sources and this file hold. The primitive itself is held by A1 and A3 of
  // key-names-448; a binding of another second spelling in a sequence makes this test fail, and the table grows.
  const SECOND: Record<string, string> = { RET: "Enter", TAB: "Tab", "<Tab>": "Tab", " ": "SPC" };
  const NONE = new Set(["gt", "gT"]);
  for (const key of held) {
    if (NONE.has(key)) continue;
    all.add(SECOND[key] ?? key);
  }
  for (const key of [...all]) {
    const parts = key.split(" ");
    for (let n = 1; n < parts.length; n++) all.add(parts.slice(0, n).join(" "));
  }
  return [...all];
}
/** The keys of the levels that act, by the one function. */
function acting(ed: Editor): Map<string, Answer> {
  const answers = new Map<string, Answer>();
  for (const key of candidates(ed)) {
    const answer = resolve(ed, key);
    if (answer) answers.set(key, answer);
  }
  return answers;
}
/** The page of the buffer that is current: its text, and its rows read with the keys that act. */
function thePage(ed: Editor): Page {
  const answers = acting(ed);
  return readPage(String(ev(ed, `(${D}/help-mode-text)`)), [...answers.keys()]);
}

/** The name a row writes for an action: a command cell is its name in brackets; what is not one cell is
 *  `Unnamed action`; a prefix is `Prefix`. */
const nameColumn = (answer: Answer): string => {
  if (answer[2] === "prefix") return "Prefix";
  const cell = /^(\([^\s()]+\))$/.exec(answer[3] ?? "");
  const name = cell?.[1]!.slice(1, -1) ?? "";
  return /^[a-zA-Z_+\-*/=<>!?&#:][a-zA-Z0-9_+\-*/=<>!?&#:]*$/.test(name) ? `[${name}]` : "Unnamed action"; // a command name is a symbol
};
/** The heading of the list of a level, as the page writes it. */
const headingOf = (ed: Editor, answer: Answer): string => {
  const [, name, ,] = answer;
  if (answer[0] === "major") return `${String(name![0]).toUpperCase()}${name!.slice(1)} mode`;
  if (answer[0] === "minor") return name!;
  if (answer[0] === "state") return `The state of the editor: ${name}`;
  return ev(ed, `(${K}/buffer-keymap (buffer-current))`) ? `The keymap of this buffer: ${name}` : "The keymap of this buffer";
};

/** The first sentence of a docstring as the page writes it (the rule of SPEC-445): the lines are
 *  joined by one space, and the sentence ends at the first `.`, `!` or `?` followed by a space or by
 *  the end. */
function firstSentence(doc: string | null): string {
  if (doc === null || doc === "") return "-";
  const joined = doc.split("\n").map((line) => line.trim()).join(" ");
  const end = /(?<=[.!?])(\s|$)/.exec(joined);
  return (end ? joined.slice(0, end.index) : joined).trim();
}
const documentation = (ed: Editor, name: string): string | null => ev(ed, `(${D}/documentation ${JSON.stringify(name)})`) as string | null;

describe("SPEC-445: the one function answers with the level of the key", () => {
  test("C1 each level: the keymap of the buffer, a minor mode, a major mode, the state", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    expect(ev(ed, "(major-mode-get)")).toBe("markdown");
    expect(resolve(ed, "g l")).toEqual(["buffer", "t445-local", "command", "(t445-local-n)"]);
    expect(resolve(ed, "w w")).toEqual(["minor", "t445mm", "command", "(t445-minor-ww)"]);
    expect(resolve(ed, "SPC h f")).toEqual(["state", "normal", "command", "(describe-function-at-point)"]);
    expect(resolve(ed, "SPC h m")).toEqual(["state", "normal", "command", "(describe-mode)"]);
    expect(resolve(ed, "M-C-z q")).toBeNull();
  });

  test("C2 a key bound at two levels answers the inner level: the outer binding is hidden", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    // the minor mode binds n (an action with no name): the keymap of the buffer hides it
    expect(resolve(ed, "n")).toEqual(["buffer", "t445-local", "command", "(t445-local-n)"]);
    // the state binds h: the minor mode hides it
    expect(resolve(ed, "h")).toEqual(["minor", "t445mm", "command", "(t445-minor-h)"]);
    expect(resolve(ed, "k")).toEqual(["minor", "t445mm", "command", "(progn (cursor-down))"]);
    // the major mode binds g and the state has g as a prefix: the prefix of the keymap of the buffer hides both
    expect(resolve(ed, "g")).toEqual(["buffer", "t445-local", "prefix"]);
    // the state binds w: the prefix of the minor mode hides it
    expect(resolve(ed, "w")).toEqual(["minor", "t445mm", "prefix"]);
    // the major mode has , as a prefix: the binding of the minor mode hides it
    expect(resolve(ed, ",")).toEqual(["minor", "t445mm", "command", "(t445-minor-comma)"]);
    // the major mode declares j (a row of the table): the binding of the minor mode hides it; with the
    // minor mode off, the row of the major mode acts
    expect(resolve(ed, "j")).toEqual(["minor", "t445mm", "command", "(t445-minor-j)"]);
    executeTlisp(ed, '(minor-mode-set "t445mm" nil)');
    expect(resolve(ed, "j")).toEqual(["major", "markdown", "command", "(t445-major-j)"]);
  });

  test("C2 a prefix at each of the four levels answers prefix with its level", async () => {
    const plain = await open("markdown");
    expect(resolve(plain, "SPC")).toEqual(["state", "normal", "prefix"]);
    expect(resolve(plain, "SPC h")).toEqual(["state", "normal", "prefix"]);
    // markdown has no binding of g alone: g stays the prefix of the state (g g, g t, ...)
    expect(resolve(plain, ",")).toEqual(["major", "markdown", "prefix"]);
    expect(resolve(plain, "g")).toEqual(["state", "normal", "prefix"]);
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    expect(resolve(ed, "g")).toEqual(["buffer", "t445-local", "prefix"]);
    expect(resolve(ed, "w")).toEqual(["minor", "t445mm", "prefix"]);
  });

  test("C2 a row of the table that the keymap of the state does not hold acts in a buffer of a major mode, and not in fundamental", async () => {
    // `C-x b` is the one row of the table of main with no major mode that the keymap of the state does
    // hold. Its first key, C-x, begins no sequence: the row cannot be typed, and it acts in no buffer
    const md = await open("markdown");
    // (C-x itself is a command of the state, the decrement of SPEC-067)
    expect({ first: resolve(md, "C-x")?.slice(0, 2), row: resolve(md, "C-x b") }).toEqual({ first: ["state", "normal"], row: null });
    // the wider rows of the major mode are asked last: a row of the table whose key the keymap of the
    // state lost still acts in a buffer of a major mode, and not in fundamental. The row is a sequence
    // of three keys (SPC t 9): since #448 a name no press gives (`SPC t9`) is no key
    const fund = await open("fundamental");
    for (const ed of [md, fund]) {
      expect(resolve(ed, "SPC t 9")).toBeNull(); // the witness: nothing acts under that sequence before the row is made
      // the row stays in the table; the keymap of the state loses the key
      executeTlisp(ed, `(progn (key-bind "SPC t 9" "(vim-reset-pending)" "normal")
                              (let ((chain (${K}/keymap-chain)))
                                (${K}/keymap-mutable-set! (hashmap-get (nth (- (length chain) 1) chain) "bindings") "SPC t 9" nil)))`);
      const major = String(ev(ed, "(major-mode-get)"));
      expect({ major, key: resolve(ed, "SPC t 9") }).toEqual({ major, key: major === "fundamental" ? null : ["major", major, "command", "(vim-reset-pending)"] });
    }
    // a key that is bound nowhere answers nil
    expect(resolve(fund, "C-x M-z")).toBeNull();
  });

  test("C2 the keys the handler takes first: C-g, Escape, the digits of a count", async () => {
    const help = await open("help");
    expect(resolve(help, "Escape")).toEqual(["major", "help", "command", "(help-escape)"]); // RFC-054, O-6: Escape leaves the search of a page first
    expect(resolve(help, "q")).toEqual(["major", "help", "command", "(help-bury)"]);
    const fund = await open("fundamental");
    expect(resolve(fund, "Escape")).toBeNull();
    expect(resolve(fund, "C-g")).toBeNull();
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    // the minor mode binds 5: a digit 1 to 9 alone feeds the count and is never a binding
    expect(resolve(ed, "5")).toBeNull();
    // 0 is a key of the state when no count is being typed
    expect(resolve(ed, "0")?.slice(0, 2)).toEqual(["state", "normal"]);
    // in a sequence a digit is a key of the levels
    expect(resolve(ed, "SPC 5")).toBeNull();
    // the space bar is one key, named by one space: it is asked (the leader SPC is another key)
    expect(resolve(fund, " ")).not.toBeNull();
    expect(resolve(fund, " ")?.slice(0, 2)).toEqual(["state", "normal"]);
    expect(resolve(fund, "SPC")).toEqual(["state", "normal", "prefix"]);
    // a key the handler cannot name is never asked, though a level holds it: a space at an end, two
    // spaces beside each other (the minor mode holds the three: the witness is read of its keymap)
    const kmap = `(keymap-named "t445mm-map")`;
    for (const key of [" x", "y ", "x  y"]) {
      expect({ key, held: ev(ed, `(${K}/keymap-ref-own ${kmap} ${JSON.stringify(key)})`) }).toEqual({ key, held: "(t445-minor-h)" });
      expect({ key, answer: resolve(ed, key) }).toEqual({ key, answer: null });
    }
    expect({ key: "", answer: resolve(ed, "") }).toEqual({ key: "", answer: null });
    // a sequence that goes on with Escape or with C-g cannot be typed: with the prefix pending, the handler
    // takes those keys first (it cancels what is pending). The minor mode holds the two (the witness is read
    // of its keymap): the one function answers nil, and they are on no row (C4)
    for (const key of ["w Escape", "w C-g"]) {
      expect({ key, held: ev(ed, `(${K}/keymap-ref-own ${kmap} ${JSON.stringify(key)})`) }).toEqual({ key, held: "(t445-minor-h)" });
      expect({ key, answer: resolve(ed, key) }).toEqual({ key, answer: null });
    }
    // the prefix alone still acts, and the sequence with another last key too
    expect(resolve(ed, "w")).toEqual(["minor", "t445mm", "prefix"]);
    expect(resolve(ed, "w w")).toEqual(["minor", "t445mm", "command", "(t445-minor-ww)"]);
  });

  test("C2 a key that is a binding and the beginning of a sequence at one level is answered a command, at the state and at a minor mode; the sequences after it cannot be typed", async () => {
    // #805: no key of the state keymap is a command and a prefix any more (SPC e is the prefix of the
    // evaluation family, and SPC e e / SPC e b are typed for the first time), so the witness of the state
    // level is made here, on the keymap of the state, as the minor-mode half below makes its own
    const state = "(nth (- (length (editor/keymaps/keymap-chain)) 1) (editor/keymaps/keymap-chain))";
    const plain = await open("help");
    const stateKeymap = "(nth (- (length (editor/keymaps/keymap-chain)) 1) (editor/keymaps/keymap-chain))";
    executeTlisp(plain, `(progn (defun t445-ww () "A binding and a prefix, at the state level." nil)
      (editor/keymaps/keymap-set-key ${stateKeymap} "SPC w" "(t445-ww)")
      (editor/keymaps/keymap-set-key ${stateKeymap} "SPC w w" "(t445-ww)"))`);
    expect({ binding: ev(plain, `(${K}/keymap-ref-own ${state} "SPC w")`), prefix: ev(plain, `(${K}/keymap-prefix-own-p ${state} "SPC w")`) }).toEqual({ binding: "(t445-ww)", prefix: true });
    expect(resolve(plain, "SPC w")).toEqual(["state", "normal", "command", "(t445-ww)"]);
    expect(resolve(plain, "SPC w w")).toBeNull(); // its beginning is no prefix
    const calls = record(plain);
    // the press runs the command: it does not wait for another key
    expect(await press(plain, calls, "SPC w")).toEqual({ asked: ["(t445-ww)"], prefix: "", status: expect.any(String) });
    // SPC e is the prefix of the evaluation family now: the family is typed, and the prefix alone runs nothing
    expect({ binding: ev(plain, `(${K}/keymap-ref-own ${state} "SPC e")`), prefix: ev(plain, `(${K}/keymap-prefix-own-p ${state} "SPC e")`) }).toEqual({ binding: null, prefix: true });
    expect(resolve(plain, "SPC e")).toEqual(["state", "normal", "prefix"]);
    expect(resolve(plain, "SPC e e")).toEqual(["state", "normal", "command", "(eval-last-sexp)"]);
    expect((await press(plain, calls, "SPC e")).prefix).toBe("SPC e");
    // a minor mode: a binding of its keymap wins over a prefix of the same keymap
    const ed = await open("fundamental");
    executeTlisp(ed, `(progn (defun t445-qq () "A binding and a prefix." nil)
      (minor-mode-register "t445qq" "a minor mode with a key that is both" "QQ")
      (keymap-register "t445qq-map" (keymap-init "t445qq-map"))
      (keymap-set-key (keymap-named "t445qq-map") "z" "(t445-qq)")
      (keymap-set-key (keymap-named "t445qq-map") "z z" "(t445-qq)")
      (minor-mode-set-keymap "t445qq" "t445qq-map")
      (minor-mode-set "t445qq" t))`);
    expect(resolve(ed, "z")).toEqual(["minor", "t445qq", "command", "(t445-qq)"]);
    expect(resolve(ed, "z z")).toBeNull();
    expect((await press(ed, record(ed), "z")).asked).toEqual(["(t445-qq)"]);
  });

  test("C2 the one function is the lookup of the normal state: in another state it answers nil for every key, and the page lists no key and says so", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    expect(resolve(ed, "SPC h f")).toEqual(["state", "normal", "command", "(describe-function-at-point)"]); // the witness: in the normal state the key acts
    executeTlisp(ed, '(editor-set-mode "insert")');
    expect(ev(ed, "(editor-mode)")).toBe("insert");
    // every level: the keymap of the buffer, a minor mode, the major mode, the state; and the keys the handler takes first
    for (const key of ["g l", "h", "SPC h f", "SPC", "g", "C-g", "Escape", "n", "0"]) expect({ key, answer: resolve(ed, key) }).toEqual({ key, answer: null });
    const page = String(ev(ed, `(${D}/help-mode-text)`));
    expect(page.startsWith("Mode: markdown\n")).toBe(true); // the title, the docstring and the minor modes stay
    expect(page.includes("— Minor modes —")).toBe(true);
    expect(page).toContain("— Keys that act in this buffer —\nThe keys are listed for the normal state of the editor only.");
    expect(readPage(page, []).rows).toEqual([]);
    expect(page.includes("The state of the editor")).toBe(false);
    executeTlisp(ed, '(editor-set-mode "normal")');
    expect(resolve(ed, "SPC h f")).toEqual(["state", "normal", "command", "(describe-function-at-point)"]);
  });

  test("C2 the one function changes nothing: the buffer, the mode, the cursor, the text, the prefix", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    executeTlisp(ed, "(cursor-move 1 2)");
    /** The state of the editor a call must not change, and the parents of the keymaps of the chain: a question
     *  without the argument of a press links nothing. */
    const stateOf = (): unknown[] => [ev(ed, "(buffer-current)"), ev(ed, "(editor-mode)"), ev(ed, "(cursor-line)"), ev(ed, "(cursor-column)"), text(ed), ed.getState().whichKeyPrefix, ev(ed, `(mapcar (lambda (kmap) (hashmap-get kmap "parent")) (${K}/keymap-chain))`)];
    const before = stateOf();
    expect(before[6]).toEqual([null, null, null]); // the witness: nothing linked the chain yet
    // the function answered (a list, nil, and never the words of an error)
    expect(resolve(ed, "g")).toEqual(["buffer", "t445-local", "prefix"]);
    expect(resolve(ed, "zzz")).toBeNull();
    for (const key of ["g", "n", "SPC h", "5", "C-g", "Escape", "zzz", "SPC", "j", "zz", "SPC h f", "M-C-z"]) resolve(ed, key);
    void String(ev(ed, `(${D}/help-mode-text)`)); // and the page of the mode, which asks every key
    expect(stateOf()).toEqual(before);
  });
});

describe("SPEC-445: the handler asks the one function", () => {
  for (const { name } of BUFFERS) {
    test(`C3 ${name}: a press of the key of every row of the page does what the row says`, { timeout: 120_000 }, async () => {
      const ed = await open(name);
      const calls = record(ed);
      const page = thePage(ed);
      expect(page.rows.length).toBeGreaterThan(5);
      const wrong: unknown[] = [];
      for (const row of page.rows) {
        const answer = resolve(ed, row.key);
        const pressed = await press(ed, calls, row.key);
        const expected = { asked: row.name === "Prefix" ? [] : [answer?.[3]], prefix: row.name === "Prefix" ? row.key : "" };
        if (JSON.stringify({ asked: pressed.asked, prefix: pressed.prefix }) !== JSON.stringify(expected)) wrong.push({ row, answer, pressed, expected });
      }
      expect(wrong).toEqual([]);
      // a key of no row (the one function answers nil): the handler says it is unbound
      const unbound = await press(ed, calls, "M-C-z");
      expect({ unbound, answer: resolve(ed, "M-C-z"), page: page.rows.some((row) => row.key === "M-C-z") }).toEqual({
        unbound: { asked: [], prefix: "", status: "Unbound key: M-C-z" }, answer: null, page: false,
      });
    });
  }

  test("C3 the keys of no row: a digit 1 to 9 alone feeds the count; C-g and Escape with nothing pending ask for no command", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    const calls = record(ed);
    expect(ev(ed, "(vim-count-active-p)") === null || ev(ed, "(vim-count-active-p)") === false).toBe(true);
    // pressed by hand: the settle of a press clears what is pending, the count too
    await ed.handleKey("5");
    expect({ asked: calls, count: ev(ed, "(vim-count-active-p)") }).toEqual({ asked: [], count: true });
    executeTlisp(ed, "(vim-count-reset)");
    expect((await press(ed, calls, "C-g")).asked).toEqual([]);
    expect((await press(ed, calls, "Escape")).asked).toEqual([]);
    // and 0, a key of the state, is asked for when no count is being typed
    expect((await press(ed, calls, "0")).asked).toEqual([String(resolve(ed, "0")![3])]);
  });

  test("C3 a sequence that goes on with Escape or with C-g cannot be typed: the second key cancels the prefix and asks for no command", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    const calls = record(ed);
    for (const last of ["Escape", "C-g"]) {
      await ed.handleKey("w");
      expect({ last, pending: ed.getState().whichKeyPrefix }).toEqual({ last, pending: "w" }); // the witness: the prefix is pending
      const before = calls.length;
      await ed.handleKey(last);
      expect({ last, asked: calls.slice(before), pending: ed.getState().whichKeyPrefix }).toEqual({ last, asked: [], pending: "" });
      await settle(ed);
    }
    // the same prefix with another last key runs its command
    const w = await press(ed, calls, "w w");
    expect({ asked: w.asked, pending: w.prefix }).toEqual({ asked: ["(t445-minor-ww)"], pending: "" });
  });

  test("C3 C-g: the keymap of the buffer binds it; a minor mode binds it and the buffer has no keymap; nothing binds it", async () => {
    const local = await open("fundamental");
    executeTlisp(local, `(${K}/buffer-set-keymap (buffer-current) (keymap-init "t445-cg"))`);
    executeTlisp(local, `(${K}/keymap-set-key (${K}/buffer-keymap (buffer-current)) "C-g" "(vim-reset-pending)")`);
    expect(resolve(local, "C-g")).toEqual(["buffer", "t445-cg", "command", "(vim-reset-pending)"]);
    expect((await press(local, record(local), "C-g")).asked).toEqual(["(vim-reset-pending)"]);

    const minor = await open("fundamental");
    executeTlisp(minor, MINOR_CG);
    expect(resolve(minor, "C-g")).toBeNull();
    expect((await press(minor, record(minor), "C-g")).asked).toEqual([]);

    const none = await open("fundamental");
    expect(resolve(none, "C-g")).toBeNull();
    expect((await press(none, record(none), "C-g")).asked).toEqual([]);
  });

  /** An editor of the markdown mode where a minor mode binds C-g (and `m`), the keymap of the buffer binds
   *  nothing (so C-g is not its own) and the major mode declares `z` itself. Nothing was pressed in it: the
   *  chain of the keymaps is not linked (the parent of the keymap of the buffer is nil: the witness). */
  const unprimed = async (): Promise<Editor> => {
    const ed = await open("markdown");
    executeTlisp(ed, `(progn ${MINOR_CG}
      (keymap-set-key (keymap-named "t445cg-map") "m" "(vim-reset-pending)")
      (${K}/buffer-set-keymap (buffer-current) (keymap-init "t445-plain"))
      (key-bind "z" "(vim-reset-pending)" "normal" "markdown"))`);
    expect(resolve(ed, "z")).toEqual(["major", "markdown", "command", "(vim-reset-pending)"]);
    expect(resolve(ed, "m")).toEqual(["minor", "t445cg", "command", "(vim-reset-pending)"]);
    expect(parentOf(ed)).toBeNull();
    return ed;
  };
  /** The name of the keymap the keymap of the buffer has for parent (nil: the chain is not linked). */
  function parentOf(ed: Editor): unknown {
    return ev(ed, `(if (hashmapp (hashmap-get (${K}/buffer-keymap (buffer-current)) "parent")) (hashmap-get (hashmap-get (${K}/buffer-keymap (buffer-current)) "parent") "mode") nil)`);
  }
  const cg = async (ed: Editor): Promise<string[]> => (await press(ed, record(ed), "C-g")).asked;

  test("C3 C-g when a minor mode binds it and the keymap of the buffer does not: the chain of the keymaps is linked where the handler of main linked it, so C-g does what it did on main", async () => {
    // The rule is read in the handler of main (71da6226, normal-handler.ts): it linked the chain at its question
    // of a prefix of the state (`keymap-prefix-p` on `current-keymap`), which every key reached but a binding
    // the major mode declares itself; C-g was read of the keymap of the buffer through the parents linked
    // before. The expectations below are written from that rule; none is read from the one function.
    // 1. a binding the major mode declares itself: the chain is not linked, and C-g reaches nothing
    const own = await unprimed();
    expect((await press(own, record(own), "z")).asked).toEqual(["(vim-reset-pending)"]);
    expect({ parent: parentOf(own), cg: await cg(own) }).toEqual({ parent: null, cg: [] });
    // 2. a binding of a minor mode (a level inner to the major mode): the chain is linked, and C-g reaches the binding of the minor mode
    const inner = await unprimed();
    expect((await press(inner, record(inner), "m")).asked).toEqual(["(vim-reset-pending)"]);
    expect({ parent: parentOf(inner), cg: await cg(inner) }).toEqual({ parent: "t445cg-map", cg: ["(vim-reset-pending)"] });
    // 3. a key of the state of the editor: linked too
    const stateKey = await unprimed();
    void await press(stateKey, record(stateKey), "0");
    expect({ parent: parentOf(stateKey), cg: await cg(stateKey) }).toEqual({ parent: "t445cg-map", cg: ["(vim-reset-pending)"] });
    // 4. a prefix of the state: linked too (the which-key popup reads the chain)
    const prefix = await unprimed();
    await press(prefix, record(prefix), "g");
    expect({ parent: parentOf(prefix), cg: await cg(prefix) }).toEqual({ parent: "t445cg-map", cg: ["(vim-reset-pending)"] });
    // 5. keys the handler takes before it asks the levels (a digit of the count, Escape with nothing pending, an unbound key of no row): nothing is linked
    const early = await unprimed();
    await early.handleKey("5");
    executeTlisp(early, "(vim-count-reset)");
    void await press(early, record(early), "Escape");
    await settle(early);
    expect({ parent: parentOf(early), cg: await cg(early) }).toEqual({ parent: null, cg: [] });
    // 6. the page of the mode and a program that asks the one function link nothing
    const page = await unprimed();
    void thePage(page);
    for (const key of ["SPC", "j", "zzz", "C-g", "SPC h m", "g"]) resolve(page, key);
    expect({ parent: parentOf(page), cg: await cg(page) }).toEqual({ parent: null, cg: [] });
  });

  test("C3 a row of the wider table (a row the keymap of the state does not hold) is recorded in a macro when it runs, its sequence whole: a change said in the spec", async () => {
    const ed = await open("markdown");
    // the row stays in the table; the keymap of the state loses the key (the making of the row of C2; a
    // sequence of three keys since #448: a name no press gives is no key)
    executeTlisp(ed, `(progn (key-bind "SPC t 9" "(vim-reset-pending)" "normal")
                            (let ((chain (${K}/keymap-chain)))
                              (${K}/keymap-mutable-set! (hashmap-get (nth (- (length chain) 1) chain) "bindings") "SPC t 9" nil)))`);
    expect(resolve(ed, "SPC t 9")).toEqual(["major", "markdown", "command", "(vim-reset-pending)"]);
    expect(resolve(ed, "SPC")).toEqual(["state", "normal", "prefix"]); // the sequence is typed: its beginning is a prefix of the state
    // what the handler asks the macro to record: the primitive that records a key is replaced by a recorder
    const interp = ed.getInterpreter() as unknown as { defineBuiltin: (name: string, f: (args: unknown[]) => unknown) => void };
    const recorded: string[] = [];
    interp.defineBuiltin("macro-record-key", (args: unknown[]) => { recorded.push(String((args[0] as { value?: unknown })?.value ?? args[0])); return null; });
    const calls = record(ed);
    await press(ed, calls, "SPC t 9");
    expect({ asked: calls, recorded }).toEqual({ asked: ["(vim-reset-pending)"], recorded: [] }); // no macro is being recorded: nothing is recorded (the witness of the recorder comes next)
    interp.defineBuiltin("macro-record-active", () => "t");
    await press(ed, calls, "SPC t 9");
    expect({ asked: calls.slice(1), recorded }).toEqual({ asked: ["(vim-reset-pending)"], recorded: ["SPC", "t", "9"] });
  });

  test("C3 Escape: a mode binds it (the press asks for its command); a minor mode has it as a prefix only and no mode binds it (the press asks for nothing)", async () => {
    const help = await open("help");
    expect((await press(help, record(help), "Escape")).asked).toEqual(["(help-escape)"]); // RFC-054, O-6: Escape leaves the search of a page first
    const ed = await open("fundamental");
    executeTlisp(ed, MINOR_ESCAPE_SEQUENCE);
    expect(resolve(ed, "Escape")).toBeNull();
    expect(await press(ed, record(ed), "Escape")).toEqual({ asked: [], prefix: "", status: "" });
  });

  test("C3 Escape when a mode binds it and a minor mode has it as a prefix: the press waits for the next key", async () => {
    const help = await open("help");
    executeTlisp(help, MINOR_ESCAPE_SEQUENCE);
    expect(resolve(help, "Escape")).toEqual(["minor", "t445esc", "prefix"]);
    expect(await press(help, record(help), "Escape")).toEqual({ asked: [], prefix: "Escape", status: "Welcome to tmax" });
  });
});

/** A minor mode whose keymap binds C-g; the buffer has no keymap of its own. */
const MINOR_CG = `(progn
  (minor-mode-register "t445cg" "a minor mode with C-g" "CG")
  (keymap-register "t445cg-map" (keymap-init "t445cg-map"))
  (keymap-set-key (keymap-named "t445cg-map") "C-g" "(vim-reset-pending)")
  (minor-mode-set-keymap "t445cg" "t445cg-map")
  (minor-mode-set "t445cg" t))`;
/** A minor mode whose keymap has a sequence on Escape and no binding of Escape alone. */
const MINOR_ESCAPE_SEQUENCE = `(progn
  (minor-mode-register "t445esc" "a minor mode with a sequence on Escape" "ESC")
  (keymap-register "t445esc-map" (keymap-init "t445esc-map"))
  (keymap-set-key (keymap-named "t445esc-map") "Escape x" "(vim-reset-pending)")
  (minor-mode-set-keymap "t445esc" "t445esc-map")
  (minor-mode-set "t445esc" t))`;

describe("SPEC-445 M1: the page is what the one function answers", () => {
  for (const { name } of BUFFERS) {
    test(`C4 ${name}: each key that acts is on one row, with its command, under the heading of its level`, { timeout: 120_000 }, async () => {
      const ed = await open(name);
      const page = thePage(ed);
      const answers = new Map<string, Answer>();
      for (const key of candidates(ed)) {
        const answer = resolve(ed, key);
        if (answer) answers.set(key, answer);
      }
      expect(answers.size).toBeGreaterThan(5);
      // a prefix has a row of its own
      expect([...answers.values()].filter((a) => a[2] === "prefix").length).toBeGreaterThan(3);
      const wrong: unknown[] = [];
      for (const [key, answer] of answers) {
        const rows = page.rows.filter((row) => row.key === key);
        const row = rows[0];
        if (rows.length !== 1 || !row || row.name !== nameColumn(answer) || row.heading !== headingOf(ed, answer)) wrong.push({ key, answer, rows });
      }
      expect(wrong).toEqual([]);
      expect(page.rows.map((row) => row.key).filter((key) => !answers.has(key))).toEqual([]);
      expect(page.rows.length).toBe(answers.size);
    });
  }
});

describe("SPEC-445: the page of a key, a reader of the levels, reads the one function", () => {
  test("C16 the page of a key names the command that acts in the buffer (the one the page of the mode lists), a prefix, a key that does not act; in another state it is the row of the table", async () => {
    const keyPage = (ed: Editor, key: string): string => String(ev(ed, `(${D}/help-key-text ${JSON.stringify(key)})`));
    // in a help buffer the key q is that of the help mode, not the macro recorder of the state
    const help = await open("help");
    const helpBury = String(ev(help, "(documentation 'help-bury)"));
    expect(keyPage(help, "q").startsWith("Key: q\n\nq runs the command [(help-bury)] (in normal mode).")).toBe(true);
    expect(keyPage(help, "q")).toContain(helpBury.split("\n")[0]!); // and the docstring of that command
    expect(keyPage(help, "q")).not.toContain("macro-handle-q");
    // in a buffer in fundamental it is that of the state
    const fund = await open("fundamental");
    expect(keyPage(fund, "q").startsWith("Key: q\n\nq runs the command [(macro-handle-q)] (in normal mode).")).toBe(true);
    // a key of a minor mode and a key of the keymap of the buffer: the table has no row for them (the witness)
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    const stateRow = ev(ed, '(describe-key-data "h")') as { command: string };
    expect(stateRow.command).not.toBe("(t445-minor-h)"); // the witness: the row of the table for h is that of the state, not the minor mode's
    expect(keyPage(ed, "h")).toBe(`Key: h\n\nh runs the command [(t445-minor-h)] (in normal mode).\n\n${String(ev(ed, "(documentation 't445-minor-h)"))}`); // one sentence, nothing to linkify
    expect(keyPage(ed, "g l")).toBe(`Key: g l\n\ng l runs the command [(t445-local-n)] (in normal mode).\n\n${String(ev(ed, "(documentation 't445-local-n)"))}`);
    // a command that acts and has no documentation takes no documentation from the row of the table for
    // its key: that row is another binding (the witness), with a text of its own
    const tableM = ev(ed, '(describe-key-data "m")') as { command: string; docstring: string };
    expect({ command: tableM.command, doc: tableM.docstring }).not.toEqual({ command: "(t445-nodoc)", doc: "No documentation available" });
    expect(tableM.command).not.toBe("(t445-nodoc)");
    expect(tableM.docstring).not.toBe("No documentation available");
    expect(keyPage(ed, "m")).toBe("Key: m\n\nm runs the command [(t445-nodoc)] (in normal mode).\n\nNo documentation available");
    // an action that is no named command neither
    expect(keyPage(ed, "k")).toBe("Key: k\n\nk runs the command [(progn (cursor-down))] (in normal mode).\n\nNo documentation available");
    // a prefix begins a sequence
    expect(keyPage(ed, "SPC")).toBe("Key: SPC\n\nSPC begins a sequence of keys in this buffer.");
    expect(keyPage(ed, "w")).toBe("Key: w\n\nw begins a sequence of keys in this buffer.");
    // a sequence that cannot be typed, and a key only other major modes bind: unbound in this mode, though the table holds a row
    expect(keyPage(ed, "w Escape")).toBe("Key: w Escape\n\nw Escape is unbound in this mode.");
    const other = (ev(fund, '(key-table-other-modes "fundamental")') as [string, string, string][]).find(([key]) => resolve(fund, key) === null && key === "g =");
    expect(other).toBeDefined(); // the witness: `g =` is a row of other major modes that does not act in fundamental
    expect({ row: ev(fund, '(describe-key-data "g =")') !== null, page: keyPage(fund, "g =") }).toEqual({ row: true, page: "Key: g =\n\ng = is unbound in this mode." });
    // in a buffer of the markdown mode the same key acts (a row the major mode declares itself): the page names its command
    const md = await open("markdown, a minor mode and a keymap of the buffer");
    expect(resolve(md, "g =")).toEqual(["major", "markdown", "command", "(t445-major-j)"]);
    expect(keyPage(md, "g =")).toBe(`Key: g =\n\ng = runs the command [(t445-major-j)] (in normal mode).\n\n${String(ev(md, "(documentation 't445-major-j)"))}`);
    // in another state than normal the page is the row of the table, as before
    executeTlisp(fund, '(editor-set-mode "insert")');
    const row = ev(fund, '(describe-key-data "j")') as { command: string; mode: string; docstring: string };
    expect(row).not.toBeNull(); // the witness: the table has a row for j
    expect(keyPage(fund, "j").startsWith(`Key: j\n\nj runs the command [${row.command}] (in ${row.mode} mode).`)).toBe(true);
    // a prefix of the normal state has no row in the table: in another state its page says it is unbound there (as before)
    expect({ row: ev(fund, '(describe-key-data "SPC")'), page: keyPage(fund, "SPC") }).toEqual({ row: null, page: "Key: SPC\n\nSPC is unbound in this mode." });
    executeTlisp(fund, '(editor-set-mode "normal")');
  });
});

describe("SPEC-445 M1 and D2: a row", () => {
  test("C5 a row holds the key, the name of the command in brackets and the first sentence; an action with no name, a command with no description", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    const page = thePage(ed);
    const row = (key: string): Row => { const r = page.rows.find((x) => x.key === key); expect(r, `no row for ${key}`).toBeDefined(); return r!; };
    expect(pick(row("g l"))).toEqual({ key: "g l", name: "[t445-local-n]", description: "The key n of the keymap of the buffer." });
    // a full stop with no digit after it ends the sentence; a full stop inside a number does not
    expect(pick(row("w w"))).toEqual({ key: "w w", name: "[t445-minor-ww]", description: "Two w of the minor mode, v2.5 ready." });
    expect(pick(row(","))).toEqual({ key: ",", name: "[t445-minor-comma]", description: "The comma of the minor mode." });
    // an action that is not one named command: no brackets, no description
    expect(pick(row("k"))).toEqual({ key: "k", name: "Unnamed action", description: "-" });
    // a command without a docstring: a dash
    expect(pick(row("m"))).toEqual({ key: "m", name: "[t445-nodoc]", description: "-" });
    // a prefix: a row of its own
    expect(pick(row("g"))).toEqual({ key: "g", name: "Prefix", description: "-" });
    expect(pick(row("SPC h"))).toEqual({ key: "SPC h", name: "Prefix", description: "-" });
    // an action with a line break or with a tab inside its parentheses is no named command: the row says
    // `Unnamed action`, and the page stays one line a row (the keymap holds the action as it was given)
    // the whitespace of the reader: a space is that of a form with arguments; a line break, a tab, a carriage return
    // and a no-break space are the other members of the class (each built from the character itself)
    for (const [key, action] of [["o", "(message\nx)"], ["c", "(message\tx)"], ["r", "(message\rx)"], ["z", "(message\u00a0x)"]] as const) {
      expect({ key, held: resolve(ed, key)?.[3] }).toEqual({ key, held: action });
      expect({ key, row: pick(row(key)) }).toEqual({ key, row: { key, name: "Unnamed action", description: "-" } });
    }
    expect(String(ev(ed, `(${K}/keymap-ref-own (keymap-named "t445mm-map") "z")`)).includes("\u00a0")).toBe(true); // the witness: the no-break space is in the keymap
    // a command name is a symbol: an action whose name has a point is no named command (the page invents no name)
    expect(resolve(ed, "d")?.[3]).toBe("(t445.not-a-symbol)");
    expect(pick(row("d"))).toEqual({ key: "d", name: "Unnamed action", description: "-" });
    // no form is shown: not as a row of the old page, and not the action of a row without a name
    const textOfPage = String(ev(ed, `(${D}/help-mode-text)`));
    expect(textOfPage.includes("→  [")).toBe(false);
    expect(textOfPage.includes("(message")).toBe(false); // neither as a name in brackets nor anywhere else
    for (const r of page.rows) expect({ key: r.key, shown: r.name === "Unnamed action" && page.text.includes(resolve(ed, r.key)![3]!) }).toEqual({ key: r.key, shown: false });
    // and every row has three cells: the key, the name, the description
    expect(page.rows.every((r) => r.description !== "" && r.name !== "")).toBe(true);
  });

  test("C5 the page of a help buffer: the bindings of help mode are in their own list, in the order of the RFC", async () => {
    const ed = await open("help");
    const page = thePage(ed);
    const help = page.rows.filter((row) => row.heading === "Help mode").map((row) => row.key);
    // `/` is the search of a page (RFC-054, 3.7; #451): a key alone, first by the ASCII table
    expect(help).toEqual(["/", "Enter", "Escape", "S-TAB", "Tab", "l", "q", "r", "s", "v"]);
    // the rows are in the order of a list: a key alone before a sequence, then by the spelling
    for (const heading of new Set(page.rows.map((row) => row.heading))) {
      const keys = page.rows.filter((row) => row.heading === heading).map((row) => row.key);
      const sorted = [...keys].sort(byKey);
      expect({ heading, keys, sorted }).toEqual({ heading, keys: sorted, sorted });
    }
  });

  test("C5 one row for the key Enter though two levels hold it (RET in the state, Enter in the help mode): the row is spelled as the handler names it", async () => {
    // since #448 the page spells each key as the key handler names it: RET is Enter, and one key is on one row
    const help = await open("help");
    // the witness: the state holds the second spelling. No source of the core binds RET in the state since #869 (the
    // row of occur, the last one, is gone: Enter is a key of the keymap of *Occur*), so the row is made here
    executeTlisp(help, '(progn (defun t445-ret () "A row of the state under the second spelling of Enter, made for the witness of a test." nil) (key-bind "RET" "(t445-ret)" "normal") t)');
    expect(heldKeys(help).filter((key) => key === "RET").length).toBe(1); // the witness: the state holds the second spelling
    const keys = thePage(help).rows.map((row) => row.key);
    expect(keys.includes("RET")).toBe(false);
    expect(keys.filter((key) => key === "Enter").length).toBe(1);
  });

  test("C5 a key the table writes with angle brackets (<Tab>) is on one row, spelled as the level that binds it spells it (Tab)", async () => {
    // markdown-mode.tlisp binds "<Tab>"; the table is asked for the bare name too (majorModeLookupKeys)
    const ed = await open("markdown");
    const held = heldKeys(ed);
    const bracketed = held.filter((key) => key.startsWith("<") && key.endsWith(">"));
    expect(bracketed).toContain("<Tab>"); // the witness: the table holds the second spelling
    expect(bracketed.every((key) => held.includes(key.slice(1, -1)))).toBe(true); // and the name in them is a key too
    expect(candidates(ed).includes("<Tab>")).toBe(false);
    const keys = thePage(ed).rows.map((row) => row.key);
    expect(keys.filter((key) => key.startsWith("<") && key.endsWith(">"))).toEqual([]); // the second spelling is on no row
    expect(keys.filter((key) => key === "Tab").length).toBe(1);
    expect(resolve(ed, "Tab")).not.toBeNull();
    expect((list(ed, `(${K}/keymap-all-keys)`) as string[]).includes("<Tab>")).toBe(false);
  });

  test("C5 a name in brackets is a link and Unnamed action is not: Enter on the row", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    executeTlisp(ed, `(${D}/describe-mode)`);
    const lineOf = (name: string): number => text(ed).split("\n").findIndex((line) => line.includes(name));
    const columnOf = (line: number, name: string): number => text(ed).split("\n")[line]!.indexOf(name);
    // Enter on the brackets of a row opens the page of the command
    const line = lineOf("[describe-mode]");
    executeTlisp(ed, `(cursor-move ${line} ${columnOf(line, "[describe-mode]") + 1})`);
    await ed.handleKey("Enter");
    expect(text(ed).startsWith("Function: describe-mode")).toBe(true);
    // l gives the page of the mode again
    await ed.handleKey("l");
    expect(text(ed).split("\n")[0]).toBe("Mode: markdown");
    // Enter on Unnamed action opens nothing
    const unnamed = lineOf("Unnamed action");
    executeTlisp(ed, `(cursor-move ${unnamed} ${columnOf(unnamed, "Unnamed action")})`);
    await ed.handleKey("Enter");
    expect({ status: ed.getState().statusMessage, first: text(ed).split("\n")[0] }).toEqual({ status: "Nothing to open here: Enter follows a name in brackets", first: "Mode: markdown" });
  });

  test("C6 Enter follows a name in brackets only: a bracket that is a key of a row, the spaces before a name, the name of a minor mode are no link; a name after a bracket key, and the closing bracket, are", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    executeTlisp(ed, `(${D}/describe-mode)`);
    const page = text(ed).split("\n");
    expect(page[0]).toBe("Mode: markdown");
    /** The line of the row of KEY whose name in brackets is NAME, or of the first line that holds PART. */
    const lineOf = (part: string, key?: string): number => { const at = page.findIndex((line) => (key === undefined ? line.includes(part) : line.startsWith(`  ${key}`) && line.includes(part))); expect({ part, found: at >= 0 }).toEqual({ part, found: true }); return at; };
    /** Enter with the cursor on LINE at COLUMN: the message of the status line, the first line of the page shown and its buffer. */
    const enterAt = async (line: number, column: number): Promise<{ status: string | undefined; first: string; buffer: unknown }> => {
      executeTlisp(ed, `(cursor-move ${line} ${column})`);
      executeTlisp(ed, '(editor-set-status "")'); // the status is empty before the key: what it holds after was written by that press
      await ed.handleKey("Enter");
      const seen = { status: ed.getState().statusMessage ?? "", first: text(ed).split("\n")[0] ?? "", buffer: ev(ed, "(buffer-current)") };
      // a page was opened: the key l gives the page of the mode again (as many times as pages were opened from it: l goes back one page)
      for (let n = 0; n < 6 && seen.buffer === "*Help*" && text(ed).split("\n")[0] !== "Mode: markdown"; n++) await ed.handleKey("l");
      expect(text(ed).split("\n")[0]).toBe("Mode: markdown");
      return seen;
    };
    const NOTHING = "Nothing to open here: Enter follows a name in brackets";
    // the rows whose key holds a bracket: `w [` and `w ]` (the minor mode binds them), the prefix `[` of the state
    const name = "[t445-minor-h]";
    const withOpen = lineOf(name, "w [");
    const withClose = lineOf(name, "w ]");
    const bracketKey = page.findIndex((line) => /^  \[ +Prefix/.test(line));
    expect(bracketKey >= 0).toBe(true); // the witness: the row of the key `[` of the state
    expect(page[bracketKey]!.endsWith("Prefix    -")).toBe(true);
    // on the first letter of a name after a bracket key, and on its closing bracket: the page of the command
    for (const line of [withOpen, withClose]) {
      expect((await enterAt(line, page[line]!.indexOf(name) + 1)).first).toBe("Function: t445-minor-h");
      expect((await enterAt(line, page[line]!.indexOf(name) + name.length - 1)).first).toBe("Function: t445-minor-h");
    }
    // the bracket keys themselves, the spaces between a key and its name, and the cell after a name: no link
    for (const [line, column] of [[withOpen, page[withOpen]!.indexOf("[")], [withClose, page[withClose]!.indexOf("]")], [withOpen, page[withOpen]!.indexOf(name) - 1], [withOpen, page[withOpen]!.indexOf(name) + name.length], [bracketKey, 2], [bracketKey, page[bracketKey]!.indexOf("Prefix") + 1]] as const) {
      expect({ line, column, seen: await enterAt(line, column) }).toEqual({ line, column, seen: { status: NOTHING, first: "Mode: markdown", buffer: "*Help*" } });
    }
    // the opening bracket of a name: no link there (the page stays; the status alone would say nothing: it
    // kept the message of the press before)
    expect(await enterAt(withOpen, page[withOpen]!.indexOf(name))).toEqual({ status: NOTHING, first: "Mode: markdown", buffer: "*Help*" });
    // the name of a minor mode on its line
    const minor = lineOf("  t445mm "); // the line of the minor mode, under the title of the minor modes
    expect(await enterAt(minor, page[minor]!.indexOf("t445mm") + 1)).toEqual({ status: NOTHING, first: "Mode: markdown", buffer: "*Help*" });
  });

  /** A name made of the characters the tokenizer of T-Lisp gives a symbol: the same rule as the tokenizer (a
   *  letter or one of the characters of a symbol, then those or a digit). This oracle does not go through the code
   *  under test.
   *  (`nameColumn` has the same rule, written once more: each row of the page is checked against it.)
   *  The symbols in brackets of a line of a page, with the column of their first letter. */
  const SYMBOL = /^[a-zA-Z_+\-*/=<>!?&#:][a-zA-Z0-9_+\-*/=<>!?&#:]*$/;
  const symbolsInBrackets = (line: string): { name: string; column: number }[] =>
    [...line.matchAll(/\[([^\[\]]+)\]/g)].filter((m) => SYMBOL.test(m[1]!)).map((m) => ({ name: m[1]!, column: m.index! + 1 }));
  /** The references of the page shown, as the page stores them (what Tab and S-TAB walk): each (LINE NAME). */
  const storedReferences = (editor: Editor): { line: number; name: string }[] =>
    (ev(editor, `(${D}/help-references-list)`) as unknown[]).map((r) => { const [line, name] = r as [number, string]; return { line, name }; });
  /** The lines of the definition a page shows, found as the page composes them: its line of Source names the file
   *  and the first line of the definition there; the definition is read from that file (from its first line to the
   *  line that closes the form) and has as many lines on the page, after the line of Source and a blank. The
   *  lines on the page are compared with the lines of the file (the witness). A page without a line of Source
   *  shows no definition. */
  const definitionOnThePage = (lines: string[]): { first: number; last: number } | null => {
    const at = lines.findIndex((l) => l.startsWith("— Source —  "));
    if (at < 0) return null;
    const where = /^— Source —  (\S+):(\d+)$/.exec(lines[at]!)!;
    const file = readFileSync(join(import.meta.dir, "../../src/tlisp/core", where[1]!), "utf8").split("\n");
    const from = Number(where[2]) - 1;
    let depth = 0;
    let count = 0;
    for (let i = from; i < file.length && depth > 0 || i === from; i++) {
      count++;
      for (const ch of file[i]!.replace(/"[^"]*"/g, "")) { if (ch === "(") depth++; else if (ch === ")") depth--; }
      if (depth <= 0) break;
    }
    expect(count).toBeGreaterThan(0);
    expect({ blank: lines[at + 1], onThePage: lines.slice(at + 2, at + 2 + count) }).toEqual({ blank: "", onThePage: file.slice(from, from + count) }); // the witness: the definition is on the page as the file holds it
    return { first: at + 2, last: at + 2 + count - 1 };
  };
  /** The lines of a page outside the definition it shows (the definition names no reference). */
  const outsideDefinition = (lines: string[]): { line: number; text: string }[] => {
    const definition = definitionOnThePage(lines);
    return lines.map((text, line) => ({ line, text })).filter(({ line }) => !definition || line < definition.first || line > definition.last);
  };
  /** Every symbol in brackets of a page outside its definition, a line after the other, in the order of the text. */
  const everyReference = (lines: string[]): { line: number; name: string }[] =>
    outsideDefinition(lines).flatMap(({ line, text }) => symbolsInBrackets(text).map((m) => ({ line, name: m.name })));
  /** Where a walk of Tab from the top stops: the first name of each line outside a definition (Tab goes to the
   *  next reference by line: `help-find-next-ref`). */
  const firstOfEachLine = (lines: string[]): { line: number; column: number }[] =>
    outsideDefinition(lines).flatMap(({ line, text }) => { const first = symbolsInBrackets(text)[0]; return first ? [{ line, column: first.column }] : []; });
  /** Every position Tab stops at, from the top of the page, until the page says there is no next reference. */
  const tabWalk = async (editor: Editor): Promise<{ line: number; column: number }[]> => {
    const stops: { line: number; column: number }[] = [];
    executeTlisp(editor, "(cursor-move 0 0)");
    for (let n = 0; n < 800; n++) {
      executeTlisp(editor, '(editor-set-status "")');
      await editor.handleKey("Tab");
      if ((editor.getState().statusMessage ?? "").includes("No next reference")) break;
      const at = { line: Number(ev(editor, "(cursor-line)")), column: Number(ev(editor, "(cursor-column)")) };
      if (stops.some((seen) => seen.line === at.line && seen.column === at.column)) break; // a stop seen twice: the walk ends
      stops.push(at);
    }
    return stops;
  };
  for (const [key, NS] of [["b", "[t445/namespaced/t445-ns]"], ["p", "[t445-ok?]"]] as const) {
  test(`C6 the name in brackets on the row of the key ${key} (${NS}) is a link as the others: followed whole by Enter, with the colour of a link, reached by Tab, among the references; a bracket around words in a description is no link`, async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    executeTlisp(ed, `(${D}/describe-mode)`);
    const page = text(ed).split("\n");
    expect(page[0]).toBe("Mode: markdown");
    const NAME = NS.slice(1, -1);
    const line = page.findIndex((l) => l.startsWith(`  ${key} `) && l.includes(NS));
    expect({ line, row: line >= 0 ? page[line] : null }).toEqual({ line, row: expect.stringMatching(new RegExp(`^  ${key} +\\${NS[0]}${NAME.replace("?", "\\?")}\\${NS.at(-1)} {4}`)) }); // the witness: the row, with the whole name in brackets
    const NOTHING = "Nothing to open here: Enter follows a name in brackets";
    /** Enter with the cursor on LINE at COLUMN; a page that opens is left with l, and the page of the mode is back. */
    const enterAt = async (at: number, column: number): Promise<{ status: string; first: string }> => {
      executeTlisp(ed, `(cursor-move ${at} ${column})`);
      executeTlisp(ed, '(editor-set-status "")'); // the status is empty before the key: what it holds after was written by that press
      await ed.handleKey("Enter");
      const seen = { status: ed.getState().statusMessage ?? "", first: text(ed).split("\n")[0] ?? "" };
      for (let n = 0; n < 6 && String(ev(ed, "(buffer-current)")) === "*Help*" && text(ed).split("\n")[0] !== "Mode: markdown"; n++) await ed.handleKey("l");
      expect(text(ed)).toBe(page.join("\n")); // the page of the mode again, the same text
      return seen;
    };
    // the face of a link on the whole name, brackets included (as every name in brackets of every page), and
    // no other link on the line (the key of the row has its own face since RFC-054, #446)
    const spans = (ed.getState() as { faceSpans?: Record<number, { start: number; end: number; style: unknown; face?: string }[]> }).faceSpans ?? {};
    expect((spans[line] ?? []).filter((span) => span.face === "help-link")).toEqual([{ start: page[line]!.indexOf(NS), end: page[line]!.indexOf(NS) + NS.length, style: { fg: "#61afef" }, face: "help-link" }]);
    // Tab reaches it from the line above, and Enter follows the whole name (not its first part)
    executeTlisp(ed, `(cursor-move ${Math.max(line - 1, 0)} 0)`);
    await ed.handleKey("Tab");
    expect({ line: ev(ed, "(cursor-line)"), column: ev(ed, "(cursor-column)"), at: page[line]!.indexOf(NS) + 1 }).toEqual({ line, column: page[line]!.indexOf(NS) + 1, at: page[line]!.indexOf(NS) + 1 });
    const followed = await enterAt(line, page[line]!.indexOf(NS) + 1);
    expect(followed.first).toBe(`Function: ${NAME}`);
    // a command that exists opens its page with its docstring (the witness that a page was opened, not only named)
    if (key === "p") {
      executeTlisp(ed, `(cursor-move ${line} ${page[line]!.indexOf(NS) + 1})`);
      await ed.handleKey("Enter");
      // (the signature line is as the page of a function writes it: since SPEC-435 help-linkify brackets a name
      // whole, as here with a question mark; before it the line read `t445-ok? ()')
      expect(text(ed).split("\n").slice(0, 5)).toEqual(["Function: t445-ok?", "", "[t445-ok?] ()", "", "The question-mark command. A second sentence."]);
      for (let n = 0; n < 6 && text(ed).split("\n")[0] !== "Mode: markdown"; n++) await ed.handleKey("l"); // the page of the mode again
      expect(text(ed)).toBe(page.join("\n"));
    }
    expect((await enterAt(line, page[line]!.indexOf(NS) + NS.length - 1)).first).toBe(`Function: ${NAME}`); // on the closing bracket too
    // a bracket around words in a description is no name: not followed, not a reference
    const words = page.findIndex((l) => l.startsWith("  v ") && l.includes("Press [x y], [...], [1x] or [.hidden] to go."));
    expect(words >= 0).toBe(true); // the witness: the description with its brackets, on its row
    const bracket = page[words]!.indexOf("[x y]");
    for (const column of [bracket, bracket + 1, bracket + 3, bracket + 4]) expect(await enterAt(words, column)).toEqual({ status: NOTHING, first: "Mode: markdown" }); // its opening bracket, x, y, its closing bracket
    // the notation [...] of the same description is no name either; nor a token that begins with a digit or with a
    // point (the tokenizer does not begin a symbol with them), though the rest of it is made of its characters
    for (const token of ["[...]", "[1x]", "[.hidden]"]) {
      const from = page[words]!.indexOf(token);
      expect(from >= 0).toBe(true); // the witness: the token is on the row
      for (let column = from; column <= from + token.length; column++) expect(await enterAt(words, column)).toEqual({ status: NOTHING, first: "Mode: markdown" });
      expect(symbolsInBrackets(page[words]!).some((m) => m.column > from && m.column <= from + token.length)).toBe(false);
    }
    // the primitive help-scan-references (which the page reads no more) knows the slash too: its references
    // hold a name of several modules and not a name with a question mark (its alphabet, said in the spec)
    const primitive = (ev(ed, "(help-scan-references)") as unknown[]).map((r) => JSON.stringify(r));
    if (key === "b") expect(primitive).toContain(JSON.stringify([line, NAME]));
    else expect(primitive).not.toContain(JSON.stringify([line, NAME]));
    // the references of the page are exactly the symbols in brackets of its text: a walk of Tab from the top stops
    // at the first letter of each and nowhere else (so in no cell of "[x y]" or of "[...]")
    const expected = firstOfEachLine(page); // one stop a line, at its first name
    expect(expected.length).toBeGreaterThan(50); // the witness: the page has its rows
    expect(await tabWalk(ed)).toEqual(expected);
    // and the references as they are stored are every symbol in brackets of the page (outside a definition), in
    // its order: no more (no
    // reference in "[x y]" or in "[...]"), no fewer (a second name on a line is stored, though Tab passes it)
    const stored = storedReferences(ed);
    expect(stored).toEqual(everyReference(page));
    expect(stored.length).toBeGreaterThan(expected.length); // the witness: a line with two names is on the page
    expect(stored.filter((r) => ["x y", "...", "1x", ".hidden"].includes(r.name))).toEqual([]);
    expect(text(ed)).toBe(page.join("\n")); // the walk changed nothing
    expect((await enterAt(words, page[words]!.indexOf("[t445-bracket-words]") + 1)).first).toBe("Function: t445-bracket-words"); // the name of the command of that row is a link
    // the editor's own keymaps: SPC g runs a command of several modules
    const own = await open("fundamental");
    executeTlisp(own, `(${D}/describe-mode)`);
    const ownPage = text(own).split("\n");
    const REAL = "[stagehand/status/stagehand-status]";
    const ownLine = ownPage.findIndex((l) => l.includes(REAL));
    expect({ ownLine, row: ownLine >= 0 ? ownPage[ownLine] : null }).toEqual({ ownLine, row: expect.stringMatching(/^  SPC g +\[stagehand\/status\/stagehand-status\]/) }); // the witness: the row in the editor's own page
    executeTlisp(own, `(cursor-move ${ownLine} ${ownPage[ownLine]!.indexOf(REAL) + 1})`);
    await own.handleKey("Enter");
    // the page names the function (stagehand-status) and its module: the whole name was followed. Its parts
    // alone are names of no function (the witness: each says so)
    expect(text(own).split("\n").slice(0, 3)).toEqual(["Function: stagehand-status", "", "[stagehand-status] () — from module stagehand/status"]);
    expect(text(own)).not.toContain("is not defined");
    for (const part of ["stagehand", "stagehand/status"]) expect(String(ev(own, `(${D}/help-function-text "${part}")`))).toContain("is not defined.");
    // the references of the editor's own page too are the symbols in brackets of its text
    const ownExpected = firstOfEachLine(ownPage);
    executeTlisp(own, "(cursor-move 0 0)");
    for (let n = 0; n < 4 && String(ev(own, "(buffer-current)")) === "*Help*" && text(own).split("\n")[0] !== "Mode: fundamental"; n++) await own.handleKey("l");
    expect(text(own).split("\n")[0]).toBe("Mode: fundamental");
    expect(await tabWalk(own)).toEqual(ownExpected);
    expect(storedReferences(own)).toEqual(everyReference(ownPage));
    // a notation between brackets is no name: the example of browse-url says [...]; it has no face of a link there
    const example = await open("fundamental");
    executeTlisp(example, `(${D}/describe-function "browse-url")`);
    const examplePage = text(example).split("\n");
    const exampleLine = examplePage.findIndex((l) => l.includes("[...]"));
    expect(exampleLine >= 0).toBe(true); // the witness: the notation is on the page of the editor's own help
    const exampleSpans = ((example.getState() as { faceSpans?: Record<number, { start: number; end: number; face?: string }[]> }).faceSpans ?? {})[exampleLine] ?? [];
    const notationAt = examplePage[exampleLine]!.indexOf("[...]");
    expect(exampleSpans.filter((span) => span.face === "help-link" && span.start < notationAt + 5 && span.end > notationAt)).toEqual([]);
    expect((await tabWalk(example)).some((stop) => stop.line === exampleLine && stop.column > notationAt && stop.column <= notationAt + 5)).toBe(false);
    expect(storedReferences(example)).toEqual(everyReference(examplePage));
    expect(storedReferences(example).some((r) => r.line === exampleLine && r.name === "...")).toBe(false);
    expect(examplePage.some((l) => l.startsWith("— Source —"))).toBe(true); // the witness: this page shows a definition, whose lines are left out
    // a placeholder between brackets made of the characters of a symbol is a link (the spec says so): the page of
    // markdown-complete-link-text says [<name>]
    const placeholder = await open("markdown");
    executeTlisp(placeholder, `(${D}/describe-function "markdown-complete-link-text")`);
    const placeholderPage = text(placeholder).split("\n");
    const placeholderLine = placeholderPage.findIndex((l) => l.includes("[<name>]"));
    expect(placeholderLine >= 0).toBe(true); // the witness: the placeholder is on that page
    const at = placeholderPage[placeholderLine]!.indexOf("[<name>]");
    const placeholderSpans = ((placeholder.getState() as { faceSpans?: Record<number, { start: number; end: number; style?: unknown; face?: string }[]> }).faceSpans ?? {})[placeholderLine] ?? [];
    expect(placeholderSpans).toContainEqual({ start: at, end: at + "[<name>]".length, style: { fg: "#61afef" }, face: "help-link" });
    expect(storedReferences(placeholder)).toEqual(everyReference(placeholderPage));
    expect(storedReferences(placeholder)).toContainEqual({ line: placeholderLine, name: "<name>" });
    executeTlisp(placeholder, `(cursor-move ${placeholderLine} ${at + 1})`);
    executeTlisp(placeholder, '(editor-set-status "")');
    await placeholder.handleKey("Enter");
    expect(text(placeholder).split("\n").slice(0, 3)).toEqual(["Function: <name>", "", "<name> is not defined."]);
    // the lines of a definition name no reference, even when they say a name in brackets: the definition of
    // help-next-ref says "[name]" in its docstring (the witness), and its definition contributes no reference "name"
    const defined = await open("fundamental");
    executeTlisp(defined, `(${D}/describe-function "help-next-ref")`);
    const definedPage = text(defined).split("\n");
    const sourceAt = definedPage.findIndex((l) => l.startsWith("— Source —"));
    const nextTitle = definedPage.findIndex((l, i) => i > sourceAt && /^— .*—$/.test(l));
    const underTheTitle = definedPage.findIndex((l) => l.includes('the next [name] reference'));
    expect({ sourceAt: sourceAt > 0, nextTitle: nextTitle > sourceAt, underTheTitle: underTheTitle > 0 && underTheTitle < sourceAt }).toEqual({ sourceAt: true, nextTitle: true, underTheTitle: true });
    expect(definedPage.slice(sourceAt, nextTitle).filter((l) => l.includes("[name]")).length).toBeGreaterThan(0); // the witness: the definition says "[name]" in its docstring
    // the docstring under the title is outside the definition: its "[name]" is a reference (as a placeholder made of letters was on main); the definition's is none
    expect(storedReferences(defined).filter((r) => r.name === "name").map((r) => r.line)).toEqual([underTheTitle]);
    expect(storedReferences(defined)).toEqual(everyReference(definedPage));
    expect(await tabWalk(defined)).toEqual(firstOfEachLine(definedPage));
  });
  }

  test("C7 one sentence a row: the description is the first sentence of the documentation of the command, and no more", async () => {
    const ed = await open("help");
    const page = thePage(ed);
    const row = page.rows.find((r) => r.name === "[describe-mode]")!;
    const doc = documentation(ed, "describe-mode")!;
    expect(doc.includes(". ")).toBe(true);
    expect(row.description).toBe(firstSentence(doc));
    expect(row.description.length < doc.length).toBe(true);
    // every row with a named command that has a documentation
    const wrong: unknown[] = [];
    for (const r of page.rows) {
      const name = /^\[(.+)\]$/.exec(r.name)?.[1];
      if (!name) continue;
      const d = documentation(ed, name);
      if (d !== null && r.description !== firstSentence(d)) wrong.push({ key: r.key, name, description: r.description, expected: firstSentence(d) });
      if (d === null && r.description !== "-") wrong.push({ key: r.key, name, description: r.description, expected: "-" });
    }
    expect(wrong).toEqual([]);
  });
});

/** The cells of a row. */
type Cells = Pick<Row, "key" | "name" | "description">;
const pick = (row: Row): Cells => ({ key: row.key, name: row.name, description: row.description });
/** The order of a list of keys (RFC-054, 3.1): a key alone before a sequence; then the spelling. */
const byKey = (a: string, b: string): number => (a.split(" ").length - b.split(" ").length) || (a < b ? -1 : a > b ? 1 : 0);

describe("SPEC-445 M2, D3 and M7: the minor modes, the count, the length", () => {
  test("C8 each minor mode that is on has one line: its name and the first sentence of the docstring of its function", async () => {
    const ed = await open("markdown, a minor mode and a keymap of the buffer");
    const active = list(ed, "(minor-mode-list-active)");
    expect(active.includes("t445mm")).toBe(true);
    const expected = active.map((name): [string, string] => [name, firstSentence(documentation(ed, `${name}-mode`))]);
    // the witnesses of the two cuts: a minor mode whose docstring has two sentences, and one whose function has none
    expect(expected.find(([name]) => name === "t445mm")).toEqual(["t445mm", "The minor mode of the test."]);
    expect(expected.find(([name]) => name === "t445bare")).toEqual(["t445bare", "-"]);
    expect(expected.some(([, sentence]) => sentence !== "-")).toBe(true);
    expect(thePage(ed).minors).toEqual(expected);
    // with no minor mode on, the page has no section of the minor modes
    executeTlisp(ed, `(mapcar (lambda (name) (minor-mode-set name nil)) (minor-mode-list-active))`);
    expect(list(ed, "(minor-mode-list-active)")).toEqual([]);
    expect(String(ev(ed, `(${D}/help-mode-text)`)).includes(MINORS_TITLE)).toBe(false);
    expect(thePage(ed).minors).toEqual([]);
  });

  test("C8 the title names the major mode, with its docstring", async () => {
    const help = await open("help");
    expect(thePage(help).title).toBe("Mode: help");
    expect(thePage(help).doc).toBe(String(ev(help, '(major-mode-description "help")')));
    const md = await open("markdown");
    expect(thePage(md).title).toBe("Mode: markdown");
    expect(thePage(md).doc).toBe(String(ev(md, '(major-mode-description "markdown")')));
    const fund = await open("fundamental");
    expect(thePage(fund).title).toBe("Mode: fundamental");
  });

  test("C9 the line of the count gives the number of the rows of the other major modes, and v shows the list and hides it", async () => {
    const ed = await open("help");
    executeTlisp(ed, `(${D}/describe-mode)`);
    const others = ev(ed, '(key-table-other-modes "help")') as [string, string, string][];
    expect(others.length).toBeGreaterThan(20);
    expect(others.some(([, , mode]) => mode === "help")).toBe(false);
    expect(text(ed).split("\n").at(-1)).toBe(`Keys of other major modes: ${others.length}   (v shows them)`);
    // an empty line separates the keys that act from the line of the count: on the page shown, and on the
    // text a program reads (help-mode-text; the page shown is written from that text cut at its empty lines)
    expect(text(ed).split("\n").at(-2)).toBe("");
    /** The text a program reads: the line before its line of the count. */
    const beforeTheCount = (): string => { const forAProgram = String(ev(ed, `(${D}/help-mode-text)`)).split("\n"); return forAProgram[forAProgram.findIndex((line) => line.startsWith("Keys of other major modes")) - 1]!; };
    expect(beforeTheCount()).toBe("");
    const keyWidth = Math.max(...others.map(([key]) => key.length)) + 2;
    const rowOf = ([key, command, mode]: [string, string, string]): string => `  ${key.padEnd(keyWidth)}${/^\(([^\s()]+)\)$/.exec(command) ? `[${command.slice(1, -1)}]` : "Unnamed action"}    ${mode}`;
    // the line of the count: on the hidden page it is the last line; on the page shown, the rows of the list follow it
    // hidden: no row of the list is on the page
    const infoRow = others.find(([key, , mode]) => mode === "info" && key === "Enter")!;
    expect(text(ed).includes(rowOf(infoRow).trimEnd())).toBe(false);
    // v shows the list
    await ed.handleKey("v");
    const lines = text(ed).split("\n");
    expect(lines.filter((line) => others.some((other) => line === rowOf(other).trimEnd())).length).toBe(others.length);
    expect(lines[lines.length - others.length - 1]).toBe(`Keys of other major modes: ${others.length}   (v hides them)`);
    expect(lines[lines.length - others.length - 2]).toBe("");
    expect(beforeTheCount()).toBe("");
    // v hides it again: the page written again by v has the empty line before the line of the count too
    // (that page is composed from the entry of the history, not by help-mode-text)
    await ed.handleKey("v");
    expect(text(ed).split("\n").at(-1)).toBe(`Keys of other major modes: ${others.length}   (v shows them)`);
    expect(text(ed).split("\n").at(-2)).toBe("");
    expect(text(ed)).toBe(String(ev(ed, `(${D}/help-mode-text)`))); // the page shown is the text a program reads
    // the history keeps the state: l and r give the page as it was left
    await ed.handleKey("v");
    const shown = text(ed);
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    expect(text(ed).startsWith("Function: help-follow")).toBe(true);
    await ed.handleKey("l");
    expect(text(ed)).toBe(shown);
    await ed.handleKey("r");
    expect(text(ed).startsWith("Function: help-follow")).toBe(true);
    await ed.handleKey("l");
    expect(text(ed)).toBe(shown);
    // the page come back by l is still the page of the mode with its list shown: v hides it there too
    await ed.handleKey("v");
    expect(text(ed).split("\n").at(-1)).toBe(`Keys of other major modes: ${others.length}   (v shows them)`);
    expect(text(ed).split("\n").at(-2)).toBe("");
    expect(text(ed)).toBe(String(ev(ed, `(${D}/help-mode-text)`)));
  });

  test("C9 a page that is not the page of a mode keeps the answer of v to a page without a variable", async () => {
    const ed = await open("help");
    // a page of the mode with its list shown comes first: nothing of it may stay on the next page
    executeTlisp(ed, `(${D}/describe-mode)`);
    await ed.handleKey("v");
    expect(text(ed).includes("Keys of other major modes:")).toBe(true);
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    const before = text(ed);
    await ed.handleKey("v");
    expect({ text: text(ed), status: ed.getState().statusMessage }).toEqual({ text: before, status: "This page has no value of a variable: v puts it on one line, and back" });
    expect(before.includes("Keys of other major modes:")).toBe(false);
  });

  test("C10 one line a row: the page has as many lines as its rows, its headings and its fixed lines", async () => {
    for (const { name } of BUFFERS) {
      const ed = await open(name);
      const page = thePage(ed);
      const lines = String(ev(ed, `(${D}/help-mode-text)`)).split("\n");
      const headings = new Set(page.rows.map((row) => row.heading)).size;
      // the fixed lines: the title, an empty line, the docstring, an empty line; the title of the minor
      // modes and their lines; the title of the keys; an empty line after each list and one more after the
      // minor modes; the count
      const fixed = 4 + (page.minors.length > 0 ? 2 + page.minors.length : 0) + 1 + headings + 1;
      const known = new Set([page.title, page.doc, "", KEYS_TITLE, MINORS_TITLE, page.count, ...page.rows.map((row) => row.line), ...page.minors.map(([name]) => name)]);
      // the lines that are neither a row nor a fixed line: the headings of the lists and the lines of the minor modes
      const other = lines.filter((line) => !known.has(line));
      expect({ name, lines: lines.length, rows: page.rows.length, headings, other: other.slice(0, 12) }).toEqual({ name, lines: page.rows.length + headings + fixed, rows: page.rows.length, headings, other: other.slice(0, 12) });
    }
  });
});
/** The real path (RFC-054-ORDER, step c: "for a key (`v`, `/`, Escape, a change of width) a real client"):
 *  the terminal client in a pseudo-terminal, on a daemon of this process (`test/helpers/tui-client-pty.ts`).
 *  The terminal has 300 rows, more than the page of the mode has lines: the whole page is on the screen
 *  at once. Since RFC-054, 3.5 (#449) the page of the help wraps in its window: the terminal has 220
 *  columns, wider than nearly every row of the page, so that nearly every line of the page is one row of
 *  the screen, as it was at 100 columns without the wrap (a row that is longer than the 220 cells is on
 *  two rows of the screen; its first row is the one the expressions below read). (On the wire of a real
 *  client the rows below the first ones are blank once the window has scrolled, on any buffer: a limit
 *  of main, left to the user with piece 2 of #423. A proof that needs the end of a scrolled page cannot
 *  read it there.) */
describe("#445 — the real path: the terminal client in a pseudo-terminal of 220 by 300", () => {
  const COLS = 220;
  const ROWS = 300;
  /** The line of the count of the other modes, with its number and what v does. */
  const COUNT = /Keys of other major modes: (\d+)\s+\((v shows them|v hides them)\)/;
  /** A row of the list of the other modes: the key, the command in brackets (or `Unnamed action`), the name of its mode. */
  const ROW_OF_OTHER = /(?:\[[a-zA-Z0-9/-]+\]|Unnamed action) {4}[a-z]+(?:-[a-z]+)* *$/;
  /** A row of a list of the keys that act: the key, its name, four spaces and a description or a dash. */
  const ROW_OF_KEY = /^ {2}\S.*(?:\[[a-zA-Z0-9/-]+\]|Unnamed action|Prefix) {4}\S/;
  /** The lines of a screen without the gutter of the line numbers. */
  const lines = (frame: ScreenFrame): string[] => frame.text.split("\n").map((line) => line.replace(/^ *\d+ *│/, "").trimEnd());
  const rowsOfOthers = (frame: ScreenFrame): string[] => lines(frame).filter((line) => ROW_OF_OTHER.test(line));
  const rowsOfKeys = (frame: ScreenFrame): string[] => lines(frame).filter((line) => ROW_OF_KEY.test(line) && !ROW_OF_OTHER.test(line));
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i445-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("mode-page-445-real"), true);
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

  test("THE PROOF: SPC h m shows the page of the mode on the screen with its line of the count; v shows the keys of the other modes under it, and v hides them again", async () => {
    // a buffer of three lines is on the screen when the client starts (the witness key of takeKeys moves on its first line)
    executeTlisp((server as unknown as { editor: Editor }).editor, '(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 "one two\nthree\nfour\n") (cursor-move 0 0) nil)');
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys(); // no key of the test is written before the client takes one
    /** Press KEYS on the client and give the first screen they produce that PREDICATE accepts. */
    const press = async (keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
      const mark = client!.mark();
      client!.write(keys);
      return client!.waitForFrame(predicate, what, mark, 30_000);
    };
    const title = (f: ScreenFrame): boolean => lines(f).includes("Mode: fundamental");
    const page = await press(" hm", "the page of the mode on the screen, whole", (f) => title(f) && /v shows them/.test(f.text));
    const count = Number(COUNT.exec(page.text)![1]);
    const ownRows = rowsOfKeys(page);
    expect(count).toBeGreaterThan(20);
    expect(ownRows.length).toBeGreaterThan(100); // the whole list of the keys that act is on the screen
    expect(lines(page).includes("— Keys that act in this buffer —")).toBe(true);
    expect(lines(page).includes("— Minor modes —")).toBe(true);
    expect({ what: COUNT.exec(page.text)![2], rowsOfOthers: rowsOfOthers(page).length }).toEqual({ what: "v shows them", rowsOfOthers: 0 });
    // v shows the keys of the other modes: rows of that list are on the screen, under the line of the count
    const shown = await press("v", "the keys of the other modes on the screen", (f) => title(f) && /v hides them/.test(f.text));
    const shownRows = rowsOfOthers(shown);
    expect(COUNT.exec(shown.text)![1]).toBe(String(count));
    expect(shownRows.length).toBeGreaterThanOrEqual(10);
    expect(shownRows.length).toBeLessThan(count); // the list is longer than the rows the screen has left
    // the page above the line of the count is the same page
    const above = (f: ScreenFrame): string[] => { const all = lines(f); return all.slice(0, all.findIndex((line) => line.startsWith("Keys of other major modes"))); };
    expect(above(shown)).toEqual(above(page));
    expect(rowsOfKeys(shown)).toEqual(ownRows);
    // v hides them again: the screen is the screen of the page first shown
    const hidden = await press("v", "the keys of the other modes hidden again", (f) => title(f) && /v shows them/.test(f.text));
    expect({ what: COUNT.exec(hidden.text)![2], rowsOfOthers: rowsOfOthers(hidden).length, ownRows: rowsOfKeys(hidden).length })
      .toEqual({ what: "v shows them", rowsOfOthers: 0, ownRows: ownRows.length });
    expect(rowsOfKeys(hidden)).toEqual(ownRows);
    expect(lines(hidden).filter((line) => line.startsWith("Keys of other major modes"))).toEqual([`Keys of other major modes: ${count}   (v shows them)`]);
  }, 180_000);
});
