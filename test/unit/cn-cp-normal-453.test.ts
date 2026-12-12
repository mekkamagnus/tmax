/**
 * @file cn-cp-normal-453.test.ts
 * @description #453 / SPEC-453: in the normal state `C-n` moves the cursor down a line and `C-p` moves
 * it up a line, as `j` and `k` do (the keys of Vim). A count before the key is the count of the move, and
 * an operator takes the key as the motion of a line (Open 1 of the spec). The keys of the insert state
 * and of the minibuffer do not change, and the next match of a search stays on `n`.
 *
 * Three levels, each with its own proof:
 * 1. THE REAL PATH (C-1, C-4): the terminal client in a pseudo-terminal, on a daemon of this process
 *    (`test/helpers/tui-client-pty.ts`): the keys are written to the terminal of the client and the
 *    cursor is read on its mode line.
 * 2. THE KEYS (C-1 to C-8, C-10): in an editor with the real core bindings, the keys through the handler.
 *    The reference of each row is the same keys with `j` or `k` in the place of `C-n` or `C-p`, from the
 *    same buffer and cursor: the two runs must end in the same state.
 * 3. THE READERS (C-9): what the page of the mode and describe-key say of the two keys.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { expectRight } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

/** A T-Lisp form evaluated as a program evaluates it: in the global scope. Its answer as a plain value, or `ERROR …`. */
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.variant}: ${r.left?.message}`;
  const plainValue = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plainValue);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plainValue(w)]));
    if (x.type === "nil") return null;
    if ("value" in x) return plainValue(x.value);
    return v;
  };
  return plainValue(r.right);
};
/** The text of the buffer NAME, read where the buffer is: nothing is switched. */
const textOf = (ed: Editor, name = "a.txt"): string => {
  const buffer = (ed.getState().buffers as Map<string, TextBuffer>).get(name);
  return buffer ? expectRight(buffer.getContent()) : `<no buffer ${name}>`;
};
/** What a row compares: the cursor, the text, the state, the status line, and what a key can leave pending. */
const snap = (ed: Editor): Record<string, unknown> => ({
  cursor: ev(ed, "(list (cursor-line) (cursor-column))"),
  text: textOf(ed),
  mode: ed.getState().mode,
  status: ed.getModel().statusMessage,
  /** `vim-count-active-p` answers `nil` (no count) or `t`: a boolean here, so that "no count" is the same value in two runs. */
  count: Boolean(ev(ed, "(vim-count-active-p)")),
  operator: ev(ed, "(vim-operator-pending-p)"),
  register: ev(ed, '(get-register "\\\"")'),
});
const press = async (ed: Editor, ...keys: string[]): Promise<void> => { for (const key of keys) await ed.handleKey(key); };
/** Six lines and the empty last line of a file that ends with a newline. */
const TEXT = "l1\nl2\nl3\nl4\nl5\nl6\n";
const SHORT = "l1\nl2\nx\nl4xx\nl5\nl6\n";
/** An editor whose buffer holds TEXT, the cursor on LINE, column COL, the status line empty. */
const open = async (text = TEXT, line = 1, col = 1): Promise<EditorFixture> => {
  const f = await createEditorFixture({ initialContent: text, bufferName: "a.txt" });
  executeTlisp(f.editor, `(progn (cursor-move ${line} ${col}) (message "") nil)`);
  return f;
};
/** The state after KEYS are pressed from a fresh editor (TEXT, the cursor on LINE, COL). */
const after = async (keys: string[], text = TEXT, line = 1, col = 1): Promise<Record<string, unknown>> => {
  const f = await open(text, line, col);
  try { await press(f.editor, ...keys); return snap(f.editor); } finally { f.dispose(); }
};
type Pair = [string, string[]];
/** The keys of the row of `C-n` / `C-p` and the same with `j` / `k`: each row of the table is checked as a pair. */
const CN = "\x0e";
const CP = "\x10";

describe("SPEC-453 C-1: C-n and C-p move the cursor as j and k do", () => {
  const rows: Pair[] = [
    ["C-n", [CN, "j"]], ["C-p", [CP, "k"]],
    ["C-n C-n", [CN, CN, "j", "j"]], ["C-p C-n", [CP, CN, "k", "j"]],
    ["3 C-n", ["3", CN, "3", "j"]], ["2 C-p", ["2", CP, "2", "k"]],
    ["9 C-n", ["9", CN, "9", "j"]], ["9 C-p", ["9", CP, "9", "k"]],
  ];
  const starts: [string, number, number][] = [["line 2, column 2", 1, 1], ["line 4, column 3", 3, 2], ["line 1, column 1", 0, 0]];

  test("C-1 TABLE: from the same buffer and cursor, C-n / C-p (with a count, alone or in a row) and j / k end at the same cursor, with the same text, the normal state, a status line that does not name an unbound key and no count active", async () => {
    for (const [text, line, col] of starts) {
      for (const [label, keys] of rows) {
        const half = keys.length / 2;
        const withCtrl = await after(keys.slice(0, half), TEXT, line, col);
        const withJk = await after(keys.slice(half), TEXT, line, col);
        expect(withCtrl).toEqual(withJk);
        expect(withCtrl.text).toBe(TEXT);
        expect(withCtrl.mode).toBe("normal");
        expect(String(withCtrl.status)).not.toMatch(/Unbound key/);
        expect(withCtrl.count).toBe(false);
      }
    }
    // the numbers of the move, not only its equality with j and k
    expect((await after([CN])).cursor).toEqual([2, 1]);
    expect((await after([CP])).cursor).toEqual([0, 1]);
    expect((await after(["3", CN])).cursor).toEqual([4, 1]);
    expect((await after(["2", CP], TEXT, 0, 0)).cursor).toEqual([0, 0]);
  }, 120_000);

  test("C-1 a row that mixes the two spellings: C-n j C-n k and j C-n j C-p end at the same cursor", async () => {
    const a = await after([CN, "j", CN, "k"]);
    const b = await after(["j", CN, "j", CP]);
    expect({ ...a, status: "" }).toEqual({ ...b, status: "" });
    expect(a.cursor).toEqual([3, 1]); // from line 2: down, down, down, up = line 4, column 2
  }, 60_000);
});

describe("SPEC-453 C-2: the count before the key", () => {
  test("C-2 after 3 C-n and after 2 C-p no count stays active: the next j moves one line and the next k moves one line", async () => {
    expect(await after(["3", CN, "j"], TEXT, 0, 1)).toMatchObject({ cursor: [4, 1], count: false, status: "" });
    expect(await after(["2", CP, "k"], TEXT, 4, 1)).toMatchObject({ cursor: [1, 1], count: false, status: "" });
  }, 60_000);

  test("C-2 a count given between two moves is the count of each move: 3 C-n 2 C-n ends where 3j 2j ends", async () => {
    expect(await after(["3", CN, "2", CN], TEXT, 0, 1)).toMatchObject({ cursor: [5, 1], count: false });
    expect(await after(["2", CP, "3", CP], TEXT, 5, 1)).toMatchObject({ cursor: [0, 1], count: false });
  }, 60_000);
});

describe("SPEC-453 C-3: the edges", () => {
  test("C-3 on the last line C-n keeps the cursor there, as j does; on the first line C-p keeps it there, as k does; the text and the status line are those of j and k", async () => {
    expect(await after([CN], TEXT, 6, 0)).toEqual(await after(["j"], TEXT, 6, 0));
    expect(await after([CP], TEXT, 0, 1)).toEqual(await after(["k"], TEXT, 0, 1));
    expect((await after([CN], TEXT, 6, 0)).cursor).toEqual([6, 0]);
    expect((await after([CP], TEXT, 0, 1)).cursor).toEqual([0, 1]);
  }, 60_000);

  test("C-3 a count past the edge ends where the edge is: 9 C-n on line 1 ends on the last line, as 9j; 9 C-p on the last line ends on the first, as 9k", async () => {
    expect(await after(["9", CN], TEXT, 0, 1)).toEqual(await after(["9", "j"], TEXT, 0, 1));
    expect(await after(["9", CP], TEXT, 6, 0)).toEqual(await after(["9", "k"], TEXT, 6, 0));
    expect((await after(["9", CN], TEXT, 0, 1)).cursor).toEqual([6, 0]);
    expect((await after(["9", CP], TEXT, 6, 0)).cursor).toEqual([0, 0]); // the last line is empty: the column is 0 there, and it is kept
  }, 60_000);

  test("C-3 the column is that of the line the cursor comes to, as with j and k: to the short line and on from it, down with C-n and up with C-p", async () => {
    expect(await after([CN], SHORT, 1, 1)).toEqual(await after(["j"], SHORT, 1, 1));
    expect(await after([CN, CN], SHORT, 1, 1)).toEqual(await after(["j", "j"], SHORT, 1, 1));
    expect(await after([CP], SHORT, 3, 3)).toEqual(await after(["k"], SHORT, 3, 3));
    expect(await after([CP, CP], SHORT, 3, 3)).toEqual(await after(["k", "k"], SHORT, 3, 3));
    expect((await after([CN], SHORT, 1, 1)).cursor).toEqual([2, 1]);
    expect((await after([CP], SHORT, 3, 3)).cursor).toEqual([2, 1]);
  }, 60_000);
});

describe("SPEC-453 C-4: an operator takes C-n and C-p as the motion of a line (Open 1)", () => {
  const rows: Pair[] = [
    ["d C-n", ["d", CN, "d", "j"]], ["d C-p", ["d", CP, "d", "k"]],
    ["2 d C-n", ["2", "d", CN, "2", "d", "j"]], ["d 2 C-n", ["d", "2", CN, "d", "2", "j"]],
    ["y C-n", ["y", CN, "y", "j"]], ["y C-p", ["y", CP, "y", "k"]],
    ["c C-n X Escape", ["c", CN, "X", "Escape", "c", "j", "X", "Escape"]],
    ["c C-p X Escape", ["c", CP, "X", "Escape", "c", "k", "X", "Escape"]],
  ];
  const starts: [string, number, number][] = [["line 2, column 2", 1, 1], ["line 4, column 3", 3, 2]];

  test("C-4 TABLE: d, y and c with C-n / C-p (with a count before or after the operator) end with the same text, cursor, register, state, status line and undo label as with j / k", async () => {
    for (const [, line, col] of starts) {
      for (const [, keys] of rows) {
        const half = keys.length / 2;
        const withCtrl = await after([...keys.slice(0, half), "u"], TEXT, line, col);
        const withJk = await after([...keys.slice(half), "u"], TEXT, line, col);
        expect(withCtrl).toEqual(withJk);
        // the row changed something before u put it back: the same keys without u
        const changed = await after(keys.slice(0, half), TEXT, line, col);
        expect(changed.text === TEXT && !changed.register).toBe(false);
      }
    }
  }, 180_000);

  test("C-4 d C-n takes two lines and leaves nothing pending; u brings the lines back and says Undid: dj, as after d j", async () => {
    const deleted = await after(["d", CN], TEXT, 1, 1);
    expect(deleted).toMatchObject({ text: "l1\nl4\nl5\nl6\n", cursor: [1, 0], count: false, operator: false, mode: "normal" });
    expect(deleted.status).not.toMatch(/Unsupported operator/);
    const undone = await after(["d", CN, "u"], TEXT, 1, 1);
    expect(undone).toMatchObject({ text: TEXT, status: "Undid: dj" });
    expect(await after(["d", CP, "u"], TEXT, 3, 2)).toMatchObject({ text: TEXT, status: "Undid: dk" });
  }, 60_000);

  test("C-4 after d C-n the next key acts where the cursor is: x takes the first letter of the line it came to, as after d j", async () => {
    expect(await after(["d", CN, "x"], TEXT, 1, 1)).toEqual(await after(["d", "j", "x"], TEXT, 1, 1));
    expect((await after(["d", CN, "x"], TEXT, 1, 1)).text).toBe("l1\n4\nl5\nl6\n");
  }, 60_000);

  test("C-4 the repeat (.) after d C-n takes two lines more, as after d j", async () => {
    expect(await after(["d", CN, "."], TEXT, 1, 1)).toEqual(await after(["d", "j", "."], TEXT, 1, 1));
    expect((await after(["d", CN, "."], TEXT, 1, 1)).text).toBe("l1\nl6\n");
  }, 60_000);

  test("C-4 after an operator C-p that would pass the first line, as after d k there: the text is what d k gives and no operator stays pending", async () => {
    const a = await after(["d", CP], TEXT, 0, 1);
    const b = await after(["d", "k"], TEXT, 0, 1);
    expect(a).toEqual(b);
    expect(a.operator).toBe(false);
    expect(a.text).toBe("l2\nl3\nl4\nl5\nl6\n");
  }, 60_000);
});

describe("SPEC-453 C-5: the keys of the insert state and of the minibuffer do not change", () => {
  test("C-5 in the insert state C-n and C-p add nothing to the buffer and the state stays the insert state: i, C-n, Z, Escape gives the text and the cursor that i, Z, Escape gives; so with C-p", async () => {
    const reference = await after(["i", "Z", "Escape"]);
    expect(reference.text).toBe("l1\nlZ2\nl3\nl4\nl5\nl6\n"); // the cursor is on line 2, column 1: between `l` and `2`
    for (const key of [CN, CP]) {
      const got = await after(["i", key, "Z", "Escape"]);
      expect({ ...got, status: "" }).toEqual({ ...reference, status: "" });
      expect(got.mode).toBe("normal");
    }
  }, 60_000);

  test("C-5 in the command line (:) C-n and C-p keep the line open in the command state: the text of the buffer does not change and the cursor of the buffer does not move", async () => {
    for (const key of [CN, CP]) {
      const f = await open();
      try {
        await press(f.editor, ":", key);
        // the command line does not know the key, as it does not know C-b or C-x: it says so and stays open
        // (measured: `GRADE/453/probe-3-rebased-1.log`, and the same words on main, `red-on-main-b24657ee-1.log`)
        const name = key === CN ? "C-n" : "C-p";
        const got = { mode: f.editor.getState().mode, ...snap(f.editor) };
        expect(got).toMatchObject({ mode: "command", text: TEXT, cursor: [1, 1] });
        // the words differ by ONE rule of the handler (command-handler.ts: a key bound in NO state is `Unbound
        // key: X`, a key bound in another state is `Unbound key in command mode: X`): C-p is the first on main
        // and the second with the binding of the normal state (the row of C-9 on the four states pins it).
        // Both say that the command line does not run the key
        expect([`Unbound key: ${name}`, `Unbound key in command mode: ${name}`]).toContain(String(snap(f.editor).status));
        await press(f.editor, "Escape", "j");
        expect(snap(f.editor)).toMatchObject({ mode: "normal", cursor: [2, 1], text: TEXT });
      } finally { f.dispose(); }
    }
  }, 60_000);

  test("C-5 in the M-x line C-n selects the next row and C-p the row before, as Down and Up do: the binding of the normal state does not take the key there", async () => {
    const selected = (ed: Editor): number | undefined => ed.getState().minibufferView?.rows.findIndex((row) => row.selected);
    for (const [down, up] of [[CN, CP], ["Down", "Up"]] as [string, string][]) {
      const f = await open();
      try {
        await press(f.editor, " ", ";");
        for (const letter of "buffer") await f.editor.handleKey(letter);
        const first = selected(f.editor);
        expect(f.editor.getState().minibufferView?.rows.length ?? 0).toBeGreaterThan(1);
        await press(f.editor, down);
        const second = selected(f.editor);
        await press(f.editor, up);
        expect(second).not.toBe(first);
        expect(selected(f.editor)).toBe(first);
        expect(f.editor.getState().mode).not.toBe("normal");
        expect(snap(f.editor).cursor).toEqual([1, 1]);
      } finally { f.dispose(); }
    }
  }, 60_000);
});

describe("SPEC-453 C-6: the next match of a search stays on n", () => {
  const WORDS = "word one\nx\nword two\ny\nword three\nz\n";
  const search: string[] = ["/", "w", "o", "r", "d", "Enter"];

  test("C-6 after / word Enter: n goes to the next match (line 3) and n again to the third (line 5)", async () => {
    expect(await after([...search, "n"], WORDS, 0, 0)).toMatchObject({ cursor: [2, 0] });
    expect(await after([...search, "n", "n"], WORDS, 0, 0)).toMatchObject({ cursor: [4, 0] });
  }, 60_000);

  test("C-6 after / word Enter: C-n moves one line down (to the line x), goes to no match and leaves the search: the next n goes to the match after the cursor (line 3), not to the one after the first match", async () => {
    const moved = await after([...search, CN], WORDS, 0, 0);
    expect(moved).toMatchObject({ cursor: [1, 0], text: WORDS });
    expect(String(moved.status)).not.toMatch(/Unbound key/);
    expect(await after([...search, CN, "n"], WORDS, 0, 0)).toMatchObject({ cursor: [2, 0] });
    // from the third match (line 5) C-n goes to the line z and C-p back to line 4: no match is sought
    expect(await after([...search, "n", "n", CN], WORDS, 0, 0)).toMatchObject({ cursor: [5, 0] });
    expect(await after([...search, "n", "n", CP], WORDS, 0, 0)).toMatchObject({ cursor: [3, 0] });
  }, 60_000);
});

describe("SPEC-453 C-7: the other states do not change", () => {
  test("C-7 as on main: in the visual state C-n and C-p move nothing and nothing is selected; g C-n says Unbound key: g C-n; f C-n says Char not found: C-n; a register prefix is cancelled by C-n and by C-p", async () => {
    for (const key of [CN, CP]) {
      const visual = await after(["v", key, "Escape"]);
      expect(visual).toMatchObject({ cursor: [1, 1], mode: "normal", text: TEXT });
      const got = await after(["g", key]);
      expect(got).toMatchObject({ cursor: [1, 1], status: "Unbound key: g " + (key === CN ? "C-n" : "C-p") });
      const found = await after(["f", key]);
      expect(found).toMatchObject({ cursor: [1, 1], status: "Char not found: " + (key === CN ? "C-n" : "C-p") });
      const register = await after(['"', key]);
      expect(register).toMatchObject({ cursor: [1, 1], status: "Register prefix cancelled" });
    }
  }, 120_000);
});

describe("SPEC-453 C-8: a macro that holds C-n or C-p", () => {
  test("C-8 q a C-n q then @ a: the recording moves one line and the replay one line more, as with j; so with C-p and k upwards", async () => {
    for (const [key, jk] of [[CN, "j"], [CP, "k"]] as [string, string][]) {
      const withCtrl = await after(["q", "a", key, "q", "@", "a"], TEXT, 1, 1);
      const withJk = await after(["q", "a", jk, "q", "@", "a"], TEXT, 1, 1);
      expect(withCtrl.cursor).toEqual(withJk.cursor);
      expect(withCtrl.text).toBe(TEXT);
    }
    expect((await after(["q", "a", CN, "q", "@", "a"], TEXT, 1, 1)).cursor).toEqual([3, 1]);
    expect((await after(["q", "a", CP, "q", "@", "a"], TEXT, 3, 1)).cursor).toEqual([1, 1]);
    // an operator in the macro: the recording takes two lines and the replay two more, as with d j
    expect(await after(["q", "a", "d", CN, "q", "@", "a"], TEXT, 1, 1)).toEqual(await after(["q", "a", "d", "j", "q", "@", "a"], TEXT, 1, 1));
    expect((await after(["q", "a", "d", CN, "q", "@", "a"], TEXT, 1, 1)).text).toBe("l1\nl6\n");
  }, 120_000);
});

describe("SPEC-453 C-9: the readers of a key", () => {
  const K = "editor/keymaps";
  const D = "editor/commands/describe";
  const resolve = (ed: Editor, key: string): unknown => ev(ed, `(${K}/key-binding-resolve ${JSON.stringify(key)})`);

  test("C-9 key-binding-resolve answers for C-n the level, the state and the command it answers for j, and for C-p those of k", async () => {
    const f = await open();
    try {
      for (const [key, jk] of [["C-n", "j"], ["C-p", "k"]] as [string, string][]) {
        expect(resolve(f.editor, key)).toEqual(resolve(f.editor, jk));
        expect(resolve(f.editor, key)).toEqual(["state", "normal", "command", (resolve(f.editor, jk) as unknown[])[3]]);
      }
    } finally { f.dispose(); }
  }, 60_000);

  test("C-9 the page of the mode (SPC h m) lists C-n and C-p in the rows of the normal state, each with the description of j and of k", async () => {
    const f = await open();
    try {
      executeTlisp(f.editor, `(progn (${D}/describe-mode) nil)`);
      const page = textOf(f.editor, "*Help*").split("\n");
      const normalAt = page.indexOf(page.find((l) => /The state of the editor: normal/.test(l)) ?? "");
      expect(normalAt).toBeGreaterThan(0);
      const rowOf = (key: string): string | undefined => page.slice(normalAt + 1).find((l) => l.startsWith(`  ${key} `));
      for (const [key, jk] of [["C-n", "j"], ["C-p", "k"]] as [string, string][]) {
        expect(rowOf(key), `the row of ${key}`).toBeDefined();
        const pad = `  ${key}`; // a row of the page begins with two spaces and the key
        expect(rowOf(key)!.slice(pad.length).trimStart()).toBe(rowOf(jk)!.slice(pad.length).trimStart());
      }
    } finally { f.dispose(); }
  }, 60_000);

  test("C-9 describe-key of C-n and of C-p opens the page of a bound key: it names the key pressed and the command that the page of j and of k names", async () => {
    const pageOf = async (key: string): Promise<string[]> => {
      const f = await open();
      try {
        executeTlisp(f.editor, `(progn (${D}/describe-key ${JSON.stringify(key)}) nil)`);
        return textOf(f.editor, "*Help*").split("\n");
      } finally { f.dispose(); }
    };
    for (const [key, jk] of [["C-n", "j"], ["C-p", "k"]] as [string, string][]) {
      const page = await pageOf(key);
      const reference = await pageOf(jk);
      expect(page.some((l) => l.includes(key))).toBe(true);
      expect(page.some((l) => l.includes("Unbound") || l.includes("not bound"))).toBe(false);
      // the command is written the same way on the two pages: the lines with the command text of the reference
      const commands = reference.filter((l) => l.includes("(cursor-move"));
      expect(commands.length).toBeGreaterThan(0);
      for (const line of commands) expect(page).toContain(line.startsWith(`${jk} `) ? key + line.slice(jk.length) : line);
    }
  }, 60_000);
  test("C-9 in the command, visual, replace and insert states, which do not bind them, C-n and C-p are known as keys of another state: the state stays and the status line says Unbound key in that state; C-n in the insert state is the ghost of fikra and says nothing", async () => {
    // the four handlers read the mappings of a key in EVERY state before they choose their words
    // (command-handler.ts, visual-handler.ts, replace-handler.ts, insert-handler.ts). On main C-p is bound in
    // no state and each of the four says `Unbound key: C-p` (GRADE/453/probe-4-main-2.out)
    const states = [["command", ":", "command"], ["visual", "v", "visual"], ["replace", "R", "replace"], ["insert", "i", "insert"]] as const;
    for (const [state, enter, name] of states) {
      for (const key of [CN, CP]) {
        const f = await open();
        try {
          await press(f.editor, enter, key);
          expect(f.editor.getState().mode).toBe(state);
          expect({ cursor: snap(f.editor).cursor, text: textOf(f.editor) }).toEqual({ cursor: [1, 1], text: TEXT });
          expect(snap(f.editor).status).toBe(state === "insert" && key === CN ? "" : `Unbound key in ${name} mode: ${key === CN ? "C-n" : "C-p"}`);
        } finally { f.dispose(); }
      }
    }
  }, 120_000);
});

describe("SPEC-453 C-10: a buffer whose mode binds j and k to its own commands (Open 2)", () => {
  /** The cursor in a dired buffer after KEYS from line 2, column 0. */
  const inDired = async (keys: string[]): Promise<unknown> => {
    const f = await open();
    try {
      executeTlisp(f.editor, '(progn (require-module "editor/commands/dired") (dired ".") (cursor-move 2 0) nil)');
      expect(ev(f.editor, "(buffer-current)")).toBe("*Dired*");
      expect(String(ev(f.editor, `(${"editor/keymaps"}/key-binding-resolve "j")`))).toContain("dired-next-entry");
      await press(f.editor, ...keys);
      return ev(f.editor, "(list (cursor-line) (cursor-column))");
    } finally { f.dispose(); }
  };

  test("C-10 in a dired buffer C-n moves the cursor down a line and C-p up a line, where Down and Up move it; j and k go elsewhere (the column of an entry)", async () => {
    expect(await inDired([CN])).toEqual(await inDired(["Down"]));
    expect(await inDired([CP])).toEqual(await inDired(["Up"]));
    expect(await inDired([CN])).toEqual([3, 0]);
    expect(await inDired([CP])).toEqual([1, 0]);
    expect(await inDired(["j"])).toEqual([3, 2]);
    expect(await inDired(["k"])).toEqual([1, 2]);
  }, 120_000);
});

/** The real path (the order: "A test drives the keys through a real client"). */
describe("#453 — the real path: the terminal client in a pseudo-terminal of 80 by 24", () => {
  const lines = (f: ScreenFrame): string[] => f.text.split("\n").map((l) => l.replace(/^ *\d+ *│/, "").trimEnd());
  const shows = (f: ScreenFrame, word: string): boolean => lines(f).some((l) => l.includes(word));
  const modeLine = (f: ScreenFrame): string => lines(f).at(-1) ?? "";
  const at = (f: ScreenFrame, line: number, col: number): boolean => modeLine(f).includes(`L${line} C${col}`);
  const saysUnbound = (f: ScreenFrame): boolean => lines(f).some((l) => l.startsWith("Unbound key"));
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let files: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i453-home-"));
    files = mkdtempSync(join(tmpdir(), "i453-files-"));
    writeFileSync(join(files, "a.txt"), "a1\na2\na3\na4\na5\na6\n");
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("cn-cp-normal-453-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });

  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
    rmSync(files, { recursive: true, force: true });
  });

  /** The file open in the editor of the daemon, the cursor on line 1, column 1; a client that took a key. */
  const start = async (): Promise<{ ed: Editor; press: (keys: string, what: string, accepts: (f: ScreenFrame) => boolean) => Promise<ScreenFrame> }> => {
    const ed = (server as unknown as { editor: Editor }).editor;
    executeTlisp(ed, `(progn (find-file "${join(files, "a.txt")}") (switch-to-buffer "${join(files, "a.txt")}") (cursor-move 0 0) (message "") nil)`);
    client = startTuiInPty(sockPath, isoHome, 80, 24);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys(); // no key of the test is written before the client takes one
    const c = client;
    return {
      ed,
      press: async (keys, what, accepts) => { const mark = c.mark(); c.write(keys); return c.waitForFrame(accepts, what, mark, 20_000); },
    };
  };

  test("C-1 THE PROOF, through the terminal client: C-n puts the cursor on L2 C1, C-p back on L1 C1, 3 C-n on L4 C1 and 2 C-p on L2 C1; the text on the screen is the file; the status line never says Unbound key", async () => {
    const { ed, press } = await start();
    const text = lines(await press("\x0e", "the cursor on line 2", (x) => at(x, 2, 1)));
    expect(text.filter((l) => /^a[1-6]$/.test(l))).toEqual(["a1", "a2", "a3", "a4", "a5", "a6"]);
    let f = await press("\x10", "the cursor back on line 1", (x) => at(x, 1, 1));
    f = await press("3\x0e", "the cursor on line 4", (x) => at(x, 4, 1));
    f = await press("2\x10", "the cursor on line 2", (x) => at(x, 2, 1));
    expect(saysUnbound(f)).toBe(false);
    expect(textOf(ed, join(files, "a.txt"))).toBe("a1\na2\na3\na4\na5\na6\n");
  }, 120_000);

  test("C-4 THE REAL PATH: d C-n takes the first two lines off the screen, as d j does, and u brings them back; the status line never says Unsupported operator", async () => {
    const { ed, press } = await start();
    const before = lines(await press("\x0e", "the cursor on line 2", (x) => at(x, 2, 1)));
    expect(before.filter((l) => /^a[1-6]$/.test(l))).toEqual(["a1", "a2", "a3", "a4", "a5", "a6"]);
    await press("\x10", "the cursor back on line 1", (x) => at(x, 1, 1));
    // `d j` from line 1 leaves the cursor on line 1, column 1 (the first line that stays is the new line 1)
    const f = await press("d\x0e", "the first two lines gone", (x) => at(x, 1, 1) && !shows(x, "a2"));
    expect(lines(f).filter((l) => /^a[1-6]$/.test(l))).toEqual(["a3", "a4", "a5", "a6"]);
    expect(lines(f).some((l) => l.startsWith("Unsupported operator"))).toBe(false);
    const back = await press("u", "the two lines back", (x) => shows(x, "a1") && shows(x, "a2"));
    expect(lines(back).filter((l) => /^a[1-6]$/.test(l))).toEqual(["a1", "a2", "a3", "a4", "a5", "a6"]);
    expect(textOf(ed, join(files, "a.txt"))).toBe("a1\na2\na3\na4\na5\na6\n");
  }, 120_000);
});
