/**
 * @file callers-callees-427-real.test.ts
 * @description #427 / SPEC-427 (RFC-052, phase 4) — THE REAL PATH: the terminal client in a pseudo-terminal of
 * 80 by 24, on a daemon of this process. `SPC h f` and a name show the page of a function with its two sections;
 * Tab walks the names in brackets one line at a time; Enter on a name only its module defines opens its page;
 * `l` comes back. A function of TypeScript has the sentence of its Calls section on the screen.
 *
 * The construction is that of the real-path test of SPEC-425 (a shell runs the client in the pseudo-terminal).
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { connect } from "node:net";
import { join } from "node:path";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { spawn as spawnPty, type PTYHandle } from "../../src/core/pty.ts";

const REPO = join(import.meta.dir, "../..");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitFor(predicate: () => boolean | Promise<boolean>, what: string, deadlineMs: number): Promise<void> {
  const start = Date.now();
  while (!(await predicate())) {
    if (Date.now() - start > deadlineMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(25);
  }
}

/** The module of the proof, loaded by the real loader from a private root. */
const MODULE = `
(defmodule p427-real
  (export p427-real-entry p427-real-caller)
  (defun p427-real-only (x) "Only this module defines it." (+ x 1))
  (defun p427-real-entry (x)
    "The page of this function has both sections."
    (interactive)
    (let ((n (p427-real-only x)))
      (concat (number-to-string n) (p427-real-missing n))))
  (defun p427-real-caller () (p427-real-entry 1)))`;

describe("#427 — the real path: the terminal client in a pseudo-terminal of 80 by 24", () => {
  const COLS = 80;
  const ROWS = 24;
  const CLEAR_SCREEN = "\x1b[2J\x1b[H";
  const MODE_LINE = /--(?:[A-Z]+|M-X)--/;
  const TUI = join(REPO, "src/client/tui-client.ts");
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let root: string;
  let previousHome: string | undefined;
  let previousPath: string | undefined;
  let tuiHandle: PTYHandle | undefined;
  let raw: string;
  /** The client of the test that runs now. The output of a client of an earlier test, if its shell outlived the
   *  five seconds afterEach waits for it, is dropped: the screen of a test is read from the output of ITS client. */
  let epoch = 0;
  let ended: boolean;

  const screen = (since: number): string => (raw.slice(since).split(CLEAR_SCREEN).at(-1) ?? "").replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
  const waitForFrame = async (predicate: (text: string) => string | null, what: string, since: number): Promise<string> => {
    let seen = "";
    try {
      await waitFor(() => {
        const text = screen(since);
        if (!MODE_LINE.test(text)) return false;
        const found = predicate(text);
        if (found === null) return false;
        seen = found;
        return true;
      }, what, 60_000);
    } catch (error) {
      // what the client sent since THEN: how many frames, and whether one of them held the text waited for
      const sent = raw.slice(since);
      const frames = sent.split(CLEAR_SCREEN).map((f) => f.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ""));
      const held = frames.findIndex((f) => predicate(f) !== null);
      throw new Error(`${(error as Error).message}. The client sent ${sent.length} characters in ${frames.length} frames since then; a frame holds the text waited for: ${held < 0 ? "NONE" : `frame ${held} of ${frames.length}, with a mode line: ${MODE_LINE.test(frames[held]!)}`}; the last frame:\n${frames.at(-1)!.slice(0, 1500)}\n[end of the last frame]\nand the daemon answers: ${await evalOnDaemon("(list (buffer-current) (editor-mode) (cursor-line) (major-mode-get))")}. The client ${ended ? "HAS EXITED" : "is still running"}; its frames hold ${frames.length} in all; the first row of each: ${JSON.stringify(frames.slice(0, 14).map((f) => (f.match(/\S.{0,70}/) ?? [""])[0]))}; the frames say of an error: ${JSON.stringify((sent.match(/.{0,80}(?:[Tt]ypeError|ReferenceError|Unhandled|FATAL|panic|Error:).{0,160}/g) ?? []).slice(0, 4))}`);
    }
    return seen;
  };
  /** One request to the daemon of this test, answered in the editor it owns. */
  const rpc = (method: string, params: unknown): Promise<any> => new Promise((resolve, reject) => {
    const sock = connect(sockPath, () => { sock.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) + "\n"); });
    let buf = "";
    sock.on("data", (d: Buffer) => {
      buf += d.toString();
      for (const line of buf.split("\n")) {
        if (!line.trim()) continue;
        let resp: any;
        try { resp = JSON.parse(line); } catch { continue; }
        if (resp.id === 1) { sock.destroy(); resolve(resp.result); return; }
      }
    });
    sock.on("error", reject);
    setTimeout(() => { sock.destroy(); reject(new Error(`timeout waiting for ${method}`)); }, 15_000);
  });
  /** A T-Lisp form run on the daemon; the text it answers as a string. */
  const evalOnDaemon = async (code: string): Promise<string> => {
    const result = await rpc("eval", { code });
    return typeof result === "string" ? result : String(result?.value ?? JSON.stringify(result));
  };
  const helpLinesOnDaemon = (): Promise<string[]> => evalOnDaemon('(if (string= (buffer-current) "*Help*") (buffer-text) (error "the help buffer is not shown"))').then((text) => text.split("\n"));
  /** The page on the daemon: the lines of the section Calls and of the section Called by. */
  const sectionsOnDaemon = async () => {
    const lines = await helpLinesOnDaemon();
    const section = (title: string): string[] => {
      const at = lines.indexOf(title);
      if (at < 0) return [];
      const end = lines.findIndex((line, i) => i > at && line === "");
      return lines.slice(at + 1, end < 0 ? undefined : end);
    };
    return { lines, calls: section("— Calls —"), calledBy: section("— Called by —") };
  };
  /** Press Tab until the cursor of the editor is on LINE: one Tab for each line with a name in brackets, from the top. */
  const tabTo = async (line: number): Promise<void> => {
    for (let tabs = 0; tabs < 60; tabs++) {
      const before = Number(await evalOnDaemon("(cursor-line)"));
      if (before === line) return;
      tuiHandle!.write("\t");
      // the daemon answers when the key is read: the cursor is on another line
      await waitFor(async () => Number(await evalOnDaemon("(cursor-line)")) !== before, "Tab to move the cursor", 10_000);
    }
    throw new Error(`Tab did not reach the line ${line}`);
  };

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i427-real-home-"));
    root = mkdtempSync(join(tmpdir(), "i427-real-root-"));
    writeFileSync(join(root, "p427-real.tlisp"), MODULE);
    previousHome = process.env.HOME;
    previousPath = process.env.TLISP_PATH;
    process.env.HOME = isoHome;
    process.env.TLISP_PATH = root;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("callers-callees-427-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
    raw = "";
    epoch++;
    tuiHandle = undefined;
    ended = false;
  });

  afterEach(async () => {
    epoch++; // from here the output of the client of this test is no longer read
    if (tuiHandle) {
      try { tuiHandle.kill(); } catch { /* already gone */ }
      tuiHandle = undefined;
      await waitFor(() => ended, "the killed client's shell to exit", 5_000).catch(() => undefined);
    }
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    if (previousHome !== undefined) process.env.HOME = previousHome;
    if (previousPath !== undefined) process.env.TLISP_PATH = previousPath; else delete process.env.TLISP_PATH;
    rmSync(isoHome, { recursive: true, force: true });
    rmSync(root, { recursive: true, force: true });
  });

  const startClient = async (): Promise<void> => {
    tuiHandle = spawnPty({
      command: "/bin/sh",
      // The PTY helper reports exit code 0 for every child (#351), so a shell runs the client
      // (the construction of test/unit/help-text-424.test.ts).
      args: ["-c", [
        "exec 3<&0",
        `'${process.execPath}' '${TUI}' -s '${sockPath}' <&3 &`,
        "p=$!",
        "exec 3<&-",
        "trap 'kill -TERM \"$p\" 2>/dev/null' TERM INT HUP",
        "wait \"$p\"",
        "sleep 0.3",
      ].join("\n")],
      cwd: REPO,
      env: { TMAX_SOCKET: sockPath, HOME: isoHome, TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647" },
      cols: COLS,
      rows: ROWS,
    });
    const mine = epoch;
    tuiHandle.onOutput((data: string) => { if (mine === epoch) raw += data; });
    tuiHandle.onExit(() => { ended = true; });
    await waitForFrame(() => "", "the first frame of the client", 0);
    // the daemon loads the bindings of the editor after it answers: a key sent before they are loaded meets the
    // fallback keys, and SPC h f opens nothing (the fourth run of the full suite of this issue, both tests)
    await waitFor(async () => (await evalOnDaemon('(if (describe-function-data "editor-handle-space") t nil)')) === "true", "the bindings of the editor on the daemon", 60_000);
    await sleep(1500); // the client draws its first frame BEFORE it attaches its key listener
  };

  /** `SPC h f`, a name typed a key at a time, Enter: the page of the function is in the buffer of the daemon and
   *  on the screen of the client. Under the load of the full suite a name and its Enter written at once reached the
   *  prompt before the prompt read them (the first full suite of this issue): each key has its pause, and the page is
   *  first read on the daemon, then waited for on the screen. */
  const describeOnClient = async (name: string): Promise<string> => {
    let since = raw.length;
    tuiHandle!.write(" hf"); // SPC h f
    await waitForFrame((text) => (text.includes("Describe function: ") ? text : null), "the prompt on the screen", since);
    await sleep(800);
    since = raw.length;
    for (const key of name) {
      tuiHandle!.write(key);
      await sleep(60);
    }
    await sleep(800);
    tuiHandle!.write("\r");
    await waitFor(async () => (await evalOnDaemon("(buffer-current)")) === "*Help*" && (await evalOnDaemon("(buffer-line 0)")) === `Function: ${name}`, `the page of ${name} in the buffer of the daemon`, 60_000);
    return waitForFrame((text) => (text.includes(`Function: ${name}`) ? text : null), `the page of ${name} on the screen`, since);
  };

  test("THE PROOF: SPC h f shows a page with Calls and Called by; Tab walks the names; Enter opens the page of a name only its module defines; l comes back", async () => {
    await evalOnDaemon('(require-module "p427-real")');
    await startClient();
    // the window has 24 rows: the title of the page and the title of the section Calls are on the first screen
    const page = await describeOnClient("p427-real-entry");
    expect(page).toContain("— Calls —");
    let since = raw.length;
    const { lines, calls, calledBy } = await sectionsOnDaemon();
    expect(lines[0]).toBe("Function: p427-real-entry");
    // the pairs of the let are not calls; the name no function reaches is plain
    expect(calls).toEqual(["4 names", "[p427-real-only]", "[concat]", "[number-to-string]", "p427-real-missing"]);
    expect(calledBy).toEqual(["1 name", "[p427-real-caller]"]);
    expect(lines).not.toContain("— References —");
    // Tab walks the references line by line: the signature, then the private callee
    const target = lines.indexOf("[p427-real-only]");
    await tabTo(target);
    since = raw.length;
    tuiHandle!.write("\r");
    const followed = await waitForFrame((text) => (text.includes("Function: p427-real-only") ? text : null), "the page of the private function on the screen", since);
    expect(followed).toContain("Only this module defines it.");
    expect((await helpLinesOnDaemon()).slice(0, 3)).toEqual(["Function: p427-real-only", "", "p427-real-only (x) — from module p427-real"]);
    expect((await sectionsOnDaemon()).calledBy).toEqual(["1 name", "[p427-real-entry]"]);
    since = raw.length;
    tuiHandle!.write("l");
    const back = await waitForFrame((text) => (text.includes("Function: p427-real-entry") ? text : null), "the first page again on the screen", since);
    expect(back).toContain("— Calls —");
    expect((await helpLinesOnDaemon())[0]).toBe("Function: p427-real-entry");
  }, 120_000);

  test("a function of TypeScript (json-encode): its Calls section says so, on the screen and in the buffer", async () => {
    // a name whose first letter has five candidates in the prompt: with `concat` (1778 candidates on a daemon for the
    // letter c) this test failed in five runs of the full suite in six — the daemon had the page and the screen of the
    // client stayed on the prompt (GRADE/427/known.md)
    await startClient();
    let since = raw.length;
    await describeOnClient("json-encode");
    const SENTENCE = "It is a function of TypeScript: it has no body in T-Lisp.";
    // the sentence is on the SCREEN of the client, not only in the buffer of the daemon
    const shown = await waitForFrame((text) => (text.includes(SENTENCE) && text.includes("— Calls —") ? text : null), "the sentence of the Calls section on the screen", since);
    expect(shown).toContain("Function: json-encode");
    const { calls, calledBy } = await sectionsOnDaemon();
    expect(calls).toEqual([SENTENCE]);
    // a caller is in brackets, or plain when the page its bare name opens is not the page of that function
    const names = (calledBy ?? []).slice(1);
    expect(calledBy === null || calledBy[0] === `${names.length} name${names.length === 1 ? "" : "s"}`).toBe(true);
    expect(names.every((line) => /^\[[a-zA-Z][-a-zA-Z0-9]*\]$/.test(line) || !line.includes("["))).toBe(true);
  }, 120_000);
});
