/**
 * @file daemon-call-guard.test.ts
 * @description #502 — the guard of the calls of a daemon (`src/cli/daemon-call-guard.ts`,
 *   `src/cli/daemon-call-guard-deps.ts`): the tables of the pure functions. Nothing here
 *   starts a process, opens a socket or reads a file of the user's: the facts are given,
 *   the system commands answer through a stand-in.
 *
 *   The live rows (a real door, a real socket) are `daemon-call-guard-live.test.ts`.
 */

import { describe, expect, test } from "bun:test";
import { readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { launcherGuardedVerbs } from "../helpers/daemon-guard-census.ts";
import {
  FLAG_ONLY_FLAGS,
  FREE_FLAGS,
  GUARDED_FLAGS,
  LAUNCHER_GUARDED_FLAGS,
  MODIFIER_FLAGS,
  NOT_PRIVATE_FLAG,
  PRIVATE_WAY,
  daemonArgsWithFlag,
  gateDaemonCall,
  isGuardedCall,
  judgeSettings,
  readSettings,
  refusalText,
  takeNotPrivateFlag,
  type CallSettings,
  type GuardFacts,
  type Setting,
} from "../../src/cli/daemon-call-guard.ts";
import { accountHomeOf, guardFactsOf, userTempFolderOf, type SystemRunner } from "../../src/cli/daemon-call-guard-deps.ts";
import { isInsideFolder } from "../../src/core/socket-path.ts";
import { tuiClientArgs } from "../../src/client/cli.ts";

const REPO = join(import.meta.dir, "..", "..");
const SPEC = join(REPO, "docs", "specs", "SPEC-502-private-daemon-calls.md");

/** Private folders of a test, in a folder no test makes: nothing real, nothing that exists. */
const T = "/private/nowhere-502";
const FACTS: GuardFacts = {
  defaultSocket: "/tmp/tmax-4294967000/server",
  accountHome: `${T}/account`,
  accountHomeNotKnown: "",
  userTempFolder: `${T}/usertmp`,
  userTempFolderNotKnown: "",
};
const PRIVATE: CallSettings = { socket: `${T}/run/s`, home: `${T}/run/home`, tmpdir: `${T}/run/tmp`, workspaceDir: undefined, logPath: undefined, initFile: undefined };
const problemsOf = (settings: CallSettings, facts: GuardFacts = FACTS): string[] => {
  const judged = judgeSettings(settings, facts);
  return judged._tag === "Left" ? judged.left.map((problem) => `${problem.setting}: ${problem.reason}`) : [];
};
const settingsNamed = (problems: string[]): string[] => problems.map((problem) => problem.split(":")[0] ?? "");

describe("#502: judgeSettings", () => {
  test("C-6: the private settings are admitted, and given back as they are", () => {
    const judged = judgeSettings(PRIVATE, FACTS);
    expect(judged._tag).toBe("Right");
    expect(judged._tag === "Right" ? judged.right : undefined).toEqual(PRIVATE);
  });

  test("C-2: a socket that is missing, empty, or names the default socket is refused, and nothing else is", () => {
    expect(settingsNamed(problemsOf({ ...PRIVATE, socket: undefined }))).toEqual(["TMAX_SOCKET"]);
    expect(problemsOf({ ...PRIVATE, socket: undefined })[0]).toContain("is not set");
    expect(settingsNamed(problemsOf({ ...PRIVATE, socket: "" }))).toEqual(["TMAX_SOCKET"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, socket: FACTS.defaultSocket }))).toEqual(["TMAX_SOCKET"]);
    // Another spelling of the default socket: what `/tmp` resolves to on THIS system (`/private/tmp` on macOS).
    const tmpResolved = realpathSync("/tmp");
    expect(tmpResolved === "/tmp" || FACTS.defaultSocket.replace("/tmp/", `${tmpResolved}/`) !== FACTS.defaultSocket).toBe(true);
    expect(settingsNamed(problemsOf({ ...PRIVATE, socket: FACTS.defaultSocket.replace("/tmp/", `${tmpResolved}/`) }))).toEqual(["TMAX_SOCKET"]);
    expect(problemsOf({ ...PRIVATE, socket: FACTS.defaultSocket })[0]).toContain(FACTS.defaultSocket);
  });

  test("C-3: a value that carries another setting is refused (a shell variable that was not split)", () => {
    const carried = `carries more than one setting`;
    expect(settingsNamed(problemsOf({ ...PRIVATE, socket: `${T}/s TMPDIR=x HOME=y` }))).toEqual(["TMAX_SOCKET"]);
    expect(problemsOf({ ...PRIVATE, socket: `${T}/s TMPDIR=x HOME=y` })[0]).toContain(carried);
    expect(settingsNamed(problemsOf({ ...PRIVATE, home: `${T}/h TMPDIR=x` }))).toEqual(["HOME"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, tmpdir: `${T}/t HOME=y` }))).toEqual(["TMPDIR"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, workspaceDir: `${T}/w HOME=y` }))).toEqual(["TMAX_WORKSPACE_DIR"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, logPath: `${T}/l HOME=y` }))).toEqual(["TMAX_LOG_PATH"]);
  });

  test("C-4: a HOME that is missing, is the home of the account, or cannot be judged is refused", () => {
    expect(settingsNamed(problemsOf({ ...PRIVATE, home: undefined }))).toEqual(["HOME"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, home: "" }))).toEqual(["HOME"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, home: FACTS.accountHome }))).toEqual(["HOME"]);
    expect(problemsOf({ ...PRIVATE, home: FACTS.accountHome })[0]).toContain(FACTS.accountHome ?? "");
    // A folder of its own INSIDE the home of the account is a home of its own: the daemon
    // keeps its files under the HOME it is given.
    expect(problemsOf({ ...PRIVATE, home: `${FACTS.accountHome}/runs/home` })).toEqual([]);
    expect(problemsOf({ ...PRIVATE, home: `${FACTS.accountHome}/` })[0]).toContain("is the home of your account");
  });

  test("C-21: a TMAX_WORKSPACE_DIR or a TMAX_LOG_PATH inside the home of the account is refused (a daemon reads both before HOME); unset, or private, they are admitted", () => {
    const workspaces = `${FACTS.accountHome}/.config/tmax/workspaces`;
    expect(settingsNamed(problemsOf({ ...PRIVATE, workspaceDir: workspaces }))).toEqual(["TMAX_WORKSPACE_DIR"]);
    expect(problemsOf({ ...PRIVATE, workspaceDir: workspaces })[0]).toContain("saved workspaces");
    expect(settingsNamed(problemsOf({ ...PRIVATE, workspaceDir: FACTS.accountHome }))).toEqual(["TMAX_WORKSPACE_DIR"]);
    // Another spelling: a trailing slash, a `..` that comes back.
    expect(settingsNamed(problemsOf({ ...PRIVATE, workspaceDir: `${FACTS.accountHome}/` }))).toEqual(["TMAX_WORKSPACE_DIR"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, workspaceDir: `${FACTS.accountHome}/../account/x-ws` }))).toEqual(["TMAX_WORKSPACE_DIR"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, logPath: `${FACTS.accountHome}/.config/tmax/messages.log` }))).toEqual(["TMAX_LOG_PATH"]);
    expect(problemsOf({ ...PRIVATE, logPath: `${FACTS.accountHome}/log` })[0]).toContain("log");
    expect(settingsNamed(problemsOf({ ...PRIVATE, workspaceDir: workspaces, logPath: `${FACTS.accountHome}/log` }))).toEqual(["TMAX_WORKSPACE_DIR", "TMAX_LOG_PATH"]);
    expect(problemsOf({ ...PRIVATE, workspaceDir: `${T}/run/ws`, logPath: `${T}/run/log` })).toEqual([]);
    // A private HOME does not make a private workspace folder: that is the hole of this row.
    expect(settingsNamed(problemsOf({ ...PRIVATE, home: `${T}/run/home`, workspaceDir: workspaces }))).toEqual(["TMAX_WORKSPACE_DIR"]);
    // The home of the account not known: the two cannot be judged either.
    const unknown = { ...FACTS, accountHome: undefined, accountHomeNotKnown: "getent did not name it (exit 2)" };
    expect(settingsNamed(problemsOf({ ...PRIVATE, workspaceDir: `${T}/run/ws` }, unknown))).toEqual(["HOME", "TMAX_WORKSPACE_DIR"]);
    expect(problemsOf({ ...PRIVATE, logPath: `${T}/run/log` }, unknown)[0]).toContain("getent did not name it");
  });

  test("C-5: a TMPDIR that is missing, is /tmp, or is the temp folder of the user is refused; a folder inside that temp folder is private", () => {
    expect(settingsNamed(problemsOf({ ...PRIVATE, tmpdir: undefined }))).toEqual(["TMPDIR"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, tmpdir: "/tmp" }))).toEqual(["TMPDIR"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, tmpdir: "/tmp/" }))).toEqual(["TMPDIR"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, tmpdir: FACTS.userTempFolder }))).toEqual(["TMPDIR"]);
    expect(settingsNamed(problemsOf({ ...PRIVATE, tmpdir: `${FACTS.userTempFolder}/` }))).toEqual(["TMPDIR"]);
    expect(problemsOf({ ...PRIVATE, tmpdir: `${FACTS.userTempFolder}/tmax-priv-abc` })).toEqual([]);
    // Where the system has no name for it (Linux): any folder but /tmp is taken for private.
    expect(problemsOf({ ...PRIVATE, tmpdir: "/home/runner/work/_temp" }, { ...FACTS, userTempFolder: undefined })).toEqual([]);
  });

  test("C-21: an --init-file inside the home of the account is refused (a daemon runs it as it is given); a private one, or none, is admitted", () => {
    const initFile = `${FACTS.accountHome}/.config/tmax/init.tlisp`;
    expect(settingsNamed(problemsOf({ ...PRIVATE, initFile }))).toEqual(["--init-file"]);
    expect(problemsOf({ ...PRIVATE, initFile })[0]).toContain("init file");
    expect(problemsOf({ ...PRIVATE, initFile: "" })).toEqual([]);
    expect(problemsOf({ ...PRIVATE, initFile: `${T}/run/init.tlisp` })).toEqual([]);
    const allThree = problemsOf({ ...PRIVATE, initFile, workspaceDir: `${FACTS.accountHome}/ws`, logPath: `${FACTS.accountHome}/log` });
    expect(allThree.map((problem) => problem.split(":")[0])).toEqual(["TMAX_WORKSPACE_DIR", "TMAX_LOG_PATH", "--init-file"]);
    const unknown = { ...FACTS, accountHome: undefined, accountHomeNotKnown: "getent did not name it (exit 2)" };
    expect(problemsOf({ ...PRIVATE, initFile }, unknown)[0]).toContain("getent did not name it");
    expect(problemsOf({ ...PRIVATE, initFile: `${T}/i TMPDIR=x` })[0]).toContain("carries more than one setting");
  });

  test("C-21: a RELATIVE name is refused for every place a call names — it would be judged against the working folder of the caller, and read by a daemon against another folder", () => {
    const bySetting: [keyof CallSettings, Setting][] = [
      ["socket", "TMAX_SOCKET"], ["home", "HOME"], ["tmpdir", "TMPDIR"], ["workspaceDir", "TMAX_WORKSPACE_DIR"], ["logPath", "TMAX_LOG_PATH"], ["initFile", "--init-file"],
    ];
    for (const [field, setting] of bySetting) {
      const problems = problemsOf({ ...PRIVATE, [field]: "relative/name" });
      expect(problems.map((problem) => problem.split(":")[0])).toEqual([setting]);
      expect(problems[0]).toContain("is a relative name");
    }
    // The rule of the relative name comes FIRST, wherever the caller stands: a relative name that
    // would resolve inside the home of the account (the working folder of the test is under the
    // home of this account) is named relative, not "inside the home".
    const fromUnderTheHome = { ...FACTS, accountHome: dirname(process.cwd()) };
    expect(isInsideFolder("ws", fromUnderTheHome.accountHome ?? "")).toBe(true);
    expect(problemsOf({ ...PRIVATE, workspaceDir: "ws" }, fromUnderTheHome)[0]).toContain("is a relative name");
    expect(problemsOf({ ...PRIVATE, home: "home" }).length).toBe(1);
    expect(problemsOf({ ...PRIVATE, workspaceDir: "ws", logPath: "log", initFile: "init.tlisp" }).map((problem) => problem.split(":")[0])).toEqual(["TMAX_WORKSPACE_DIR", "TMAX_LOG_PATH", "--init-file"]);
    // An absolute name is not relative, whatever it names.
    expect(problemsOf({ ...PRIVATE, workspaceDir: "/abs/ws", logPath: "/abs/log", initFile: "/abs/init.tlisp" })).toEqual([]);
    // The settings of a place that are unset are not "relative".
    expect(problemsOf(PRIVATE)).toEqual([]);
  });

  test("C-21: an EMPTY TMAX_WORKSPACE_DIR is not set here, and the daemon takes it the same way (its reader has its row in last-workspace-sandbox.test.ts)", () => {
    expect(problemsOf({ ...PRIVATE, workspaceDir: "" })).toEqual([]);
    expect(problemsOf({ ...PRIVATE, logPath: "" })).toEqual([]);
  });

  test("C-13: when the system cannot name the home of the account, HOME is refused and the reason says why", () => {
    const problems = problemsOf(PRIVATE, { ...FACTS, accountHome: undefined, accountHomeNotKnown: "getent did not name it (exit 2)" });
    expect(settingsNamed(problems)).toEqual(["HOME"]);
    expect(problems[0]).toContain("getent did not name it (exit 2)");
  });

  test("C-13: when the system has a name for the temp folder of the user and does not answer, TMPDIR is refused and the reason says why (never taken for \"nothing to compare\")", () => {
    const notKnown = { ...FACTS, userTempFolder: undefined, userTempFolderNotKnown: "getconf did not name it (killed by SIGTERM)" };
    expect(settingsNamed(problemsOf(PRIVATE, notKnown))).toEqual(["TMPDIR"]);
    expect(problemsOf(PRIVATE, notKnown)[0]).toContain("getconf did not name it (killed by SIGTERM)");
    expect(settingsNamed(problemsOf({ ...PRIVATE, tmpdir: "/var/folders/ab/abc/T/" }, notKnown))).toEqual(["TMPDIR"]);
  });

  test("every wrong setting is named at once, in the order socket, home, temp folder, the places the daemon takes as they are given", () => {
    const problems = problemsOf({ socket: undefined, home: FACTS.accountHome, tmpdir: "/tmp", workspaceDir: `${FACTS.accountHome}/ws`, logPath: `${FACTS.accountHome}/log`, initFile: `${FACTS.accountHome}/init.tlisp` });
    expect(settingsNamed(problems)).toEqual(["TMAX_SOCKET", "HOME", "TMPDIR", "TMAX_WORKSPACE_DIR", "TMAX_LOG_PATH", "--init-file"]);
  });
});

describe("#502: what a command line is", () => {
  test("C-11: every verb of the client that the guard names is guarded, on both doors", () => {
    for (const flag of GUARDED_FLAGS) {
      expect(isGuardedCall([flag, "x"], "client")).toBe(true);
      expect(isGuardedCall([flag, "x"], "launcher")).toBe(true);
    }
    // piece 3 of #811: --agent-report enters (a hook of an agent writes to the daemon of its terminal)
    expect(GUARDED_FLAGS.size).toBe(19);
  });

  test("C-11, C-18: what the launcher adds is guarded on the launcher's door only — `-w` with it: it starts a daemon", () => {
    for (const flag of LAUNCHER_GUARDED_FLAGS) {
      expect(isGuardedCall([flag, "x"], "launcher")).toBe(true);
    }
    // `--workspaces` only lists on the client's door: it starts nothing there.
    expect(isGuardedCall(["--workspaces"], "client")).toBe(false);
    expect(isGuardedCall(["-e", "(+ 1 2)"], "client")).toBe(false);
    expect(isGuardedCall(["-w"], "client")).toBe(false);
    // On the client's door `--workspace` is the target of another verb.
    expect(isGuardedCall(["--workspace", "name"], "client")).toBe(false);
    expect(isGuardedCall(["-w", "name", "note.txt"], "launcher")).toBe(true);
    expect(isGuardedCall(["--workspace", "new:name"], "launcher")).toBe(true);
    expect(isGuardedCall(["-t", "note.txt"], "launcher")).toBe(false);
  });

  test("C-8, C-9: the calls that start nothing or open the editor are free, and so is a command line of modifiers", () => {
    for (const flag of FREE_FLAGS) {
      expect(isGuardedCall([flag], "client")).toBe(false);
      // On the launcher's door `--workspaces` starts a daemon to list them: it is guarded there.
      expect(isGuardedCall([flag], "launcher")).toBe(flag === "--workspaces");
    }
    expect(isGuardedCall([], "launcher")).toBe(false);
    expect(isGuardedCall(["note.txt"], "launcher")).toBe(false);
    expect(isGuardedCall(["-s", "/x/s", "note.txt"], "client")).toBe(false);
    expect(isGuardedCall(["-n", "-c", "-nw", "--socket", "/x/s"], "client")).toBe(false);
    expect(isGuardedCall(["--size=80x24"], "launcher")).toBe(false);
    for (const flag of MODIFIER_FLAGS) {
      expect(isGuardedCall([flag, "value"], "client")).toBe(false);
    }
    // #505: --stop left the free flags for the guarded verbs; --apply and --force left the
    // modifiers (they are the verbs only the flag admits). Piece 3 of #811: --agent and --terminal enter
    // (the agent and the terminal a report is for).
    expect(FREE_FLAGS.size).toBe(14);
    expect(MODIFIER_FLAGS.size).toBe(17);
    expect(FLAG_ONLY_FLAGS.size).toBe(2);
  });

  test("C-11: a long flag that neither list names is guarded (the call fails closed), a short one is left to the parser", () => {
    expect(isGuardedCall(["--some-new-verb"], "client")).toBe(true);
    expect(isGuardedCall(["--some-new-verb"], "launcher")).toBe(true);
    expect(isGuardedCall(["-z"], "client")).toBe(false);
  });

  test("C-11, C-20: a guarded verb anywhere makes the call guarded, after `--` too: the parsers of the doors read a verb wherever it stands", () => {
    expect(isGuardedCall(["-n", "--json", "--eval", "(+ 1 2)"], "client")).toBe(true);
    expect(isGuardedCall(["--frame", "f1", "--keys", "ihello<Escape>"], "client")).toBe(true);
    expect(isGuardedCall(["--", "--eval", "(+ 1 2)"], "client")).toBe(true);
    expect(isGuardedCall(["--", "--list-buffers"], "launcher")).toBe(true);
    expect(isGuardedCall(["--", "--last-error"], "launcher")).toBe(true);
    expect(isGuardedCall(["note.txt", "--", "other.txt"], "client")).toBe(false);
    expect(isGuardedCall(["note.txt", "--"], "launcher")).toBe(false);
  });

  test("C-11: the census is read from the sources — every flag a door handles is in a list of the guard", () => {
    const client = readFileSync(join(REPO, "src", "client", "cli.ts"), "utf8");
    const launcher = readFileSync(join(REPO, "src", "cli", "launcher.ts"), "utf8");
    const LONG_FLAG = /['"](--[a-z-]+)['"]/g;
    const handled = (source: string): Set<string> => new Set([...source.matchAll(LONG_FLAG)].map((match) => match[1] ?? ""));
    // The help of the client names a flag the parser does not read alone (`--size=…`): the prefix is a modifier.
    const known = (flag: string): boolean => GUARDED_FLAGS.has(flag) || FREE_FLAGS.has(flag) || MODIFIER_FLAGS.has(flag) || FLAG_ONLY_FLAGS.has(flag);
    for (const flag of handled(client)) {
      if (flag === "--size=" || flag === "--tui-client") continue;
      expect(known(flag)).toBe(true);
    }
    for (const flag of handled(launcher)) {
      if (flag === "--size=" || flag === "--tui-client") continue;
      expect(known(flag) || LAUNCHER_GUARDED_FLAGS.has(flag)).toBe(true);
    }
  });

  test("the census of the spec counts what the code holds", () => {
    const spec = readFileSync(SPEC, "utf8");
    const countOf = (row: string): number => {
      const found = new RegExp(`\\| ${row} \\| ([0-9,]+)`).exec(spec);
      if (found === null) throw new Error(`the spec has no row "${row}"`);
      return Number((found[1] ?? "").replace(",", ""));
    };
    // What the launcher's own source handles among the guarded verbs (its pass-through and its `--workspace-kill`), and what it adds.
    const launcherVerbs = launcherGuardedVerbs(readFileSync(join(REPO, "src", "cli", "launcher.ts"), "utf8"));
    // #505: --stop is a guarded verb of both doors now. Piece 3 of #811: --agent-report is one of both too (the
    // hook of an agent calls `tmax` by that name where no tmaxclient is on the PATH).
    expect(launcherVerbs).toEqual(["--agent-report", "--backtrace", "--capture", "--capture-html", "--daemon", "--last-error", "--list-buffers", "--stop", "--test", "--workspace", "--workspace-kill", "--workspaces", "-e", "-w"]);
    expect(countOf("Guarded verbs of the launcher")).toBe(launcherVerbs.length);
    expect(countOf("Guarded verbs of the client")).toBe(GUARDED_FLAGS.size);
    const free = countOf("Calls that start nothing or open the editor \\(free\\)");
    // The spec counts a file name and the bare `tmax` beside the free flags.
    expect(free).toBe(FREE_FLAGS.size + 2);
    const modifiers = /\(free\) \| [0-9,]+, and ([0-9]+) modifiers/.exec(spec)?.[1];
    expect(modifiers).toBeDefined();
    expect(Number(modifiers)).toBe(MODIFIER_FLAGS.size);
    // The settings of a call that name a place: read from the type of the guard's own source.
    const settings = /^export type Setting = (.*);$/m.exec(readFileSync(join(REPO, "src", "cli", "daemon-call-guard.ts"), "utf8"))?.[1] ?? "";
    expect(settings.match(/'[A-Z_]+'/g)?.length).toBe(5);
    expect(countOf("The settings of a call that name a place")).toBe(5);
  });
});

describe("#502: the flag and the settings of a command line", () => {
  test("C-7: --not-private is taken out wherever it stands before `--`, once; the words after `--` are not read", () => {
    expect(takeNotPrivateFlag([NOT_PRIVATE_FLAG, "-e", "(+ 1 2)"])).toEqual({ notPrivate: true, rest: ["-e", "(+ 1 2)"] });
    expect(takeNotPrivateFlag(["-e", "(+ 1 2)", NOT_PRIVATE_FLAG])).toEqual({ notPrivate: true, rest: ["-e", "(+ 1 2)"] });
    expect(takeNotPrivateFlag([NOT_PRIVATE_FLAG, NOT_PRIVATE_FLAG, "-e", "x"])).toEqual({ notPrivate: true, rest: ["-e", "x"] });
    expect(takeNotPrivateFlag(["-e", "(+ 1 2)"])).toEqual({ notPrivate: false, rest: ["-e", "(+ 1 2)"] });
    expect(takeNotPrivateFlag(["--", NOT_PRIVATE_FLAG])).toEqual({ notPrivate: false, rest: ["--", NOT_PRIVATE_FLAG] });
    // A word that merely contains the flag is a word of the call.
    expect(takeNotPrivateFlag(["-e", `(insert "${NOT_PRIVATE_FLAG}")`])).toEqual({ notPrivate: false, rest: ["-e", `(insert "${NOT_PRIVATE_FLAG}")`] });
  });

  test("C-6b, C-19, F-11: the socket of a call is read as its DOOR uses it: the client takes the first -s, then the first --socket replaces it, then TMAX_SOCKET; the launcher takes TMAX_SOCKET only", () => {
    const none = { workspaceDir: undefined, logPath: undefined, initFile: undefined };
    expect(readSettings(["--socket", "/a/s", "--eval", "x"], { TMAX_SOCKET: "/b/s" }, "client")).toEqual({ ...none, socket: "/a/s", home: undefined, tmpdir: undefined });
    expect(readSettings(["-s", "/a/s"], {}, "client")).toEqual({ ...none, socket: "/a/s", home: undefined, tmpdir: undefined });
    expect(readSettings(["--eval", "x"], { TMAX_SOCKET: "/b/s", HOME: "/h", TMPDIR: "/t" }, "client")).toEqual({ ...none, socket: "/b/s", home: "/h", tmpdir: "/t" });
    expect(readSettings(["--eval", "x"], { TMAX_SOCKET: "", HOME: "", TMPDIR: "" }, "client")).toEqual({ ...none, socket: undefined, home: undefined, tmpdir: undefined });
    // Both spellings, in both orders: the client lets `--socket` win over `-s`, wherever each stands.
    expect(readSettings(["-s", "/short/s", "--socket", "/long/s"], {}, "client").socket).toBe("/long/s");
    expect(readSettings(["--socket", "/long/s", "-s", "/short/s"], {}, "client").socket).toBe("/long/s");
    expect(readSettings(["--socket", "--eval"], {}, "client").socket).toBeUndefined();
    // The init file is the launcher's own (it hands it to the daemon it starts); the client has no such flag.
    expect(readSettings(["--init-file", "/i/init.tlisp", "-e", "x"], {}, "launcher").initFile).toBe("/i/init.tlisp");
    expect(readSettings(["--init-file", "/i/init.tlisp", "--eval", "x"], {}, "client").initFile).toBeUndefined();
    expect(readSettings(["--init-file", "--eval"], {}, "launcher").initFile).toBeUndefined();
    expect(readSettings(["--init-file", "", "-e", "x"], {}, "launcher").initFile).toBeUndefined();
    // The launcher has no `-s` and no `--socket`: on its door the socket is TMAX_SOCKET, else none.
    expect(readSettings(["-s", "/typed/s", "--socket", "/typed2/s", "-e", "x"], { TMAX_SOCKET: "/env/s" }, "launcher").socket).toBe("/env/s");
    expect(readSettings(["-s", "/typed/s", "-e", "x"], {}, "launcher").socket).toBeUndefined();
    // The two settings a daemon reads before HOME.
    expect(readSettings([], { TMAX_WORKSPACE_DIR: "/w", TMAX_LOG_PATH: "/l" }, "client")).toEqual({ ...none, socket: undefined, home: undefined, tmpdir: undefined, workspaceDir: "/w", logPath: "/l" });
  });

  test("C-21: a place is inside a folder by what the names resolve to, not by their spelling", () => {
    expect(isInsideFolder("/tmp", "/tmp")).toBe(true);
    expect(isInsideFolder("/tmp/", "/tmp")).toBe(true);
    expect(isInsideFolder("/tmp/x/a", "/tmp/x")).toBe(true);
    expect(isInsideFolder("/tmp/x/../x/a", "/tmp/x")).toBe(true);
    expect(isInsideFolder("/tmp/xy", "/tmp/x")).toBe(false);
    expect(isInsideFolder("/tmp/x-sibling/a", "/tmp/x")).toBe(false);
    expect(isInsideFolder(`${realpathSync("/tmp")}/x/a`, "/tmp/x")).toBe(true);
  });

  test("C-7, C-8, C-9, C-2, C-18, C-19, C-20: the gate", () => {
    const bare = { HOME: `${T}/h`, TMPDIR: `${T}/t` };
    const byFlag = gateDaemonCall([NOT_PRIVATE_FLAG, "-e", "(+ 1 2)"], "launcher", bare, { facts: () => FACTS });
    expect(byFlag.notPrivate).toBe(true);
    expect(byFlag.rest).toEqual(["-e", "(+ 1 2)"]);
    expect(byFlag.refusal).toBeNull();
    const free = gateDaemonCall(["--ping"], "launcher", {}, { facts: () => FACTS });
    expect(free.notPrivate).toBe(false);
    expect(free.refusal).toBeNull();
    expect(gateDaemonCall(["note.txt"], "launcher", {}, { facts: () => FACTS }).refusal).toBeNull();
    const allPrivate = { TMAX_SOCKET: PRIVATE.socket ?? "", HOME: PRIVATE.home ?? "", TMPDIR: PRIVATE.tmpdir ?? "" };
    const admitted = gateDaemonCall(["--eval", "(+ 1 2)"], "client", allPrivate, { facts: () => FACTS });
    expect(admitted.refusal).toBeNull();
    // The socket of the call is the one the client uses: `-s` names the default socket, `--socket` a private one.
    expect(gateDaemonCall(["-s", FACTS.defaultSocket, "--socket", PRIVATE.socket ?? "", "--eval", "x"], "client", bare, { facts: () => FACTS }).refusal).toBeNull();
    const toDefault = gateDaemonCall(["-s", PRIVATE.socket ?? "", "--socket", FACTS.defaultSocket, "--eval", "x"], "client", bare, { facts: () => FACTS });
    expect(toDefault.refusal).not.toBeNull();
    expect(toDefault.refusal?.includes(`TMAX_SOCKET names the default socket`)).toBe(true);
    // A line of a problem: two spaces, the setting, a space, a word of the reason.
    expect(toDefault.refusal?.match(/^ {2}[A-Z_]+ [a-z]+/gm)).toEqual(["  TMAX_SOCKET names"]);
    const refused = gateDaemonCall(["-e", "(+ 1 2)"], "launcher", bare, { facts: () => FACTS });
    expect(refused.notPrivate).toBe(false);
    expect(refused.refusal).not.toBeNull();
    expect(refused.refusal?.includes(PRIVATE_WAY)).toBe(true);
    expect(refused.refusal?.includes(NOT_PRIVATE_FLAG)).toBe(true);
    // `-w` starts a daemon with nobody on the socket: a bare one is refused; after `--` a verb is read too.
    expect(gateDaemonCall(["-w", "name"], "launcher", bare, { facts: () => FACTS }).refusal).not.toBeNull();
    expect(gateDaemonCall(["--", "--eval", "x"], "client", bare, { facts: () => FACTS }).refusal).not.toBeNull();
    expect(gateDaemonCall([NOT_PRIVATE_FLAG, "-w", "name"], "launcher", {}, { facts: () => FACTS }).refusal).toBeNull();
  });

  test("C-10: the refusal names each setting and its reason, the private way and the flag, once per line", () => {
    const text = refusalText([
      { setting: "TMAX_SOCKET", reason: "is not set: …" },
      { setting: "HOME", reason: "is the home of your account (…)" },
    ]);
    const lines = text.split("\n");
    expect(lines[0]).toContain("tmax: refused");
    expect(lines[1]).toBe("  TMAX_SOCKET is not set: …");
    expect(lines[2]).toBe("  HOME is the home of your account (…)");
    expect(lines.filter((line) => line.includes(PRIVATE_WAY))).toHaveLength(1);
    expect(lines.filter((line) => line.includes(NOT_PRIVATE_FLAG))).toHaveLength(1);
    expect(text.endsWith("\n")).toBe(false);
  });

  test("C-7: the TUI child is started with the socket and the workspace only: the flag reaches no TUI child", () => {
    expect(tuiClientArgs("/x/s", "ws")).toEqual(["-s", "/x/s", "--workspace", "ws"]);
    expect(tuiClientArgs("/x/s", undefined)).toEqual(["-s", "/x/s"]);
    expect(tuiClientArgs(undefined, "ws")).toEqual(["--workspace", "ws"]);
    expect(tuiClientArgs(undefined, undefined)).toEqual([]);
  });

  test("C-15: the flag travels to a daemon the launcher starts, only when the call was admitted by it", () => {
    expect(daemonArgsWithFlag(["/x/server.ts", "--init-file", "a"], true)).toEqual(["/x/server.ts", "--init-file", "a", NOT_PRIVATE_FLAG]);
    expect(daemonArgsWithFlag(["/x/server.ts"], false)).toEqual(["/x/server.ts"]);
  });
});

describe("#502: what the system says (the commands answer through a stand-in)", () => {
  const dscacheutil = "name: someone\npassword: ********\nuid: 501\ngid: 20\ndir: /Users/someone\nshell: /bin/zsh\ngecos: Someone\n";
  const answering: SystemRunner = (command, args) => {
    // The record of uid 501 only, as the system answers it.
    if (command.endsWith("dscacheutil")) return { status: 0, stdout: args.includes("501") ? dscacheutil : "", problem: "" };
    if (command.endsWith("getconf")) return { status: 0, stdout: "/var/folders/ab/abc/T/\n", problem: "" };
    if (command === "getent") return { status: 0, stdout: "someone:x:501:20::/home/someone:/bin/bash\n", problem: "" };
    return { status: 127, stdout: "", problem: "" };
  };

  test("macOS: the home of the account by dscacheutil, the temp folder of the user by getconf, without a trailing slash", () => {
    expect(accountHomeOf("darwin", 501, answering)).toEqual({ folder: "/Users/someone", why: "" });
    expect(userTempFolderOf("darwin", answering)).toEqual({ folder: "/var/folders/ab/abc/T", why: "" });
    const facts = guardFactsOf("darwin", 501, answering);
    expect(facts.accountHome).toBe("/Users/someone");
    expect(facts.userTempFolder).toBe("/var/folders/ab/abc/T");
    expect(facts.accountHomeNotKnown).toBe("");
    expect(facts.userTempFolderNotKnown).toBe("");
    expect(facts.defaultSocket).toContain("/server");
  });

  test("Linux: the home of the account by getent; no name for the temp folder of the user, which is \"nothing to compare\", not \"not known\"", () => {
    expect(accountHomeOf("linux", 501, answering)).toEqual({ folder: "/home/someone", why: "" });
    expect(userTempFolderOf("linux", answering)).toEqual({ folder: undefined, why: "" });
    const facts = guardFactsOf("linux", 501, answering);
    expect(facts.accountHomeNotKnown).toBe("");
    expect(facts.userTempFolderNotKnown).toBe("");
  });

  test("C-13, C-22: a source that does not answer, is not there, or has no record makes its answer not known, never a guess — the temp folder of the user too", () => {
    const silent: SystemRunner = () => ({ status: 1, stdout: "", problem: "" });
    expect(accountHomeOf("darwin", 501, silent)).toEqual({ folder: undefined, why: "dscacheutil did not name it (exit 1)" });
    expect(accountHomeOf("darwin", 4294967000, answering).folder).toBeUndefined();
    expect(accountHomeOf("darwin", 4294967000, answering).why).toContain("dscacheutil");
    expect(accountHomeOf("linux", 501, silent).why).toContain("getent");
    const absent: SystemRunner = () => ({ status: null, stdout: "", problem: "spawn getent ENOENT" });
    expect(accountHomeOf("linux", 501, absent).why).toContain("spawn getent ENOENT");
    expect(accountHomeOf("win32", 501, answering).folder).toBeUndefined();
    expect(accountHomeOf("darwin", undefined, answering).folder).toBeUndefined();
    const killed: SystemRunner = () => ({ status: null, stdout: "", problem: "killed by SIGTERM" });
    expect(userTempFolderOf("darwin", silent)).toEqual({ folder: undefined, why: "getconf did not name it (exit 1)" });
    expect(userTempFolderOf("darwin", killed).why).toContain("killed by SIGTERM");
    const facts = guardFactsOf("darwin", 501, killed);
    expect(facts.userTempFolder).toBeUndefined();
    expect(facts.userTempFolderNotKnown).toBe("getconf did not name it (killed by SIGTERM)");
    expect(userTempFolderOf("linux", silent)).toEqual({ folder: undefined, why: "" });
  });
});
