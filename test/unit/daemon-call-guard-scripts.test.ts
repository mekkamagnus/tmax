/**
 * @file daemon-call-guard-scripts.test.ts
 * @description #502 — the scripts of the repository that call a door of tmax. A script is
 *   not run by any test, so the guard could break one without anybody seeing it: every
 *   line of these scripts that calls a door with a guarded verb carries `--not-private`
 *   (the person who runs the script means their own editor, or a private socket with the
 *   home of the account on purpose). The count of such lines is pinned by script, so a
 *   line the search no longer sees is noticed too.
 *
 *   The tests of the repository that call a door carry the three private settings
 *   themselves: they are rows of the suite and need no list here.
 */

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NOT_PRIVATE_FLAG } from "../../src/cli/daemon-call-guard.ts";

const REPO = join(import.meta.dir, "..", "..");

/** A script and how many of its lines call a door with a guarded verb. */
const SCRIPTS: Record<string, number> = {
  "bin/trt": 1,
  "scripts/fikra-ghost-ollama-live.sh": 3,
  "scripts/fikra-l2-live-e2e.sh": 2,
  "scripts/fikra-ollama-chat-live.sh": 2,
  "scripts/verify-socket-lifecycle.sh": 4,
  "demos/demo-runner.py": 7,
};
/** The scripts whose flag does not stand on the line of a call but once, where a name is
 *  made that every guarded call uses: the lines that make the name (`defined`: how many,
 *  each carries the flag) and what a call line must show (`used`). */
const FLAG_IN_A_NAME: Record<string, { readonly lines: number; readonly defined: RegExp; readonly used: string }> = {
  "demos/demo-runner.py": { lines: 3, defined: /client = os\.path\.join\(.*"tmaxclient"/, used: "{client}" },
  // bin/trt gives the flag only when the person typed it first.
  "bin/trt": { lines: 1, defined: /FLAG=\(--not-private\)/, used: '${FLAG[@]}' },
};

/** An entry of a door as a script writes it. */
const ENTRY = /bin\/tmax(?![\w-])|\$TMAX(?![\w])|tmaxclient|\$TMAXCLIENT|\{client\}/;
/** A guarded verb as an argument (`-e`, `--eval`, …), not as a word of the script. */
const VERB = /(?<![\w-])(?:-e|--daemon|--test|--workspaces|--workspace-kill|--capture(?:-html)?|--list-buffers|--last-error|--backtrace|--eval|--script|--keys?|--command|--insert(?:-stdin)?|--kill-buffer|--save(?:-as)?|--workspace-new)(?![\w-])/;

/** The lines of `script` that call a door with a guarded verb. */
const guardedCallLines = (script: string): string[] =>
  readFileSync(join(REPO, script), "utf8")
    .split("\n")
    .filter((line) => !/^\s*#/.test(line))
    .filter((line) => ENTRY.test(line) && VERB.test(line));

describe("#502: the scripts of the repository that call a door", () => {
  test("C-14: the search sees the lines it is meant to see, by script", () => {
    expect(Object.keys(SCRIPTS).length).toBe(6);
    for (const [script, lines] of Object.entries(SCRIPTS)) {
      expect(guardedCallLines(script).length).toBe(lines);
    }
  });

  test("C-14: every guarded call of a script carries --not-private, on its line or on the line that names the command", () => {
    for (const [script, guardedLines] of Object.entries(SCRIPTS)) {
      const inAName = FLAG_IN_A_NAME[script];
      if (inAName === undefined) {
        for (const line of guardedCallLines(script)) expect(line).toContain(NOT_PRIVATE_FLAG);
        continue;
      }
      // The flag is not on the lines of the calls: it is part of the name every call uses.
      const definitions = readFileSync(join(REPO, script), "utf8").split("\n").filter((line) => inAName.defined.test(line));
      expect(definitions.length).toBe(inAName.lines);
      for (const line of definitions) expect(line).toContain(NOT_PRIVATE_FLAG);
      const calls = guardedCallLines(script);
      expect(calls.length).toBe(guardedLines);
      for (const line of calls) expect(line).toContain(inAName.used);
    }
  });
});
