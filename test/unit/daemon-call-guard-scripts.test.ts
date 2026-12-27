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
 *   is noticed too. The search itself is tried on made lines: it sees every verb the
 *   guard names (the lists are read from the guard, not copied), and it sees no script
 *   outside the list with a guarded line — a new script has to be classed.
 *
 *   The tests of the repository that call a door carry the three private settings
 *   themselves: they are rows of the suite and need no list here.
 */

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FLAG_ONLY_FLAGS, GUARDED_FLAGS, LAUNCHER_GUARDED_FLAGS, NOT_PRIVATE_FLAG } from "../../src/cli/daemon-call-guard.ts";

/** The test files outside the pieces #502 and #505 that name an entry of a door in a string, and their way:
 *  `settings` (they carry a private HOME and TMPDIR themselves), `free` (free calls only),
 *  `flag` (they work on a socket that must be the real default one, as a person does: #505),
 *  `mention` (a string given to a function; nothing is started). */
type TestWay = "settings" | "free" | "flag" | "mention";
const TEST_FILES: Record<string, TestWay> = {
  "test/integration/binary-info-332.test.ts": "settings",
  "test/integration/stop-embedded.test.ts": "flag",
  "test/integration/teval-error-output.test.ts": "settings",
  "test/unit/capture-meta-411.test.ts": "settings",
  "test/unit/capture-size-411.test.ts": "settings",
  "test/unit/capture-tab-bar-411.test.ts": "settings",
  "test/unit/daemon-capture-parity.test.ts": "settings",
  // #851: a folder of a configuration named `tmax` in a `join` (the private HOME of the real path) — nothing is started.
  "test/unit/markdown-datatable-851.test.ts": "mention",
  // #506: a folder of a configuration named `tmax` in a `join` — nothing is started.
  "test/unit/harness-home-506.test.ts": "mention",
  // #839 p3 item 3: a folder of a configuration named `tmax` in a `join` (the file of the history of the REPL under
  // the private HOME of the real path) — nothing is started by it.
  "test/unit/repl-history-file-client-839.test.ts": "mention",
  "test/unit/legacy-scaffolding-removed.test.ts": "free",
  "test/unit/server-daemon.test.ts": "settings",
  "test/unit/server-sweep.test.ts": "mention",
  // #504: the LIVE file of the piece — the real entry `bin/tmax`, with its private HOME, TMPDIR and socket typed in its own environment.
  "test/unit/workspace-not-written-back-504.test.ts": "settings",
  // #496: the LIVE file of the piece — the same way: the real entry `bin/tmax`, with its private HOME, TMPDIR and socket typed in its own environment.
  "test/unit/workspace-major-mode-live-496.test.ts": "settings",
  // #640: the embedded editor and the client in pseudo-terminals, each with its private HOME, TMPDIR and socket.
  "test/unit/terminal-repaint-640.test.ts": "settings",
  "test/unit/terminal-view-681.test.ts": "settings",
  // #641: the embedded editor in a pseudo-terminal, with its private HOME, TMPDIR and socket.
  "test/unit/shell-resume-641.test.ts": "settings",
  // #811 piece 3: the hook script of the agents starts the real entry `bin/tmaxclient`, with its private HOME,
  // TMPDIR and socket typed in the environment of its own spawn.
  "test/unit/agent-hooks-811d.test.ts": "settings",
  // #888: the extension of pi starts the real entry `bin/tmaxclient`, with its private HOME, TMPDIR and socket
  // typed in the environment of its own spawn.
  "test/unit/pi-reports-888.test.ts": "settings",
};
/** An entry of a door as a string of a test (an argument of a spawn), not as a word of a sentence. */
const ENTRY_IN_A_STRING = /['"`][^'"`]*(?:bin\/tmax|bin\/tmaxclient|src\/main\.ts|dist\/tmax)(?![\w-])['"`]|join\([^)]*, *['"](tmax|tmaxclient)['"]\)/;
/** The files of the pieces #502 and #505 and what they start: they are not "outside". */
const OF_THE_PIECE = /^test\/unit\/daemon-call-guard(?:-live|-scripts|-505|-505-doors|-505-live)?\.test\.ts$|^test\/fixtures\/daemon-call-guard-entry\.ts$|^test\/helpers\/daemon-guard-census\.ts$/;
/** The COMMAND of the call on a script line: the line up to its first comment (" #"), its first
 *  redirection and "--", cut at its shell boundaries (";", "&&", "||"); of the commands that
 *  makes, the one that names an entry of a door. What stands in the tail is not an argument of
 *  the call. (ENTRY is declared below: it is read when a test calls this, not here.) */
/** A redirection is its OPERATOR and ONE target: a quoted string, or a word that stops at a
 *  space, at an operator ("&", "|", "<", ">"), at ";" and at ")". Round 7, F-115: the expression
 *  of round 6 ate the operators beside the target and the command that followed them, so
 *  `>/dev/null&&"$TMAX" --stop` read as ONE command with one consent. */
const REDIRECT_OPERATOR = /\d?>>?&?/;
const REDIRECT_TARGET = /"[^"]*"|'[^']*'|[^;\s&|)<>]+/;
const withoutRedirects = (line: string): string => {
  let out = "";
  let rest = line;
  for (;;) {
    const at = rest.search(REDIRECT_OPERATOR);
    if (at < 0) return out + rest;
    const operator = REDIRECT_OPERATOR.exec(rest)![0]!;
    out += rest.slice(0, at);
    const after = rest.slice(at + operator.length).replace(/^[ \t]+/, "");
    const target = REDIRECT_TARGET.exec(after)?.[0] ?? "";
    rest = after.slice(target.length);
  }
};
const commandsOf = (line: string): string[] => {
  // Round 6, F-94: a comment ends the commands of the line; the REDIRECTIONS are taken out
  // first (a line does not END at its first redirection, and `2>&1` is no operator), then the
  // line is cut at every shell operator, with or without spaces around it (";", "&&", "||", a
  // pipeline "|", a background "&").
  const noComment = line.split(/\s#/)[0] ?? line;
  const noRedirects = withoutRedirects(noComment);
  const segments = noRedirects.split(/&&|\|\||[;|&]/).map((segment) => segment.replace(/^\s*\(\s*/, "").trim()).filter((segment) => segment !== "");
  const naming = segments.filter((segment) => ENTRY.test(segment));
  return naming.length > 0 ? naming : [segments[0] ?? line];
};
const commandOf = (line: string): string => commandsOf(line)[0] ?? line;
/** The code of a line of TypeScript: its comment is taken out (a `//` that stands alone or
 *  follows a space, and what follows a `/*`), so a word in a comment is never read as code. */
const tsCode = (line: string): string => line.split(/(?:^|\s)\/\/|\/\*/)[0] ?? line;
/** The flag as a WORD of a command. */
const FLAG_AS_A_WORD = new RegExp(`(^|[\\s"'])${NOT_PRIVATE_FLAG}([\\s"']|$)`);
/** The first argument of a command that looks like a verb: an option that is not the consent itself. */
const FIRST_VERB = /\s(?<verb>(?!--not-private\b)--[a-z-]+|-w\b)(?=\s|"|$)/;
/** Does the command carry the consent BEFORE its first verb? Round 7, F-114: the consent is read
 *  in the part of the command BEFORE the word `--`; the verb is read in the WHOLE command — the
 *  guard reads a verb behind `--` and never a consent there. */
const consentsBeforeTheVerb = (command: string): boolean => {
  const head = command.split(/\s--(?:\s|$)/)[0] ?? command;
  const flag = head.search(FLAG_AS_A_WORD);
  if (flag === -1) return false;
  const verb = command.match(FIRST_VERB);
  return verb?.index === undefined ? true : flag < verb.index;
};
/** Do the three private settings stand at the start of the command of the call (after the head of
 *  a shell function, if the call is its body), right before the entry of a door? */
const suppliesTheSettings = (line: string): boolean =>
  /^(?:[a-zA-Z_][\w]*\(\)\s*\{\s*)?TMAX_SOCKET="\$SOCK" HOME="\$PRIV\/home" TMPDIR="\$PRIV" (?:exec )?"\$REPO\/bin\/tmax(?:client)?"/.test(commandOf(line));
/** Does a source name an entry of a door in a string, outside its comments? (Round 5, F-83: the
 *  comment of a line is taken out first.) */
const namesAnEntry = (source: string): boolean =>
  source.split("\n").some((line) => !/^\s*(#|\/\*|\*)/.test(line) && ENTRY_IN_A_STRING.test(tsCode(line)));
const slash = (path: string): string => path.replaceAll("\\", "/");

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
  "scripts/verify-socket-lifecycle.sh": 9,
  "demos/demo-runner.py": 8,
};
/** For the scripts of the way "name": the lines that make the name (`defined`: how many, each
 *  makes the flag as a WORD of the line it builds — a comment on the line does not count), and
 *  what a call line must show (`used`). */
const NAME_OF: Record<string, { readonly lines: number; readonly defined: RegExp; readonly used: string }> = {
  // The demo runner drives the editor of the demo of the user, which it starts outside the doors.
  "demos/demo-runner.py": { lines: 3, defined: /^\s*client = os\.path\.join\([^#\n]*"tmaxclient"\) \+ " --not-private"$/, used: "{client}" },
  // bin/trt gives the flag only when the person typed it first (the ACTIVE assignment: line 18 is a comment on the expansion).
  "bin/trt": { lines: 1, defined: /^\s*if \[ .* \]; then FLAG=\(--not-private\); shift; fi\s*$/, used: "${FLAG[@]}" },
};

/** An entry of a door as a script writes it. */
// Round 7, F-125: the spellings `${TMAX}` and `${TMAXCLIENT}` are entries too, and an entry on
// the PATH is an entry — but only as the HEAD of a command (first word, after the assignments of
// its settings, `exec`, `if`, `!`, `then`, `do`): a call the reader does not SEE is a call not
// checked, and a word inside a message (`pass "1c tmax --stop …"`) is not a call.
const ENTRY = /bin\/tmax(?![\w-])|\$\{?TMAX\}?(?![\w-])|tmaxclient|\$\{?TMAXCLIENT\}?(?![\w-])|\{client\}|src\/main\.ts/;
const PATH_ENTRY_AT_HEAD = /(?:^|[;|&]|\b(?:then|do|else|if|elif)\s+|(?:^|\s)!\s+)(?:(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|[^\s;|&]+)\s+)*(?:exec\s+)?)(?<![\w/$.-])(?<entry>tmaxclient|tmax)(?![\w-])(?=\s|$)/;
/** The entry of the client's door on a line. */
const CLIENT_ENTRY = /tmaxclient|\$TMAXCLIENT|\{client\}/;
const escape = (flag: string): string => flag.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
/** A guarded verb as an argument, not as a word of the script. The lists are the guard's (the verb only the flag admits, `--apply`, among them: #505). */
const CLIENT_VERB = new RegExp(`(?<![\\w-])(?:${[...GUARDED_FLAGS, ...FLAG_ONLY_FLAGS].map(escape).join("|")})(?![\\w-])`);
/** What the launcher adds (`-e`, `-w`, `--workspace`, …) guards a call to the launcher only. */
const LAUNCHER_VERB = new RegExp(`(?<![\\w-])(?:${[...GUARDED_FLAGS, ...LAUNCHER_GUARDED_FLAGS, ...FLAG_ONLY_FLAGS].map(escape).join("|")})(?![\\w-])`);

/** Is `line` a call of a door with a guarded verb? (The line of a comment is not a call: `#`, `//`, or the `*` of a block of documentation.) */
const isGuardedCallLine = (line: string): boolean => {
  if (/^\s*(#|\/\/|\*)/.test(line)) return false;
  const onThePath = PATH_ENTRY_AT_HEAD.exec(line)?.groups?.entry;
  if (!ENTRY.test(line) && onThePath === undefined) return false;
  return (CLIENT_ENTRY.test(line) || onThePath === "tmaxclient" ? CLIENT_VERB : LAUNCHER_VERB).test(line);
};

const linesOf = (script: string): string[] => readFileSync(join(REPO, script), "utf8").split("\n");
/** The lines of `script` that call a door with a guarded verb. */
const guardedCallLines = (script: string): string[] => linesOf(script).filter(isGuardedCallLine);

describe("#502: the scripts of the repository that call a door", () => {
  test("C-14: the search sees the lines it is meant to see, by script", () => {
    expect(Object.keys(GUARDED_LINES).length).toBe(6);
    expect(Object.keys(WAY_OF).length).toBe(6);
    for (const [script, lines] of Object.entries(GUARDED_LINES)) {
      expect(guardedCallLines(script).length).toBe(lines);
    }
  });

  test("C-14: the search is tried on made lines — it sees every verb the guard names, and no free call", () => {
    for (const verb of GUARDED_FLAGS) {
      expect(isGuardedCallLine(`"$REPO/bin/tmaxclient" ${verb} x`)).toBe(true);
      expect(isGuardedCallLine(`run_cmd(f"{client} ${verb} x")`)).toBe(true);
    }
    for (const verb of LAUNCHER_GUARDED_FLAGS) {
      expect(isGuardedCallLine(`"$TMAX" ${verb} name`)).toBe(true);
      expect(isGuardedCallLine(`exec "$PROJECT_DIR/bin/tmax" ${verb} "$@"`)).toBe(true);
    }
    expect(isGuardedCallLine(['exec "$PROJECT_DIR/bin/tmax"', '"${FLAG[@]}"', '--test', '"$@"'].join(" "))).toBe(true);
    expect(isGuardedCallLine(`bun src/main.ts --daemon`)).toBe(true);
    expect(isGuardedCallLine(`bun src/main.ts note.txt`)).toBe(false);
    for (const free of ["--ping", "--status", "--help", "--tui", "--frames", "--workspaces", "--sweep"]) {
      expect(isGuardedCallLine(`"$REPO/bin/tmaxclient" ${free}`)).toBe(false);
    }
    // On the launcher's door a bare `--sweep` is a dry run (a read); `--workspaces` there starts a daemon.
    expect(isGuardedCallLine('"$TMAX" --sweep')).toBe(false);
    // #505: --stop is a guarded verb; --apply with the sweep is the verb only the flag admits.
    expect(isGuardedCallLine(`"$TMAX" --stop`)).toBe(true);
    expect(isGuardedCallLine(`"$REPO/bin/tmaxclient" --stop`)).toBe(true);
    expect(isGuardedCallLine(`"$TMAX" --sweep --apply`)).toBe(true);
    expect(isGuardedCallLine(`"$REPO/bin/tmaxclient" --apply`)).toBe(true);
    expect(isGuardedCallLine(`# "$REPO/bin/tmaxclient" --eval x`)).toBe(false);
    expect(isGuardedCallLine(`// bun src/main.ts --daemon`)).toBe(false);
    expect(isGuardedCallLine(` * Spawn \`bin/tmaxclient\` with the given args: --eval, --keys…`)).toBe(false);
    // `--workspace` is the target of another verb on the client's door; a guarded verb on the launcher's.
    expect(isGuardedCallLine(`"$REPO/bin/tmaxclient" --workspace ws note.txt`)).toBe(false);
    expect(isGuardedCallLine(`"$TMAX" --workspace ws`)).toBe(true);
    expect(isGuardedCallLine(`"$TMAX" -w ws`)).toBe(true);
  });

  test("C-14: no script outside the list calls a door with a guarded verb — a new one has to be classed", () => {
    const files = [...new Bun.Glob("**/*.{sh,py,ts}").scanSync({ cwd: REPO, onlyFiles: true })]
      .map((path) => path.replaceAll("\\", "/"))
      .filter((path) => /^(bin|scripts|demos|adws|bench|tmax-use)\//.test(path))
      .filter((path) => !path.includes("node_modules/") && !(path in WAY_OF))
      .sort();
    expect(files.length).toBeGreaterThan(50);
    const unclassed = files.filter((file) => readFileSync(join(REPO, file), "utf8").split("\n").some(isGuardedCallLine));
    expect(unclassed).toEqual([]);
  });

  test("C-14: the files without an extension under bin and scripts are read too (the entries a person types have none)", () => {
    const noExtension = [...new Bun.Glob("{bin,scripts}/*").scanSync({ cwd: REPO, onlyFiles: true })]
      .map(slash)
      .filter((path) => !path.slice(path.lastIndexOf("/") + 1).includes("."))
      .sort();
    // bin/tmax, bin/tmaxclient, bin/trt among them: the search reads them.
    expect(noExtension).toEqual(expect.arrayContaining(["bin/tmax", "bin/tmaxclient", "bin/trt"]));
    const unclassed = noExtension.filter((file) => !(file in WAY_OF) && readFileSync(join(REPO, file), "utf8").split("\n").some(isGuardedCallLine));
    expect(unclassed).toEqual([]);
  });

  test("C-14: the census of the spec counts what the lists here hold: the scripts with a guarded call, the tests that carry the three settings, and the spawn of the harness", () => {
    const spec = readFileSync(join(REPO, "docs", "specs", "SPEC-502-private-daemon-calls.md"), "utf8");
    const said = /^\| The callers of the repository whose call is guarded \| ([0-9]+) \|/m.exec(spec)?.[1];
    expect(said).toBeDefined();
    // Six scripts (WAY_OF), thirteen tests outside the pieces with the three settings (the live file of #504 since 2026-12-19, the live file of #496, the files of #640 and #641, the file of #681 since 2026-12-20), one with the flag, one spawn in the harness (tmax-use/src/client.ts).
    expect(Number(said)).toBe(Object.keys(WAY_OF).length + Object.values(TEST_FILES).filter((way) => way === "settings" || way === "flag").length + 1);
    // #681 adds its file: the 20. Piece 3 of #811 adds its file (the three settings): the 21. #888 adds its file
    // (the three settings): the 22.
    expect(Number(said)).toBe(22);
    expect(Object.keys(WAY_OF).length).toBe(6);
    // The SENTENCE of the spec that counts the test files outside the pieces is read against the table of this file,
    // by its four ways: it said twelve and nine while the table held eighteen and thirteen (round 1 of #811 piece 3).
    const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one", "twenty-two", "twenty-three", "twenty-four", "twenty-five"];
    const inWords = (n: number): string => words[n]!;
    const ofWay = (way: TestWay): string => inWords(Object.values(TEST_FILES).filter((w) => w === way).length);
    const counted = /The ([a-z-]+) test files outside the pieces that name an entry of a door in a string are in the table of the scripts test \(([a-z-]+) with the three settings[^)]*?, ([a-z-]+) with the flag, ([a-z-]+) with free calls only, ([a-z-]+) that pass strings to a function\)/.exec(spec);
    expect(counted?.slice(1)).toEqual([inWords(Object.keys(TEST_FILES).length), ofWay("settings"), ofWay("flag"), ofWay("free"), ofWay("mention")]);
  });

  test("C-14: every test file outside the piece that names an entry of a door in a string is in the table, with its way — a new one has to be classed", () => {
    const files = [...new Bun.Glob("test/**/*.ts").scanSync({ cwd: REPO, onlyFiles: true })]
      .map(slash)
      .filter((path) => !OF_THE_PIECE.test(path))
      .filter((file) => namesAnEntry(readFileSync(join(REPO, file), "utf8")))
      .sort();
    expect(files).toEqual(Object.keys(TEST_FILES).sort());
    // A test of the way "settings" carries a private HOME and a private TMPDIR itself.
    const withSettings = Object.entries(TEST_FILES).filter(([, way]) => way === "settings");
    // #888 adds its file with the three settings: the 14.
    expect(withSettings.length).toBe(14);
    // The check is SEEN to refuse (round 3, F-58): a source without its HOME settings does not
    // pass. It reads the FILE: the environment of each spawn of a TypeScript call is not read
    // here (SPEC-505 says so under Open).
    const carriesSettings = (source: string): boolean => source.split("\n").some(tsCodeNotEmpty => /^\s*[^/*].*\bHOME: /.test(tsCode(tsCodeNotEmpty))) && source.split("\n").some((line) => /^\s*[^/*].*\bTMPDIR: /.test(tsCode(line)));
    expect(carriesSettings('spawn("bun", ["src/main.ts", "-e", "x"], { env: { ...process.env, HOME: home, TMPDIR: tmp } });')).toBe(true);
    expect(carriesSettings('spawn("bun", ["src/main.ts", "-e", "x"], { env: { ...process.env, TMPDIR: tmp } });')).toBe(false);
    expect(carriesSettings('// HOME: home\nspawn("bun", ["src/main.ts", "-e", "x"], { env: { ...process.env, TMPDIR: tmp } });')).toBe(false);
    for (const [file] of withSettings) expect(carriesSettings(readFileSync(join(REPO, file), "utf8"))).toBe(true);
    // #505: a test of the way "flag" names the real default socket (its premise is that socket): its spawn carries the flag as an argument of its own, before "--stop".
    const withFlag = Object.entries(TEST_FILES).filter(([, way]) => way === "flag");
    expect(withFlag.map(([file]) => file)).toEqual(["test/integration/stop-embedded.test.ts"]);
    for (const [file] of withFlag) {
      const source = readFileSync(join(REPO, file), "utf8");
      expect(source).toMatch(/\/tmax-\$\{userInfo\(\)\.uid\}\/server/);
      // EVERY ACTIVE spawn that names the entry and the verb carries the flag between the two
      // (round 3, F-50: a commented valid spawn beside an active unflagged one must not pass).
      const flaggedStops = (lines: string[]): boolean => {
        // Round 5, F-56 and F-83: a word in a TypeScript COMMENT is not code. Round 6, F-95:
        // each STATEMENT is read on its own — two spawns on one line are two calls.
        // Round 7, F-126: EVERY spawn whose arguments name the entry is a stop, through an array
        // or through a NAME: a spread (`...base`) and a spawn whose arguments are a bare name
        // are followed to the array that builds them, and the arguments are read as ONE list. A
        // name the file does not build in sight is not followed, so not admitted. A "--stop"
        // that does not stand right behind the flag is an unflagged stop, wherever it came from.
        const statements = lines.map(tsCode).flatMap((line) => line.split(/;\s*(?=[a-zA-Z_])/));
        /** The statement that builds the array a name stands for, when the file shows it. */
        const arrayBuiltAs = (name: string): string | undefined =>
          statements.find((statement) => new RegExp(`(?:const |let |var |[^\\w.])${name}\\s*=\\s*\\[`).test(statement));
        /** A spawn whose ARGUMENTS are a bare name (not an array written there): the names. */
        const SPAWN_OF_A_NAME = /\bspawn\w*\(\s*(?:"[^"]*"|'[^']*'|`[^`]*`|[^,()[\]]+)\s*,\s*([A-Za-z_]\w*)\s*[,)]/g;
        /** The ELEMENTS of the first array of a text, in order, with the arrays it spreads put
         *  in line; `undefined` when a spread names an array the file does not build in sight (not
         *  followed), or when there is no array to read. */
        const elementsOfArray = (text: string, depth: number): string[] | undefined => {
          const open = text.indexOf("[");
          if (open < 0 || depth > 4) return undefined;
          const elements: string[] = [];
          let level = 0;
          let quote = "";
          let part = "";
          let closed = false;
          for (let at = open + 1; at < text.length; at++) {
            const ch = text[at];
            if (quote !== "") {
              part += ch;
              if (ch === quote) quote = "";
            } else if (ch === '"' || ch === "'" || ch === "`") {
              quote = ch;
              part += ch;
            } else if (ch === "[") {
              level += 1;
              part += ch;
            } else if (ch === "]") {
              if (level === 0) {
                closed = true;
                elements.push(part);
                break;
              }
              level -= 1;
              part += ch;
            } else if (ch === "," && level === 0) {
              elements.push(part);
              part = "";
            } else part += ch;
          }
          if (!closed) return undefined;
          const out: string[] = [];
          for (const element of elements) {
            const piece = element.trim();
            if (piece === "") continue;
            const spread = /^\.\.\.([A-Za-z_]\w*)$/.exec(piece);
            if (spread === null) {
              out.push(piece);
              continue;
            }
            const array = arrayBuiltAs(spread[1]!);
            const inlined = array === undefined ? undefined : elementsOfArray(array, depth + 1);
            if (inlined === undefined) return undefined;
            out.push(...inlined);
          }
          return out;
        };
        /** The ARGUMENTS of a spawn, as a list: its array, or the array of the NAME it passes. */
        const argumentsOf = (statement: string): string[] | undefined => {
          const ofAName = [...statement.matchAll(SPAWN_OF_A_NAME)].map((m) => m[1]!);
          return ofAName.length > 0 ? elementsOfArray(arrayBuiltAs(ofAName[0]!) ?? "", 1) : elementsOfArray(statement, 0);
        };
        // A spawn is a STOP when its arguments name the entry — written there, or in the array of
        // the name it passes — and also when they CANNOT be read: the file does not have to show
        // that they do.
        const stops = statements.filter((statement) => /\bspawn\w*\(/.test(statement)).filter((statement) => {
          const arguments_ = argumentsOf(statement);
          return arguments_ === undefined || arguments_.some((argument) => argument.includes("src/main.ts"));
        });
        return stops.length > 0 && stops.every((statement) => {
          const arguments_ = argumentsOf(statement);
          // Every stop stands right behind the flag, one argument after the other.
          return arguments_ !== undefined && arguments_.every((argument, at) => argument !== '"--stop"' || arguments_[at - 1] === `"${NOT_PRIVATE_FLAG}"`);
        });
      };
      // The check is SEEN to refuse: an active unflagged spawn beside a commented valid one, a
      // flag in a comment, and a second unflagged spawn on the same line.
      expect(flaggedStops(['    // const stop = spawnSync("bun", ["src/main.ts", "--not-private", "--stop"], {});', '    const stop = spawnSync("bun", ["src/main.ts", "--stop"], {});'])).toBe(false);
      expect(flaggedStops(['    const stop = spawnSync("bun", ["src/main.ts", "--stop"], {}); // "--not-private"'])).toBe(false);
      expect(flaggedStops(['    const stop = spawnSync("bun", ["src/main.ts", "--stop"], {}); // "--not-private", "--stop"'])).toBe(false);
      expect(flaggedStops(['    spawnSync("bun", ["src/main.ts", "--not-private", "--stop"]); spawnSync("bun", ["src/main.ts", "--stop"]);'])).toBe(false);
      // Round 7, F-126: a stop whose arguments come from a NAME is a stop too, and is followed.
      expect(flaggedStops(['    spawnSync("bun", ["src/main.ts", "--not-private", "--stop"]);', '    spawnSync("bun", [...base, "--stop"]);'])).toBe(false);
      expect(flaggedStops(['    const args = ["src/main.ts", "--stop"]; spawnSync("bun", args);'])).toBe(false);
      expect(flaggedStops(['    const args = ["src/main.ts"]; spawnSync("bun", [...args, "--stop"]);'])).toBe(false);
      expect(flaggedStops(['    const args = ["src/main.ts", "--not-private"]; spawnSync("bun", [...args, "--stop"]);'])).toBe(true);
      expect(flaggedStops(['    const base = ["--not-private"]; const args = ["src/main.ts", ...base, "--stop"]; spawnSync("bun", args);'])).toBe(true);
      expect(flaggedStops(['    const base = ["--stop"]; const args = ["src/main.ts", "--not-private", ...base]; spawnSync("bun", args);'])).toBe(true);
      expect(flaggedStops(['    const base = ["--not-private", ...rest]; const args = ["src/main.ts", ...base]; spawnSync("bun", args);'])).toBe(false);
      expect(flaggedStops(['    const args = ["src/main.ts", "--not-private", "--stop"]; spawnSync("bun", args); spawnSync("bun", ["src/main.ts", "--stop"]);'])).toBe(false);
      expect(flaggedStops(['    const stop = spawnSync("bun", ["src/main.ts", "--not-private", "--stop"], {});'])).toBe(true);
      expect(flaggedStops(source.split("\n"))).toBe(true);
    }
  });

  test("C-14: bin/trt expands an array that may be empty the way that holds on a bash before 4.4 (the 3.2 of macOS: an unbound variable otherwise)", () => {
    const execLine = linesOf("bin/trt").find((line) => line.startsWith('exec "$PROJECT_DIR/bin/tmax"'));
    expect(execLine).toBeDefined();
    // The safe expansion `${FLAG[@]+"${FLAG[@]}"}`; the plain `"${FLAG[@]}"` is not there.
    expect(execLine).toContain('${FLAG[@]+"${FLAG[@]}"} --test');
    expect(execLine).not.toContain(' "${FLAG[@]}" --test');
  });

  test("C-14: a script that starts a daemon of its own types the three private settings on every guarded call, and carries no flag", () => {
    const typed = Object.keys(WAY_OF).filter((script) => WAY_OF[script] === "typed");
    expect(typed.length).toBe(3);
    for (const script of typed) {
      const calls = guardedCallLines(script);
      expect(calls.length).toBeGreaterThan(0);
      for (const line of calls) {
        // Round 3, F-59: the three assignments stand in the COMMAND of the call, right before
        // the entry — not in an earlier command of the line, and not in a comment. Round 5,
        // F-78: EVERY call of the line carries them.
        for (const command of commandsOf(line)) {
          expect(suppliesTheSettings(command)).toBe(true);
          expect(command).not.toContain(NOT_PRIVATE_FLAG);
        }
      }
      // The check is SEEN to refuse: an assignment in an earlier command, or in a comment.
      expect(suppliesTheSettings('TMAX_SOCKET="$SOCK" && HOME="$PRIV/home" TMPDIR="$PRIV" exec "$REPO/bin/tmax" --daemon')).toBe(false);
      expect(suppliesTheSettings('exec "$REPO/bin/tmax" --daemon # TMAX_SOCKET="$SOCK" HOME="$PRIV/home" TMPDIR="$PRIV"')).toBe(false);
      expect(suppliesTheSettings('  TMAX_SOCKET="$SOCK" HOME="$PRIV/home" TMPDIR="$PRIV" "$REPO/bin/tmax" -e "$1" 2>&1')).toBe(true);
      expect(suppliesTheSettings('TMAX_SOCKET="$SOCK" HOME="$PRIV/home" TMPDIR="$PRIV" exec "$REPO/bin/tmax" --daemon > "$LIVE/daemon.log" 2>&1')).toBe(true);
      // The folder of those settings is made by the script, and removed by it.
      const text = linesOf(script).join("\n");
      expect(text).toMatch(/\nPRIV="\$\(mktemp -d \/tmp\/[a-z0-9-]+-priv-XXXXXX\)"/);
      expect(text).toMatch(/\nmkdir -p "\$PRIV\/home"/);
      expect(text).toMatch(/rm -rf "\$[A-Z]+" "\$SOCK" "\$PRIV"/);
    }
  });

  test("C-14: a script for a person, on the editor of the person, carries --not-private on every guarded call — as a word of the call line, not in a comment or a longer word", () => {
    const flagged = Object.keys(WAY_OF).filter((script) => WAY_OF[script] === "flag");
    expect(flagged).toEqual(["scripts/verify-socket-lifecycle.sh"]);
    // Round 3, F-55: the flag must stand as a WORD of the COMMAND of the call, BEFORE its first
    // verb. The command ends at a comment, a shell boundary, a redirection and "--": a flag in
    // the tail is not an argument of the call.
    // Round 5, F-75: EVERY call of the line must carry it (a consent on the first call does not
    // cover a second one on the same line).
    const word = (line: string): boolean => commandsOf(line).every(consentsBeforeTheVerb);
    // The check is SEEN to refuse: a flag only in a comment, after another command (with or
    // without a space before the separator), in another pipeline branch, a longer word, and on
    // the first call only.
    expect(word('"$TMAX" --stop # --not-private')).toBe(false);
    expect(word('"$TMAX" --not-private-extra --sweep --apply')).toBe(false);
    expect(word('"$TMAX" --daemon # --not-private')).toBe(false);
    expect(word('"$TMAXCLIENT" --eval x # --not-private')).toBe(false);
    expect(word('"$TMAX" --status && echo --not-private')).toBe(false);
    // Round 7, F-114: the guard reads a verb behind `--` and never a consent there.
    expect(word('"$TMAX" -- --not-private --stop')).toBe(false);
    expect(word('"$TMAX" --not-private -- --stop')).toBe(true);
    expect(word('"$TMAX" -- --not-private --sweep --apply; "$TMAX" --not-private --ping')).toBe(false);
    // Round 7, F-125: an entry on the PATH and the spelling of a name are entries.
    expect(isGuardedCallLine('tmax --stop')).toBe(true);
    expect(isGuardedCallLine('"${TMAX}" --stop')).toBe(true);
    expect(isGuardedCallLine('tmaxclient --ping --eval "(+ 1 2)"')).toBe(true);
    expect(isGuardedCallLine('echo tmax --stop is a call')).toBe(false);
    expect(word('tmax --stop')).toBe(false);
    expect(word('tmax --not-private --stop')).toBe(true);
    expect(word('"${TMAX}" --stop')).toBe(false);
    expect(word('"${TMAX}" --not-private --stop')).toBe(true);
    // Round 6, F-94: a second call AFTER a redirection, and an operator with no space around it.
    expect(word('"$TMAX" --not-private --stop >/dev/null; "$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop&&"$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop 2>&1 | tee log; "$TMAX" --stop')).toBe(false);
    // Round 7, F-115: the operators beside a redirection, glued to its target, cut the line as
    // operators do — the command that follows is another command, and needs its own consent.
    expect(word('"$TMAX" --not-private --stop >/dev/null&&"$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop>/dev/null|"$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop>/dev/null&"$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop>/dev/null;"$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop>"$LOG" && "$TMAX" --not-private --stop')).toBe(true);
    expect(word('"$TMAX" --not-private --stop>"$LOG" && "$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop > "/a folder/log 1.txt" 2>&1 && "$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop; "$TMAX" --not-private --ping 2>&1')).toBe(true);
    expect(word('echo --not-private ok;"$TMAX" --stop')).toBe(false);
    expect(word('echo --not-private ok; "$TMAX" --stop')).toBe(false);
    expect(word('echo --not-private | "$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop & "$TMAX" --stop')).toBe(false);
    expect(word('"$TMAX" --stop || "$TMAX" --not-private --stop')).toBe(false);
    expect(word('"$TMAX" --not-private --stop')).toBe(true);
    expect(word('"$TMAX" --not-private --stop>/dev/null 2>&1 || true')).toBe(true);
    expect(word('"$TMAX" --not-private --stop; "$TMAX" --not-private --ping')).toBe(true);
    for (const script of flagged) {
      const calls = guardedCallLines(script);
      expect(calls.length).toBeGreaterThan(0);
      for (const line of calls) expect(word(line)).toBe(true);
    }
  });

  test("C-14: the harness of the sweep gives the client it spawns a private HOME and TMPDIR (a run without typed settings, as in CI, is admitted)", () => {
    // The one spawn of a client in the harness, and the three places that hand it its private folder.
    const client = linesOf("tmax-use/src/client.ts");
    const spawnLine = client.findIndex((line) => line.includes("const proc = spawn(clientPath, fullArgs, {"));
    expect(spawnLine).toBeGreaterThan(0);
    expect(client.slice(spawnLine, spawnLine + 4).join("\n")).toContain("env: { ...process.env, ...privateEnvOf(opts.clientHomeFolder) }");
    expect(client.join("\n")).toMatch(/function privateEnvOf\(folder: string \| undefined\)/);
    expect(client.join("\n")).toMatch(/return \{ HOME: home, TMPDIR: folder \};/);
    const instance = linesOf("tmax-use/src/instance.ts").filter((line) => /clientHomeFolder: clientHomeFolderOf\(socketPath\)/.test(line) && !/^\s*(\*|\/\/)/.test(line));
    expect(instance.length).toBe(3);
    // The folder is made where the client is spawned, and nowhere else (a test with a stub client makes no folder).
    expect(readFileSync(join(REPO, "tmax-use/src/instance.ts"), "utf8")).not.toMatch(/mkdirSync\(/);
  });

  test("C-14: where the flag stands in a name, the name carries it and every guarded call uses the name", () => {
    const named = Object.keys(WAY_OF).filter((script) => WAY_OF[script] === "name");
    expect(named.sort()).toEqual(["bin/trt", "demos/demo-runner.py"]);
    for (const script of named) {
      const name: { readonly lines: number; readonly defined: RegExp; readonly used: string } | undefined = NAME_OF[script];
      if (name === undefined) throw new Error(`${script} is of the way "name" and has no NAME_OF`);
      // An ACTIVE assignment (a commented line is no definition), the flag a whole word.
      const definitions = linesOf(script).filter((line) => !/^\s*#/.test(line) && name.defined.test(line));
      expect(definitions.length).toBe(name.lines);
      for (const line of definitions) expect(line).toMatch(FLAG_AS_A_WORD);
      // The check is SEEN to refuse: a longer word, and a commented assignment.
      expect(name.defined.test('    client = os.path.join(project_dir, "bin", "tmaxclient") + " --not-private-extra"')).toBe(false);
      expect(name.defined.test('    # client = os.path.join(project_dir, "bin", "tmaxclient") + " --not-private"')).toBe(false);
      expect(name.defined.test('    # FLAG=(--not-private)')).toBe(false);
      const wanted = GUARDED_LINES[script];
      if (wanted === undefined) throw new Error(`${script} is of the way "name" and has no GUARDED_LINES`);
      const calls = guardedCallLines(script);
      expect(calls.length).toBe(wanted);
      // Round 3, F-57: the name is USED by the command of the call (not only mentioned in a
      // comment or an unrelated string), and before the verb of the call.
      for (const line of calls) {
        for (const command of commandsOf(line)) {
          const at = command.indexOf(name.used);
          expect(at).toBeGreaterThan(-1);
          const verb = command.match(FIRST_VERB);
          if (verb?.index !== undefined) expect(at).toBeLessThan(verb.index);
        }
      }
    }
  });
});
