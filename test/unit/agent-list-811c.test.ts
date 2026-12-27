import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import { restoreClientEnv, startTuiInPty } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { agentDeps } from "../../src/editor/api/agent-ops.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #811, piece 2 — the list of the agents on `SPC x a` (SPEC-811-the-list-of-the-agents.md).
 * One list in the style of counsel: the rows are the agents of `agent-of-terminal` (piece 1b: the PROGRAM a
 * terminal runs is the identity), the most recent activity first; typing narrows; the row under the cursor shows
 * its terminal behind the prompt; Enter gives the keys to that terminal; C-g leaves the editor as it was. The
 * table of processes is read ONCE, when the list opens.
 *
 * Two halves. The first drives the path a user takes: the daemon of the test's own process on a private socket
 * (never the default socket of the machine), the real terminal client in a pseudo-terminal, a private HOME made
 * BEFORE the editor. The second drives the editor of the process alone and reads the session of the prompt.
 * The terminals are REAL (a real shell in a real pseudo-terminal). A row that must tell agents apart gives the
 * table of processes itself (`agentDeps.ps`: the pids are those of the real terminals); the rest read the REAL
 * table, with a program NAMED `claude` started in the shell (a link named `claude` to `sleep`).
 */

const REPO = join(import.meta.dir, "../..");
const COLS = 120, ROWS = 30;
/** A title that the rule `osc_title_working` of the manifest of claude reads: a braille glyph, a blank, a word. */
const BUSY_TITLE = "⠹ busy";
/** Forty lines, so that a top of the viewport has a meaning. */
const FORTY = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A T-Lisp value as plain JavaScript (a list is an array, a hashmap an object). */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const lisp = (text: string): string => JSON.stringify(text);

async function waitFor<T>(read: () => T, ok: (value: T) => boolean, what: string, ms = 15_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const value = read();
    if (ok(value)) return value;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}; the last value: ${JSON.stringify(value)}`);
    await sleep(100);
  }
}
const managerOf = (ed: Editor): TerminalManager => (ed as unknown as { apiContext?: { terminalManager?: TerminalManager } }).apiContext?.terminalManager!;

interface Row { value: string; display: string; annotation: string }
/** The rows of the prompt that is open, as the session holds them. */
const rowsOf = (ed: Editor): Row[] => plain(executeTlisp(ed, '(if (minibuffer-active) (mapcar (lambda (c) (hashmap "value" (hashmap-get c "value") "display" (hashmap-get c "display") "annotation" (hashmap-get c "annotation"))) (hashmap-get (minibuffer-state-get) "matches")) (list))')) as Row[];
const displays = (rows: Row[]): string[] => rows.map((row) => row.display);

/** What the editor shows and where, read in the editor of the process. */
const shown = (ed: Editor): { buffer: string; mode: string; line: number; column: number; top: number; count: number; text: string; active: boolean; input: string } => {
  const value = plain(executeTlisp(ed, '(hashmap "buffer" (buffer-current) "mode" (editor-mode) "line" (cursor-line) "column" (cursor-column) "top" (viewport-top-get) "count" (buffer-line-count) "text" (buffer-text) "active" (if (minibuffer-active) t nil) "input" (if (minibuffer-active) (hashmap-get (minibuffer-state-get) "input") ""))')) as Record<string, unknown>;
  return { buffer: String(value["buffer"]), mode: String(value["mode"]), line: Number(value["line"]), column: Number(value["column"]), top: Number(value["top"]), count: Number(value["count"]), text: String(value["text"]), active: value["active"] === true, input: String(value["input"]) };
};
const status = (ed: Editor): string => String(plain(executeTlisp(ed, "(editor-status)")));
/** The buffers with their recency (the order a switch changes: `buffer-switch` raises the buffer it shows). */
const orderOf = (ed: Editor): [string, number][] => plain(executeTlisp(ed, '(mapcar (lambda (d) (list (hashmap-get d "name") (hashmap-get d "recency"))) (buffer-list-details))')) as [string, number][];

interface Piece { ed: Editor; work: string; bin: string }
let piece: Piece;
let fixture: { editor: Editor; dispose: () => void } | undefined;
let shellWas: string | undefined;
let cwdWas: string | undefined;
const opened: string[] = [];
const psDefault = agentDeps.ps;
/** How many times the table of processes was read since `reads` was last set to 0. */
let reads = 0;

beforeAll(() => {
  shellWas = process.env.SHELL;
  cwdWas = process.cwd();
  const work = mkdtempSync(join(tmpdir(), "a811c-"));
  mkdirSync(join(work, "bin"));
  mkdirSync(join(work, "alpha"));
  mkdirSync(join(work, "beta"));
  mkdirSync(join(work, "one"));
  // a shell that prints nothing: a terminal started with it never wrote (its facts say `output-ago` nil)
  writeFileSync(join(work, "silent"), "#!/bin/sh\nsleep 60\n");
  chmodSync(join(work, "silent"), 0o755);
  piece = { ed: undefined as unknown as Editor, work, bin: join(work, "bin") };
  symlinkSync("/bin/sleep", join(work, "bin", "claude"));
});
beforeEach(async () => {
  process.env.SHELL = "/bin/sh";
  fixture = await createEditorFixture({ initialContent: FORTY });
  piece.ed = fixture.editor;
});
afterAll(() => {
  if (shellWas === undefined) delete process.env.SHELL; else process.env.SHELL = shellWas;
  process.chdir(cwdWas!);
  removeWork();
});
/** Removes the folder this file made, and only one: under the temp folder, its name begins with `a811c-`. */
function removeWork(): void {
  const root = piece?.work;
  if (!root) return;
  if (!realpathSync(root).startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("a811c-")) throw new Error(`not a folder of this test: ${root}`);
  rmSync(root, { recursive: true, force: true });
}
afterEach(() => {
  for (const id of opened.splice(0)) executeTlisp(piece.ed, `(shell-kill ${JSON.stringify(id)})`);
  fixture?.dispose();
  fixture = undefined;
  agentDeps.ps = psDefault;
});

/** A terminal opened in FOLDER by the primitive `shell`; the shell's prompt on the screen; the terminal's id. */
async function terminalIn(folder: string): Promise<string> {
  const id = String(plain(executeTlisp(piece.ed, `(shell ${JSON.stringify(folder)})`)));
  expect(id.startsWith("term-")).toBe(true);
  opened.push(id);
  managerOf(piece.ed).resize(id, 100, 30);
  await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (text) => /[%$#] ?$/.test(text.trimEnd()) || text.includes("$ "), "the prompt of the shell");
  return id;
}
/** A terminal whose shell prints nothing; the terminal's id. */
async function silentTerminal(): Promise<string> {
  process.env.SHELL = join(piece.work, "silent");
  const id = String(plain(executeTlisp(piece.ed, `(shell ${JSON.stringify(piece.work)})`)));
  opened.push(id);
  process.env.SHELL = "/bin/sh";
  await sleep(800);
  return id;
}
/** Run COMMAND in the shell of the terminal ID (written to its pseudo-terminal, as a person types it). */
const run = (id: string, command: string): void => { executeTlisp(piece.ed, `(shell-send ${JSON.stringify(id)} ${JSON.stringify(command + "\r")})`); };
const screenOf = (id: string): string => managerOf(piece.ed).getVisibleLines(id).join("\n");
/** A terminal in the folder ONE whose shell runs a program named NAME for SECONDS; the terminal's id. */
async function withStandIn(name = "claude", seconds = 30): Promise<string> {
  const id = await terminalIn(join(piece.work, "one"));
  run(id, `${join(piece.bin, name)} ${seconds}`);
  await waitFor(() => plain(executeTlisp(piece.ed, `(hashmap-get (terminal-facts ${JSON.stringify(id)}) "programs")`)), (programs) => Array.isArray(programs) && programs.includes(name), `the stand-in ${name} in the family of the terminal`);
  return id;
}
/** A view of the terminal ID, registered by hand as `terminal-view-make` does; the name of the view. */
const viewOf = (id: string, name = "*terminal*<7>"): string => {
  executeTlisp(piece.ed, `(progn (buffer-create ${JSON.stringify(name)}) (buffer-set-read-only t ${JSON.stringify(name)}) (terminal-view-register ${JSON.stringify(name)} ${JSON.stringify(id)}))`);
  return name;
};
/** The table of processes given by the test: each terminal named runs the PROGRAM it is given (under node when the third cell is true). */
function tableOf(...rows: [string, string, boolean?][]): void {
  const pids = new Map(rows.map(([id]) => [id, managerOf(piece.ed).get(id)!.pty.pid]));
  agentDeps.ps = () => {
    reads++;
    const lines = rows.map(([id, program, underNode]) => {
      const pid = pids.get(id)!;
      return `${pid + 1000} ${pid} ${underNode ? `/usr/local/bin/node /x/${program}.js` : program}`;
    });
    return { status: 0, stdout: lines.join("\n") + "\n", stderr: "" };
  };
}
const feed = (id: string, text: string): void => { managerOf(piece.ed).get(id)!.feed(text); };
/** Press SPC x a in the editor; the rows of the list, and the time the three keys took. */
const openList = async (ed: Editor): Promise<{ rows: Row[]; ms: number }> => {
  const at = performance.now();
  for (const key of [" ", "x", "a"]) await ed.handleKey(key);
  await sleep(30);
  return { rows: rowsOf(ed), ms: Math.round(performance.now() - at) };
};
/** Type TEXT key by key in the prompt, and answer its rows. */
const type = async (ed: Editor, text: string): Promise<Row[]> => {
  for (const ch of text) await ed.handleKey(ch);
  await sleep(30);
  return rowsOf(ed);
};
const AGENTS = (): { id: string; "output-ago": number | null }[] => plain(executeTlisp(piece.ed, "(agent-of-terminal)")) as { id: string; "output-ago": number | null }[];

describe("#811 piece 2 — the rows of the list, in the editor of the process", () => {
  beforeEach(() => {
    // the module of the list: absent on the code before the piece
    executeTlisp(piece.ed, "(require-module editor/agents/list)");
  });

  test("C-2 a terminal whose shell runs a program named claude is ONE row of the list: its value is the id of its terminal, its display the agent, its state and its folder; a terminal that runs a shell alone is no row; with no view the annotation is empty; the prompt is `Agent: `", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    await terminalIn(join(piece.work, "alpha"));
    const claude = await withStandIn();
    const { rows } = await openList(ed);
    expect(shown(ed)).toMatchObject({ mode: "mx", active: true });
    expect(plain(executeTlisp(ed, '(hashmap-get (minibuffer-state-get) "prompt")'))).toBe("Agent: ");
    expect(rows).toEqual([{ value: claude, display: `claude  idle  ${join(piece.work, "one")}`, annotation: "" }]);
    await ed.handleKey("C-g");
    expect(shown(ed).active).toBe(false);
  });

  test("C-8 the agent answers `output-ago`: the milliseconds since the last output of its terminal, a number", { timeout: 60_000 }, async () => {
    const claude = await withStandIn();
    const agent = plain(executeTlisp(piece.ed, `(agent-of-terminal ${JSON.stringify(claude)})`)) as Record<string, unknown>;
    // (session since piece 3 of #811: the session the agent reported through its hook, nil without a report)
    expect(Object.keys(agent).sort()).toEqual(["agent", "alive", "folder", "id", "label", "output-ago", "session", "status", "title"]);
    expect(typeof agent["output-ago"]).toBe("number");
    expect(agent["session"]).toBeNull();
  });

  test("C-2 the rows are the most recent activity FIRST: the terminal that wrote last, then the other, and one that never wrote is last; each row is the agent its terminal runs", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const first = await terminalIn(join(piece.work, "alpha"));
    const second = await terminalIn(join(piece.work, "beta"));
    const never = await silentTerminal();
    tableOf([first, "claude"], [second, "codex", true], [never, "gemini"]);
    // the terminal opened SECOND is the one that wrote last: the order of the list is not the order in which the
    // terminals were opened (the row read the order of their opening as the order of the list once: the sort was
    // asked on the rows, which hold no time, and this row saw nothing)
    await sleep(200);
    run(second, "echo written-last");
    await waitFor(() => screenOf(second), (text) => text.includes("written-last"), "the line on the screen of the second");
    await sleep(200);
    const agents = AGENTS();
    expect(agents.length).toBe(3);
    const agoOf = Object.fromEntries(agents.map((agent) => [agent.id, agent["output-ago"]]));
    expect(agoOf[never]).toBeNull();
    expect((agoOf[second] as number) < (agoOf[first] as number)).toBe(true);
    const { rows } = await openList(ed);
    expect(rows.map((row) => row.value)).toEqual([second, first, never]);
    expect(displays(rows)).toEqual([`codex  idle  ${join(piece.work, "beta")}`, `claude  idle  ${join(piece.work, "alpha")}`, `gemini  idle  ${piece.work}`]);
  });

  test("C-2 the annotation is the name of the VIEW of the terminal; the state of a row is the state of its agent", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const busy = await terminalIn(join(piece.work, "alpha"));
    const quiet = await terminalIn(join(piece.work, "beta"));
    tableOf([busy, "claude"], [quiet, "claude"]);
    viewOf(busy, "*terminal*<7>");
    viewOf(quiet, "*terminal*<8>");
    // the title a program sets on its terminal is read first: a braille glyph and a blank is a turn in progress
    feed(busy, `\x1b]0;${BUSY_TITLE}\x07`);
    await sleep(100);
    const { rows } = await openList(ed);
    const byId = Object.fromEntries(rows.map((row) => [row.value, row]));
    expect(byId[busy]).toEqual({ value: busy, display: `claude  working  ${join(piece.work, "alpha")}`, annotation: "*terminal*<7>" });
    expect(byId[quiet]).toEqual({ value: quiet, display: `claude  idle  ${join(piece.work, "beta")}`, annotation: "*terminal*<8>" });
  });

  test("C-2 typing narrows across the agent, the state and the folder at once (the words in any order); `&` narrows the annotation; Backspace widens", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const a = await terminalIn(join(piece.work, "alpha"));
    const b = await terminalIn(join(piece.work, "beta"));
    const c = await terminalIn(join(piece.work, "alpha"));
    tableOf([a, "claude"], [b, "tm"], [c, "codex", true]);
    // claude reads a braille glyph in its title as a turn in progress; the manifest of the test names `tm` and reads `x `
    executeTlisp(ed, `(defvar tm-manifest (hashmap "program" "tm" "aliases" (list "tm-agent") "source" "a row" "rules" (list (hashmap "id" "title-working" "state" "working" "priority" 1100 "region" "title" "regex" (list "^x ") "regex-flags" (list "")))))`);
    executeTlisp(ed, "(agent-manifests-set (cons tm-manifest editor/agents/state/agent-manifests))");
    // the titles are set one after the other, a pause between two: an output of a terminal is the last thing it
    // wrote, a title included — so b wrote last, then a, then c (the row reads the fact before it reads the list)
    feed(c, "\x1b]0;c\x07");
    await sleep(60);
    feed(a, `\x1b]0;${BUSY_TITLE}\x07`);
    await sleep(60);
    feed(b, "\x1b]0;x busy\x07");
    await sleep(100);
    const written = Object.fromEntries(AGENTS().map((agent) => [agent.id, agent["output-ago"] as number]));
    expect((written[b] as number) < (written[a] as number) && (written[a] as number) < (written[c] as number)).toBe(true);
    expect(displays((await openList(ed)).rows)).toEqual([`tm  working  ${join(piece.work, "beta")}`, `claude  working  ${join(piece.work, "alpha")}`, `codex  idle  ${join(piece.work, "alpha")}`]);
    expect(displays(await type(ed, "alpha"))).toEqual([`claude  working  ${join(piece.work, "alpha")}`, `codex  idle  ${join(piece.work, "alpha")}`]);
    expect(displays(await type(ed, " id"))).toEqual([`codex  idle  ${join(piece.work, "alpha")}`]);
    expect(await type(ed, "zz")).toHaveLength(0);
    expect(await type(ed, "\x7f\x7f")).toHaveLength(1);
    await ed.handleKey("C-g");
    await openList(ed);
    expect(displays(await type(ed, "working claude"))).toEqual([`claude  working  ${join(piece.work, "alpha")}`]);
    await ed.handleKey("C-g");
    viewOf(a, "*terminal*<9>");
    await openList(ed);
    expect((await type(ed, "&<9>")).map((row) => row.value)).toEqual([a]);
  });

  test("C-3 with no agent: the message `No agent runs in a terminal`, and no prompt opens", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    await terminalIn(join(piece.work, "alpha"));
    executeTlisp(ed, '(message "before")');
    const { rows } = await openList(ed);
    expect(rows).toHaveLength(0);
    expect(shown(ed).active).toBe(false);
    expect(shown(ed).mode).toBe("normal");
    expect(status(ed)).toBe("No agent runs in a terminal");
  });

  test("C-4 the preview: behind the prompt the view of the terminal of the selected row, up to date, its last line the last row of the window; the view follows what the program writes", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const agent = await terminalIn(join(piece.work, "alpha"));
    tableOf([agent, "claude"]);
    const view = viewOf(agent);
    run(agent, "echo before-the-list");
    await waitFor(() => screenOf(agent), (text) => text.includes("before-the-list"), "the line on the screen of the terminal");
    await sleep(200);
    const { rows } = await openList(ed);
    expect(rows.map((row) => row.value)).toEqual([agent]);
    const state = shown(ed);
    expect(state.buffer).toBe(view);
    expect(state.mode).toBe("mx");
    expect(state.active).toBe(true);
    expect(state.text).toContain("before-the-list");
    expect(state.line + 1).toBe(state.count);
    // the program writes while the list is open: a key in the prompt brings the view up to date
    executeTlisp(ed, `(shell-send ${JSON.stringify(agent)} "echo while-open\\r")`);
    await waitFor(() => screenOf(agent), (text) => text.includes("while-open"), "the line written while the list is open");
    await type(ed, "c");
    expect(shown(ed).text).toContain("while-open");
  });

  test("C-4 a terminal with no view shows nothing: the buffer of the opening stays behind the prompt", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const agent = await withStandIn();
    const before = shown(ed);
    const { rows } = await openList(ed);
    expect(rows.map((row) => row.value)).toEqual([agent]);
    const after = shown(ed);
    expect(after.buffer).toBe(before.buffer);
    expect(after.text).toBe(before.text);
  });

  test("C-4 from a row whose terminal has a view to a row whose terminal has none: the buffer of the opening is back behind the prompt, not the view of the row before; back to the first: the view again", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const bare = await terminalIn(join(piece.work, "alpha"));
    const seen = await terminalIn(join(piece.work, "beta"));
    tableOf([bare, "claude"], [seen, "codex"]);
    const view = viewOf(seen);
    const atOpening = shown(ed).buffer;
    // the terminal opened last wrote last: its row is the first, and it has the view
    const { rows } = await openList(ed);
    expect(rows.map((row) => [row.value, row.annotation])).toEqual([[seen, view], [bare, ""]]);
    expect(shown(ed).buffer).toBe(view);
    await ed.handleKey("Down");
    expect(shown(ed).buffer).toBe(atOpening);
    await ed.handleKey("Up");
    expect(shown(ed).buffer).toBe(view);
  });

  test("C-4 the view of a terminal killed while the list is open: the row stays, its preview shows the buffer of the opening, and nothing throws (the annotations of the rows were built at the opening: they are re-read when the input changes)", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const seen = await terminalIn(join(piece.work, "alpha"));
    const bare = await terminalIn(join(piece.work, "beta"));
    tableOf([seen, "claude"], [bare, "codex"]);
    const view = viewOf(seen);
    const atOpening = shown(ed).buffer;
    await openList(ed);
    // bare was opened last and wrote last: its row is the first, and it has no view
    expect(shown(ed).buffer).toBe(atOpening);
    // the row of seen, whose view is there
    await ed.handleKey("Down");
    expect(shown(ed).buffer).toBe(view);
    // the buffer of the view is killed under the prompt (the terminal keeps running)
    executeTlisp(ed, `(kill-buffer ${JSON.stringify(view)})`);
    await ed.handleKey("Down");
    // whatever row the selection is on now, its preview shows nothing and the place of the opening is back
    expect(shown(ed).buffer).toBe(atOpening);
    // the annotations of the rows were built at the opening: they are re-read when the input changes (a word and
    // Backspace: the rows are annotated again, and the view that is gone names nothing)
    await type(ed, "x");
    expect(await type(ed, "\x7f")).toHaveLength(2);
    const after = shown(ed);
    expect([after.buffer, after.active, after.mode, rowsOf(ed).map((row) => [row.value, row.annotation])]).toEqual([atOpening, true, "mx", [[bare, ""], [seen, ""]]]);
    expect(plain(executeTlisp(ed, `(shell-alive-p ${JSON.stringify(seen)})`))).toBe(true);
    await ed.handleKey("C-g");
    expect(shown(ed).active).toBe(false);
  });

  test("C-5 C-g leaves the buffer, the cursor and the top of the opening, and the recency of every buffer but the view is as it was; with no row selected the buffer of the opening is back; a prompt opened over the list gives the place back first", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const agent = await terminalIn(join(piece.work, "alpha"));
    tableOf([agent, "claude"]);
    const view = viewOf(agent);
    executeTlisp(ed, "(progn (cursor-move 20 3) (viewport-top-set 5))");
    const before = { ...shown(ed), recency: orderOf(ed) };
    expect(before.line).toBe(20);
    expect(before.top).toBe(5);
    await openList(ed);
    expect(shown(ed).buffer).toBe(view);
    await ed.handleKey("C-g");
    const after = { ...shown(ed), recency: orderOf(ed) };
    expect(after).toMatchObject({ buffer: before.buffer, mode: "normal", line: 20, column: 3, top: 5, active: false });
    // the recency of every buffer but the view is as it was: the return switches without raising the buffer of
    // the opening. (The view alone rises: it is written to while it is shown, as any buffer that is written to
    // — RECORD-811-the-list-of-the-agents, M-10.)
    expect(after.recency.filter(([name]) => name !== view)).toEqual(before.recency.filter(([name]) => name !== view));
    // with NO row selected (a word no row holds) the buffer of the opening is back; a row again: the view again
    await openList(ed);
    expect((await type(ed, "zz")).length).toBe(0);
    expect(shown(ed).buffer).toBe(before.buffer);
    expect((await type(ed, "\x7f\x7f")).length).toBe(1);
    expect(shown(ed).buffer).toBe(view);
    await ed.handleKey("C-g");
    expect(shown(ed)).toMatchObject({ buffer: before.buffer, line: 20, column: 3, top: 5, active: false });
    // a prompt opened OVER the list: the buffer of the opening is back first. (Its own C-g is not pressed here: a
    // prompt opened over another leaves the editor in the mode mx when it closes, before this piece as after it
    // — RECORD-811-the-list-of-the-agents, M-8.)
    await openList(ed);
    expect(shown(ed).buffer).toBe(view);
    executeTlisp(ed, "(switch-buffer)");
    expect([shown(ed).buffer, shown(ed).active, plain(executeTlisp(ed, '(hashmap-get (minibuffer-state-get) "prompt")'))]).toEqual([before.buffer, true, "Switch to buffer: "]);
  });

  test("C-5 the stack: a list whose preview changes the buffer shown returns from it on C-g, on Enter and under another prompt — the buffer, the cursor and the top; the accept function starts from the buffer of the opening", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    executeTlisp(ed, '(defun probe-table (input action) (if (string= action "metadata") (hashmap "category" "probe" "preview" "probe-preview") (list (hashmap "value" "x" "display" "x"))))');
    executeTlisp(ed, '(defun probe-preview (value) (buffer-switch-silent "*Messages*"))');
    executeTlisp(ed, "(defvar probe-accepted nil)");
    executeTlisp(ed, '(defun probe-accept (value) (setq probe-accepted (buffer-current)))');
    executeTlisp(ed, "(progn (cursor-move 3 2) (viewport-top-set 2))");
    const atOpening = shown(ed).buffer;
    expect(atOpening).not.toBe("*Messages*");
    executeTlisp(ed, '(completing-read "Probe: " "probe-table" nil t "" "probe-history" "probe-accept")');
    expect(shown(ed).buffer).toBe("*Messages*");
    await ed.handleKey("C-g");
    expect(shown(ed)).toMatchObject({ buffer: atOpening, line: 3, column: 2, top: 2, active: false });
    executeTlisp(ed, '(completing-read "Probe: " "probe-table" nil t "" "probe-history" "probe-accept")');
    await ed.handleKey("Enter");
    expect([shown(ed).buffer, plain(executeTlisp(ed, "probe-accepted"))]).toEqual([atOpening, atOpening]);
    executeTlisp(ed, '(completing-read "Probe: " "probe-table" nil t "" "probe-history" "probe-accept")');
    // a prompt opened over the list: the place is given back first (its own C-g is not pressed: M-8 of the record)
    executeTlisp(ed, '(completing-read "Over: " "minibuffer-empty-table" nil nil "" "probe-history" "probe-accept")');
    expect([shown(ed).buffer, shown(ed).line, shown(ed).column, plain(executeTlisp(ed, '(hashmap-get (minibuffer-state-get) "prompt")'))]).toEqual([atOpening, 3, 2, "Over: "]);
  });

  test("C-5 the stack: a preview that answers nil (it has nothing to show) gives the place of the opening back; and when the buffer of the opening is killed while the prompt is open, C-g closes the prompt and nothing throws", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    executeTlisp(ed, '(defun probe-nil-table (input action) (if (string= action "metadata") (hashmap "category" "probe" "preview" "probe-nil-preview") (list (hashmap "value" "x" "display" "x"))))');
    executeTlisp(ed, '(defun probe-nil-preview (value) nil)');
    executeTlisp(ed, '(defun probe-table (input action) (if (string= action "metadata") (hashmap "category" "probe" "preview" "probe-preview") (list (hashmap "value" "x" "display" "x"))))');
    executeTlisp(ed, '(defun probe-preview (value) (buffer-switch-silent "*Messages*"))');
    executeTlisp(ed, "(defvar probe-accepted nil)");
    executeTlisp(ed, '(defun probe-accept (value) (setq probe-accepted (buffer-current)))');
    executeTlisp(ed, "(progn (cursor-move 5 1) (viewport-top-set 2))");
    const atOpening = shown(ed).buffer;
    executeTlisp(ed, '(completing-read "Nothing: " "probe-nil-table" nil t "" "probe-history" "probe-accept")');
    // the preview of the first row was asked, and answered nil: the place of the opening is back and the prompt is open
    expect(shown(ed)).toMatchObject({ buffer: atOpening, line: 5, column: 1, top: 2, active: true });
    await ed.handleKey("Enter");
    expect(plain(executeTlisp(ed, "probe-accepted"))).toBe(atOpening);
    // a preview that shows another buffer, and the buffer of the opening is killed under the prompt
    executeTlisp(ed, '(completing-read "Probe: " "probe-table" nil t "" "probe-history" "probe-accept")');
    expect(shown(ed).buffer).toBe("*Messages*");
    executeTlisp(ed, `(kill-buffer ${JSON.stringify(atOpening)})`);
    await ed.handleKey("C-g");
    expect([shown(ed).active, shown(ed).mode]).toEqual([false, "normal"]);
  });

  test("C-6 Enter gives the keys to the terminal of the row: the terminal mode, the buffer of the opening; a word no row holds picks nothing; a terminal that ended while the list was open starts nothing", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const agent = await terminalIn(join(piece.work, "alpha"));
    tableOf([agent, "claude"]);
    const atOpening = shown(ed).buffer;
    await openList(ed);
    // a word no row holds: Enter picks nothing (a match is required) and the list stays open
    expect(await type(ed, "zz")).toHaveLength(0);
    await ed.handleKey("Enter");
    expect([shown(ed).active, shown(ed).mode, plain(executeTlisp(ed, "(shell-active-terminal-id)"))]).toEqual([true, "mx", null]);
    expect(await type(ed, "\x7f\x7f")).toHaveLength(1);
    await ed.handleKey("Enter");
    expect([shown(ed).mode, shown(ed).active, shown(ed).buffer, plain(executeTlisp(ed, "(shell-active-terminal-id)"))]).toEqual(["terminal", false, atOpening, agent]);
    executeTlisp(ed, "(shell-exit)");
    // the list is open again, and the terminal ends
    await openList(ed);
    executeTlisp(ed, `(shell-kill ${JSON.stringify(agent)})`);
    opened.splice(opened.indexOf(agent), 1);
    await ed.handleKey("Enter");
    expect(shown(ed).mode).toBe("normal");
    expect(plain(executeTlisp(ed, "(shell-active-terminal-id)"))).toBeNull();
    expect(status(ed)).toContain("No terminal is running");
  });

  test("C-7 the table of processes is read ONCE, when the list opens, and by NO key of the prompt; no timer runs while the list is open; the time of one opening is printed", { timeout: 60_000 }, async () => {
    const ed = piece.ed;
    const a = await terminalIn(join(piece.work, "alpha"));
    const b = await terminalIn(join(piece.work, "beta"));
    tableOf([a, "claude"], [b, "codex"]);
    reads = 0;
    const first = await openList(ed);
    for (const key of ["c", "l", "a", "\x7f", "Up", "Down", "Left", "Right"]) await ed.handleKey(key);
    expect(reads).toBe(1);
    await sleep(1500);
    expect(reads).toBe(1);
    await ed.handleKey("C-g");
    expect(reads).toBe(1);
    const second = await openList(ed);
    expect(reads).toBe(2);
    console.log(`C-7 the opening of the list with two agents: ${first.ms} ms, and ${second.ms} ms at its second opening (eight keys typed in the prompt between the two: no read; 1.5 s open: no read); the lock of the machine is read beside it in the record`);
    expect(second.rows).toHaveLength(2);
  });
});

describe("#811 piece 2 — the list through the REAL client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "l811c-home-"));
    vault = mkdtempSync(join(tmpdir(), "l811c-vault-"));
    mkdirSync(join(vault, "bin"));
    symlinkSync("/bin/sleep", join(vault, "bin", "claude"));
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    previousCwd = process.cwd();
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("agent-list-811c"), true);
    await server.start();
  });
  afterEach(async () => {
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
      server = undefined;
      if (previousCwd) process.chdir(previousCwd);
    } finally {
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      if (envBefore.shell === undefined) delete process.env.SHELL;
      else process.env.SHELL = envBefore.shell;
      if (home) rmSync(home, { recursive: true, force: true });
      if (vault) rmSync(vault, { recursive: true, force: true });
    }
  });

  /** The editor with a file open and a terminal whose shell runs a program named claude (it has its view); the client up on the file. */
  async function clientOn(): Promise<{ client: ReturnType<typeof startTuiInPty>; evalIn: (code: string) => Promise<string>; agent: string; rowsOf: (frame: { text: string }) => string[]; type: (text: string) => Promise<void>; openThrough: (what: string) => Promise<{ text: string }> }> {
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    writeFileSync(join(vault!, "note.txt"), "Some plain text here.\nsecond line\n");
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const evalIn = async (code: string): Promise<string> => String(plain(await (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code })));
    // the terminal is started the way a person starts one (SPC !): it has its view
    const agent = await evalIn("(shell-start)");
    expect(agent.startsWith("term-")).toBe(true);
    // The command is typed by its path from the folder of the shell (the vault), never by its absolute path. The
    // terminal is 80 cells wide: it was started through the observer, before the TUI client was attached, and a
    // terminal is 80 x 24 until a size is given. `sh-3.2$ <the temp folder>/l811c-vault-xxxxxx/bin/claude 60` is cut inside `bin/claude 60`
    // when the temp folder is 40 to 51 bytes long, and the row asks for those words on ONE row (#889: green under
    // a short private temp folder, red under the temp folder of the account, 48 bytes; RECORD-889).
    await evalIn(`(shell-send ${lisp(agent)} ${lisp("bin/claude 60\r")})`);
    await evalIn("(shell-exit)");
    for (let i = 0; i < 60 && (await evalIn("(length (agent-of-terminal))")) !== "1"; i++) await sleep(250);
    expect(await evalIn("(length (agent-of-terminal))")).toBe("1");
    await evalIn(`(find-file "${join(vault!, "note.txt")}")`);
    // the setup proves itself: the editor is on the file
    expect(await evalIn("(buffer-current)")).toContain("note.txt");
    const client = startTuiInPty(sockPath, home!, COLS, ROWS);
    const rowsOf = (frame: { text: string }): string[] => frame.text.split("\n").map((row) => row.trimEnd());
    const mark0 = client.mark();
    await client.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("Some plain text here."), "the file on the screen", mark0, 40_000);
    await client.takeKeys();
    const type = async (text: string): Promise<void> => { for (const ch of text) { client.write(ch); await sleep(40); } };
    /** The list opened by the three keys `SPC`, `x`, `a`, each followed by the frame it draws — the popup after the
     * space bar, the popup after `x`, the list after `a`: the pause a keyboard makes between two keys. */
    const openThrough = async (what: string): Promise<{ text: string }> => {
      for (const [key, drawn] of [[" ", /leader/, "the popup after the space bar"], ["x", /agent-list/, "the popup after x"], ["a", /Agent:/, "the list"]] as [string, RegExp, string][]) {
        client.write(key);
        await client.waitForFrame((f) => drawn.test(f.text), `${what}: ${drawn}`, client.mark(), 20_000);
      }
      return client.frame();
    };
    return { client, evalIn, agent, rowsOf, type, openThrough };
  }

  test("C-1 after `SPC x` the popup lists `a : agent-list`; `SPC x a` opens the list through the real client at every cut a keyboard makes (`SPC x` then `a`; `SPC`, `x`, `a`)", { timeout: 180_000 }, async () => {
    const made = await clientOn();
    const { client, rowsOf } = made;
    try {
      let mark = client.mark();
      client.write(" ");
      const afterSpace = await client.waitForFrame((f) => /prefix/.test(f.text), "the popup after the space bar", mark, 20_000);
      expect(afterSpace.text).toMatch(/(?<![A-Za-z0-9-])x\s*:\s*prefix/);
      mark = client.mark();
      client.write("x");
      const afterX = await client.waitForFrame((f) => f.text.includes("switch-buffer"), "the popup after SPC x", mark, 20_000);
      const text = rowsOf(afterX).join("\n");
      expect(new RegExp("(?<![A-Za-z0-9-])a\\s*:\\s*agent-list(?![A-Za-z0-9-])").test(text)).toBe(true);
      expect(new RegExp("(?<![A-Za-z0-9-])b\\s*:\\s*switch-buffer(?![A-Za-z0-9-])").test(text)).toBe(true);
      mark = client.mark();
      client.write("\x1b");
      await client.waitForFrame((f) => !f.text.includes("switch-buffer"), "the popup closed by Escape", mark, 20_000);
      await client.takeKeys();
      // a key is its BYTE here: the space bar is " ". Two ways a keyboard sends the three keys, each key followed
      // by the frame it draws. (The three keys in ONE write run as three keys of their own through the client, for
      // ` x a` as for the existing ` x b`: measured, RECORD-811-the-list-of-the-agents M-7; not of this piece.)
      for (const name of ["SPC, x, a", "SPC x, then a"]) {
        mark = client.mark();
        let frame: { text: string };
        if (name === "SPC, x, a") {
          frame = await made.openThrough(name);
        } else {
          client.write(" x");
          await client.waitForFrame((f) => f.text.includes("agent-list"), `${name}: the popup after SPC x`, mark, 20_000);
          client.write("a");
          frame = await client.waitForFrame((f) => f.text.includes("Agent:"), `${name}: the list`, client.mark(), 20_000);
        }
        expect(vault !== undefined && frame.text.includes(vault), name).toBe(true);
        mark = client.mark();
        client.write("\x07");
        await client.waitForFrame((f) => !f.text.includes("Agent:"), `the list closed by C-g after ${name}`, mark, 20_000);
        await client.takeKeys();
      }
    } finally {
      await client.stop();
    }
  });

  test("C-4, C-5, C-6 through the real client: the view of the terminal behind the prompt, C-g the file as it was, Enter the terminal", { timeout: 180_000 }, async () => {
    const made = await clientOn();
    const { client, rowsOf, type, evalIn, agent } = made;
    try {
      let mark = client.mark();
      const list = await made.openThrough("the list");
      const rows = rowsOf(list);
      const promptAt = rows.findIndex((row) => row.startsWith("Agent:"));
      expect(promptAt).toBeGreaterThan(0);
      // the row of the one agent: the agent and its folder; the view behind the prompt (the command typed in its shell).
      // What this row still depends on: the row of the agent is ONE row of a screen of 120 cells (`claude  idle  <the
      // real path of the vault>  *terminal*`): a temp folder of 80 bytes or more cuts the PATH itself in two, and
      // this row is red then (#889: green at 79 bytes, red at 80; RECORD-889). The 80 holds where the real path of the
      // vault is 8 bytes longer than the temp folder, as on macOS (`/tmp` is `/private/tmp`, and the folder of the
      // account the same): the row is 14 cells and the path 27 more than the folder, in a screen of 120.
      expect(rows.slice(promptAt + 1, -1).some((row) => row.includes("claude") && row.includes(vault!))).toBe(true);
      // (the command is 13 cells, 21 with the prompt of its shell: one row of the terminal of 80 cells, and of the
      // view, whatever the length of the temp folder — #889)
      expect(rows.some((row) => row.includes("bin/claude 60")) && rows.some((row) => row.includes("sh-3.2$")), JSON.stringify(rows.filter((row) => row.trim() !== ""))).toBe(true);
      // C-g: the file is back
      mark = client.mark();
      client.write("\x07");
      const back = await client.waitForFrame((f) => f.text.includes("Some plain text here.") && !f.text.includes("Agent:"), "the file after C-g", mark, 20_000);
      expect(back.text).not.toContain("bin/claude 60");
      expect(await evalIn("(buffer-current)")).toContain("note.txt");
      // the list narrows as in any prompt, and widens again
      mark = client.mark();
      await made.openThrough("the list again");
      await type("zz");
      await client.waitForFrame((f) => f.text.includes("No match"), "no match", client.mark(), 20_000);
      await type("\x7f\x7f");
      await client.waitForFrame((f) => !f.text.includes("No match"), "the row again", client.mark(), 20_000);
      // Enter: the keys go to the terminal
      mark = client.mark();
      client.write("\r");
      await client.waitForFrame((f) => /TERMINAL/.test(f.text), "the terminal mode after Enter", mark, 20_000);
      expect([await evalIn("(editor-mode)"), await evalIn("(shell-active-terminal-id)")]).toEqual(["terminal", agent]);
    } finally {
      await client.stop();
    }
  });
});

describe("#811 piece 2 — the reference and the inventories", () => {
  const REFERENCE = join(REPO, "docs/tmax/tlisp.texinfo");
  const MANUAL = join(REPO, "docs/tmax/tmax.texinfo");
  const flat = (text: string): string => text.replace(/\s+/g, " ");
  /** The text of an entry of the reference: its first line and its block up to `@end deffn`, one blank between two words. */
  const entry = (source: string, kind: string, name: string): string => {
    const at = source.indexOf(`@deffn ${kind} ${name}`);
    if (at < 0) return "";
    return flat(source.slice(at, source.indexOf("\n@end deffn", at)));
  };
  const NAMES: [string, string][] = [["Command", "agent-list"], ["Function", "agent-list-table"], ["Function", "agent-list-preview"], ["Function", "agent-list-accept"], ["Function", "agent-list-annotation"], ["Function", "terminal-view-preview"]];

  test("C-9 the reference has an entry for each of the six callables, and the .info is built from it; the entry of agent-of-terminal names output-ago", () => {
    const source = readFileSync(REFERENCE, "utf8");
    const info = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8");
    for (const [kind, name] of NAMES) {
      expect([kind, name, entry(source, kind, name).length > 40]).toEqual([kind, name, true]);
      // the BUILT manual holds the entry under the head of its line in the source (@r{…} unwrapped)
      const args = new RegExp(`^@deffn ${kind} ${name}(.*)$`, "m").exec(source)![1]!.trim().replace(/@r\{([^}]*)\}/g, "$1");
      expect([name, info.includes(` -- ${kind}: ${name}${args ? ` ${args}` : ""}\n`)]).toEqual([name, true]);
    }
    const agent = entry(source, "Function", "agent-of-terminal");
    expect(agent).toMatch(/@code\{alive\} \(whether the shell of the terminal runs\), @code\{title\}/);
    expect(agent).toMatch(/@code\{output-ago\} \(the milliseconds since the last output of the terminal, or @code\{nil\} when it never wrote/);
    expect(entry(source, "Command", "agent-list")).toMatch(/read once, when the list opens/);
    expect(entry(source, "Function", "terminal-view-preview")).toMatch(/the mode of the editor stays\./);
  });

  test("C-9 the examples of the six entries answer what they say, in a fresh editor", { timeout: 60_000 }, async () => {
    const made = await createEditorFixture({ initialContent: "a note\n" });
    const ed = made.editor;
    try {
      expect(plain(executeTlisp(ed, '(hashmap-get (agent-list-table "" "metadata") "category")'))).toBe("agent");
      expect(plain(executeTlisp(ed, '(hashmap-get (agent-list-table "" "metadata") "preview")'))).toBe("agent-list-preview");
      expect(plain(executeTlisp(ed, '(agent-list-table "" "all-completions")'))).toEqual([]);
      expect(plain(executeTlisp(ed, '(agent-list-preview "term-no-such-one")'))).toBeNull();
      expect(plain(executeTlisp(ed, '(agent-list-accept "term-no-such-one")'))).toBeNull();
      expect(plain(executeTlisp(ed, '(agent-list-annotation (hashmap "metadata" (hashmap "id" "term-no-such-one")))'))).toBe("");
      expect(plain(executeTlisp(ed, '(terminal-view-preview "term-no-such-one")'))).toBeNull();
    } finally {
      made.dispose();
    }
  });

  test("C-9 the manual of the editor: the key in the table of SPC x, a section of its own in the menu, and the .info says the same", () => {
    const source = readFileSync(MANUAL, "utf8");
    const built = readFileSync(join(REPO, "docs/tmax/tmax.info"), "utf8").replace(/\s+/g, " ");
    const key = flat(source.slice(source.indexOf("@item @kbd{SPC x a}\n"), source.indexOf("@item @kbd{SPC x b}\n")));
    expect(key).toMatch(/Open the list of the agents that run in the terminals of the editor \(@code\{agent-list\}, @ref\{The List of the Agents\}\)/);
    expect(key).toMatch(/@kbd\{Enter\} gives the keys to that terminal and @kbd\{C-g\} leaves the editor as it was\. With no agent the status line says @samp\{No agent runs in a terminal\}/);
    expect(source).toMatch(/^\* The List of the Agents::  The agents that run in the terminals of the editor: SPC x a\.$/m);
    const at = source.indexOf("@node The List of the Agents\n@section The List of the Agents\n");
    expect(at).toBeGreaterThan(0);
    const section = flat(source.slice(at, source.indexOf("\n@node ", at + 10)));
    expect(section).toMatch(/@kbd\{SPC x a\} opens the list of the agents that run now \(@code\{agent-list\}\), the way @kbd\{SPC x b\} lists the buffers/);
    expect(section).toMatch(/the one that wrote last first/);
    expect(section).toMatch(/The agents are read once, when the list opens/);
    expect(section).toMatch(/A terminal whose agent ended is no agent and is not in the list/);
    for (const sentence of ["Node: The List of the Agents, Next: The Buffer of the Agents, Prev: The View of a Terminal", "Open the list of the agents that run in the terminals of the editor", "No agent runs in a terminal", "the agents are read once, when the list opens"]) {
      expect(built.toLowerCase().includes(sentence.toLowerCase()), sentence).toBe(true);
    }
  });

  test("C-9 the inventories: the six callables are known to the editor, each in the module that defines it; agent-list is the command and the key is its binding", { timeout: 60_000 }, async () => {
    const made = await createEditorFixture({ initialContent: "a note\n" });
    const ed = made.editor;
    try {
      // what the inventory answers of a callable: its name, the FIRST line of its docstring, its bindings, whether
      // it is a command, and its module
      const details = plain(executeTlisp(ed, '(mapcar (lambda (d) (list (hashmap-get d "name") (hashmap-get d "documentation") (hashmap-get d "bindings") (hashmap-get d "interactive") (hashmap-get d "module"))) (filter (lambda (d) (or (string-prefix-p "agent-list" (hashmap-get d "name")) (equal (hashmap-get d "name") "terminal-view-preview"))) (callable-command-details)))')) as [string, string, string[], boolean, string][];
      expect(details.map((detail) => detail[0]).sort()).toEqual(NAMES.map(([, name]) => name).sort());
      for (const [name, documentation, bindings, interactive, module] of details) {
        expect(documentation.length, name).toBeGreaterThan(20);
        expect([bindings, interactive, module], name).toEqual([name === "agent-list" ? ["SPC x a"] : [], name === "agent-list", name === "terminal-view-preview" ? "editor/commands/shell" : "editor/agents/list"]);
      }
      expect(String(plain(executeTlisp(ed, '(key-binding-resolve "SPC x a")')))).toContain("agent-list");
    } finally {
      made.dispose();
    }
  });
});
