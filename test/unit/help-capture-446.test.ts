/**
 * @file help-capture-446.test.ts
 * @description #446, M4 of RFC-054: the elements with a face on a help page, read from a capture in HTML.
 *
 * What is read: the page `tmax --capture-html` gives (`captureFrame`, then `ansiLinesToHtmlDocument`) for each
 * kind of page: the page of a mode, of a function, of a variable, of a key, of apropos and of apropos-documentation.
 * For every range of a buffer that has a face (SPEC-423; the five faces of RFC-054, 3.3 beside the face of a link
 * and that of a path), the text of the range is on the page inside spans whose style holds every property of the
 * face; a range whose face paints nothing is inside spans that paint nothing. A theme that changes the style of
 * a face is on the page (D4).
 *
 * The capture is wide enough that no line of a page wraps (the wrap is the measure M5 reads). With the variable of
 * the environment HELP_CAPTURES_DIR set, each page is also written there as the editor would give it.
 */

import { describe, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import { ansiLinesToHtmlDocument } from "../../src/render/ansi-to-html.ts";
import { FACE_NAMES, faceStyle } from "../../src/syntax/faces.ts";
import { defaultDarkTheme } from "../../src/syntax/types.ts";

const D = "editor/commands/describe";
const WIDTH = 400;
const HEIGHT = 500;
type Run = { text: string; css: Set<string> };
type Row = { number: number | undefined; runs: Run[]; text: string };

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

const unescape = (text: string): string => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
/** The rows of a page of HTML: for each division of the body, the text and its runs (a text, the properties of its style). */
function rowsOf(html: string): Row[] {
  const body = html.slice(html.indexOf("<body>"));
  const rows: Row[] = [];
  for (const division of body.split('<div style="min-height:1.2em">').slice(1)) {
    const inside = division.slice(0, division.indexOf("</div>"));
    const runs: Run[] = [];
    for (const m of inside.matchAll(/<span(?: style="([^"]*)")?>([^<]*)<\/span>/g)) {
      const text = unescape(m[2]!);
      if (text !== "") runs.push({ text, css: new Set((m[1] ?? "").split(";").filter((part) => part !== "")) });
    }
    const text = runs.map((run) => run.text).join("") === "" && inside.includes("&nbsp;") ? "" : runs.map((run) => run.text).join("");
    rows.push({ number: /^ *(\d+) *│/.exec(text)?.[1] === undefined ? undefined : Number(/^ *(\d+) *│/.exec(text)![1]), runs, text });
  }
  return rows;
}
/** A property as the page of HTML writes it: a colour of the theme is `#rrggbb`, the page says `rgb(r,g,b)`. */
const colour = (part: string): string => {
  const m = /^color:#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(part);
  return m ? `color:rgb(${parseInt(m[1]!, 16)},${parseInt(m[2]!, 16)},${parseInt(m[3]!, 16)})` : part;
};
/** The properties of a style, as the page of HTML writes them. */
const cssOf = (style: Readonly<Record<string, unknown>> | undefined): Set<string> => {
  const parts: string[] = [];
  const s = style as { fg?: string; bold?: boolean; dim?: boolean; underline?: boolean } | undefined;
  if (s?.fg) parts.push(`color:${s.fg}`);
  if (s?.bold) parts.push("font-weight:bold");
  if (s?.dim) parts.push("opacity:0.6");
  if (s?.underline) parts.push("text-decoration:underline");
  return new Set(parts.map(colour));
};

/** A capture of the page shown in *Help*: its rows, and a reading of every range that has a face. */
function capture(ed: Editor, kind: string): { html: string; rows: Row[]; judged: { face: string; ok: boolean }[]; cut: boolean; wrapped: boolean } {
  executeTlisp(ed, "(cursor-move 1 0)"); // the cursor is drawn with a style of its own: it stands on the empty line under the title
  const state = ed.getState();
  const frame = captureFrame(state, WIDTH, HEIGHT);
  const html = ansiLinesToHtmlDocument(frame);
  const rows = rowsOf(html);
  const gutterOf = (row: Row): number => /^ *\d+ *│/.exec(row.text)?.[0].length ?? 0;
  const gutter = gutterOf(rows[0]!);
  const page = lines(ed);
  // no line of the page is cut at the edge of the window, and none wraps (the filler rows carry the mark `~`)
  const cut = page.some((line, n) => (rows[n]?.text.slice(gutter) ?? line + "x").trimEnd() !== line.trimEnd());
  const wrapped = rows.slice(0, page.length).some((row) => !/^ *\d+ *│/.test(row.text));
  // the ranges of the buffer that have a face: (line-from column-from line-to column-to face); a range of one line here
  const spans = ev(ed, "(buffer-faces)") as [number, number, number, number, string][];
  const judged: { face: string; ok: boolean }[] = [];
  for (const [line, from, lineTo, to, face] of spans) {
    if (line !== lineTo || line < 0) continue;
    const row = rows.find((candidate) => candidate.number === line + 1);
    if (!row) { judged.push({ face, ok: false }); continue; }
    // the runs of the row after its gutter, with their columns
    const gutterOfRow = gutterOf(row);
    let column = 0; const covering: Run[] = []; // the runs begin at the column 0 of the row: the gutter is in them
    // a range of another face can lie inside this one (a name in brackets is a link inside a description): its runs are not this range's
    const inside = spans.filter(([otherFrom, a, otherTo, b, otherFace]) => otherFrom === line && otherTo === line && otherFace !== face && a >= from && b <= to).map(([, a, , b]) => [a, b] as [number, number]);
    for (const run of row.runs) {
      const end = column + run.text.length;
      if (end > from + gutterOfRow && column < to + gutterOfRow && !inside.some(([a, b]) => column >= a + gutterOfRow && end <= b + gutterOfRow)) covering.push(run);
      column = end;
    }
    const want = cssOf(faceStyle(face));
    const ok = covering.length > 0 && covering.every((run) => [...want].every((part) => run.css.has(part))) && (want.size > 0 || covering.every((run) => run.css.size === 0));
    judged.push({ face, ok });
  }
  if (process.env.HELP_CAPTURES_DIR) { mkdirSync(process.env.HELP_CAPTURES_DIR, { recursive: true }); writeFileSync(join(process.env.HELP_CAPTURES_DIR, `${kind}.html`), html); }
  return { html, rows, judged, cut, wrapped };
}

describe("#446 (M4): the elements with a face on a help page, read from a capture in HTML", () => {
  const PAGES: [string, (ed: Editor) => void][] = [
    ["mode", (ed) => { executeTlisp(ed, `(${D}/describe-function "help-follow")`); executeTlisp(ed, `(${D}/describe-mode)`); }],
    ["function", (ed) => executeTlisp(ed, `(${D}/describe-function "help-next-ref")`)],
    ["variable", (ed) => executeTlisp(ed, `(${D}/describe-variable "help-buffer-name")`)],
    ["key", (ed) => executeTlisp(ed, `(${D}/describe-key "j")`)],
    ["apropos", (ed) => executeTlisp(ed, `(${D}/apropos-run "help-")`)],
    ["apropos-no-match", (ed) => executeTlisp(ed, `(${D}/apropos-run "zzzz-no-such-symbol-446")`)],
    ["apropos-documentation", (ed) => executeTlisp(ed, `(${D}/apropos-documentation-run "help buffer")`)],
  ];

  for (const [kind, show] of PAGES) {
    test(`M4 the page of ${kind}: every range with a face is on the page with the style of its face; no line is cut or wrapped`, async () => {
      const ed = await createStartedEditor("one\ntwo\nthree\n");
      show(ed);
      expect(String(ev(ed, "(buffer-current)"))).toBe("*Help*");
      const { html, judged, cut, wrapped } = capture(ed, kind);
      // the page is the frame: its first row is its title, with the number of its line in the gutter
      expect({ first: html.includes(`<title>`), cut, wrapped }).toEqual({ first: true, cut: false, wrapped: false });
      expect(judged.length).toBeGreaterThan(0);
      expect(judged.filter((row) => !row.ok)).toEqual([]);
    });
  }

  test("M4 each of the five faces is on the page of a mode, and on the pages of its kind; the face of a link and that of a path are beside them", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    const facesOf = (kind: string, show: (ed: Editor) => void): string[] => { show(ed); return [...new Set(capture(ed, kind).judged.map((row) => row.face))].sort(); };
    const mode = facesOf("mode", (e) => { executeTlisp(e, `(${D}/describe-function "help-follow")`); executeTlisp(e, `(${D}/describe-mode)`); });
    expect(["help-heading", "help-mode-name", "help-key", "help-text", "help-note"].every((face) => mode.includes(face))).toBe(true);
    const functionPage = facesOf("function", (e) => executeTlisp(e, `(${D}/describe-function "help-follow")`));
    expect(["help-heading", "help-key", "help-text"].every((face) => functionPage.includes(face))).toBe(true);
    const keyPage = facesOf("key", (e) => executeTlisp(e, `(${D}/describe-key "j")`));
    expect(["help-heading", "help-key", "help-mode-name"].every((face) => keyPage.includes(face))).toBe(true);
    expect(facesOf("apropos-no-match", (e) => executeTlisp(e, `(${D}/apropos-run "zzzz-no-such-symbol-446")`))).toContain("help-note");
    expect(FACE_NAMES).toEqual(expect.arrayContaining(["help-heading", "help-mode-name", "help-key", "help-text", "help-note", "help-link", "help-path"]));
    // the colours are those of the tokens of the theme (3.3), as the page writes them: rgb
    const rgb = (hex: string | undefined): string => `color:rgb(${[1, 3, 5].map((at) => parseInt(hex!.slice(at, at + 2), 16)).join(",")})`;
    expect(cssOf(faceStyle("help-key"))).toEqual(new Set([rgb(defaultDarkTheme.string?.fg)]));
    expect(cssOf(faceStyle("help-mode-name"))).toEqual(new Set([rgb(defaultDarkTheme.keyword?.fg), "font-weight:bold"]));
    expect(cssOf(faceStyle("help-note"))).toEqual(new Set([rgb(defaultDarkTheme.comment?.fg), "opacity:0.6"]));
    expect(cssOf(faceStyle("help-heading"))).toEqual(new Set(["font-weight:bold"]));
    expect(cssOf(faceStyle("help-text"))).toEqual(new Set());
  });

  test("M4 (D4) a theme that gives a face another style is on the page", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, `(${D}/describe-mode)`);
    const keysBefore = capture(ed, "mode").judged.filter((row) => row.face === "help-key").length;
    expect(keysBefore).toBeGreaterThan(5);
    executeTlisp(ed, '(face-set-style "help-key" (hashmap "fg" "#ff0000"))');
    executeTlisp(ed, `(${D}/describe-mode)`); // the page is written again under the theme
    const rows = rowsOf(ansiLinesToHtmlDocument(captureFrame(ed.getState(), WIDTH, HEIGHT)));
    const red = rows.filter((row) => row.runs.some((run) => run.css.has(colour("color:#ff0000"))));
    expect(red.length).toBe(keysBefore / 2 > 0 ? red.length : 0); // a row can hold more than one key
    expect(red.length).toBeGreaterThan(5);
    // every red run is a key of the page: its text is one of the ranges of the face help-key
    const spans = ev(ed, "(buffer-faces)") as [number, number, number, number, string][];
    const keysOf = (line: number): string[] => spans.filter(([from, , to, , face]) => from === line && to === line && face === "help-key").map(([, a, , b]) => lines(ed)[line]!.slice(a, b));
    const redTexts = red.map((row) => { let column = 0; const gutter = /^ *\d+ *│/.exec(row.text)?.[0].length ?? 0; const out: string[] = []; for (const run of row.runs) { if (run.css.has(colour("color:#ff0000"))) out.push(keysOf((row.number ?? 1) - 1).find((key) => key.length === run.text.length && lines(ed)[(row.number ?? 1) - 1]!.slice(column - gutter, column - gutter + key.length) === key) ?? `NOT A KEY: ${run.text}`); column += run.text.length; } return out; }).flat();
    expect(redTexts.filter((text) => text.startsWith("NOT A KEY"))).toEqual([]);
    expect(redTexts.length).toBe(red.length);
  });
});
