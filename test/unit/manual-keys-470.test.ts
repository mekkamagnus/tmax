/**
 * @file manual-keys-470.test.ts
 * @description #470: the manual of the editor (`docs/tmax/tmax.texinfo`) names every key that is bound and every
 * mode that is registered, and cannot lose them quietly.
 *
 * The manual is read from its source (its `.info` is the build of it). The keys come from the code: every call
 * `(key-bind "KEY" "FORM" "STATE" "MAJOR-MODE")` in a file `*.tlisp` under `src/tlisp/core`, read on a line
 * that is not a comment. A key is counted once by its spelling, in each state. A key is GLOBAL in a state when
 * one of its bindings in that state names no major mode: it is bound in every buffer of that state. A key whose
 * bindings all name a major mode belongs to that mode: the piece that writes the sections of the modes takes it.
 *
 * A key is NAMED in a state when it is an item of a table of the SECTION OF THAT STATE of the chapter "Key
 * Bindings" (`@section Normal Mode Key Bindings`, … Insert …, … Visual …, … Command …): a line `@item KEY` or
 * `@itemx KEY`, the key alone on the line or followed by a space and its description. A key bound in two states
 * keeps an item in each: the item of one state does not name the key in the other. A key that holds a space
 * (`C-w +`, `C-h a`, `SPC ;`) is written with the whole key between braces, `@item @kbd{C-w +}` (a description
 * may follow the closing brace): there the key is what the braces hold, spaces included (without the braces, the
 * first word alone is the key: `@item C-w +` names `C-w`). A key named in prose, or in an item of another
 * chapter, is not named. The source spells three characters of a key as texinfo asks: `@@` is `@`, `@{` is `{`,
 * `@}` is `}` (they build to exactly those characters in the `.info`); the test reads them back, and an item
 * whose at sign spells no character (`@item @`, which the build warns of) names no key. Every other character of
 * a key (`"`, `'`, `` ` ``, `~`, …) is spelled as it is. A key that the code spells with a backslash (`"\""` is
 * the key `"`) is read as the key it names.
 *
 * Rows:
 * - Row 1: the search finds the bindings and the four sections (the row cannot pass on nothing).
 * - Row 2: every key bound in the normal, insert, visual and command states, in every buffer (global), is an
 *   item of the section of its state, save the keys of the pieces of the row that are not landed:
 *   `KEYS_NOT_LANDED` names them, they alone may miss an item, and each of them still misses one (a key of the
 *   list that gains its item is seen: the list is to be emptied, piece by piece).
 * - Row 3: every major mode registered (`(major-mode-register "NAME"`) is named in the manual, save those of
 *   `MODES_NOT_LANDED`.
 * - Row 4: every minor mode defined (`define-minor-mode "NAME"`) is named in the manual, save those of
 *   `MINOR_MODES_NOT_LANDED`.
 * - Row 5: no item of a section of the four states names a word that is no key bound in that state, save the items of the
 *   manual of `main` that stand for keys run by the handlers of TypeScript, for examples of a count, or for `SPC ;`
 *   (`ITEMS_OF_MAIN_WITHOUT_A_BINDING_OF_THE_CORE`): so a table that is not a table of keys cannot name a key of the
 *   piece.
 * - Row 6: a key of the four states bound in every buffer that is not of `KEYS_NOT_LANDED` has ONE item in the section of
 *   its state, and the item names, in `@code{…}`, a function that a form bound to that key in that state calls: an item
 *   that stands twice, or that names another command, is seen. What the item SAYS of the command (its effect, a count) is
 *   read by a reader, not by this test.
 */

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const REPO = join(import.meta.dir, "../..");
const MANUAL_LINES = readFileSync(join(REPO, "docs/tmax/tmax.texinfo"), "utf8").split("\n");

/** The states the issue names ("every key bound in the normal, insert, visual and command states"). */
const STATES = ["normal", "insert", "visual", "command"] as const;

/** The keys of the pieces of the row that are not landed (spelled as the code spells them): they alone may miss an item. */
const KEYS_NOT_LANDED: string[] = [
  " ",
  "< <",
  "> >",
  "SPC !",
  "SPC ;",
  "SPC a C-r",
  "SPC a R",
  "SPC a T",
  "SPC a a",
  "SPC a b",
  "SPC a d",
  "SPC a e",
  "SPC a f",
  "SPC a g",
  "SPC a i",
  "SPC a k",
  "SPC a m",
  "SPC a n",
  "SPC a o",
  "SPC a p",
  "SPC a q",
  "SPC a r",
  "SPC a s",
  "SPC a t",
  "SPC a w",
  "SPC d d",
  "SPC e",
  "SPC e b",
  "SPC e e",
  "SPC g",
  "SPC h A",
  "SPC h a",
  "SPC h c",
  "SPC h f",
  "SPC h k",
  "SPC h m",
  "SPC h v",
  "SPC l l",
  "SPC l r",
  "SPC p d",
  "SPC p f",
  "SPC p r",
  "SPC p s",
  "SPC r d",
  "SPC r t",
  "SPC s o",
  "SPC v",
  "SPC x C-c",
  "SPC x b",
  "SPC x f",
  "SPC x n",
  "SPC x p",
  "SPC x r",
  "SPC x s",
  "SPC x u",
  "SPC x z",
  "[ [",
  "[ ]",
  "] [",
  "] ]",
  "g $",
  "g 0",
  "g E",
  "g M",
  "g O",
  "g T",
  "g U U",
  "g X",
  "g ^",
  "g _",
  "g b",
  "g e",
  "g g",
  "g h",
  "g i",
  "g m",
  "g t",
  "g u u",
  "g x",
  "g ~ ~",
  "z H",
  "z L",
  "z Left",
  "z Right",
  "z b",
  "z e",
  "z h",
  "z l",
  "z s",
  "z t",
  "z z",
];
/** The major modes of the piece of the row that is not landed: they alone may miss a name. */
const MODES_NOT_LANDED: string[] = [
  "backtrace",
  "grep",
  "stagehand-commit",
  "stagehand-diff",
  "stagehand-log",
  "stagehand-show",
  "stagehand-stash",
  "stagehand-status",
];
/** The minor modes of the piece of the row that is not landed: they alone may miss a name. */
const MINOR_MODES_NOT_LANDED: string[] = [
  "abbrev",
  "auto-fill",
  "edge-marks",
  "electric-indent",
  "electric-pair",
  "fikra",
  "flymake",
  "font-lock",
  "highlight-changes",
  "indent-tabs",
  "line-numbers",
  "overwrite",
  "relative-line-numbers",
  "show-paren",
  "snippet",
  "subword",
  "truncate-lines",
  "visual-line",
  "wiki-link-complete",
  "wiki-link-display",
];

type Binding = { key: string; form: string; state: string; majorMode: string };

/** Every file under a folder of the repository, by a walk. */
function walk(rel: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(REPO, rel))) {
    const p = `${rel}/${name}`;
    if (statSync(join(REPO, p)).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** The text of a file of the repository with its lines of comment removed (a line whose first character is `;`). */
const withoutComments = (rel: string): string => readFileSync(join(REPO, rel), "utf8").split("\n").filter((l) => !/^\s*;/.test(l)).join("\n");

/** Every call of `key-bind` in the files `*.tlisp` under `src/tlisp/core`: the key, the form it runs, its state, its major mode ("" when none is named). */
function bindings(): Binding[] {
  const out: Binding[] = [];
  for (const file of walk("src/tlisp/core").filter((f) => f.endsWith(".tlisp"))) {
    for (const m of withoutComments(file).matchAll(/\(key-bind "((?:[^"\\]|\\.)*)"\s+"((?:[^"\\]|\\.)*)"(?:\s+"([^"]*)")?(?:\s+"([^"]*)")?/g)) {
      out.push({ key: fromSource(m[1] ?? ""), form: m[2] ?? "", state: m[2] === undefined ? "" : (m[3] ?? ""), majorMode: m[4] ?? "" });
    }
  }
  return out;
}

/** The spelling of texinfo read back: `@@` is `@`, `@{` is `{`, `@}` is `}`. */
const fromTexinfo = (s: string): string => s.replace(/@([@{}])/g, "$1");

/** The spelling of the source read back: a backslash-escaped character in the string of a binding is that character. */
const fromSource = (s: string): string => s.replace(/\\(.)/g, "$1");

/**
 * The items of the tables of the manual, each with the STATE whose section of the chapter "Key Bindings" holds it ("" for an
 * item that stands anywhere else): what stands after `@item` or `@itemx` on a line. The whole item between `@kbd{…}` is the
 * key, spaces included (a description may follow the closing brace); otherwise the key is the first word (a description may
 * follow it). An item with an at sign that spells no character of texinfo (`@item @`, which the build warns of) names no key.
 * `body` is the description of the item: the lines after it, up to the next item or the end of the table.
 */
const ITEMS: { state: string; key: string; body: string }[] = (() => {
  const out: { state: string; key: string; body: string }[] = [];
  let state = "";
  for (let n = 0; n < MANUAL_LINES.length; n++) {
    const l = MANUAL_LINES[n]!;
    if (/^@(chapter|section) /.test(l)) {
      const m = l.match(/^@section (Normal|Insert|Visual|Command) Mode Key Bindings$/);
      state = m ? (m[1] ?? "").toLowerCase() : "";
    }
    const m = l.match(/^@itemx?\s+(.*)$/);
    if (!m) continue;
    const rest = (m[1] ?? "").trim();
    const braced = rest.match(/^@kbd\{((?:@.|[^}])*)\}(\s.*)?$/);
    const spelled = braced ? (braced[1] ?? "") : rest.includes(" ") ? rest.slice(0, rest.indexOf(" ")) : rest;
    // an at sign that spells no character is one left after the three spellings are read
    if (spelled === "" || spelled.replace(/@[@{}]/g, "").includes("@")) continue;
    let end = n + 1;
    while (end < MANUAL_LINES.length && !/^@item|^@end table|^@(sub)?section|^@chapter/.test(MANUAL_LINES[end]!)) end++;
    out.push({ state, key: fromTexinfo(spelled), body: MANUAL_LINES.slice(n + 1, end).join("\n") });
  }
  return out;
})();

/** The words that begin a form of T-Lisp and are no function called (the heads of row 6 leave them out). */
const NOT_A_FUNCTION_CALLED: ReadonlySet<string> = new Set([
  "progn", "if", "let", "let*", "cond", "when", "unless", "while", "set!", "setq", "condition-case", "unwind-protect",
  "and", "or", "quote", "lambda", "function", "dolist", "async-let", "assert-type", "return-from", "else",
]);

/** Every function a form calls: the head of each list in it, its strings of characters left out. */
const functionsCalledIn = (form: string): string[] =>
  [...form.replace(/"(?:[^"\\]|\\.)*"/g, '""').matchAll(/\(([a-zA-Z0-9_?<>=*+/.!-]+)/g)]
    .map((m) => m[1] ?? "")
    .filter((head) => head !== "" && !NOT_A_FUNCTION_CALLED.has(head));

/** The names an item gives between the braces of `@code`. */
const codeNamesOf = (body: string): string[] => [...body.matchAll(/@code\{([^}]+)\}/g)].map((m) => fromTexinfo(m[1] ?? ""));

/** A key is named in a state when it is an item of a table of the section of that state. */
const keyNamed = (state: string, key: string): boolean => ITEMS.some((i) => i.state === state && i.key === key);

/**
 * The items of the four sections, in the manual of `main`, that name no key bound by a `key-bind` of the core in their
 * state: the keys the handlers of TypeScript run themselves (`dd`, `yy`, `dw`, `cw`, `gg` in the normal state, where the
 * operator and its motion are read; `Backspace` in the insert and command states), the examples of a count in the table
 * "Count Prefix" (`3j`, `10G`, `2yy`, `5dd`), and the item `@item SPC ;` of `main`, read as `SPC` alone (Q-7 of the spec: the
 * piece of the keys that follow a leader writes it between braces, and `SPC` leaves this list). Any other such item would
 * name a key of the piece without being one: row 5 refuses it.
 */
const ITEMS_OF_MAIN_WITHOUT_A_BINDING_OF_THE_CORE: string[] = [
  "command Backspace",
  "insert Backspace",
  "normal 10G",
  "normal 2yy",
  "normal 3j",
  "normal 5dd",
  "normal SPC",
  "normal cw",
  "normal dd",
  "normal dw",
  "normal gg",
  "normal yy",
];
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A name is named when the manual holds it as a word (between marks that are not characters of a name). */
const wordIn = (name: string): boolean => new RegExp(`(^|[^a-zA-Z0-9_!?*<>=+/-])${escapeRe(name)}([^a-zA-Z0-9_!?*<>=+/-]|$)`).test(MANUAL_LINES.join("\n"));

describe("#470 — the manual of the editor names every key that is bound and every mode that is registered", () => {
  test("row 1: the search finds the bindings of the core", () => {
    const all = bindings();
    expect(all.length).toBeGreaterThan(300);
    for (const state of STATES) expect(all.filter((b) => b.state === state).length, state).toBeGreaterThan(0);
    expect(all.some((b) => b.majorMode !== ""), "a binding that names a major mode").toBe(true);
    expect(ITEMS.length).toBeGreaterThan(80);
    for (const state of STATES) expect(ITEMS.filter((i) => i.state === state).length, `items in the section of the ${state} state`).toBeGreaterThan(0);
  });

  test("row 2: every key bound in every buffer of the four states is an item of a table of the section of its state, save the keys of the pieces not landed", () => {
    const all = bindings();
    const global = [...new Set(all.filter((b) => (STATES as readonly string[]).includes(b.state) && b.majorMode === "").map((b) => `${b.state}\u0000${b.key}`))]
      .map((id) => ({ state: id.slice(0, id.indexOf("\u0000")), key: id.slice(id.indexOf("\u0000") + 1) }));
    const missing = global.filter((k) => !keyNamed(k.state, k.key)).map((k) => `${k.state} ${k.key}`).sort();
    expect(missing, "keys bound in every buffer that are not an item of the section of their state").toEqual(
      [...new Set(KEYS_NOT_LANDED)].flatMap((key) => global.filter((k) => k.key === key).map((k) => `${k.state} ${key}`)).sort(),
    );
    expect(KEYS_NOT_LANDED.filter((key) => ITEMS.some((i) => i.key === key)), "keys of KEYS_NOT_LANDED that have an item: the list is to be emptied").toEqual([]);
  });

  test("row 3: every major mode registered is named in the manual, save the modes of the piece not landed", () => {
    const sources = ["src"].flatMap((rel) => walk(rel)).filter((f) => f.endsWith(".tlisp") || f.endsWith(".ts"));
    const modes = [...new Set(sources.flatMap((f) => [...withoutComments(f).matchAll(/\(major-mode-register "([a-z0-9-]+)"/g)].map((m) => m[1] ?? "")))].sort();
    expect(modes.length).toBeGreaterThan(20);
    expect(modes.filter((m) => !wordIn(m)), "major modes not named in the manual").toEqual(MODES_NOT_LANDED);
    expect(MODES_NOT_LANDED.filter(wordIn), "modes of MODES_NOT_LANDED that are named: the list is to be emptied").toEqual([]);
  });

  test("row 4: every minor mode defined is named in the manual, save the modes of the piece not landed", () => {
    const sources = walk("src").filter((f) => f.endsWith(".tlisp") || f.endsWith(".ts"));
    const modes = [...new Set(sources.flatMap((f) => [...withoutComments(f).matchAll(/define-minor-mode "([a-z0-9-]+)"/g)].map((m) => m[1] ?? "")))].sort();
    expect(modes.length).toBeGreaterThan(10);
    expect(modes.filter((m) => !wordIn(m)), "minor modes not named in the manual").toEqual(MINOR_MODES_NOT_LANDED);
    expect(MINOR_MODES_NOT_LANDED.filter(wordIn), "modes of MINOR_MODES_NOT_LANDED that are named: the list is to be emptied").toEqual([]);
  });

  test("row 5: no item of a section of the four states names a word that is no key bound in that state, save the tables of main", () => {
    const all = bindings();
    const notAKey = ITEMS.filter((i) => (STATES as readonly string[]).includes(i.state) && !all.some((b) => b.state === i.state && b.key === i.key))
      .map((i) => `${i.state} ${i.key}`).sort();
    expect(notAKey, "items of the four sections that name no key bound in their state").toEqual(ITEMS_OF_MAIN_WITHOUT_A_BINDING_OF_THE_CORE);
  });

  test("row 6: a key of the four states bound in every buffer, not of KEYS_NOT_LANDED, has one item in the section of its state, and the item names a function that a form bound to the key in that state calls", () => {
    const all = bindings();
    const ofThePiece = [...new Set(all.filter((b) => (STATES as readonly string[]).includes(b.state) && b.majorMode === "" && !KEYS_NOT_LANDED.includes(b.key)).map((b) => `${b.state}\u0000${b.key}`))]
      .map((id) => ({ state: id.slice(0, id.indexOf("\u0000")), key: id.slice(id.indexOf("\u0000") + 1) }));
    const wrong: string[] = [];
    for (const k of ofThePiece) {
      const items = ITEMS.filter((i) => i.state === k.state && i.key === k.key);
      const called = new Set(all.filter((b) => b.state === k.state && b.key === k.key && b.majorMode === "").flatMap((b) => functionsCalledIn(b.form)));
      if (items.length !== 1) wrong.push(`${k.state} ${k.key}: ${items.length} items`);
      else if (!codeNamesOf(items[0]!.body).some((name) => called.has(name))) wrong.push(`${k.state} ${k.key}: names none of ${[...called].join(", ")}`);
    }
    expect(ofThePiece.length, "keys bound in every buffer, by state, that are not of KEYS_NOT_LANDED").toBeGreaterThan(100);
    expect(wrong, "keys of the piece: an item that does not stand once, or that names no function of its binding").toEqual([]);
  });
});
