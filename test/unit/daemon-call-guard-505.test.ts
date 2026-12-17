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

import { describe, expect, spyOn, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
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
  judgeSocketCall,
} from "../../src/cli/daemon-call-guard.ts";
import { canonicalSocket, gateOfSweep, main, pidsListedByLsof, printReport, runSweep, type SweepOptions, type SweepReport, type SweepRunner } from "../../src/server/sweep.ts";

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
/** The stand-in of the default socket: a uid that has no account (nothing is created for it in this file). */
const NO_ACCOUNT = { SUDO_UID: "4294967000" } as const;
const BARE = { ...NO_ACCOUNT, HOME: `${T}/account`, TMPDIR: `${T}/usertmp` };
/** The refusal of the sweep's own entry (null: admitted). */
const sweepGate = (argv: readonly string[], env: Record<string, string>): string | null => gateOfSweep(argv, env, DEPS).refusal;
/** The three private settings, by the environment. */
const PRIVATE = { ...NO_ACCOUNT, TMAX_SOCKET: `${T}/run/s`, HOME: `${T}/run/home`, TMPDIR: `${T}/run/tmp` };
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

  test("C-3: the refusal of a sweep names the flag and says why the three settings do not admit it; it does not send the caller to the private way, and names NO command (round 3, F-33)", () => {
    const refusal = flagOnlyRefusalText();
    expect(refusal).toContain("tmax: refused");
    expect(refusal).toContain(NOT_PRIVATE_FLAG);
    expect(refusal).toContain("daemon of this account");
    expect(refusal).toContain("the SAME command");
    expect(refusal).toContain("SAME entry");
    expect(refusal).not.toContain(PRIVATE_WAY);
    // The refusal names no command at all: an example would change the executable or the
    // operation for the sweep's own entry and the client (round 3, F-33).
    expect(refusal).not.toContain("tmax --not-private");
    expect(refusal).not.toContain(`--not-private --sweep --apply`);
    // Round 5, F-53: the refusal never advises adding --apply to what was a dry run. It says
    // that without --apply every sweep is a dry run, and what --force adds.
    expect(refusal).not.toContain("needs --apply too");
    expect(refusal).toContain("Without --apply every sweep is a dry run");
    expect(refusal).toContain("--apply and --force are given together");
    expect(settingsNamed(refusal)).toEqual([]);
    expect(gate(["--sweep", "--apply"], "launcher", PRIVATE)).toBe(refusal);
    expect(gate(["--sweep", "--force"], "launcher", PRIVATE)).toBe(refusal);
  });

  test("C-4: the judgment the bridge uses — its socket judged as ITSELF (an empty command line), so no data can move it: the function the bridge calls, with the socket as a value", () => {
    // Round 3, F-34: the table exercises the bridge's ACTUAL judgment (`judgeSocketCall`, the
    // one function `bin/tmax-mcp-confirmation.ts` calls), not a synthetic client parser.
    const problems = (socket: string, env: Record<string, string>): string[] => {
      const judged = judgeSocketCall(socket, env, DEPS);
      return judged._tag === "Left" ? judged.left.map((problem) => problem.setting) : [];
    };
    // The socket is the value given: the environment's TMAX_SOCKET is REPLACED by it (a bridge
    // whose third argument names the default socket is refused on that socket, though its
    // environment names a private one).
    expect(problems(`${T}/run/s`, { ...PRIVATE, TMAX_SOCKET: `${T}/run/other` })).toEqual([]);
    expect(problems(FACTS.defaultSocket, { ...PRIVATE, TMAX_SOCKET: `${T}/run/s` })).toEqual(["TMAX_SOCKET"]);
    // A relative socket, a value that carries another setting, the default socket: refused by their own line.
    expect(problems("relative", PRIVATE)).toEqual(["TMAX_SOCKET"]);
    expect(problems(`${T}/run/s TMPDIR=/x HOME=/y`, PRIVATE)).toEqual(["TMAX_SOCKET"]);
    // A value that looks like an option is a socket VALUE like any other: judged, never parsed.
    expect(problems("-s", PRIVATE)).toEqual(["TMAX_SOCKET"]);
    expect(problems("--socket", PRIVATE)).toEqual(["TMAX_SOCKET"]);
    // The other settings are judged as everywhere: the account's HOME, the system's TMPDIR.
    expect(problems(`${T}/run/s`, { ...PRIVATE, HOME: FACTS.accountHome })).toEqual(["HOME"]);
    expect(problems(`${T}/run/s`, { ...PRIVATE, TMPDIR: "/tmp" })).toEqual(["TMPDIR"]);
    // No setting in the environment: the socket is the value given (private), HOME and TMPDIR are not set.
    expect(problems(`${T}/run/s`, {})).toEqual(["HOME", "TMPDIR"]);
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

  test("C-3: the apply-by-force matrix over a PLANTED canonical daemon — the daemon is signalled, and its files removed, only when the sweep was asked to apply AND --force is there; --force alone is a dry run", async () => {
    // Round 3, F-32: a source pin cannot tell an extra unconditional reap. Here the effects are
    // RECORDED: every signal the sweep sends, and every file it removes. The candidate is a
    // daemon that owns the canonical socket of a uid that has no account; its lock is in a
    // private scan root. Nothing real is read or signalled.
    const scanRoot = mkdtempSync(join(tmpdir(), "tmax-505-matrix-"));
    try {
      const PID = 555001; // a pid that exists on no machine
      const CANON = canonicalSocket(4294967000);
      const lock = join(scanRoot, "tmax-canon", "server.lock");
      const socketFile = join(scanRoot, "tmax-canon", "server");
      const plant = (): void => {
        mkdirSync(dirname(lock), { recursive: true });
        writeFileSync(lock, JSON.stringify({ pid: PID, socketPath: socketFile, startedAt: "x", cwd: "x" }));
        writeFileSync(socketFile, "");
      };
      const run = async (apply: boolean, force: boolean) => {
        plant();
        const signals: string[] = [];
        let dead = false;
        const report = await runSweep({
          apply, force, uid: 4294967000, scanRoot,
          deps: {
            ps: () => [{ pid: PID, ppid: 1, command: "bun /repo/src/server/server.ts" }],
            canonicalPids: () => new Set<number>([PID]),
            kill: (pid: number, sig: string | number) => {
              if (sig === 0) {
                if (dead) throw new Error("ESRCH");
                return;
              }
              signals.push(`${pid}:${String(sig)}`);
              dead = true;
            },
          },
        });
        return { signals, report, lockKept: existsSync(lock), socketKept: existsSync(socketFile) };
      };
      // The dry runs: nothing is signalled and nothing removed, whatever --force says.
      for (const [apply, force] of [[false, false], [false, true], [true, false]] as const) {
        const ran = await run(apply, force);
        expect(ran.signals).toEqual([]);
        expect(ran.report.reaped).toEqual([]);
        expect(ran.report.kept).toBe(1);
        expect(ran.lockKept).toBe(true);
        expect(ran.socketKept).toBe(true);
      }
      // apply && force: the canonical daemon is signalled once and its files go.
      const acting = await run(true, true);
      expect(acting.signals).toEqual([`${PID}:SIGTERM`]);
      expect(acting.report.reaped).toEqual([PID]);
      expect(acting.lockKept).toBe(false);
      expect(acting.socketKept).toBe(false);
    } finally {
      rmSync(scanRoot, { recursive: true, force: true });
    }
  });

  test("C-3: the witnesses of the canonical daemon — a witness PROTECTS and never authorizes a signal: the sidecar's pid is the canonical daemon when lsof answers nothing (never an orphan, never signalled without lsof's word); a dead daemon's sidecar is a stale lock an ordinary --apply removes; lsof's word alone keeps a sidecar out of the stale path", async () => {
    // Rounds 5 and 6 (F-50, F-87, F-89, F-96, F-97): the sidecar of the canonical socket
    // (the lock BESIDE that socket, found by its path in the private scan root — never a lock
    // that says so in its text) and lsof are two witnesses. Evidence protects; only lsof
    // authorizes a canonical reap. Nothing real is read or signalled: the lock is planted in a
    // private scan root, the pid exists on no machine, the uid has no account and its canonical
    // socket is never created (asserted).
    const scanRoot = mkdtempSync(join(tmpdir(), "tmax-505-witness-"));
    try {
      const PID = 555002;
      const uid = 4294967000;
      const CANON = canonicalSocket(uid);
      const sidecarDir = join(scanRoot, `tmax-${uid}`);
      const sidecar = join(sidecarDir, "server.lock");
      expect(existsSync(CANON)).toBe(false);
      const sidecarOf = (pid: number | undefined): void => {
        mkdirSync(sidecarDir, { recursive: true });
        writeFileSync(sidecar, JSON.stringify({ pid, socketPath: CANON, startedAt: "x", cwd: "x" }));
      };
      const DAEMON = { pid: PID, ppid: 1, command: "bun /repo/src/server/server.ts" };
      const run = async (apply: boolean, force: boolean, ps: readonly { pid: number; ppid: number; command: string }[], lsof: readonly number[]) => {
        const signals: string[] = [];
        let dead = false;
        const report = await runSweep({
          apply, force, uid, scanRoot,
          deps: {
            ps: () => [...ps],
            canonicalPids: () => new Set<number>(lsof),
            kill: (pid: number, sig: string | number) => {
              if (sig === 0) {
                if (dead) throw new Error("ESRCH");
                return;
              }
              signals.push(`${pid}:${String(sig)}`);
              dead = true;
            },
          },
        });
        return { signals, report, sidecarKept: existsSync(sidecar), kinds: report.candidates.map((c) => c.kind) };
      };
      // A. lsof answers nothing; the daemon is listed with its parent gone (the shape of an
      // orphan) and the sidecar names it: it is the canonical daemon. --apply alone: kept.
      sidecarOf(PID);
      const protectedAlone = await run(true, false, [DAEMON], []);
      expect(protectedAlone.kinds).toEqual(["canonical-live"]);
      expect(protectedAlone.signals).toEqual([]);
      expect(protectedAlone.sidecarKept).toBe(true);
      // ... and so under --apply with --force: the sidecar's word does not authorize a signal.
      sidecarOf(PID);
      const protectedForced = await run(true, true, [DAEMON], []);
      expect(protectedForced.signals).toEqual([]);
      expect(protectedForced.report.reaped).toEqual([]);
      expect(protectedForced.sidecarKept).toBe(true);
      // With lsof's word too, --apply with --force reaps it.
      sidecarOf(PID);
      const confirmed = await run(true, true, [DAEMON], [PID]);
      expect(confirmed.signals).toEqual([`${PID}:SIGTERM`]);
      expect(confirmed.sidecarKept).toBe(false);
      // B. The process table omits the daemon while lsof names it: its sidecar is not stale.
      sidecarOf(PID);
      const omitted = await run(true, false, [], [PID]);
      expect(omitted.report.removedLocks).toEqual([]);
      expect(omitted.sidecarKept).toBe(true);
      // C. The sidecar's pid now belongs to ANOTHER program (a recycled pid): nobody is
      // signalled — not even under --apply with --force; the stale sidecar goes.
      sidecarOf(PID);
      const recycled = await run(true, true, [{ pid: PID, ppid: 1, command: "sleep 30" }], []);
      expect(recycled.signals).toEqual([]);
      expect(recycled.report.reaped).toEqual([]);
      expect(recycled.sidecarKept).toBe(false);
      // D. The daemon is DEAD (its pid is gone): its sidecar is a stale lock, and an ordinary
      // --apply removes it (the lifecycle script of the repository relies on it).
      sidecarOf(PID);
      const dead = await run(true, false, [], []);
      expect(dead.kinds).toEqual(["stale-dead"]);
      expect(dead.signals).toEqual([]);
      expect(dead.sidecarKept).toBe(false);
      // A dry run never touches it.
      sidecarOf(PID);
      const dry = await run(false, true, [], []);
      expect(dry.sidecarKept).toBe(true);
      expect(existsSync(CANON)).toBe(false);
    } finally {
      rmSync(scanRoot, { recursive: true, force: true });
    }
  });

  test("C-3: when BOTH witnesses fail (the sidecar is unreadable and lsof answers nothing), a live daemon with no lock is an orphan whose socket is UNKNOWN: the sweep does not act on it without --force", async () => {
    // Round 6, F-88 and F-99: absence of ownership evidence is not evidence that the daemon
    // is not the canonical one. --apply alone keeps it; --apply with --force (the consent to
    // sweep everything) reaps it.
    const scanRoot = mkdtempSync(join(tmpdir(), "tmax-505-unidentified-"));
    try {
      const PID = 555004;
      const uid = 4294967000;
      const sidecarDir = join(scanRoot, `tmax-${uid}`);
      mkdirSync(sidecarDir, { recursive: true });
      writeFileSync(join(sidecarDir, "server.lock"), "not a lock: truncated");
      const run = async (apply: boolean, force: boolean) => {
        const signals: string[] = [];
        let dead = false;
        const report = await runSweep({
          apply, force, uid, scanRoot,
          deps: {
            ps: () => [{ pid: PID, ppid: 1, command: "bun /repo/src/server/server.ts" }],
            canonicalPids: () => new Set<number>(),
            kill: (pid: number, sig: string | number) => {
              if (sig === 0) {
                if (dead) throw new Error("ESRCH");
                return;
              }
              signals.push(`${pid}:${String(sig)}`);
              dead = true;
            },
          },
        });
        return { signals, report };
      };
      const alone = await run(true, false);
      expect(alone.signals).toEqual([]);
      expect(alone.report.reaped).toEqual([]);
      const forced = await run(true, true);
      expect(forced.signals).toEqual([`${PID}:SIGTERM`]);
      expect(forced.report.reaped).toEqual([PID]);
    } finally {
      rmSync(scanRoot, { recursive: true, force: true });
    }
  });

  test("C-3: a lock that CLAIMS the canonical socket is not the canonical sidecar, and gives no right over the canonical files: an orphan linked to such a lock is reaped, and the canonical socket and its sidecar stay", async () => {
    // Round 6, F-97 and F-98: the sidecar is found by its PATH. A lock elsewhere that names
    // the canonical socket in its text, sharing an orphan's pid, confers nothing: the orphan
    // is signalled, and no file naming the canonical socket is removed on that word.
    const scanRoot = mkdtempSync(join(tmpdir(), "tmax-505-claim-"));
    try {
      const PID = 555005;
      const uid = 4294967000;
      const CANON = canonicalSocket(uid);
      const claimDir = join(scanRoot, "tmax-elsewhere");
      mkdirSync(claimDir, { recursive: true });
      writeFileSync(join(claimDir, "server.lock"), JSON.stringify({ pid: PID, socketPath: CANON, startedAt: "x", cwd: "x" }));
      const signals: string[] = [];
      let dead = false;
      const report = await runSweep({
        apply: true, force: true, uid, scanRoot,
        deps: {
          ps: () => [{ pid: PID, ppid: 1, command: "bun /repo/src/server/server.ts" }],
          canonicalPids: () => new Set<number>(),
          kill: (pid: number, sig: string | number) => {
            if (sig === 0) {
              if (dead) throw new Error("ESRCH");
              return;
            }
            signals.push(`${pid}:${String(sig)}`);
            dead = true;
          },
        },
      });
      expect(report.candidates.map((c) => c.kind)).toEqual(["orphan"]);
      expect(signals).toEqual([`${PID}:SIGTERM`]);
      expect(report.reaped).toEqual([PID]);
      // The lock names the canonical socket: the sweep removed nothing on that word — the lock
      // itself included, since its path is not the sidecar's and its content claims the canonical.
      expect(report.removedSockets).toEqual([]);
      expect(existsSync(CANON)).toBe(false);
    } finally {
      rmSync(scanRoot, { recursive: true, force: true });
    }
  });

  test("C-3: a daemon that SURVIVES the signals keeps its files: the sweep does not disconnect a living daemon from its socket and lock, and does not count it as reaped", async () => {
    // Round 5, F-68 and F-69: the reap is confirmed by the probe, not assumed from the signal.
    const scanRoot = mkdtempSync(join(tmpdir(), "tmax-505-survivor-"));
    try {
      const PID = 555003;
      const lock = join(scanRoot, "tmax-orphan", "server.lock");
      const socketFile = join(scanRoot, "tmax-orphan", "server");
      mkdirSync(dirname(lock), { recursive: true });
      writeFileSync(lock, JSON.stringify({ pid: PID, socketPath: socketFile, startedAt: "x", cwd: "x" }));
      writeFileSync(socketFile, "");
      const signals: string[] = [];
      const report = await runSweep({
        apply: true, force: false, uid: 4294967000, scanRoot,
        deps: {
          ps: () => [{ pid: PID, ppid: 1, command: "bun /repo/src/server/server.ts" }],
          canonicalPids: () => new Set<number>(),
          // The daemon ignores every signal: the probe answers "alive" each time.
          kill: (pid: number, sig: string | number) => {
            if (sig !== 0) signals.push(`${pid}:${String(sig)}`);
          },
          graceMs: 1,
          sleep: async () => { await new Promise((resolve) => setTimeout(resolve, 5)); },
        },
      });
      expect(signals).toEqual([`${PID}:SIGTERM`, `${PID}:SIGKILL`]);
      expect(report.reaped).toEqual([]);
      expect(report.removedLocks).toEqual([]);
      expect(report.removedSockets).toEqual([]);
      // Round 6, F-104: the sweep could not end it — the report NAMES it, and says so.
      expect(report.survived).toEqual([PID]);
      const said: string[] = [];
      const log = spyOn(console, "log").mockImplementation((line: unknown) => { said.push(String(line)); });
      try {
        printReport(report, { apply: true, force: false, uid: 4294967000 });
      } finally {
        log.mockRestore();
      }
      expect(said.join("\n")).toContain("SURVIVED (still running, files kept): 555003.");
      expect(said.join("\n")).toContain("reaped 0 daemon(s)");
      expect(existsSync(lock)).toBe(true);
      expect(existsSync(socketFile)).toBe(true);
    } finally {
      rmSync(scanRoot, { recursive: true, force: true });
    }
  });

  test("C-3: what the sweep PRINTS says what it did, and a dry run names the count a sweep with --apply would act on — read from the real formatter", () => {
    // Round 3, F-43: the formatter is exercised, not pinned in the source. Its lines are
    // captured; each says the number the same candidate matrix makes runSweep act on.
    const PID = 555001;
    const candidate = { pid: PID, ppid: 1, command: "bun /repo/src/server/server.ts", socketPath: undefined, lockFile: undefined, kind: "canonical-live" as const, confirmed: true, ageMs: undefined };
    const printed = (report: SweepReport, opts: { apply: boolean; force: boolean }): string[] => {
      const options: SweepOptions = { ...opts, uid: 0 };
      const lines: string[] = [];
      const log = spyOn(console, "log").mockImplementation((line: unknown) => { lines.push(String(line)); });
      try {
        printReport(report, options);
      } finally {
        log.mockRestore();
      }
      return lines;
    };
    // A dry run with --force names the canonical daemon; without --force it does not.
    expect(printed({ candidates: [candidate], reaped: [], removedLocks: [], removedSockets: [], kept: 1, survived: [] }, { apply: false, force: true }).join("\n")).toContain("dry-run: 1 candidate(s)");
    expect(printed({ candidates: [candidate], reaped: [], removedLocks: [], removedSockets: [], kept: 1, survived: [] }, { apply: false, force: false }).join("\n")).toContain("dry-run: 0 candidate(s)");
    // An acting sweep reports what it did: the numbers of the report, not a fixed text. The
    // daemon reaped here is the CANONICAL one: the count says "daemon(s)" (round 5, F-54), not
    // a narrower name.
    const acting = printed({ candidates: [candidate], reaped: [PID], removedLocks: ["/x/a.lock"], removedSockets: ["/x/a"], kept: 2, survived: [] }, { apply: true, force: true }).join("\n");
    expect(acting).toContain("reaped 1 daemon(s)");
    expect(acting).not.toContain("orphan(s)");
    expect(acting).toContain("removed 1 lock(s) + 1 socket(s)");
    expect(acting).toContain("kept 2");
    // A dry run never suggests a command that acts: it says the consent, and names no --apply call.
    const dry = printed({ candidates: [candidate], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [] }, { apply: false, force: true }).join("\n");
    expect(dry).toContain(NOT_PRIVATE_FLAG);
    expect(dry).not.toContain("--not-private --sweep --apply");
    // An EMPTY report gets its summary too (round 5, F-52): what the sweep says of itself does
    // not depend on what else runs on the machine.
    const emptyDry = printed({ candidates: [], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [] }, { apply: false, force: false }).join("\n");
    expect(emptyDry).toContain("no tmax daemons or stale locks found.");
    expect(emptyDry).toContain("dry-run: 0 candidate(s) would be swept.");
    expect(emptyDry).toContain("Nothing was signalled or removed");
    const emptyActing = printed({ candidates: [], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [] }, { apply: true, force: true }).join("\n");
    expect(emptyActing).toContain("reaped 0 daemon(s)");
    // An acting sweep with nothing left behind says nothing of survivors.
    expect(emptyActing).not.toContain("SURVIVED");
  });

  test("C-3: the pids the owner lookup PRINTED are its evidence, whatever its exit status; it printed none, there are none", () => {
    // Round 6, F-101: `realCanonicalPids` used to drop the names when the exit status was not
    // zero — a listing that names the owner and still fails left the canonical daemon unpromoted.
    expect([...pidsListedByLsof("4242\n")]).toEqual([4242]);
    expect([...pidsListedByLsof("4242\n777\n")]).toEqual([4242, 777]);
    expect([...pidsListedByLsof("")]).toEqual([]);
    expect([...pidsListedByLsof("\n")]).toEqual([]);
    expect([...pidsListedByLsof("0\n-1\nabc\n")]).toEqual([]);
  });

  test("C-3: the entry itself, with a RECORDER in place of the sweep: a refused call never reaches the sweep; an admitted one reaches it with the options the command line named", async () => {
    // Round 3, F-44: exit status and source order do not prove that a refused entry performed
    // no discovery or sweep. The entry is run IN THIS PROCESS with its sweep replaced by a
    // recorder: the complete call trace is the proof. (The gate reads process.env: the settings
    // are put there for the time of each call and put back.)
    const BEFORE = { TMAX_SOCKET: process.env.TMAX_SOCKET, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, SUDO_UID: process.env.SUDO_UID };
    const setEnv = (env: Record<string, string>): void => {
      for (const name of ["TMAX_SOCKET", "HOME", "TMPDIR", "SUDO_UID"]) delete process.env[name];
      for (const [name, value] of Object.entries(env)) process.env[name] = value;
    };
    const restore = (): void => {
      setEnv({});
      for (const [name, value] of Object.entries(BEFORE)) if (value !== undefined) process.env[name] = value;
    };
    const trace: Array<{ apply: boolean; force: boolean }> = [];
    const recorder: SweepRunner = async (opts) => {
      trace.push({ apply: opts.apply, force: opts.force });
      return { candidates: [], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [] };
    };
    const error = spyOn(console, "error").mockImplementation(() => undefined);
    const log = spyOn(console, "log").mockImplementation(() => undefined);
    try {
      // Refused, with the three private settings: the recorder is not reached, the refusal is
      // printed, and the entry returns 1.
      setEnv(PRIVATE);
      for (const argv of [["--apply"], ["--force"], ["--sweep", "--force"], ["--", "--apply"], ["--sweep", "--", "--force"]]) {
        trace.length = 0;
        expect(await main(argv, recorder)).toBe(1);
        expect(trace).toEqual([]);
      }
      // Admitted by the flag: the recorder is reached once, with what the command line named.
      for (const [argv, wanted] of [
        [[NOT_PRIVATE_FLAG, "--apply"], { apply: true, force: false }],
        [[NOT_PRIVATE_FLAG, "--force"], { apply: false, force: true }],
        [[NOT_PRIVATE_FLAG, "--apply", "--force"], { apply: true, force: true }],
        [[NOT_PRIVATE_FLAG, "--", "--force"], { apply: false, force: true }],
      ] as const) {
        setEnv(BARE);
        trace.length = 0;
        expect(await main([...argv], recorder)).toBe(0);
        expect(trace).toEqual([wanted]);
      }
      // A dry run with no setting at all reaches the sweep too (it is free).
      setEnv(BARE);
      trace.length = 0;
      expect(await main([], recorder)).toBe(0);
      expect(trace).toEqual([{ apply: false, force: false }]);
    } finally {
      error.mockRestore();
      log.mockRestore();
      restore();
    }
  });
});
