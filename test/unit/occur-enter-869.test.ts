/**
 * @file occur-enter-869.test.ts
 * @description #869 — Enter on a line of `*Occur*` goes to the line of the match.
 *
 * Before the fix the module of occur bound `RET` in the normal state of every buffer
 * (`(key-bind "RET" "(occur-jump)" "normal")`), a name no press gives: the key handler names
 * the key `Enter`, so the lookup was never asked for that row, and a press of Enter in
 * `*Occur*` only said "Unbound key: Enter". Now Enter is a key of the keymap of `*Occur*`
 * alone (`occur-ensure-keymap` in src/tlisp/core/commands/occur.tlisp), as in the buffers of
 * grep and dired: it is bound in the normal state alone, and in no other buffer.
 *
 * Twelve of the fifteen rows were seen RED on main `47bc8fb1a`, where the fix is not (the record of
 * spec names them). Three rows are green there too: the guards of the other states of the editor
 * (the insert state, the visual state), and the row that pins what the manual says of the keymap of
 * another buffer (that keymap is asked for its own buffer).
 *
 * AMENDED BY SPEC-863 (piece 2, 2026-12-28): occur is a FACE on the engine of the rows. What #869 holds stands: Enter
 * in `*Occur*` goes back to the line of the match, from the keymap of that buffer alone. What changed and why (each
 * row that changes says it): the rows are in the line format (the buffer and the number of the line in their bands);
 * the key Enter runs the jump of the engine as it stands (Q-9 of the spec); a line that is no row says so in the
 * words of the engine; a count typed before Enter is dropped, as in every list of rows; the insert state can no
 * longer be entered in the list by a key (Q-15: the list is read-only); the record of the source by the primitive is
 * not what a jump reads, since each record holds its own target. The rows of the face itself are in
 * occur-face-863.test.ts.
 */

import { describe, expect, test } from "bun:test";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;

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

/** The line of the row of the line LINE (from 0) of the buffer test, whose text is TEXT: the line format of a row of occur (the buffer in 15 cells with its colon, the number of the line right-aligned in 6 with its colon, the text on column 25). */
const rowOf = (line: number, text: string): string => "  ".concat("test:".padEnd(15), " ", `${line + 1}:`.padStart(6), " ", text);

/** Five lines; the two that hold the pattern are the second and the fourth. */
const CONTENT = ["alpha", "TARGET first", "beta", "TARGET second", "gamma"].join("\n");

/** A started editor on CONTENT, the name of its buffer, and the listing of the pattern in `*Occur*`. */
async function listed(): Promise<{ ed: Editor; source: string }> {
  const ed = await createStartedEditor(CONTENT);
  const source = String(ev(ed, "(buffer-current)"));
  executeTlisp(ed, '(occur "TARGET")');
  return { ed, source };
}

describe("#869: Enter in the occur list", () => {
  test("Enter on the first row of *Occur* goes back to the source buffer, to the line of the match", async () => {
    const { ed, source } = await listed();
    expect([ev(ed, "(buffer-current)"), ev(ed, "(editor-mode)"), ev(ed, "(buffer-line (cursor-line))")]).toEqual(["*Occur*", "normal", rowOf(1, "TARGET first")]);
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-line (cursor-line))"), ev(ed, "(cursor-line)")]).toEqual([source, "TARGET first", 1]);
  });

  test("Enter goes to the line that the row under the cursor shows (the key given as a line feed, the other byte of Enter)", async () => {
    const { ed, source } = await listed();
    executeTlisp(ed, "(cursor-move 2 0)"); // the row of the second match: "4: TARGET second"
    await ed.handleKey("\n");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-line (cursor-line))"), ev(ed, "(cursor-line)")]).toEqual([source, "TARGET second", 3]);
  });

  test("the lookup answers for Enter in *Occur* from the keymap of the buffer, and not in the source buffer", async () => {
    const { ed, source } = await listed();
    const action = "(editor/commands/rows/rows-jump)"; // SPEC-863 piece 2: the key runs the jump of the engine
    const inTheList = ev(ed, '(editor/keymaps/key-binding-resolve "Enter")');
    // the level (the keymap of the buffer, named when it was made), its kind, what it holds
    expect(inTheList).toEqual(["buffer", "occur", "command", action]);
    // the second spelling is asked under the name of the handler
    expect(ev(ed, '(editor/keymaps/key-binding-resolve "RET")')).toEqual(["buffer", "occur", "command", action]);
    expect(ev(ed, `(editor/keymaps/keymap-ref (editor/keymaps/buffer-keymap "*Occur*") "Enter")`)).toBe(action);
    executeTlisp(ed, `(buffer-switch ${JSON.stringify(source)})`);
    expect(ev(ed, '(editor/keymaps/key-binding-resolve "Enter")')).toBe(null);
  });

  test("in the source buffer Enter is bound to nothing: it says Unbound key: Enter and nothing moves", async () => {
    const { ed, source } = await listed();
    await ed.handleKey("\r"); // to the source buffer, on the line of the first match
    const before = ev(ed, "(cursor-line)");
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(cursor-line)"), ev(ed, "(editor-status)")]).toEqual([source, before, "Unbound key: Enter"]);
  });

  test("after a second occur the keymap of *Occur* is unchanged and Enter still goes back", async () => {
    const { ed, source } = await listed();
    const kmap = ev(ed, '(editor/keymaps/buffer-keymap "*Occur*")');
    executeTlisp(ed, '(occur "beta")'); // asked again while the listing is the current buffer
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-line (cursor-line))")]).toEqual(["*Occur*", rowOf(2, "beta")]);
    expect(ev(ed, '(editor/keymaps/buffer-keymap "*Occur*")')).toEqual(kmap); // what it holds did not change
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-line (cursor-line))")]).toEqual([source, "beta"]);
  });

  test("when the listing is shown the source buffer has no keymap, and no table of the states holds a row under RET", async () => {
    const { ed, source } = await listed();
    expect(ev(ed, `(editor/keymaps/buffer-keymap ${JSON.stringify(source)})`)).toBe(null);
    // the name no press gives: the row of the state that no press reached is gone
    expect(ev(ed, '(filter (lambda (row) (string= (car row) "RET")) (key-bindings))')).toEqual([]);
  });

  test("when the buffer of the listing is killed and the listing is made again, Enter still goes back", async () => {
    const { ed, source } = await listed();
    executeTlisp(ed, '(progn (buffer-kill "*Occur*") t)');
    executeTlisp(ed, `(buffer-switch ${JSON.stringify(source)})`);
    expect(ev(ed, "(buffer-list)")).not.toContain("*Occur*"); // the witness: the buffer of the listing is gone
    executeTlisp(ed, '(occur "beta")');
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-line (cursor-line))")]).toEqual(["*Occur*", rowOf(2, "beta")]);
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-line (cursor-line))")]).toEqual([source, "beta"]);
  });

  test("on the first line of the listing, which is no row, Enter says so and the listing is not left (SPEC-863 piece 2: in the words of the engine)", async () => {
    const { ed } = await listed();
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(editor-status)")]).toEqual(["*Occur*", "No row on this line"]);
  });

  test("a count typed before Enter is dropped: Enter goes to the line of the row, and the count is gone (SPEC-863 piece 2: as in every list of rows)", async () => {
    const { ed, source } = await listed();
    await ed.handleKey("3");
    expect(ev(ed, "(count-get)")).toBe(3); // the witness: the count is pending
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-line (cursor-line))"), ev(ed, "(cursor-line)"), ev(ed, "(count-get)")]).toEqual([source, "TARGET first", 1, 0]);
  });

  test("i is no key of the list: the insert state is not entered, the listing is read-only and is not changed (SPEC-863 piece 2, Q-15; before it i entered the insert state and a text typed changed the listing, which changed nothing in the source buffer)", async () => {
    const { ed } = await listed();
    const before = [ev(ed, "(buffer-current)"), ev(ed, "(editor-mode)"), ev(ed, "(cursor-line)"), ev(ed, "(buffer-text)"), ev(ed, "(buffer-read-only-p)")];
    expect(before[1]).toBe("normal"); // the witness: the state before the key
    expect(before[4]).toBe(true); // the witness: the listing is read-only
    await ed.handleKey("i");
    for (const char of "zz") await ed.handleKey(char); // x is a key of the list (the mark): z is no key
    expect([ev(ed, "(buffer-current)"), ev(ed, "(editor-mode)"), ev(ed, "(cursor-line)"), ev(ed, "(buffer-text)")]).toEqual(before.slice(0, 4));
    expect(ev(ed, "(editor-status)")).toBe("Not a key of this list: ? shows its keys");
  });

  test("in the visual state Enter does not go back: it is bound to nothing, and nothing moves", async () => {
    const { ed } = await listed();
    executeTlisp(ed, '(editor-set-mode "visual")');
    expect(ev(ed, "(editor-mode)")).toBe("visual"); // the witness: the state is the visual state
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(cursor-line)")]).toEqual(["*Occur*", 1]);
    expect(String(ev(ed, "(editor-status)")).replace(/^Unbound key.*Enter$/, "bound to nothing")).toBe("bound to nothing");
  });

  test("the page of the mode in *Occur* lists the key once, spelled as the handler names it, with the name of the command", async () => {
    const { ed } = await listed();
    const page = String(ev(ed, "(editor/commands/describe/help-mode-text)")).split("\n");
    const witness = page.indexOf("  The keymap of this buffer: occur");
    expect(witness).toBeGreaterThan(0); // the witness: the page names the keymap of the buffer
    // the rows under the title of the keys: a key, spaces, the command in brackets
    const rows = page.slice(witness + 1).map((line) => /^\s*(\S+(?: \S+)*?)\s{2,}\[([^\]]+)\]/.exec(line)).filter((m) => m !== null);
    expect(rows.map((m) => m![1])).toContain("Enter"); // the witness: the row of the key is there
    expect(rows.filter((m) => m![1] === "Enter" || m![1] === "RET").map((m) => [m![1], m![2]])).toEqual([["Enter", "editor/commands/rows/rows-jump"]]); // SPEC-863 piece 2: the command of the engine
  });

  test("a key added to the keymap of the listing is still there after a second occur: the keymap is made once, not again at each listing", async () => {
    const { ed } = await listed();
    const added = '(editor-set-status "the key x of the listing")';
    executeTlisp(ed, `(editor/keymaps/keymap-set-key (editor/keymaps/buffer-keymap "*Occur*") "x" ${JSON.stringify(added)})`);
    expect(ev(ed, '(editor/keymaps/key-binding-resolve "x")')).toEqual(["buffer", "occur", "command", added]); // the witness: the key is bound
    executeTlisp(ed, '(occur "beta")');
    expect(ev(ed, '(editor/keymaps/key-binding-resolve "x")')).toEqual(["buffer", "occur", "command", added]);
    await ed.handleKey("x");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(editor-status)")]).toEqual(["*Occur*", "the key x of the listing"]);
  });

  test("in ANOTHER buffer of no major mode whose keymap binds Enter, the key runs the binding of THAT buffer: each keymap is asked for its own buffer", async () => {
    const { ed } = await listed();
    const ofTheOther = '(editor-set-status "the Enter of the other buffer")';
    executeTlisp(ed, `(progn (buffer-create "t869-other") (buffer-switch "t869-other") (editor/keymaps/buffer-set-keymap "t869-other" (editor/keymaps/keymap-init "t869-other")) (editor/keymaps/keymap-set-key (editor/keymaps/buffer-keymap "t869-other") "Enter" ${JSON.stringify(ofTheOther)}) t)`);
    expect(ev(ed, '(editor/keymaps/key-binding-resolve "Enter")')).toEqual(["buffer", "t869-other", "command", ofTheOther]); // the witness: the key is bound in the other buffer
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(editor-status)")]).toEqual(["t869-other", "the Enter of the other buffer"]);
  });

  test("the record of the source kept by the primitive is not what a jump reads: emptied, Enter still goes to the buffer of the record (SPEC-863 piece 2: each record holds its own target)", async () => {
    const { ed, source } = await listed();
    executeTlisp(ed, '(occur-set-source "*Occur*" "")'); // the record of the source, as when none was written
    expect(ev(ed, "(occur-source-get)")).toBe(null); // the witness: no source buffer is recorded by the primitive
    await ed.handleKey("\r");
    expect([ev(ed, "(buffer-current)"), ev(ed, "(buffer-line (cursor-line))"), ev(ed, "(cursor-column)")]).toEqual([source, "TARGET first", 0]); // the match begins at the first column of that line
  });
});
