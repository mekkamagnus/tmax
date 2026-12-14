/**
 * @file help-search-451.test.ts
 * @description #451 (RFC-054, 3.7 and M8): a search in a page of the help. In a help buffer, `/` asks
 * for a word and keeps the rows of the page that hold it; `/` again with no word shows every row
 * again; Escape at the prompt leaves the search and shows every row; the titles stay on the page.
 *
 * Two oracles are written in this file, from the design and not from the code: one for the page of a
 * mode (its rows are lines that begin with two spaces, in the section of the minor modes and in that
 * of the keys), one for a page that lists names (a row is a line and the lines under it that begin
 * with two spaces). The page shown is compared with what the oracle keeps of the page before.
 *
 * THE REAL PATH (M8): the terminal client in a pseudo-terminal, on a daemon of this process.
 */

import { afterEach, beforeEach, describe, test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;

const K = "editor/keymaps";
const D = "editor/commands/describe";
const MINORS = "— Minor modes —";
const KEYS = "— Keys that act in this buffer —";
const COUNT = /^Keys of other major modes: (\d+)\s+\((v shows them|v hides them)\)$/;
const MESSAGE = "This page has no list of keys or names: / searches the page of a mode, apropos and apropos-documentation";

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
const text = (ed: Editor): string => String(ev(ed, "(buffer-text)"));
const lines = (ed: Editor): string[] => text(ed).split("\n");
const status = (ed: Editor): string => String(ed.getState().statusMessage ?? "");
const mode = (ed: Editor): unknown => ev(ed, "(editor-mode)");

/** Press KEYS through the handler, one after the other. */
const press = async (ed: Editor, ...keys: string[]): Promise<void> => { for (const key of keys) await ed.handleKey(key); };
/** `/`, then WORD, then Enter. */
const search = async (ed: Editor, word: string): Promise<void> => { await press(ed, "/", ...word, "\r"); };

const holds = (line: string, word: string): boolean => line.toLowerCase().includes(word.toLowerCase());
const note = (word: string, kept: number, rows: number): string => `Rows that hold: ${word}   (${kept} of ${rows} rows; / with no word shows every row)`;

/** The oracle of the page of a mode: its rows are the lines of the section of the minor modes and, in
 *  the section of the keys, the lines that have four spaces before their description. The titles, the
 *  headings of the lists, the sentence under the title and the line of the count are on every page. */
function modePageKept(page: string, word: string): { text: string; kept: number; rows: number } {
  const all = page.split("\n");
  const out: string[] = [];
  let kept = 0;
  let rows = 0;
  let section = "";
  let previous = -2;
  let first = true;
  for (let i = 1; i < all.length; i++) {
    const line = all[i]!;
    if (line === "") continue;
    let row: boolean;
    if (line === MINORS || line === KEYS) { section = line === MINORS ? "minors" : "keys"; row = false; }
    else if (section === "minors") row = true;
    else if (section === "keys") row = line.includes("    ");
    else row = false;
    if (row) { rows++; if (!holds(line, word)) continue; kept++; }
    // an empty line before each line kept, unless it followed the one kept before it on the page
    if (first || i !== previous + 1) out.push("");
    out.push(line);
    previous = i;
    first = false;
  }
  return { text: [all[0]!, "", note(word, kept, rows), ...out].join("\n"), kept, rows };
}

/** The oracle of a page that lists names (apropos): a row is every line between two empty ones — the
 *  line of a name and the lines of its description under it, a description of several lines among them. */
function listPageKept(page: string, word: string): { text: string; kept: number; rows: number; names: string[] } {
  const all = page.split("\n");
  const blocks: string[][] = [];
  for (let i = 1; i < all.length; i++) {
    const line = all[i]!;
    if (line === "") continue;
    // a row begins after an empty line (the empty line under the title for the first one)
    if (all[i - 1] === "" || blocks.length === 0) blocks.push([line]);
    else blocks[blocks.length - 1]!.push(line);
  }
  const held = blocks.filter((block) => block.some((line) => holds(line, word)));
  const names = blocks.map((block) => /^\[([^\]]+)\]/.exec(block[0]!)?.[1] ?? "");
  return { text: [all[0]!, "", note(word, held.length, blocks.length), ...held.flatMap((block) => ["", ...block])].join("\n"), kept: held.length, rows: blocks.length, names };
}

describe("#451: `/` is a key of the help buffer", () => {
  test("S1 the page of the mode lists `/` with help-filter in the list of the help mode, and the press opens the prompt", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    execute(ed, `(${D}/describe-mode)`);
    expect(ev(ed, "(buffer-current)")).toBe("*Help*");
    // in a help buffer the major mode answers `/`: the search of the page, not the search of the buffer
    expect(ev(ed, `(${K}/key-binding-resolve "/")`)).toEqual(["major", "help", "command", "(help-filter)"]);
    await press(ed, "/");
    expect([mode(ed), ev(ed, "(minibuffer-active)")]).toEqual(["mx", true]);
    expect(ed.getState().minibufferView?.prompt).toBe("Keep the rows that hold: ");
    await press(ed, "\x1b");
    expect(mode(ed)).toBe("normal");
  });

  test("S1 a plain buffer keeps its `/`: the search of the buffer", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    const answer = ev(ed, `(${K}/key-binding-resolve "/")`) as [string, string, string, string] | null;
    expect(answer?.[3]).not.toBe("(help-filter)");
  });
});

/** The editor with the page of the mode of its plain buffer in *Help*: the page, its rows and a word that one row holds. */
async function modePage(): Promise<{ ed: Editor; whole: string; word: string; rows: number }> {
  const ed = await createStartedEditor("one\ntwo\nthree\n");
  execute(ed, `(${D}/describe-mode)`);
  const whole = text(ed);
  // A row, as the oracle counts one: a line of the section of the minor modes (the padding of a minor mode may be
  // shorter than four spaces), or in the section of the keys a line with four spaces before its description; the
  // word is the name of the command in brackets on a row of the keys, the one in the middle of them
  const at = whole.split("\n");
  const minorsAt = at.indexOf(MINORS);
  const keysAt = at.indexOf(KEYS);
  if (minorsAt < 0 || keysAt < 0) throw new Error("the page of the mode has no section of the minor modes or of the keys");
  const rows = at.filter((line, i) => line !== "" && i > minorsAt && (i < keysAt || line.includes("    ")));
  const name = rows.slice(Math.floor(rows.length / 2)).map((row) => /\[([^\]]+)\]/.exec(row)?.[1]).find((candidate) => candidate !== undefined);
  if (!name) throw new Error("the page of the mode has no row with the name of a command in brackets");
  return { ed, whole, word: name, rows: rows.length };
}

function execute(ed: Editor, form: string): void { void ed.getInterpreter().execute(form); }

describe("#451: `/` and a word keep the rows that hold it", () => {
  test("S2 on the page of a mode: the rows that hold the word, under their headings; the titles and the line of the count stay", async () => {
    const { ed, whole, word, rows } = await modePage();
    const before = ev(ed, `(${D}/help-history-length)`);
    const oracle = modePageKept(whole, word);
    // the witnesses of the oracle: rows on the page, some kept and some left out
    expect(oracle.rows).toBe(rows);
    expect(oracle.kept).toBeGreaterThan(0);
    expect(oracle.kept).toBeLessThan(oracle.rows);
    await search(ed, word);
    const kept = text(ed);
    expect(kept).toBe(oracle.text);
    const shown = kept.split("\n");
    expect(shown[2]).toBe(note(word, oracle.kept, oracle.rows));
    // the headings stay: the titles of the sections and every heading of a list, so a person sees where a row comes from
    expect(shown.filter((line) => line === MINORS || line === KEYS)).toEqual(whole.split("\n").filter((line) => line === MINORS || line === KEYS));
    // (a heading is a line of the section of the keys without four spaces before a description; a minor mode is a row
    // whose padding may be shorter than four spaces)
    const page = whole.split("\n");
    for (const heading of page.slice(page.indexOf(KEYS) + 1).filter((line) => line.startsWith("  ") && !line.includes("    "))) expect(shown).toContain(heading);
    // every row on the page holds the word, and no row of the page before that lacks it is there
    const rowsShown = shown.filter((line) => line.startsWith("  ") && line.includes("    "));
    expect(rowsShown.length).toBe(oracle.kept);
    expect(rowsShown.every((line) => holds(line, word))).toBe(true);
    expect(shown.at(-1)).toMatch(COUNT);
    expect(shown.at(-1)).toBe(whole.split("\n").at(-1));
    // the page is a help page still: in the normal state, its major mode, with its line of the count for v
    expect([mode(ed), ev(ed, "(buffer-current)"), ev(ed, "(major-mode-get)")]).toEqual(["normal", "*Help*", "help"]);
    expect(ev(ed, `(${D}/help-history-length)`)).toBe(before); // nothing is added to the history
  });

  test("S2 the word is read whatever the case of its letters", async () => {
    const { ed, whole, word } = await modePage();
    const upper = word.toUpperCase();
    if (upper === word) return; // the witness: a word that has a lower-case letter
    await search(ed, upper);
    expect(text(ed)).toBe(modePageKept(whole, upper).text);
  });

  test("S2 on the page of apropos: a row is a name with the lines under it; the rows that hold the word stay whole", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    execute(ed, `(${D}/apropos-run "help-")`);
    const whole = text(ed);
    expect(whole.startsWith("Apropos: help-")).toBe(true);
    // the word is the name of a row that no other row holds: that row is kept, the others are left out
    const names = listPageKept(whole, "").names.filter((name) => name !== "");
    const word = names.find((name) => whole.split("\n\n").filter((block) => holds(block, name)).length === 1);
    if (!word) throw new Error("the page of apropos has no row whose name no other row holds");
    const oracle = listPageKept(whole, word);
    expect(oracle.rows).toBeGreaterThan(1); // the witnesses of the oracle
    expect(oracle.kept).toBe(1);
    await search(ed, word);
    expect(text(ed)).toBe(oracle.text);
    const shown = text(ed).split("\n");
    expect(shown[0]).toBe("Apropos: help-");
    // a row kept is whole: its name and the description under it
    const at = shown.findIndex((line) => line.startsWith(`[${word}]`));
    expect(shown[at + 1]?.startsWith("  ")).toBe(true);
  });

  test("S2 on the page of apropos-documentation: the title stays and the rows that hold the word stay whole", async () => {
    // round 1 of the repair of RFC-054: the page of apropos-documentation is one of the three the search takes, and no row read it
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    execute(ed, `(${D}/apropos-documentation-run "buffer")`);
    const whole = text(ed);
    expect(whole.startsWith("Apropos doc: buffer")).toBe(true);
    const names = listPageKept(whole, "").names.filter((name) => name !== "");
    const word = names.find((name) => whole.split("\n\n").filter((block) => holds(block, name)).length === 1);
    if (!word) throw new Error("the page of apropos-documentation has no row whose name no other row holds");
    const oracle = listPageKept(whole, word);
    expect(oracle.rows).toBeGreaterThan(1); // the witnesses of the oracle
    expect(oracle.kept).toBe(1);
    await search(ed, word);
    expect(text(ed)).toBe(oracle.text);
    expect(text(ed).split("\n")[0]).toBe("Apropos doc: buffer");
    // the page is still one the search takes: it can be left, and every row is on the page again
    await press(ed, "Escape");
    expect(text(ed)).toBe(whole);
  });

  test("S2 the line of the filter has the face of a note", async () => {
    const { ed, word } = await modePage();
    await search(ed, word);
    const faces = (ev(ed, "(buffer-faces)") as [number, number, number, number, string][]).filter(([from, , to]) => from === 2 && to === 2);
    const length = lines(ed)[2]!.length;
    expect(faces.map(([, sc, , ec, face]) => [sc, ec, face])).toEqual([[0, length, "help-note"]]);
  });

  test("S2 a word no row holds leaves the page as it is and says so", async () => {
    const { ed, whole } = await modePage();
    await search(ed, "zz-no-row-holds-this-word-451");
    expect([text(ed), status(ed)]).toEqual([whole, "This page has no row to keep"]);
  });
});

describe("#451: every row again", () => {
  test("S3 `/` with no word shows every row again", async () => {
    const { ed, whole, word } = await modePage();
    await search(ed, word);
    expect(text(ed)).not.toBe(whole);
    await press(ed, "/", "\r");
    expect([text(ed), mode(ed)]).toEqual([whole, "normal"]);
    expect(status(ed)).toBe("Every row is on the page");
  });

  test("S3 `/` with a word of spaces only shows every row again", async () => {
    const { ed, whole, word } = await modePage();
    await search(ed, word);
    await press(ed, "/", " ", " ", "\r");
    expect(text(ed)).toBe(whole);
  });

  test("S4 Escape at the prompt leaves the search and shows every row", async () => {
    const { ed, whole } = await modePage();
    await press(ed, "/");
    expect(mode(ed)).toBe("mx");
    await press(ed, "\x1b");
    expect([text(ed), mode(ed), ev(ed, "(minibuffer-active)")]).toEqual([whole, "normal", false]);
  });

  test("S4 Escape at the prompt on a filtered page: every row is on the page", async () => {
    const { ed, whole, word } = await modePage();
    await search(ed, word);
    expect(text(ed)).not.toBe(whole);
    await press(ed, "/", "w", "i", "\x1b");
    expect([text(ed), mode(ed)]).toEqual([whole, "normal"]);
  });

  // RFC-054, 3.7 (O-6, decided on 2026-12-15): "Escape leaves the search and
  // shows every row". Before, Escape on a filtered page left the help with the rows still filtered.
  test("O-6 Escape on a filtered page shows every row and stays in the help buffer; a second Escape leaves the help", async () => {
    const { ed, whole, word } = await modePage();
    await search(ed, word);
    expect(text(ed)).not.toBe(whole);
    await press(ed, "\x1b");
    expect([text(ed), mode(ed), String(ev(ed, "(buffer-current)"))]).toEqual([whole, "normal", "*Help*"]);
    await press(ed, "\x1b");
    expect([String(ev(ed, "(buffer-current)")) === "*Help*", mode(ed)]).toEqual([false, "normal"]);
  });

  test("S3 a page the history writes again shows every row: l, r and v", async () => {
    const { ed, whole, word } = await modePage();
    // two pages more in the history, so that l has a page to go back to and r one to come forward to: the entry of
    // the page of the mode is the text of the page, whole (round 1 of the repair of RFC-054: the row pressed v and r, never l)
    execute(ed, `(${D}/apropos-run "buffer")`);
    // (the page of apropos left the editor in *Help*: the page of a mode describes the buffer it is run from)
    execute(ed, '(progn (buffer-create "r054-plain") (switch-to-buffer "r054-plain"))');
    execute(ed, `(${D}/describe-mode)`);
    const again = text(ed); // the entry of the page of the mode in the history, whole
    expect(again.split("\n")[0]).toBe("Mode: fundamental");
    await search(ed, word);
    expect(text(ed)).not.toBe(again);
    // l goes back in the history to the page before: that page is written again, and it is no page of rows held
    await press(ed, "l");
    expect({ anotherPage: text(ed) !== again, lineOfTheFilter: text(ed).split("\n").some((line) => line.startsWith("Rows that hold:")) }).toEqual({ anotherPage: true, lineOfTheFilter: false });
    // r comes forward to the entry of the page of the mode: it is written again from its text, and every row is on the page
    await press(ed, "r");
    expect(text(ed)).toBe(again);
    // v keeps its use on the page of a mode: the list of the other major modes is shown, and every row is on the page
    await press(ed, "v");
    const shown = text(ed).split("\n");
    expect(shown.includes("Rows that hold:")).toBe(false);
    expect(shown.filter((line) => COUNT.test(line) && line.endsWith("(v hides them)")).length).toBe(1);
    // v hides it again: the page of before the search
    await press(ed, "v");
    expect(text(ed)).toBe(whole);
    await search(ed, word);
    // r goes forward in the history, where there is no page: the filtered page stays what it is (no page is written again)
    await press(ed, "r");
    expect(text(ed)).toBe(modePageKept(whole, word).text);
  });

  test("S3 a program calls the accept function without the prompt", async () => {
    const { ed, whole, word } = await modePage();
    execute(ed, `(${D}/help-filter-run ${JSON.stringify(word)})`);
    expect(text(ed)).toBe(modePageKept(whole, word).text);
    execute(ed, `(${D}/help-filter-run "")`);
    expect(text(ed)).toBe(whole);
  });
});

describe("#451: the pages the search does not take", () => {
  test("S5 on the page of a function `/` opens no prompt, changes nothing and says so", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    execute(ed, `(${D}/describe-function "help-follow")`);
    const before = text(ed);
    await press(ed, "/");
    expect([mode(ed), ev(ed, "(minibuffer-active)"), text(ed), status(ed)]).toEqual(["normal", false, before, MESSAGE]);
  });

  test("S5 the key `v` of the page of a variable keeps its use", async () => {
    const ed = await createStartedEditor("one\ntwo\nthree\n");
    execute(ed, '(defvar zz-v451-list (list "first-long-name" "second-long-name" "third-long-name" "fourth-long-name" "fifth-long-name" "sixth-long-name") "Six long names.")');
    execute(ed, `(${D}/describe-variable "zz-v451-list")`);
    const broken = lines(ed);
    expect(broken.length).toBeGreaterThan(8); // the value is on several lines
    await press(ed, "v");
    expect(lines(ed)[2]).toBe('zz-v451-list is ("first-long-name" "second-long-name" "third-long-name" "fourth-long-name" "fifth-long-name" "sixth-long-name")');
    await press(ed, "v");
    expect(lines(ed)).toEqual(broken);
  });
});

/** The real path (RFC-054, M8): the terminal client in a pseudo-terminal, on a daemon of this process
 *  (`test/helpers/tui-client-pty.ts`). The terminal has 300 rows, more than the page of the mode has
 *  lines, and 220 columns: wider than nearly every row of the page, which wraps in its window since
 *  #449, so the whole page is on the screen at once. */
describe("#451 — the real path: the terminal client in a pseudo-terminal of 220 by 300", () => {
  const COLS = 220;
  const ROWS = 300;
  const WORD = "window";
  /** A row of a list of the keys that act: the key, its name, four spaces and a description or a dash. */
  const ROW_OF_KEY = /^ {2}\S.*(?:\[[a-zA-Z0-9/-]+\]|Unnamed action|Prefix) {4}\S/;
  /** The lines of a screen without the gutter of the line numbers. */
  const lines = (frame: ScreenFrame): string[] => frame.text.split("\n").map((line) => line.replace(/^ *\d+ *│/, "").trimEnd());
  const rowsOfKeys = (frame: ScreenFrame): string[] => lines(frame).filter((line) => ROW_OF_KEY.test(line) && !/^Keys of other major modes: /.test(line));
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i451-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("help-search-451-real"), true);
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

  test("THE PROOF (M8): `/` and a word keep the rows that hold it, with the titles; `/` with no word shows every row; Escape at the prompt leaves the search with every row on the page", async () => {
    // a buffer of three lines is on the screen when the client starts (the witness key of takeKeys moves on its first line)
    execute((server as unknown as { editor: Editor }).editor, '(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 "one two\nthree\nfour\n") (cursor-move 0 0) nil)');
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys(); // no key of the test is written before the client takes one
    /** Press KEYS on the client and give the first screen they produce that PREDICATE accepts. */
    const press = async (keys: string, what: string, predicate: (frame: ScreenFrame) => boolean): Promise<ScreenFrame> => {
      const mark = client!.mark();
      client!.write(keys);
      return client!.waitForFrame(predicate, what, mark, 30_000);
    };
    const everyRow = (f: ScreenFrame): boolean => /v shows them/.test(f.text) && !/Rows that hold:/.test(f.text);
    // SPC h m: the page of the mode of the plain buffer, whole on the screen
    const page = await press(" hm", "the page of the mode on the screen, whole", (f) => lines(f).includes("Mode: fundamental") && everyRow(f));
    const ownRows = rowsOfKeys(page);
    expect(ownRows.length).toBeGreaterThan(100); // the whole list of the keys that act is on the screen
    // `/` opens the prompt of the search
    await press("/", "the prompt of the search on the screen", (f) => f.text.includes("Keep the rows that hold: "));
    // the word, then Enter: the rows that hold it are on the screen, the others are gone
    const filtered = await press(`${WORD}\r`, "the rows that hold the word on the screen", (f) => f.text.includes(`Rows that hold: ${WORD}`) && /v shows them/.test(f.text));
    const kept = rowsOfKeys(filtered);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(ownRows.length);
    expect(kept.every((row) => row.toLowerCase().includes(WORD))).toBe(true);
    // the titles stay: a person sees where a row comes from
    expect(lines(filtered).includes(KEYS)).toBe(true);
    expect(lines(filtered).includes("Mode: fundamental")).toBe(true);
    expect(lines(filtered).find((line) => line.startsWith("Keys of other major modes"))).toBe(lines(page).find((line) => line.startsWith("Keys of other major modes")));
    // `/` again with no word: every row is on the screen again
    const restored = await press("/\r", "every row on the screen again", (f) => everyRow(f) && !f.text.includes("Keep the rows that hold: "));
    expect(rowsOfKeys(restored)).toEqual(ownRows);
    // `/`, the word, Enter: the rows kept again; then `/` and Escape: the search is left and every row is on the page
    await press("/", "the prompt of the search on the screen", (f) => f.text.includes("Keep the rows that hold: "));
    await press(`${WORD}\r`, "the rows that hold the word on the screen", (f) => f.text.includes(`Rows that hold: ${WORD}`) && !f.text.includes("Keep the rows that hold: "));
    expect(rowsOfKeys(client!.frame()).length).toBe(kept.length);
    await press("/", "the prompt of the search on the filtered page", (f) => f.text.includes("Keep the rows that hold: ") && !/Rows that hold:/.test(f.text));
    const escaped = await press("\x1b", "the search left, every row on the page", (f) => everyRow(f) && !f.text.includes("Keep the rows that hold: "));
    expect(rowsOfKeys(escaped)).toEqual(ownRows);
  }, 180_000);
});
