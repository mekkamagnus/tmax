/**
 * @file help-faces-446.test.ts
 * @description #446 (RFC-054, 3.3 and M4): five themeable faces on every help page. A key, the name of
 * a mode, a description, a note and a heading each have a face of their own, on each kind of page; the
 * face of a link is the one the pages had (SPEC-423). A theme changes the style of a face
 * (`face-set-style`, `face-style`); it adds no face.
 *
 * What each proof reads: the ranges with a face the page set on its buffer (`buffer-faces`), compared
 * cell for cell with a rule written in this file from the table of RFC-054, 3.3 — not read from the
 * code; and, for a theme, the spans a frame carries.
 */

import { describe, expect, test } from "bun:test";
import { Editor } from "../../src/editor/editor.ts";
import type { FaceSpans } from "../../src/core/contracts/editor.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { FACE_NAMES, FACE_STYLES, faceStyle } from "../../src/syntax/faces.ts";
import { defaultDarkTheme } from "../../src/syntax/types.ts";

const D = "editor/commands/describe";
const MINORS = "— Minor modes —";
const KEYS = "— Keys that act in this buffer —";
const KINDS = ["help-key", "help-mode-name", "help-text", "help-note"];
/** The five faces of RFC-054 (D4: five faces, themed); the face of a link is reused beside them. */
const FIVE = ["help-heading", "help-mode-name", "help-key", "help-text", "help-note"];
const HEADING = { bold: true };
const MODE_NAME = { fg: defaultDarkTheme.keyword?.fg, bold: true };
const KEY = { fg: defaultDarkTheme.string?.fg };
const NOTE = { fg: defaultDarkTheme.comment?.fg, dim: true };
const LINK = { fg: "#61afef" };

type Range = [number, number, number, number, string];
type Span = [number, number, string];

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
const lines = (ed: Editor): string[] => String(ev(ed, "(buffer-text)")).split("\n");
const ranges = (ed: Editor): Range[] => ev(ed, "(buffer-faces)") as Range[];
/** The ranges with one of the four faces of a kind that lie whole on the line N: (from, to, face). */
const kindsOn = (ed: Editor, n: number): Span[] =>
  ranges(ed).filter(([from, , to, , face]) => from === n && to === n && KINDS.includes(face)).map(([, sc, , ec, face]): Span => [sc, ec, face]).sort((a, b) => a[0] - b[0]);
const spansOf = (ed: Editor): FaceSpans => {
  const spans = (ed.getState() as { faceSpans?: FaceSpans }).faceSpans;
  if (!spans) throw new Error("the state of the editor has no faceSpans");
  return spans;
};

/** The rule of a line of the page of a mode, from the table of RFC-054, 3.3: the name of a minor mode and
 *  its sentence; a key and the description of a row; the name of a level on the heading of a list; the
 *  line of the count, a note. A title, the sentence under the title of the page and an empty line have none. */
function modeRule(line: string, section: "" | "minors" | "keys"): Span[] {
  const len = line.length;
  if (line.startsWith("Keys of other major modes: ")) return [[0, len, "help-note"]];
  if (line === MINORS || line === KEYS || !line.startsWith("  ")) return [];
  const pad = line.indexOf("  ", 3);
  if (section === "minors") {
    const name = /^\S+/.exec(line.slice(2))?.[0] ?? "";
    let start = pad;
    while (start < len && line[start] === " ") start++;
    return [[2, 2 + name.length, "help-mode-name"], ...(start < len ? [[start, len, "help-text"] as Span] : [])];
  }
  if (section !== "keys") return [];
  const row = /^ {2}.*? {2,}(\[[^\]]+\]|Prefix|Unnamed action) {4}/.exec(line);
  if (!row) {
    // a heading of a list: the name of the mode, of the keymap of the buffer or of the state of the editor
    const colon = line.indexOf(": ", 2);
    return [[colon < 0 ? 2 : colon + 2, len, "help-mode-name"]];
  }
  return [[2, pad, "help-key"], ...(row[0].length < len ? [[row[0].length, len, "help-text"] as Span] : [])];
}

/** The rule of a row of the page of apropos, `[NAME]  (KEY (MODE), …)`: each key, and the name of each mode. */
function aproposRule(line: string): Span[] {
  const row = /^\[([^\]]+)\]  \((.+)\)$/.exec(line);
  if (!row) return line.startsWith("  ") ? [[2, line.length, "help-text"]] : [];
  const out: Span[] = [];
  let at = row[1]!.length + 5;
  for (const pair of row[2]!.split(", ")) {
    const [key, mode] = /^(\S.*) \(([^)]+)\)$/.exec(pair)!.slice(1);
    out.push([at, at + key!.length, "help-key"], [at + key!.length + 2, at + key!.length + 2 + mode!.length, "help-mode-name"]);
    at += pair.length + 2;
  }
  return out;
}

describe("#446: the five faces and their defaults", () => {
  test("F1 the table holds the five faces of RFC-054 and the face of a link; each default is the one the RFC proposes", () => {
    expect(FIVE.every((face) => FACE_NAMES.includes(face))).toBe(true);
    expect(FACE_NAMES).toContain("help-link");
    expect(FACE_STYLES["help-heading"]).toEqual(HEADING);
    expect(FACE_STYLES["help-mode-name"]).toEqual(MODE_NAME);
    expect(FACE_STYLES["help-key"]).toEqual(KEY);
    expect(FACE_STYLES["help-text"]).toEqual({}); // the colour of the text of the editor
    expect(FACE_STYLES["help-note"]).toEqual(NOTE);
    expect(FACE_STYLES["help-link"]).toEqual(LINK);
    expect(faceStyle("not-a-face")).toBeUndefined();
  });
});

describe("#446 (D4): a theme changes the style of a face", () => {
  const open = async (): Promise<Editor> => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, `(${D}/describe-mode)`); // the page of the mode of a help buffer
    return ed;
  };
  /** Give a face the style of the table again: the table of the theme is one for the process. */
  const reset = (ed: Editor): void => { executeTlisp(ed, '(face-set-style "help-key" nil)'); executeTlisp(ed, '(face-set-style "help-text" nil)'); };

  test("F2 face-style answers the style in force; face-set-style gives a face the style of a theme, and nil the style of the table", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    try {
      expect(ev(ed, '(face-style "help-key")')).toEqual(KEY);
      expect(ev(ed, '(face-style "help-heading")')).toEqual(HEADING);
      expect(ev(ed, '(face-set-style "help-key" (hashmap "fg" "#ff0000" "bold" t))')).toBeNull();
      expect(ev(ed, '(face-style "help-key")')).toEqual({ fg: "#ff0000", bold: true });
      expect(faceStyle("help-key")).toEqual({ fg: "#ff0000", bold: true });
      expect(faceStyle("help-heading")).toEqual(HEADING); // another face is not touched
      expect(ev(ed, '(face-set-style "help-key" (hashmap "bold" nil))')).toBeNull();
      expect(ev(ed, '(face-style "help-key")')).toEqual({ bold: false });
      expect(ev(ed, '(face-set-style "help-key" nil)')).toBeNull();
      expect(ev(ed, '(face-style "help-key")')).toEqual(KEY);
    } finally { reset(ed); }
  });

  test("F2 a theme adds no face, and a style has the five fields of the table: anything else is refused and named", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    try {
      const refused = (form: string): string => String(ev(ed, form));
      // a word that is not a face
      expect(refused('(face-set-style "window" (hashmap "fg" "#ff0000"))')).toMatch(/^ERROR/);
      expect(refused('(face-style "window")')).toMatch(/^ERROR/);
      expect(refused('(face-set-style "window" (hashmap "fg" "#ff0000"))')).toContain("help-key");
      // a field that is not the field of a style, a colour that is not a string, a flag that is neither t nor nil, a style that is neither
      expect(refused('(face-set-style "help-key" (hashmap "italic" t))')).toMatch(/^ERROR/);
      expect(refused('(face-set-style "help-key" (hashmap "fg" 1))')).toMatch(/^ERROR/);
      expect(refused('(face-set-style "help-key" (hashmap "bold" "yes"))')).toMatch(/^ERROR/);
      expect(refused('(face-set-style "help-key" "bold")')).toMatch(/^ERROR/);
      expect(refused('(face-set-style "help-key")')).toMatch(/^ERROR/);
      expect(refused('(face-style "help-key" t)')).toMatch(/^ERROR/);
      expect(ev(ed, '(face-set-style "help-text" (hashmap "bg" "#000000" "underline" t "fg" "#ffffff" "dim" nil))')).toBeNull(); // the five fields: accepted (its answer is nil)
    } finally {
      reset(ed);
      executeTlisp(ed, '(face-set-style "help-text" nil)');
    }
  });

  test("F2 the style of a theme reaches the frame: the span of a key on the page carries it", async () => {
    const ed = await open();
    try {
      const row = lines(ed).findIndex((line) => /^  Enter {2,}\[help-follow\] {4}/.test(line));
      expect(row).toBeGreaterThan(0);
      const keyEnd = lines(ed)[row]!.indexOf("  ", 3);
      expect(spansOf(ed)[row]).toContainEqual({ start: 2, end: keyEnd, face: "help-key", style: KEY });
      executeTlisp(ed, '(face-set-style "help-key" (hashmap "fg" "#ff0000"))');
      executeTlisp(ed, `(${D}/describe-mode)`); // the page is written again under the theme
      expect(spansOf(ed)[row]).toContainEqual({ start: 2, end: keyEnd, face: "help-key", style: { fg: "#ff0000" } });
      // a description has no cell of its own until a theme gives the face one
      // the description begins after the name in brackets and the four spaces that follow it (the pad after the key may be longer than four)
      const description = /^.*?\] {4}/.exec(lines(ed)[row]!)![0].length;
      expect(spansOf(ed)[row]!.some((span) => span.face === "help-text")).toBe(false);
      executeTlisp(ed, '(face-set-style "help-text" (hashmap "fg" "#00ff00"))');
      executeTlisp(ed, `(${D}/describe-mode)`);
      expect(spansOf(ed)[row]).toContainEqual({ start: description, end: lines(ed)[row]!.length, face: "help-text", style: { fg: "#00ff00" } });
    } finally { reset(ed); }
  });
});

describe("#446 (M4): each element has its face on each kind of page", () => {
  test("F3 the page of a mode: a key, a description, the name of a mode (a minor mode, a heading of a list), a note, a heading", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, `(${D}/describe-mode)`);
    const all = lines(ed);
    const others = all.filter((line) => line.startsWith("Keys of other major modes: "));
    expect(others).toHaveLength(1); // the list of the other modes is hidden: the line of the count closes the page
    const wrong: string[] = [];
    let section: "" | "minors" | "keys" = "";
    const seen = new Set<string>();
    for (let n = 0; n < all.length; n++) {
      const line = all[n]!;
      if (line === MINORS) section = "minors";
      if (line === KEYS) section = "keys";
      const expected = n === 0 ? [] : modeRule(line, section);
      for (const [, , face] of expected) seen.add(face);
      if (JSON.stringify(kindsOn(ed, n)) !== JSON.stringify(expected)) wrong.push(`${n}: ${JSON.stringify(kindsOn(ed, n))} for ${JSON.stringify(line)} (expected ${JSON.stringify(expected)})`);
    }
    expect(wrong).toEqual([]);
    expect([...seen].sort()).toEqual([...KINDS].sort()); // the witness: the page has the four kinds, each in its place
    // the title and the titles of the sections have the face of a heading (the fifth), as every page has
    const heading = (n: number): boolean => ranges(ed).some(([from, sc, to, ec, face]) => from === n && to === n && sc === 0 && ec === all[n]!.length && face === "help-heading");
    expect([heading(0), heading(all.indexOf(MINORS)), heading(all.indexOf(KEYS))]).toEqual([true, true, true]);
    // the name of a command in brackets keeps the face of a link, the face the pages had
    const row = all.findIndex((line) => /^  Enter {2,}\[help-follow\] {4}/.test(line));
    expect(ranges(ed).filter(([from, , to, , face]) => (from === row || to === row) && face === "help-link").map(([, sc, , ec]) => all[row]!.slice(sc, ec))).toEqual(["[help-follow]"]);
  });

  test("F3 a plain buffer: the page of its mode has the faces of a key, a description, a mode and a note", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    executeTlisp(ed, `(${D}/describe-mode)`);
    const all = lines(ed);
    expect(all[0]).toBe("Mode: fundamental");
    const row = all.findIndex((line) => line.startsWith("  ") && /\[[^\]]+\] {4}\S/.test(line));
    expect(row).toBeGreaterThan(0);
    expect(kindsOn(ed, row)[0]).toEqual([2, all[row]!.indexOf("  ", 3), "help-key"]);
    expect(kindsOn(ed, row).at(-1)?.[2]).toBe("help-text");
    const heading = all.findIndex((line) => line.startsWith("  The state of the editor: "));
    expect(heading).toBeGreaterThan(0);
    expect(kindsOn(ed, heading)).toEqual([[2 + "The state of the editor: ".length, all[heading]!.length, "help-mode-name"]]);
    expect(kindsOn(ed, all.length - 1)).toEqual([[0, all.at(-1)!.length, "help-note"]]);
    expect(kindsOn(ed, 2)).toEqual([]); // the sentence under the title is no row
  });

  test("F3 the page of a function: its keys have the face of a key, its description that of a description; the definition it shows has none", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    const all = lines(ed);
    const keys = all.indexOf("— Key bindings —") + 1;
    expect(all[keys]).toBe("Enter");
    expect(kindsOn(ed, keys)).toEqual([[0, 5, "help-key"]]);
    // a line of the docstring (under the title and the signature) is a description
    expect(all[4]).toBe(all.find((line) => line.startsWith("Describe the symbol at point")));
    expect(kindsOn(ed, 4)).toEqual([[0, all[4]!.length, "help-text"]]);
    // the lines of the definition are code, as it was written: no face of a kind. The second begins with two
    // spaces, as a row of the page of a mode does, and holds a sentence: the witness that the definition is left alone
    const first = all.findIndex((line) => line === "(defun help-follow ()");
    expect(first).toBeGreaterThan(0);
    expect(all[first + 1]!.startsWith("  \"")).toBe(true);
    for (let n = first; n < first + 8; n++) expect({ n, kinds: kindsOn(ed, n) }).toEqual({ n, kinds: [] });
  });

  test("F3 the page of a key: the key, and the mode it is bound in", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    executeTlisp(ed, `(${D}/describe-key "j")`);
    const all = lines(ed);
    expect(all[0]).toBe("Key: j");
    expect(all[2]!.startsWith("j runs the command [")).toBe(true);
    expect(all[2]!.endsWith(" mode).")).toBe(true);
    const at = all[2]!.indexOf("(in ") + "(in ".length;
    expect(kindsOn(ed, 2)).toEqual([[0, 1, "help-key"], [at, all[2]!.length - " mode).".length, "help-mode-name"]]);
    expect(kindsOn(ed, 4)).toEqual([[0, all[4]!.length, "help-text"]]); // the first line of the docstring
  });

  // RFC-054 (O-12, built as its first option while the point is under Open): the page of a variable has the face
  // of a mode on the name of its variable, on the title and on the line of its value
  test("O-12 the page of a variable: the name of the variable has the face of a mode, on the title and on the line of its value", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    executeTlisp(ed, `(${D}/describe-variable "help-buffer-name")`);
    const all = lines(ed);
    expect(all[0]).toBe("Variable: help-buffer-name");
    expect(all[2]!.startsWith("help-buffer-name is ")).toBe(true);
    // measured (2026-12-14): on the line of the value, ` is ` and the value are a description
    expect(kindsOn(ed, 0)).toEqual([[10, all[0]!.length, "help-mode-name"]]);
    expect(kindsOn(ed, 2)).toEqual([[0, "help-buffer-name".length, "help-mode-name"], ["help-buffer-name".length, all[2]!.length, "help-text"]]);
  });

  test("F3 the page of apropos: each key of a row, the name of each mode, the description under a row; a note when nothing was found", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    // The row of a command bound under its bare name: the page of apropos gives the keys of such a binding only
    // (a command the table holds under `(name)' gets none, a limit of main that #448 records)
    executeTlisp(ed, '(defun help-t446-keys () "The row of a command with its keys." nil)');
    executeTlisp(ed, '(key-bind "Enter" "help-t446-keys" "normal")');
    executeTlisp(ed, `(${D}/apropos-run "help-")`);
    const all = lines(ed);
    expect(all[0]).toBe("Apropos: help-");
    const wrong: string[] = [];
    let rows = 0;
    for (let n = 1; n < all.length; n++) {
      const expected = aproposRule(all[n]!);
      if (all[n]!.startsWith("[")) rows++;
      if (JSON.stringify(kindsOn(ed, n)) !== JSON.stringify(expected)) wrong.push(`${n}: ${JSON.stringify(kindsOn(ed, n))} for ${JSON.stringify(all[n])}`);
    }
    expect(wrong).toEqual([]);
    expect(rows).toBeGreaterThan(0);
    const binding = all.findIndex((line) => /^\[[^\]]+\]  \(.+ \([^)]+\)/.test(line));
    expect(binding).toBeGreaterThan(0); // the witness: a row with a key and its mode
    executeTlisp(ed, `(${D}/apropos-run "zzzz-no-such-symbol-446")`);
    expect(lines(ed)[2]).toBe("No matches.");
    expect(kindsOn(ed, 2)).toEqual([[0, "No matches.".length, "help-note"]]);
  });
});
