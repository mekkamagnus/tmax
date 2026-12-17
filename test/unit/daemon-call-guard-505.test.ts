/**
 * @file daemon-call-guard-505.test.ts
 * @description #505 — the four commands that were outside the rule of #502 come under it:
 *   `--stop`, `--workspace-new`, `--sweep --apply` and the confirmation bridge. The pure half:
 *   the lists of the guard and its gate, with the facts of the system given.
 *
 *   - `--stop` is a guarded verb like the calls that evaluate: refused without the three
 *     private settings, admitted by them or by `--not-private`.
 *   - `--workspace-new` was a guarded verb since #502: these rows prove it on both doors.
 *   - `--sweep --apply` is admitted by `--not-private` ALONE (the user, 2026-12-17: "Only
 *     --not-private"): a sweep acts on every daemon of the account, whatever socket the call
 *     names, so the three settings do not make it private. The dry run stays free.
 *   - The sweep's own entry (`bun src/server/sweep.ts --apply`) judges its command line with
 *     the same gate.
 *
 *   The rows that name a new behaviour are red on the tree before this piece; the rows of
 *   `--workspace-new` are green before and after (rows that were missing).
 */

import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  FLAG_ONLY_FLAGS,
  FREE_FLAGS,
  GUARDED_FLAGS,
  MODIFIER_FLAGS,
  NOT_PRIVATE_FLAG,
  PRIVATE_WAY,
  flagOnlyRefusalText,
  gateDaemonCall,
  isFlagOnlyCall,
  isGuardedCall,
  judgeDaemonCall,
} from "../../src/cli/daemon-call-guard.ts";
import { gateOfSweep } from "../../src/server/sweep.ts";

const REPO = join(import.meta.dir, "..", "..");

/** Private folders in a folder no test makes: nothing real, nothing that exists. */
const T = "/private/nowhere-505";
const FACTS = {
  defaultSocket: "/tmp/tmax-4294967000/server",
  accountHome: `${T}/account`,
  accountHomeNotKnown: "",
  userTempFolder: `${T}/usertmp`,
  userTempFolderNotKnown: "",
} as const;
const DEPS = { facts: () => FACTS };
/** The environment of a bare call: nothing private is set. */
const BARE = { HOME: `${T}/account`, TMPDIR: `${T}/usertmp` };
/** The refusal of the sweep's own entry (null: admitted). */
const sweepGate = (argv: readonly string[], env: Record<string, string>): string | null => gateOfSweep(argv, env, DEPS).refusal;
/** The three private settings, by the environment. */
const PRIVATE = { TMAX_SOCKET: `${T}/run/s`, HOME: `${T}/run/home`, TMPDIR: `${T}/run/tmp` };
const SETTINGS_NAMED = /^ {2}(TMAX_SOCKET|HOME|TMPDIR|TMAX_WORKSPACE_DIR|TMAX_LOG_PATH|--init-file) /gm;
const settingsNamed = (text: string): string[] => [...text.matchAll(SETTINGS_NAMED)].map((match) => match[1] ?? "");
const gate = (argv: readonly string[], door: "launcher" | "client", env: Record<string, string> = BARE): string | null =>
  gateDaemonCall(argv, door, env, DEPS).refusal;

describe("#505: the four commands come under the guard of the daemon calls", () => {
  test("C-1: --stop is a guarded verb on both doors and a free flag on neither", () => {
    expect(GUARDED_FLAGS.has("--stop")).toBe(true);
    expect(FREE_FLAGS.has("--stop")).toBe(false);
    expect(isGuardedCall(["--stop"], "launcher")).toBe(true);
    expect(isGuardedCall(["--stop"], "client")).toBe(true);
    // Wherever it stands, and on the launcher behind `--`.
    expect(isGuardedCall(["--", "--stop"], "client")).toBe(true);
  });

  test("C-1: a bare --stop is refused with the settings named and the private way; the flag admits it; the three private settings admit it", () => {
    for (const door of ["launcher", "client"] as const) {
      const refusal = gate(["--stop"], door);
      expect(refusal === null ? "" : settingsNamed(refusal)).toEqual(["TMAX_SOCKET", "HOME", "TMPDIR"]);
      expect(refusal).toContain(PRIVATE_WAY);
      expect(refusal).toContain(NOT_PRIVATE_FLAG);
      expect(gate([NOT_PRIVATE_FLAG, "--stop"], door)).toBeNull();
      expect(gate(["--stop"], door, PRIVATE)).toBeNull();
      // A private socket does not make a private HOME: the same line as for every guarded verb.
      expect(settingsNamed(gate(["--stop"], door, { ...PRIVATE, HOME: FACTS.accountHome }) ?? "")).toEqual(["HOME"]);
    }
  });

  test("C-2: --workspace-new is guarded on both doors: bare refused, the flag and the three private settings admit it", () => {
    expect(GUARDED_FLAGS.has("--workspace-new")).toBe(true);
    for (const door of ["launcher", "client"] as const) {
      expect(isGuardedCall(["--workspace-new", "w"], door)).toBe(true);
      expect(settingsNamed(gate(["--workspace-new", "w"], door) ?? "")).toEqual(["TMAX_SOCKET", "HOME", "TMPDIR"]);
      expect(gate([NOT_PRIVATE_FLAG, "--workspace-new", "w"], door)).toBeNull();
      expect(gate(["--workspace-new", "w"], door, PRIVATE)).toBeNull();
    }
  });

  test("C-3: --apply and --force are the verbs only the flag admits, read EVERYWHERE in the command line; --sweep alone is free (a dry run)", () => {
    for (const door of ["launcher", "client"] as const) {
      expect(isGuardedCall(["--sweep", "--apply"], door)).toBe(true);
      expect(isGuardedCall(["--apply", "--sweep"], door)).toBe(true);
      expect(isGuardedCall(["--sweep", "--apply", "--force"], door)).toBe(true);
      // --force is read everywhere: behind -- too (the sweep's own parser reads it there).
      expect(isGuardedCall(["--sweep", "--force"], door)).toBe(true);
      expect(isGuardedCall(["--sweep", "--", "--force"], door)).toBe(true);
      expect(isGuardedCall(["--force"], door)).toBe(true);
      expect(isGuardedCall(["--sweep"], door)).toBe(false);
    }
    expect(MODIFIER_FLAGS.has("--apply")).toBe(false);
    expect(MODIFIER_FLAGS.has("--force")).toBe(false);
    expect([...FLAG_ONLY_FLAGS].sort()).toEqual(["--apply", "--force"]);
    expect(isFlagOnlyCall(["--sweep", "--apply"])).toBe(true);
    expect(isFlagOnlyCall(["--sweep"])).toBe(false);
    // The flag admits them wherever the verb stands; the settings do not admit them anywhere.
    for (const argv of [["--sweep", "--force"], ["--sweep", "--", "--apply"], ["--", "--apply"], ["--force"]]) {
      for (const door of ["launcher", "client"] as const) {
        expect(gate(argv, door, PRIVATE)).toBe(flagOnlyRefusalText());
        expect(gate([NOT_PRIVATE_FLAG, ...argv], door, BARE)).toBeNull();
      }
    }
  });

  test("C-3: a sweep with --apply is admitted by the flag ALONE: bare, and with the three private settings, it is refused", () => {
    for (const door of ["launcher", "client"] as const) {
      expect(gate(["--sweep", "--apply"], door)).not.toBeNull();
      // The answer of the user (2026-12-17: "Only --not-private"): the three settings do not admit it.
      const withSettings = gate(["--sweep", "--apply"], door, PRIVATE);
      expect(withSettings).not.toBeNull();
      expect(settingsNamed(withSettings ?? "")).toEqual([]);
      expect(gate(["--sweep", "--apply", "--force"], door, PRIVATE)).not.toBeNull();
      expect(gate([NOT_PRIVATE_FLAG, "--sweep", "--apply"], door)).toBeNull();
      expect(gate([NOT_PRIVATE_FLAG, "--sweep", "--apply", "--force"], door, BARE)).toBeNull();
    }
  });

  test("C-3: the refusal of a sweep names the flag and says why the three settings do not admit it; it does not send the caller to the private way, and its example does not change what was asked", () => {
    const refusal = flagOnlyRefusalText();
    expect(refusal).toContain("tmax: refused");
    expect(refusal).toContain(NOT_PRIVATE_FLAG);
    expect(refusal).toContain("every daemon");
    expect(refusal).toContain("the SAME command");
    expect(refusal).not.toContain(PRIVATE_WAY);
    // The suggested command must not change a dry run into a sweep that acts (round 2, F-3):
    // the refusal never suggests --apply when the refused call carried only --force.
    expect(refusal).not.toContain(`--not-private --sweep --apply`);
    expect(settingsNamed(refusal)).toEqual([]);
    expect(gate(["--sweep", "--apply"], "launcher", PRIVATE)).toBe(refusal);
    expect(gate(["--sweep", "--force"], "launcher", PRIVATE)).toBe(refusal);
  });

  test("C-4: the bridge carries no verb of the lists: its command line is judged by the gate of a call that is guarded by what it does", () => {
    // Bare: judged on the three settings like every guarded call; the flag and the settings admit it.
    expect(settingsNamed(judgeDaemonCall(["fikra", "a-token"], "client", BARE, DEPS).refusal ?? "")).toEqual(["TMAX_SOCKET", "HOME", "TMPDIR"]);
    expect(judgeDaemonCall([NOT_PRIVATE_FLAG, "fikra", "a-token"], "client", BARE, DEPS).refusal).toBeNull();
    expect(judgeDaemonCall(["fikra", "a-token"], "client", PRIVATE, DEPS).refusal).toBeNull();
    // The socket the gate judges is the one the bridge dials: a third argument, as -s names it.
    expect(settingsNamed(judgeDaemonCall(["-s", FACTS.defaultSocket, "fikra", "a-token"], "client", PRIVATE, DEPS).refusal ?? "")).toEqual(["TMAX_SOCKET"]);
    expect(judgeDaemonCall(["-s", `${T}/run/s`, "fikra", "a-token"], "client", BARE, DEPS).refusal).not.toBeNull();
    // The data of the bridge is opaque: a value that looks like an option of a client (a source, a
    // token, a third argument) is never read as one. What the gate judges is the socket the bridge
    // will dial, named as -s names it, and nothing else.
    expect(settingsNamed(judgeDaemonCall(["-s", `${T}/run/s`, "--socket", FACTS.defaultSocket, "fikra"], "client", PRIVATE, DEPS).refusal ?? "")).toEqual(["TMAX_SOCKET"]);
    expect(judgeDaemonCall(["-s", `${T}/run/s`, "--eval", "x"], "client", PRIVATE, DEPS).refusal).toBeNull();
    // An empty third argument: the bridge dials TMAX_SOCKET then, and the gate judges that one.
    expect(judgeDaemonCall(["-s", "", "fikra", "a-token"], "client", PRIVATE, DEPS).refusal).toBeNull();
    expect(settingsNamed(judgeDaemonCall(["-s", "", "fikra", "a-token"], "client", BARE, DEPS).refusal ?? "")).toEqual(["TMAX_SOCKET", "HOME", "TMPDIR"]);
  });

  test("C-3: the census of the lists: 18 guarded verbs of the client, 14 free flags, 15 modifiers, two verbs that only the flag admit; no word in two lists", () => {
    expect(GUARDED_FLAGS.size).toBe(18);
    expect(FREE_FLAGS.size).toBe(14);
    expect(MODIFIER_FLAGS.size).toBe(15);
    expect(FLAG_ONLY_FLAGS.size).toBe(2);
    const LISTS = { guarded: GUARDED_FLAGS, free: FREE_FLAGS, modifier: MODIFIER_FLAGS, "flag-only": FLAG_ONLY_FLAGS } as const;
    const inTwoLists = Object.entries(LISTS).flatMap(([name, list]) =>
      [...list]
        .filter((word) => Object.entries(LISTS).some(([other, otherList]) => other !== name && otherList.has(word)))
        .map((word) => `${word} of ${name} is in another list too`),
    );
    expect(inTwoLists).toEqual([]);
  });

  test("C-3: the sweep's own entry judges its command line with the same gate: bare and with the three settings refused, the flag admits, a dry run is not judged", () => {
    expect(sweepGate(["--apply"], BARE)).toBe(flagOnlyRefusalText());
    expect(sweepGate(["--apply"], PRIVATE)).toBe(flagOnlyRefusalText());
    expect(sweepGate([NOT_PRIVATE_FLAG, "--apply"], BARE)).toBeNull();
    expect(sweepGate(["--apply", "--force"], BARE)).toBe(flagOnlyRefusalText());
    // --force alone: admitted by the flag alone, refused with the settings (it makes the canonical daemon a target).
    expect(sweepGate(["--force"], BARE)).toBe(flagOnlyRefusalText());
    expect(sweepGate(["--force"], PRIVATE)).toBe(flagOnlyRefusalText());
    expect(sweepGate([NOT_PRIVATE_FLAG, "--force"], BARE)).toBeNull();
    // The command line is judged whole: --apply behind -- too.
    expect(sweepGate(["--", "--apply"], PRIVATE)).toBe(flagOnlyRefusalText());
    expect(sweepGate(["--sweep", "--", "--force"], BARE)).toBe(flagOnlyRefusalText());
    expect(sweepGate([], BARE)).toBeNull();
    expect(sweepGate(["--sweep"], BARE)).toBeNull();
  });

  test("C-3: with --apply and --force the canonical daemon is reaped only when the sweep was asked to apply; the count of a dry run says the same (read in its source)", () => {
    const source = readFileSync(join(REPO, "src", "server", "sweep.ts"), "utf8");
    expect(source).toContain("if (opts.apply && opts.force) await reapCandidate(c, deps, report);");
    // The count of a dry run names what a sweep with --apply would act on, with the same condition.
    const report = source.slice(source.indexOf("function printReport("));
    expect(report).toContain("c.kind === 'canonical-live' && opts.force");
  });

  test("C-3: the entry of the sweep calls the gate before anything is swept, and its refusal STOPS the entry (a mutation that only prints would be seen)", () => {
    const source = readFileSync(join(REPO, "src", "server", "sweep.ts"), "utf8");
    const main = source.slice(source.indexOf("export async function main("));
    const body = main.slice(0, main.indexOf("\n}"));
    expect(body.indexOf("gateOfSweep(")).not.toBe(-1);
    expect(body.indexOf("runSweep(")).toBeGreaterThan(body.indexOf("gateOfSweep("));
    expect(body.indexOf("if (gate.refusal")).toBeGreaterThan(body.indexOf("gateOfSweep("));
    expect(body.indexOf("runSweep(")).toBeGreaterThan(body.indexOf("if (gate.refusal"));
    // The refusal branch RETURNS: a body that only prints would go on to the sweep.
    const refusalBranch = body.slice(body.indexOf("if (gate.refusal"), body.indexOf("runSweep("));
    expect(refusalBranch).toContain("return 1;");
    // And the behaviour: the gate of the entry is called with the arguments of main — a refusal
    // exits before runSweep. Proven by running the entry directly (no --apply, no --force: a call
    // the gate refuses prints the refusal and exits 1 without reading or writing anything).
    const entry = spawnSync(process.execPath, [join(REPO, "src", "server", "sweep.ts"), "--", "--force"], {
      cwd: REPO, encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"],
      env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: join(REPO, "GRADE", "guard2", "505", "entry-home"), TMPDIR: join(REPO, "GRADE", "guard2", "505"), TMAX_SOCKET: "" },
    });
    expect(entry.status).toBe(1);
    expect(entry.stdout).toBe("");
    expect(entry.stderr).toContain("tmax: refused");
    expect(entry.stderr).toContain(NOT_PRIVATE_FLAG);
  });
});
