import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawn as spawnPty, type PTYHandle } from "../../src/core/pty.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #641 — the toggle between a running terminal and the keys of the editor.
 *
 * The editor of the user, 2026-12-20, with an agent (CodeBuddy) in a terminal of the editor: "How do I
 * toggle access to tmax keybindings when I want to work outside of the coding agent?" Before #641
 * `C-\` left the terminal mode and NOTHING returned to the terminal: it kept running out of sight, and
 * `SPC !` started a second one.
 *
 * #681 changed the toggle: `C-\` leaves the terminal to THE VIEW of it (the editor is in its normal mode
 * on a read-only buffer that holds the lines the program wrote), and `i` or `a` in the view gives the keys
 * back. `C-\` in the normal state is bound to nothing. The view itself is test/unit/terminal-view-681.test.ts.
 *
 * What is proved here:
 * 1. THROUGH THE EDITOR: `C-\` leaves a terminal to the view of it and the program keeps running; `i` in the
 *    view returns to the SAME terminal, with what its program wrote still on its screen and no second
 *    terminal made; `C-\` leaves it again, and in the view `C-\` returns to no terminal.
 * 2. `SPC !` still starts a terminal of its own; each view returns to its own terminal; an ID given to
 *    `shell-resume` returns to that one.
 * 3. `shell-resume` starts no terminal: with none running it gives nil and the status line says so.
 * 4. THE REAL PATH: the embedded editor in a pseudo-terminal, by the bytes of a terminal.
 * 5. The reference and the manual name the keys.
 */

const REPO = join(import.meta.dir, "../..");
const MAIN = join(REPO, "src/main.ts");
/** The byte of C-\ in a terminal, and the key the editor names `C-\`. */
const CTRL_BACKSLASH = "\x1c";
const MODE_LINE = /--(NORMAL|TERMINAL)--/g;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor<T>(read: () => T | Promise<T>, ok: (value: T) => boolean, what: string, deadlineMs: number): Promise<T> {
  const start = Date.now();
  for (;;) {
    const value = await read();
    if (ok(value)) return value;
    if (Date.now() - start > deadlineMs) throw new Error(`timed out waiting for ${what}: ${JSON.stringify(value)}`);
    await sleep(60);
  }
}

/** The rows of a screen as a terminal shows them after the output TEXT: a row is placed by `ESC [ row ; col H`,
 *  `ESC [ K` erases its end; the empty rows are cut. (The reader of test/unit/alt-chord-399.test.ts.) */
const rowsOf = (text: string): string[] => {
  const rows: string[][] = [];
  let row = 0;
  let col = 0;
  for (const token of text.matchAll(/\x1b\[(\d+);(\d+)H|\x1b\[[0-9;?]*[A-Za-z]|[^\x1b]+/g)) {
    if (token[1] !== undefined) {
      row = Number(token[1]) - 1;
      col = Number(token[2]) - 1;
    } else if (token[0] === "\x1b[K") {
      const cells = (rows[row] ??= []);
      cells.length = Math.min(cells.length, col);
    } else if (!token[0].startsWith("\x1b")) {
      const cells = (rows[row] ??= []);
      for (const ch of token[0]) cells[col++] = ch;
    }
  }
  return rows.map((cells) => cells.map((c) => c ?? " ").join("").trimEnd()).filter((cells) => cells !== "");
};

/** The value of an evaluation, as JavaScript has it (a string, a boolean, a list, null). */
const un = (v: unknown): unknown => {
  if (v === null || v === undefined) return null;
  if (typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map(un);
  const o = v as { type?: string; value?: unknown };
  if (typeof o.type === "string" && "value" in o) return un(o.value);
  return v;
};
const val = (ed: Editor, code: string): unknown => un(executeTlisp(ed, code));
const statusMessage = (ed: Editor): string => String(ed.getState().statusMessage ?? "");
const mode = (ed: Editor): string => String(val(ed, "(editor-mode)"));
const rowOf = (ed: Editor, id: string): string[] => (val(ed, `(shell-get-lines "${id}")`) as string[]) ?? [];
const alive = (ed: Editor): string[] => {
  const all = (val(ed, "(shell-list)")) as string[];
  return all.filter((id) => val(ed, `(shell-alive-p "${id}")`) === true);
};

describe("#641 — the toggle between a running terminal and the keys of the editor", () => {
  describe("through the editor", () => {
    let ed: Editor;
    let shellWas: string | undefined;

    beforeEach(async () => {
      shellWas = process.env.SHELL;
      process.env.SHELL = "/bin/sh";
      ed = await createStartedEditor("");
    });

    afterEach(async () => {
      for (const id of alive(ed)) executeTlisp(ed, `(shell-kill "${id}")`);
      if (shellWas === undefined) delete process.env.SHELL;
      else process.env.SHELL = shellWas;
    });

    const startAndWrite = async (): Promise<string> => {
      // SPC ! by the keys, as a person starts a terminal
      await ed.handleKey(" ");
      await ed.handleKey("!");
      const id = await waitFor(() => String(val(ed, "(shell-active-terminal-id)")), (v) => v.startsWith("term-"), "the terminal", 15_000);
      await waitFor(() => rowOf(ed, id).join("\n"), (text) => /[%$#] ?$/.test(text.trimEnd()) || text.includes("$ "), "the prompt of the shell", 15_000).catch(() => undefined);
      await sleep(300);
      executeTlisp(ed, `(shell-send "${id}" "echo written-before-leaving\\r")`);
      await waitFor(() => rowOf(ed, id).join("\n"), (text) => text.includes("written-before-leaving"), "the output of the program", 15_000);
      return id;
    };

    // #681 changed the toggle: C-\ leaves the terminal to THE VIEW of it (the editor is in its normal mode on a
    // read-only buffer that holds what the program wrote) and i or a in the view returns; C-\ returns to nothing.

    test("C-\\ leaves a terminal to the view of it: the normal mode on a read-only buffer that holds what the program wrote; the program keeps running", { timeout: 60_000 }, async () => {
      const id = await startAndWrite();
      expect(mode(ed)).toBe("terminal");
      await ed.handleKey(CTRL_BACKSLASH);
      expect(mode(ed)).toBe("normal");
      expect(val(ed, "(shell-active-terminal-id)")).toBe(null);
      expect(alive(ed)).toEqual([id]);
      expect(val(ed, "(buffer-read-only-p)")).toBe(true);
      expect(String(val(ed, "(buffer-text)")).includes("written-before-leaving")).toBe(true);
    });

    test("i in the view returns to the SAME terminal with what its program wrote, and C-\\ leaves it again; C-\\ in the view is bound to nothing", { timeout: 60_000 }, async () => {
      const id = await startAndWrite();
      await ed.handleKey(CTRL_BACKSLASH);
      // in the normal state C-\ is bound to nothing: it returns to no terminal
      await ed.handleKey(CTRL_BACKSLASH);
      expect(mode(ed)).toBe("normal");
      expect(val(ed, "(shell-active-terminal-id)")).toBe(null);
      await ed.handleKey("i");
      expect(mode(ed)).toBe("terminal");
      expect(val(ed, "(shell-active-terminal-id)")).toBe(id);
      // no second terminal was made, and what the program wrote is still on the screen of the first
      expect(alive(ed)).toEqual([id]);
      expect(rowOf(ed, id).join("\n")).toContain("written-before-leaving");
      await ed.handleKey(CTRL_BACKSLASH);
      expect(mode(ed)).toBe("normal");
    });

    test("SPC ! still starts a terminal of its own; each view returns to its own terminal; shell-resume with an ID returns to that one", { timeout: 90_000 }, async () => {
      const first = await startAndWrite();
      await ed.handleKey(CTRL_BACKSLASH);
      await ed.handleKey(" ");
      await ed.handleKey("!");
      const second = await waitFor(() => String(val(ed, "(shell-active-terminal-id)")), (v) => v.startsWith("term-") && v !== first, "a second terminal", 15_000);
      expect(alive(ed).sort()).toEqual([first, second].sort());
      await ed.handleKey(CTRL_BACKSLASH);
      // the view shown is the view of the second terminal; i returns to that one
      expect(String(val(ed, "(terminal-view-terminal)"))).toBe(second);
      await ed.handleKey("i");
      expect(val(ed, "(shell-active-terminal-id)")).toBe(second);
      await ed.handleKey(CTRL_BACKSLASH);
      expect(String(val(ed, `(shell-resume "${first}")`))).toBe(first);
      expect(mode(ed)).toBe("terminal");
      expect(rowOf(ed, first).join("\n")).toContain("written-before-leaving");
      expect(alive(ed).sort()).toEqual([first, second].sort());
    });

    test("shell-resume starts no terminal: with none running it gives nil, the editor stays in its mode and says so", { timeout: 60_000 }, async () => {
      const id = await startAndWrite();
      await ed.handleKey(CTRL_BACKSLASH);
      executeTlisp(ed, `(shell-kill "${id}")`);
      await waitFor(() => val(ed, `(shell-alive-p "${id}")`), (v) => v === false, "the end of the terminal", 15_000);
      expect(val(ed, "(shell-resume)")).toBe(null);
      expect(mode(ed)).toBe("normal");
      expect(alive(ed)).toEqual([]);
      expect(statusMessage(ed).toLowerCase()).toContain("no terminal");
    });
  });

  describe("the real path: the embedded editor in a pseudo-terminal", () => {
    let home: string;
    let editor: PTYHandle | undefined;
    let raw: string;
    let ended: boolean;

    beforeEach(() => {
      home = mkdtempSync(join(tmpdir(), "r641-home-"));
      raw = "";
      ended = false;
      writeFileSync(join(home, "note.md"), "# probe\n");
    });

    afterEach(async () => {
      if (editor) {
        try { editor.kill(); } catch { /* already gone */ }
        editor = undefined;
        await waitFor(() => ended, (v) => v, "the editor to exit", 5_000).catch(() => undefined);
      }
      rmSync(home, { recursive: true, force: true });
    });

    /** The mode lines the editor wrote so far, in order. */
    const modeLines = (): string[] => raw.match(MODE_LINE) ?? [];

    test("by the bytes of a terminal: SPC !, a program writes, C-\\ shows the view in the normal mode with the rows of the program, i shows the terminal again", { timeout: 90_000 }, async () => {
      editor = spawnPty({
        command: process.execPath,
        args: [MAIN, join(home, "note.md")],
        cwd: REPO,
        env: { TMAX_SOCKET: join(home, "s"), HOME: home, TMPDIR: home, TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647", SHELL: "/bin/sh", TERM: "xterm-256color" },
        cols: 80,
        rows: 24,
      });
      editor.onOutput((data: string) => { raw += data; });
      editor.onExit(() => { ended = true; });
      await waitFor(modeLines, (m) => m.includes("--NORMAL--"), "the editor to start", 40_000);
      await sleep(400);
      editor.write(" ");
      await sleep(120);
      editor.write("!");
      await waitFor(modeLines, (m) => m.includes("--TERMINAL--"), "the terminal mode", 15_000);
      await sleep(1_500);
      for (const ch of "echo written-in-the-terminal") {
        editor.write(ch);
        await sleep(25);
      }
      editor.write("\r");
      await waitFor(() => (raw.match(/written-in-the-terminal/g) ?? []).length, (n) => n >= 3, "the output of the command", 15_000);
      await sleep(600);
      const before = modeLines().length;
      editor.write(CTRL_BACKSLASH);
      await waitFor(modeLines, (m) => m.length > before && m.at(-1) === "--NORMAL--", "the normal mode after C-\\", 10_000);
      // the view (#681): the rows of the program are still on the screen, in the normal mode
      await waitFor(() => rowsOf(raw), (rows) => rows.at(-1)?.includes("--NORMAL--") === true && rows.filter((row) => row.includes("written-in-the-terminal")).length >= 2, "the view of the program in the normal mode", 10_000);
      editor.write("i");
      await waitFor(modeLines, (m) => m.at(-1) === "--TERMINAL--", "the terminal mode again after i", 10_000);
      // what the person sees: the rows of the screen as a terminal holds them after all the output
      await sleep(600);
      const rows = rowsOf(raw);
      expect(rows.filter((row) => row.includes("written-in-the-terminal")).length).toBeGreaterThanOrEqual(2);
      expect(rows.at(-1) ?? "").toMatch(/--TERMINAL--/);
    });
  });

  describe("the manuals", () => {
    test("the reference has an entry for shell-resume; i or a in the view of a terminal runs it, and C-\\ returns to no terminal", () => {
      const reference = readFileSync(join(REPO, "docs/tmax/tlisp.texinfo"), "utf8");
      expect(reference).toContain("@deffn Function shell-resume");
      expect(reference).not.toMatch(/C-\\[^\n]*returns to/i);
    });

    test("the manual of the editor names C-\\ as the key that leaves the terminal mode", () => {
      const manual = readFileSync(join(REPO, "docs/tmax/tmax.texinfo"), "utf8");
      // a key of the TERMINAL state, named in prose since #681: no item of a table of the four states
      expect(manual).toMatch(/In the terminal mode @kbd\{C-\\\} leaves the program/);
    });
  });
});
