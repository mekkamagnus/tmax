/**
 * @file daemon-call-guard-scripts.test.ts
 * @description #502 — the scripts of the repository that call a door of tmax. A script is
 *   not run by any test, so the guard could break one without anybody seeing it. By script,
 *   one way, and the search sees the lines of that way:
 *   - a script that starts a daemon on a socket of its own types the three private
 *     settings on every guarded call (the HOME and TMPDIR of the shell are never given
 *     to a daemon: it would read the init file and the saved workspace of the account);
 *   - a script for a person, on the editor of the person, carries `--not-private` on
 *     every guarded call;
 *   - a script whose flag stands once, in a name every call uses.
 *   The count of guarded lines is pinned by script, so a line the search no longer sees
 *   is noticed too.
 *
 *   The tests of the repository that call a door carry the three private settings
 *   themselves: they are rows of the suite and need no list here.
 */

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NOT_PRIVATE_FLAG } from "../../src/cli/daemon-call-guard.ts";

const REPO = join(import.meta.dir, "..", "..");

/** The way a script is allowed to call a door with a guarded verb. */
type Way = "typed" | "flag" | "name";
const WAY_OF: Record<string, Way> = {
  "bin/trt": "name",
  "scripts/fikra-ghost-ollama-live.sh": "typed",
  "scripts/fikra-l2-live-e2e.sh": "typed",
  "scripts/fikra-ollama-chat-live.sh": "typed",
  "scripts/verify-socket-lifecycle.sh": "flag",
  "demos/demo-runner.py": "name",
};
/** How many lines of a script call a door with a guarded verb. */
const GUARDED_LINES: Record<string, number> = {
  "bin/trt": 1,
  "scripts/fikra-ghost-ollama-live.sh": 3,
  "scripts/fikra-l2-live-e2e.sh": 2,
  "scripts/fikra-ollama-chat-live.sh": 2,
  "scripts/verify-socket-lifecycle.sh": 4,
  "demos/demo-runner.py": 7,
};
/** For the scripts of the way "name": the lines that make the name (`defined`: how many,
 *  each carries the flag) and what a call line must show (`used`). */
const NAME_OF: Record<string, { readonly lines: number; readonly defined: RegExp; readonly used: string }> = {
  // The demo runner drives the editor of the demo of the user, which it starts outside the doors.
  "demos/demo-runner.py": { lines: 3, defined: /client = os\.path\.join\(.*"tmaxclient"/, used: "{client}" },
  // bin/trt gives the flag only when the person typed it first.
  "bin/trt": { lines: 1, defined: /FLAG=\(--not-private\)/, used: '${FLAG[@]}' },
};

/** An entry of a door as a script writes it. */
const ENTRY = /bin\/tmax(?![\w-])|\$TMAX(?![\w])|tmaxclient|\$TMAXCLIENT|\{client\}/;
/** A guarded verb as an argument (`-e`, `--eval`, …), not as a word of the script. */
const VERB = /(?<![\w-])(?:-e|--daemon|--test|--workspaces|--workspace-kill|--capture(?:-html)?|--list-buffers|--last-error|--backtrace|--eval|--script|--keys?|--command|--insert(?:-stdin)?|--kill-buffer|--save(?:-as)?|--workspace-new)(?![\w-])/;

const linesOf = (script: string): string[] => readFileSync(join(REPO, script), "utf8").split("\n");
/** The lines of `script` that call a door with a guarded verb. */
const guardedCallLines = (script: string): string[] =>
  linesOf(script).filter((line) => !/^\s*#/.test(line)).filter((line) => ENTRY.test(line) && VERB.test(line));

describe("#502: the scripts of the repository that call a door", () => {
  test("C-14: the search sees the lines it is meant to see, by script", () => {
    expect(Object.keys(GUARDED_LINES).length).toBe(6);
    expect(Object.keys(WAY_OF).length).toBe(6);
    for (const [script, lines] of Object.entries(GUARDED_LINES)) {
      expect(guardedCallLines(script).length).toBe(lines);
    }
  });

  test("C-14: a script that starts a daemon of its own types the three private settings on every guarded call, and carries no flag", () => {
    const typed = Object.keys(WAY_OF).filter((script) => WAY_OF[script] === "typed");
    expect(typed.length).toBe(3);
    for (const script of typed) {
      const calls = guardedCallLines(script);
      expect(calls.length).toBeGreaterThan(0);
      for (const line of calls) {
        expect(line).toMatch(/\bTMAX_SOCKET="\$SOCK"/);
        expect(line).toMatch(/\bHOME="\$PRIV\/home"/);
        expect(line).toMatch(/\bTMPDIR="\$PRIV"/);
        expect(line).not.toContain(NOT_PRIVATE_FLAG);
      }
      // The folder of those settings is made by the script, and removed by it.
      const text = linesOf(script).join("\n");
      expect(text).toMatch(/\nPRIV="\$\(mktemp -d \/tmp\/[a-z0-9-]+-priv-XXXXXX\)"/);
      expect(text).toMatch(/\nmkdir -p "\$PRIV\/home"/);
      expect(text).toMatch(/rm -rf "\$[A-Z]+" "\$SOCK" "\$PRIV"/);
    }
  });

  test("C-14: a script for a person, on the editor of the person, carries --not-private on every guarded call", () => {
    const flagged = Object.keys(WAY_OF).filter((script) => WAY_OF[script] === "flag");
    expect(flagged).toEqual(["scripts/verify-socket-lifecycle.sh"]);
    for (const script of flagged) {
      const calls = guardedCallLines(script);
      expect(calls.length).toBeGreaterThan(0);
      for (const line of calls) expect(line).toContain(NOT_PRIVATE_FLAG);
    }
  });

  test("C-14: where the flag stands in a name, the name carries it and every guarded call uses the name", () => {
    const named = Object.keys(WAY_OF).filter((script) => WAY_OF[script] === "name");
    expect(named.sort()).toEqual(["bin/trt", "demos/demo-runner.py"]);
    for (const script of named) {
      const name: { readonly lines: number; readonly defined: RegExp; readonly used: string } | undefined = NAME_OF[script];
      if (name === undefined) throw new Error(`${script} is of the way "name" and has no NAME_OF`);
      const definitions = linesOf(script).filter((line) => name.defined.test(line));
      expect(definitions.length).toBe(name.lines);
      for (const line of definitions) expect(line).toContain(NOT_PRIVATE_FLAG);
      const wanted = GUARDED_LINES[script];
      if (wanted === undefined) throw new Error(`${script} is of the way "name" and has no GUARDED_LINES`);
      const calls = guardedCallLines(script);
      expect(calls.length).toBe(wanted);
      for (const line of calls) expect(line).toContain(name.used);
    }
  });
});
