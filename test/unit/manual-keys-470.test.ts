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
 * A key is NAMED when it is an item of a table of the manual: a line `@item KEY` or `@itemx KEY`, the key alone
 * on the line or followed by a space and its description. A key that holds a space (`C-w +`, `C-h a`, `SPC ;`)
 * is written with the whole item between braces, `@item @kbd{C-w +}`: there the key is what the braces hold,
 * spaces included (without the braces, the first word alone is the key: `@item C-w +` names `C-w`). A key named
 * in prose only is not named. The source spells three characters of a key as texinfo asks: `@@` is `@`, `@{` is
 * `{`, `@}` is `}` (they build to exactly those characters in the `.info`); the test reads them back. Every other
 * character of a key (`"`, `'`, `` ` ``, `~`, …) is spelled as it is. A key that the code spells with a backslash
 * (`"\""` is the key `"`) is read as the key it names.
 *
 * Rows:
 * - Row 1: the search finds the bindings (the row cannot pass on nothing).
 * - Row 2: every key bound in the normal, insert, visual and command states, in every buffer (global), is an
 *   item of the manual, save the keys of the pieces of the row that are not landed: `KEYS_NOT_LANDED` names
 *   them, they alone may miss an item, and each of them still misses one (a key of the list that gains its
 *   item is seen: the list is to be emptied, piece by piece).
 * - Row 3: every major mode registered (`(major-mode-register "NAME"`) is named in the manual, save those of
 *   `MODES_NOT_LANDED`.
 * - Row 4: every minor mode defined (`define-minor-mode "NAME"`) is named in the manual, save those of
 *   `MINOR_MODES_NOT_LANDED`.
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
  "help-source",
  "helpgrep",
  "man",
  "stagehand-commit",
  "stagehand-diff",
  "stagehand-log",
  "stagehand-show",
  "stagehand-stash",
  "stagehand-status",
  "tlisp-repl-mode",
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
 * The keys of a table of the manual: what stands after `@item` or `@itemx` on a line. The whole item between
 * `@kbd{…}` is the key, spaces included; otherwise the key is the first word (a description may follow it).
 */
const ITEMS = MANUAL_LINES.flatMap((l) => {
  const m = l.match(/^@itemx?\s+(.*)$/);
  if (!m) return [];
  const rest = (m[1] ?? "").trim();
  const braced = rest.match(/^@kbd\{([^}]*)\}$/);
  const spelled = braced ? (braced[1] ?? "") : rest.includes(" ") ? rest.slice(0, rest.indexOf(" ")) : rest;
  const key = fromTexinfo(spelled);
  return key === "" ? [] : [key];
});

/** A key is named when it is an item of a table. */
const keyNamed = (key: string): boolean => ITEMS.includes(key);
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
  });

  test("row 2: every key bound in every buffer of the four states is an item of the manual, save the keys of the pieces not landed", () => {
    const all = bindings();
    const globalKeys = [...new Set(all.filter((b) => (STATES as readonly string[]).includes(b.state)).map((b) => `${b.state}\u0000${b.key}`))]
      .filter((id) => all.some((b) => `${b.state}\u0000${b.key}` === id && b.majorMode === ""))
      .map((id) => id.slice(id.indexOf("\u0000") + 1));
    const missing = [...new Set(globalKeys)].filter((key) => !keyNamed(key)).sort();
    expect(missing, "keys bound in every buffer that are not an item of the manual").toEqual(KEYS_NOT_LANDED);
    expect(KEYS_NOT_LANDED.filter(keyNamed), "keys of KEYS_NOT_LANDED that have an item: the list is to be emptied").toEqual([]);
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
});
