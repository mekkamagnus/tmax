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
import { basename, dirname, join } from "node:path";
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
  judgeSocketCall,
} from "../../src/cli/daemon-call-guard.ts";
import { canonicalSocket, gateOfSweep, main, pidsListedByLsof, printReport, realCanonicalPids, realPs, runSweep, type PsEntry, type SweepOptions, type SweepReport, type SweepRunner } from "../../src/server/sweep.ts";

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

  test("C-1: the judgment of a guarded call takes the command line WHOLE — the consent first admits it there too, as the gate answers; each rule of the gate stands once (the mutation run after round 8)", () => {
    // The mutation run of the piece found a copy of this line that no door reached: the gate
    // decided the consent before it called the judgment. Now the judgment holds the rule ONCE
    // and the gate hands it the whole command line: taking the line out turns this row red.
    // The environment is one only the consent could admit: the temp folder of the system.
    const onlyTheConsent = { ...NO_ACCOUNT, HOME: `${T}/account`, TMPDIR: "/tmp" };
    for (const door of ["launcher", "client"] as const) {
      const judged = judgeDaemonCall(["--not-private", "--stop"], door, onlyTheConsent, DEPS);
      expect(judged.refusal).toBeNull();
      expect(judged.notPrivate).toBe(true);
      expect(judged.rest).toEqual(["--stop"]);
      // Without the consent the same judgment refuses, and names the temp folder among its lines
      // (a socket and a home under /tmp are not private either).
      expect(settingsNamed(judgeDaemonCall(["--stop"], door, onlyTheConsent, DEPS).refusal ?? "")).toContain("TMPDIR");
      // And the gate answers the same as its judgment, on both sides.
      for (const argv of [["--not-private", "--stop"], ["--stop"]]) {
        expect(gateDaemonCall(argv, door, onlyTheConsent, DEPS)).toEqual(judgeDaemonCall(argv, door, onlyTheConsent, DEPS));
      }
    }
  });

  test("C-3: the census of the lists: 19 guarded verbs of the client, 14 free flags, 17 modifiers, two verbs that only the flag admit; no word in two lists", () => {
    // after #505: 18, 14 and 15. Piece 3 of #811 adds --agent-report (a guarded verb) and --agent and --terminal (modifiers).
    expect(GUARDED_FLAGS.size).toBe(19);
    expect(FREE_FLAGS.size).toBe(14);
    expect(MODIFIER_FLAGS.size).toBe(17);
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
            ownersOf: () => new Set<number>([PID]), // the listing names the daemon as the owner of the socket beside its lock (#505, round 7)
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
    // Round 7 (F-122): the socket BESIDE the protected sidecar is planted in the scan root and
    // READ after every sweep: a sweep that unlinked it would fail each part.
    const scanRoot = mkdtempSync(join(tmpdir(), "tmax-505-witness-"));
    try {
      const PID = 555002;
      const uid = 4294967000;
      const CANON = canonicalSocket(uid);
      const sidecarDir = join(scanRoot, `tmax-${uid}`);
      const sidecar = join(sidecarDir, "server.lock");
      const socketBesideIt = join(sidecarDir, "server");
      expect(existsSync(CANON)).toBe(false);
      const sidecarOf = (pid: number | undefined): void => {
        mkdirSync(sidecarDir, { recursive: true });
        writeFileSync(sidecar, JSON.stringify({ pid, socketPath: CANON, startedAt: "x", cwd: "x" }));
        writeFileSync(socketBesideIt, "");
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
            // The only socket a lock asks the listing about is the one beside the sidecar.
            ownersOf: () => new Set<number>(lsof),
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
        return {
          signals,
          report,
          sidecarKept: existsSync(sidecar),
          socketKept: existsSync(socketBesideIt),
          removedSockets: report.removedSockets,
          kinds: report.candidates.map((c) => c.kind),
        };
      };
      // A. lsof answers nothing; the daemon is listed with its parent gone (the shape of an
      // orphan) and the sidecar names it: it is the canonical daemon. --apply alone: kept.
      sidecarOf(PID);
      const protectedAlone = await run(true, false, [DAEMON], []);
      expect(protectedAlone.kinds).toEqual(["canonical-live"]);
      expect(protectedAlone.signals).toEqual([]);
      expect(protectedAlone.sidecarKept).toBe(true);
      expect(protectedAlone.socketKept).toBe(true);
      expect(protectedAlone.removedSockets).toEqual([]);
      // ... and so under --apply with --force: the sidecar's word does not authorize a signal.
      sidecarOf(PID);
      const protectedForced = await run(true, true, [DAEMON], []);
      expect(protectedForced.signals).toEqual([]);
      expect(protectedForced.report.reaped).toEqual([]);
      expect(protectedForced.sidecarKept).toBe(true);
      expect(protectedForced.socketKept).toBe(true);
      expect(protectedForced.removedSockets).toEqual([]);
      // With lsof's word too, --apply with --force reaps it, and its two files go.
      sidecarOf(PID);
      const confirmed = await run(true, true, [DAEMON], [PID]);
      expect(confirmed.signals).toEqual([`${PID}:SIGTERM`]);
      expect(confirmed.sidecarKept).toBe(false);
      expect(confirmed.socketKept).toBe(false);
      // B. The process table omits the daemon while lsof names it: its sidecar is not stale.
      sidecarOf(PID);
      const omitted = await run(true, false, [], [PID]);
      expect(omitted.report.removedLocks).toEqual([]);
      expect(omitted.removedSockets).toEqual([]);
      expect(omitted.sidecarKept).toBe(true);
      expect(omitted.socketKept).toBe(true);
      // C. The sidecar's pid now belongs to ANOTHER program (a recycled pid): nobody is
      // signalled — not even under --apply with --force; the stale sidecar goes, and with it
      // the socket beside it (the remains of the daemon that is gone).
      sidecarOf(PID);
      const recycled = await run(true, true, [{ pid: PID, ppid: 1, command: "sleep 30" }], []);
      expect(recycled.signals).toEqual([]);
      expect(recycled.report.reaped).toEqual([]);
      expect(recycled.sidecarKept).toBe(false);
      expect(recycled.socketKept).toBe(false);
      // D. The daemon is DEAD (its pid is gone): its sidecar is a stale lock, and an ordinary
      // --apply removes it (the lifecycle script of the repository relies on it).
      sidecarOf(PID);
      const dead = await run(true, false, [], []);
      expect(dead.kinds).toEqual(["stale-dead"]);
      expect(dead.signals).toEqual([]);
      expect(dead.sidecarKept).toBe(false);
      expect(dead.socketKept).toBe(false);
      // A dry run never touches it.
      sidecarOf(PID);
      const dry = await run(false, true, [], []);
      expect(dry.sidecarKept).toBe(true);
      expect(dry.socketKept).toBe(true);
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
            ownersOf: () => new Set<number>(),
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

  test("C-3: a lock that CLAIMS the canonical socket is not the canonical sidecar, and gives no right over the canonical files: an orphan whose own lock the listing confirms is reaped by an ordinary --apply — that lock and its socket go — and the canonical socket and its sidecar stay", async () => {
    // Round 6, F-97 and F-98: the sidecar is found by its PATH. A lock elsewhere that names
    // the canonical socket in its text confers nothing on that word.
    // Round 7, F-110 and F-122: the survivors are PLANTED and READ, and the comment says what
    // the code does. The listing names the orphan as the owner of the socket beside the claim
    // lock: so the lock is the daemon's (F-108), the orphan has a lock, and --apply without
    // --force reaps it. Its own lock IS removed — its path is not the sidecar's; what its text
    // claims does not save it. The sidecar of the canonical socket names nobody: it is
    // `stale-unknown`, and an ordinary --apply leaves it and the socket beside it alone.
    const scanRoot = mkdtempSync(join(tmpdir(), "tmax-505-claim-"));
    try {
      const PID = 555005;
      const uid = 4294967000;
      const CANON = canonicalSocket(uid);
      const claimDir = join(scanRoot, "tmax-elsewhere");
      const claimLock = join(claimDir, "server.lock");
      const claimSocket = join(claimDir, "server");
      const canonDir = join(scanRoot, `tmax-${uid}`);
      const canonBeside = join(canonDir, "server");
      const canonSidecar = join(canonDir, "server.lock");
      mkdirSync(claimDir, { recursive: true });
      writeFileSync(claimLock, JSON.stringify({ pid: PID, socketPath: CANON, startedAt: "x", cwd: "x" }));
      writeFileSync(claimSocket, "");
      mkdirSync(canonDir, { recursive: true });
      writeFileSync(canonSidecar, "not a lock: truncated");
      writeFileSync(canonBeside, "");
      expect(existsSync(CANON)).toBe(false);
      const signals: string[] = [];
      let dead = false;
      const report = await runSweep({
        apply: true, force: false, uid, scanRoot,
        deps: {
          ps: () => [{ pid: PID, ppid: 1, command: "bun /repo/src/server/server.ts" }],
          canonicalPids: () => new Set<number>(),
          ownersOf: (socket: string) => new Set<number>(socket === claimSocket ? [PID] : []),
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
      expect(report.candidates.map((c) => c.kind)).toEqual(["orphan", "stale-unknown"]);
      expect(report.candidates[0]?.lockFile).toBe(claimLock);
      expect(signals).toEqual([`${PID}:SIGTERM`]);
      expect(report.reaped).toEqual([PID]);
      // Its own lock and its own socket go; nothing else does.
      expect(report.removedLocks).toEqual([claimLock]);
      expect(report.removedSockets).toEqual([claimSocket]);
      expect(existsSync(claimLock)).toBe(false);
      expect(existsSync(claimSocket)).toBe(false);
      // The canonical socket (beside its sidecar, in the scan root) and the sidecar stay.
      expect(existsSync(canonBeside)).toBe(true);
      expect(existsSync(canonSidecar)).toBe(true);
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
          ownersOf: () => new Set<number>([PID]), // its lock is its own on the word of the listing (#505, round 7)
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
    expect(printed({ candidates: [candidate], reaped: [], removedLocks: [], removedSockets: [], kept: 1, survived: [], tableUnreadable: false }, { apply: false, force: true }).join("\n")).toContain("dry-run: 1 candidate(s)");
    expect(printed({ candidates: [candidate], reaped: [], removedLocks: [], removedSockets: [], kept: 1, survived: [], tableUnreadable: false }, { apply: false, force: false }).join("\n")).toContain("dry-run: 0 candidate(s)");
    // An acting sweep reports what it did: the numbers of the report, not a fixed text. The
    // daemon reaped here is the CANONICAL one: the count says "daemon(s)" (round 5, F-54), not
    // a narrower name.
    // Round 7, F-112: the count of the kept is counted from the CANDIDATES by the rule, not
    // read from a number the caller wrote. The one candidate was reaped: none was kept — whatever
    // the number in the report says.
    const acting = printed({ candidates: [candidate], reaped: [PID], removedLocks: ["/x/a.lock"], removedSockets: ["/x/a"], kept: 2, survived: [], tableUnreadable: false }, { apply: true, force: true }).join("\n");
    expect(acting).toContain("reaped 1 daemon(s)");
    expect(acting).not.toContain("orphan(s)");
    expect(acting).toContain("removed 1 lock(s) + 1 socket(s)");
    expect(acting).toContain("kept 0.");
    expect(acting).not.toContain("Kept:");
    // What is kept is named by its reason, each kind by its own: one line, four kept, four reasons.
    const kept = printed(
      {
        candidates: [
          candidate,
          { ...candidate, kind: "owned" as const },
          { ...candidate, kind: "orphan" as const, confirmed: false },
          { ...candidate, kind: "stale-unknown" as const, pid: undefined, confirmed: false },
        ],
        reaped: [], removedLocks: [], removedSockets: [], kept: 4, survived: [], tableUnreadable: false,
      },
      { apply: true, force: false },
    );
    expect(kept.join("\n")).toContain("kept 4. Kept: 1 canonical daemon(s) without --force; 1 owned daemon(s) (their parent is alive); 1 orphan(s) whose socket is unknown (no lock the listing confirms); 1 lock(s) that name no pid (unreadable).");
    // The old explanation, written by hand, is gone: it named kinds the kept candidate was not of.
    expect(kept.join("\n")).not.toContain("canonical/owned");
    // A dry run says the same of what an --apply would leave alone.
    const dryKept = printed({ candidates: [{ ...candidate, kind: "orphan" as const, confirmed: false }], reaped: [], removedLocks: [], removedSockets: [], kept: 1, survived: [], tableUnreadable: false }, { apply: false, force: false });
    expect(dryKept.join("\n")).toContain("dry-run: 0 candidate(s) would be swept.");
    expect(dryKept.join("\n")).toContain("Not swept under --apply: 1 orphan(s) whose socket is unknown");
    // A sweep that could not read the process table says so, and counts nothing as a target.
    const blind = printed({ candidates: [{ ...candidate, kind: "stale-dead" as const, pid: 4242, confirmed: false }], reaped: [], removedLocks: [], removedSockets: [], kept: 1, survived: [], tableUnreadable: true }, { apply: true, force: true });
    expect(blind.join("\n")).toContain("the process table could not be read. Nothing was signalled or removed");
    expect(blind.join("\n")).toContain("reaped 0 daemon(s)");
    expect(blind.join("\n")).toContain("removed 0 lock(s) + 0 socket(s)");
    expect(blind.join("\n")).toContain("kept 1.");
    // A dry run never suggests a command that acts: it says the consent, and names no --apply call.
    const dry = printed({ candidates: [candidate], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [], tableUnreadable: false }, { apply: false, force: true }).join("\n");
    expect(dry).toContain(NOT_PRIVATE_FLAG);
    expect(dry).not.toContain("--not-private --sweep --apply");
    // An EMPTY report gets its summary too (round 5, F-52): what the sweep says of itself does
    // not depend on what else runs on the machine.
    const emptyDry = printed({ candidates: [], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [], tableUnreadable: false }, { apply: false, force: false }).join("\n");
    expect(emptyDry).toContain("no tmax daemons or stale locks found.");
    expect(emptyDry).toContain("dry-run: 0 candidate(s) would be swept.");
    expect(emptyDry).toContain("Nothing was signalled or removed");
    const emptyActing = printed({ candidates: [], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [], tableUnreadable: false }, { apply: true, force: true }).join("\n");
    expect(emptyActing).toContain("reaped 0 daemon(s)");
    // An acting sweep with nothing left behind says nothing of survivors — and nothing of the kept.
    expect(emptyActing).not.toContain("SURVIVED");
    expect(emptyActing).not.toContain("Kept:");
  });

  test("C-3: the pids the owner lookup PRINTED are its evidence, whatever its exit status; it printed none, there are none", () => {
    // Round 6, F-101: `realCanonicalPids` used to drop the names when the exit status was not
    // zero — a listing that names the owner and still fails left the canonical daemon unpromoted.
    expect([...pidsListedByLsof("4242\n")]).toEqual([4242]);
    expect([...pidsListedByLsof("4242\n777\n")]).toEqual([4242, 777]);
    expect([...pidsListedByLsof("")]).toEqual([]);
    expect([...pidsListedByLsof("\n")]).toEqual([]);
    expect([...pidsListedByLsof("0\n-1\nabc\n")]).toEqual([]);
    // Round 7, F-111: the row proves the CALLER, with the result of the call as its parameter —
    // an early return on a status that is not zero (line 462 of round 6) turns these red; the
    // rows of the pure helper above stayed green under it.
    expect([...realCanonicalPids(501, () => ({ status: 1, stdout: "4242\n" }))]).toEqual([4242]);
    expect([...realCanonicalPids(501, () => ({ status: 0, stdout: "4242\n" }))]).toEqual([4242]);
    expect([...realCanonicalPids(501, () => ({ status: 1, error: new Error("ENOENT"), stdout: "" }))]).toEqual([]);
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
      return { candidates: [], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [], tableUnreadable: false };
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
      // Round 7, F-118: a sweep that could not read the process table did nothing: the entry
      // says so by its status, and its report says it in words.
      setEnv(BARE);
      expect(await main([NOT_PRIVATE_FLAG, "--apply"], async () => ({ candidates: [], reaped: [], removedLocks: [], removedSockets: [], kept: 0, survived: [], tableUnreadable: true }))).toBe(1);
    } finally {
      error.mockRestore();
      log.mockRestore();
      restore();
    }
  });
});

describe("#505, round 7: what the sweep could not IDENTIFY it does not act on", () => {
  // Rounds 5 to 7 found the same class three times under three paths: the sweep acted on a
  // word it did not have — the text of a lock, an empty table, a word shaped like a daemon's.
  // Each row here plants what it names and reads what is left: nothing real is read, signalled
  // or removed (a private scan root; a pid that exists on no machine; a uid that has no account).
  const PID = 555007;
  const uid = 4294967000;
  const CANON = canonicalSocket(uid);
  const DAEMON = { pid: PID, ppid: 1, command: "bun /repo/src/server/server.ts" };
  const LOCK_OF = (pid: number): string => JSON.stringify({ pid, socketPath: CANON, startedAt: "x", cwd: "x" });
  const UNREADABLE = "not a lock: truncated";
  /** One sweep over a private scan root where `planted` (name → text) was written before it. */
  const sweep = async (
    planted: Record<string, string>,
    opts: { apply: boolean; force?: boolean; ps?: () => PsEntry[] | null; lsof?: readonly number[]; owners?: (socket: string) => readonly number[] },
  ): Promise<{ signals: string[]; report: SweepReport; left: string[]; at: (name: string) => string }> => {
    const scanRoot = mkdtempSync(join(tmpdir(), "tmax-505-r7-"));
    try {
      for (const [name, text] of Object.entries(planted)) {
        mkdirSync(dirname(join(scanRoot, name)), { recursive: true });
        writeFileSync(join(scanRoot, name), text);
      }
      const signals: string[] = [];
      let dead = false;
      const report = await runSweep({
        apply: opts.apply,
        force: opts.force ?? false,
        uid,
        scanRoot,
        deps: {
          ps: opts.ps ?? ((): PsEntry[] => [DAEMON]),
          canonicalPids: () => new Set<number>(opts.lsof ?? []),
          ownersOf: (socket: string) => new Set<number>(opts.owners ? opts.owners(socket) : []),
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
      const left = Object.keys(planted).filter((name) => existsSync(join(scanRoot, name)));
      return { signals, report, left, at: (name: string) => join(scanRoot, name) };
    } finally {
      rmSync(scanRoot, { recursive: true, force: true });
    }
  };
  const daemonOf = (report: SweepReport): SweepReport["candidates"][number] | undefined => report.candidates.find((c) => c.pid === PID);

  test("C-3: a lock that names NO pid is not a dead daemon's — the sidecar of the canonical socket, truncated, while its daemon lives: an ordinary --apply removes neither it nor the socket beside it, with lsof silent and with lsof naming the daemon (F-107)", async () => {
    expect(existsSync(CANON)).toBe(false);
    const planted = { [`tmax-${uid}/server`]: "", [`tmax-${uid}/server.lock`]: UNREADABLE };
    for (const lsof of [[], [PID]] as const) {
      const ran = await sweep(planted, { apply: true, lsof });
      expect(ran.signals).toEqual([]);
      expect(ran.report.reaped).toEqual([]);
      expect(ran.report.removedLocks).toEqual([]);
      expect(ran.report.removedSockets).toEqual([]);
      expect(ran.report.candidates.map((c) => c.kind)).toContain("stale-unknown");
      // The daemon is never an orphan to the sweep: protected by lsof's word.
      expect(daemonOf(ran.report)?.kind).toBe(lsof.length === 0 ? "orphan" : "canonical-live");
      expect(ran.left).toEqual([`tmax-${uid}/server`, `tmax-${uid}/server.lock`]);
    }
  });

  test("C-3: a lock that names NO pid ANYWHERE (not only beside the canonical socket) is not a dead daemon's: an ordinary --apply leaves it and the socket beside it (F-116)", async () => {
    const planted = { "tmax-other/server": "", "tmax-other/server.lock": UNREADABLE };
    const ran = await sweep(planted, { apply: true });
    expect(ran.signals).toEqual([]);
    expect(ran.report.removedLocks).toEqual([]);
    expect(ran.report.removedSockets).toEqual([]);
    expect(ran.left).toEqual(["tmax-other/server", "tmax-other/server.lock"]);
    // --force is the consent to sweep everything: the lock that names nobody goes with it.
    const forced = await sweep(planted, { apply: true, force: true });
    expect(forced.report.removedLocks).toEqual([forced.at("tmax-other/server.lock")]);
    expect(forced.left).toEqual([]);
  });

  test("C-3: the pid a lock's TEXT names is no identity: with both witnesses gone, an unrelated lock naming the live daemon's pid gives it no socket — an orphan whose socket is unknown is not signalled without --force (F-108)", async () => {
    // A stale lock of a previous occupant of the pid is enough to take the rule of F-88 away.
    const planted = { [`tmax-${uid}/server.lock`]: UNREADABLE, "tmax-old/server": "", "tmax-old/server.lock": LOCK_OF(PID) };
    const alone = await sweep(planted, { apply: true });
    expect(alone.signals).toEqual([]);
    expect(alone.report.reaped).toEqual([]);
    expect(daemonOf(alone.report)?.kind).toBe("orphan");
    expect(daemonOf(alone.report)?.lockFile).toBeUndefined();
    expect(daemonOf(alone.report)?.socketPath).toBeUndefined();
    expect(alone.left).toEqual(Object.keys(planted));
    const forced = await sweep(planted, { apply: true, force: true });
    expect(forced.signals).toEqual([`${PID}:SIGTERM`]);
  });

  test("C-3: of two locks that name one pid, the daemon's is the one the LISTING confirms — the first such, not the last scanned (F-119)", async () => {
    const planted = { "tmax-a/server": "", "tmax-a/server.lock": LOCK_OF(PID), "tmax-b/server": "", "tmax-b/server.lock": LOCK_OF(PID) };
    const ran = await sweep(planted, { apply: true, owners: (socket) => (basename(dirname(socket)) === "tmax-a" ? [PID] : []) });
    expect(daemonOf(ran.report)?.lockFile).toBe(ran.at("tmax-a/server.lock"));
    expect(daemonOf(ran.report)?.socketPath).toBe(ran.at("tmax-a/server"));
    expect(ran.report.removedLocks).toEqual([ran.at("tmax-a/server.lock")]);
    expect(ran.report.removedSockets).toEqual([ran.at("tmax-a/server")]);
    // The other lock names a pid that is a live daemon: it is not a stale lock; it stays.
    expect(ran.left).toEqual(["tmax-b/server", "tmax-b/server.lock"]);
  });

  test("C-3: a daemon of a shape the sweep has not learned is found by its lock, on the word of the listing — and is an orphan like any other (F-121)", async () => {
    const command = `bun /elsewhere/src/main.ts note.md`;
    const planted = { "tmax-else/server": "", "tmax-else/server.lock": LOCK_OF(PID) };
    const found = await sweep(planted, { apply: true, ps: (): PsEntry[] => [{ pid: PID, ppid: 1, command }], owners: () => [PID] });
    expect(daemonOf(found.report)?.kind).toBe("orphan");
    expect(found.signals).toEqual([`${PID}:SIGTERM`]);
    expect(found.left).toEqual([]);
    // The same command without a lock names no candidate: the sweep does not know it.
    const unknown = await sweep({}, { apply: true, ps: (): PsEntry[] => [{ pid: PID, ppid: 1, command }] });
    expect(unknown.signals).toEqual([]);
    expect(unknown.report.candidates).toEqual([]);
    // ... and neither does the same command with its parent alive (owned) when found by its lock.
    const owned = await sweep(planted, { apply: true, ps: (): PsEntry[] => [{ pid: 2, ppid: 1, command: "sh" }, { pid: PID, ppid: 2, command }], owners: () => [PID] });
    expect(owned.signals).toEqual([]);
    expect(owned.left).toEqual(["tmax-else/server", "tmax-else/server.lock"]);
  });

  test("C-3: a command line that is not a daemon's is never signalled, and its stale lock goes: the confirmation bridge (a neighbor of the name), the shape as an ARGUMENT, the entry of another project (F-109, F-120, F-121)", async () => {
    expect(existsSync(CANON)).toBe(false);
    const REPO = join(import.meta.dir, "..", "..");
    const others = [
      "bun /repo/bin/tmax-mcp-confirmation.ts fikra token",
      "bun /repo/dist/tmax-mcp-confirmation.ts fikra token",
      "bun /repo/bin/tmax-use x",
      "bun run build --entry src/main.ts",
      "bun scripts/x.ts bin/tmax",
      "/elsewhere/src/main.ts note.md",
    ];
    for (const command of others) {
      // With a stale lock naming its pid: nobody is signalled, not under --force either; the lock
      // is stale-recycled (the pid is alive, and is not a daemon's) and goes.
      const planted = { "tmax-old/server": "", "tmax-old/server.lock": LOCK_OF(PID) };
      for (const force of [false, true]) {
        const ran = await sweep(planted, { apply: true, force, ps: (): PsEntry[] => [{ pid: PID, ppid: 1, command }] });
        expect(ran.signals).toEqual([]);
        expect(ran.report.reaped).toEqual([]);
        expect(ran.report.candidates.map((c) => c.kind)).toEqual(["stale-recycled"]);
        expect(ran.report.removedLocks).toEqual([ran.at("tmax-old/server.lock")]);
      }
      // Without a lock it names no candidate at all.
      const bare = await sweep({}, { apply: true, force: true, ps: (): PsEntry[] => [{ pid: PID, ppid: 1, command }] });
      expect(bare.signals).toEqual([]);
      expect(bare.report.candidates).toEqual([]);
    }
    // The embedded entry of THIS code, with its parent gone, is a daemon (the entry of another
    // project is not): --apply with --force reaps it here, as it would the other — it has no lock,
    // so its socket is unknown to the listing (F-88); by its shape it is at least NAMED a daemon.
    const ours = await sweep({}, { apply: true, force: true, ps: (): PsEntry[] => [{ pid: PID, ppid: 1, command: `bun ${REPO}/src/main.ts note.md` }] });
    expect(ours.signals).toEqual([`${PID}:SIGTERM`]);
    expect(ours.report.reaped).toEqual([PID]);
  });

  test("C-3: a process table that could not be READ is not an empty table: the sweep removes nothing — not under --force either — and its report says so (F-118)", async () => {
    const planted = { "tmax-live/server": "", "tmax-live/server.lock": LOCK_OF(PID) };
    for (const force of [false, true]) {
      const ran = await sweep(planted, { apply: true, force, ps: () => null });
      expect(ran.report.tableUnreadable).toBe(true);
      expect(ran.signals).toEqual([]);
      expect(ran.report.reaped).toEqual([]);
      expect(ran.report.removedLocks).toEqual([]);
      expect(ran.report.removedSockets).toEqual([]);
      expect(ran.left).toEqual(["tmax-live/server", "tmax-live/server.lock"]);
      const said: string[] = [];
      const log = spyOn(console, "log").mockImplementation((line: unknown) => { said.push(String(line)); });
      try {
        printReport(ran.report, { apply: true, force, uid });
      } finally {
        log.mockRestore();
      }
      expect(said.join("\n")).toContain("the process table could not be read. Nothing was signalled or removed");
      expect(said.join("\n")).toContain("removed 0 lock(s) + 0 socket(s)");
    }
    // A dry run that could not read the table names no target.
    const dry = await sweep(planted, { apply: false, force: true, ps: () => null });
    const said: string[] = [];
    const log = spyOn(console, "log").mockImplementation((line: unknown) => { said.push(String(line)); });
    try {
      printReport(dry.report, { apply: false, force: true, uid });
    } finally {
      log.mockRestore();
    }
    expect(said.join("\n")).toContain("dry-run: 0 candidate(s) would be swept");
  });

  test("C-3: the process table is what `ps` PRINTED, whatever its exit status; a call that failed and printed nothing is not a table (F-118)", () => {
    // What it printed is its evidence whatever the status (the rule of F-101).
    expect(realPs(() => ({ status: 1, stdout: "101 1 cmd\n" }))).toEqual([{ pid: 101, ppid: 1, command: "cmd" }]);
    expect(realPs(() => ({ status: 0, stdout: " 7  2 bun x\n\n9 1 " }))).toEqual([{ pid: 7, ppid: 2, command: "bun x" }]);
    // A call that failed and printed nothing is not a table: null, never [].
    expect(realPs(() => ({ status: 1, stdout: "" }))).toBeNull();
    expect(realPs(() => ({ status: null, stdout: "" }))).toBeNull();
    expect(realPs(() => ({ status: 0, error: new Error("ENOENT"), stdout: "" }))).toBeNull();
    expect(realPs(() => ({ status: 0, error: new Error("ENOENT") }))).toBeNull();
    // An empty table it did print, with no word of failure: the table is empty.
    expect(realPs(() => ({ status: 0, stdout: "" }))).toEqual([]);
  });

  test("C-3: what a sweep with --apply PRINTS of what it kept is counted from what it kept, each with its reason — through the real sweep and the real formatter (F-112, F-123)", async () => {
    const saidOf = (report: SweepReport, opts: { apply: boolean; force: boolean }): string => {
      const options: SweepOptions = { ...opts, uid };
      const said: string[] = [];
      const log = spyOn(console, "log").mockImplementation((line: unknown) => { said.push(String(line)); });
      try {
        printReport(report, options);
      } finally {
        log.mockRestore();
      }
      return said.join("\n");
    };
    // One orphan without a lock, an ordinary --apply: it was kept, and it is named as what it is.
    const unknown = await sweep({}, { apply: true });
    expect(unknown.report.kept).toBe(1);
    const saidUnknown = saidOf(unknown.report, { apply: true, force: false });
    expect(saidUnknown).toContain("kept 1. Kept: 1 orphan(s) whose socket is unknown (no lock the listing confirms).");
    expect(saidUnknown).not.toContain("canonical/owned");
    // Under --force, a canonical daemon that lsof did not name is kept: the line names the
    // owner lookup, and does not blame the absence of --force.
    const sidecar = { [`tmax-${uid}/server.lock`]: LOCK_OF(PID) };
    const unconfirmed = await sweep(sidecar, { apply: true, force: true });
    expect(unconfirmed.signals).toEqual([]);
    expect(daemonOf(unconfirmed.report)?.kind).toBe("canonical-live");
    const saidUnconfirmed = saidOf(unconfirmed.report, { apply: true, force: true });
    expect(saidUnconfirmed).toContain("kept 1. Kept: 1 canonical daemon(s) the owner lookup (lsof) did not name.");
    expect(saidUnconfirmed).not.toContain("without --force");
    // Without --force a canonical daemon lsof DID name is kept for that reason, and the line says so.
    const unforced = await sweep(sidecar, { apply: true, force: false, lsof: [PID], owners: () => [PID] });
    expect(saidOf(unforced.report, { apply: true, force: false })).toContain("kept 1. Kept: 1 canonical daemon(s) without --force.");
    // A lock that names nobody, kept by an ordinary --apply, is named as such — beside the
    // canonical daemon lsof named and --force did not reach.
    const nobody = await sweep({ "tmax-other/server": "", "tmax-other/server.lock": UNREADABLE }, { apply: true, lsof: [PID], owners: () => [PID] });
    expect(nobody.left).toEqual(["tmax-other/server", "tmax-other/server.lock"]);
    expect(saidOf(nobody.report, { apply: true, force: false })).toContain("kept 2. Kept: 1 canonical daemon(s) without --force; 1 lock(s) that name no pid (unreadable).");
    // A dry run says of the same candidates what an --apply would leave alone.
    expect(saidOf(unknown.report, { apply: false, force: false })).toContain("Not swept under --apply: 1 orphan(s) whose socket is unknown (no lock the listing confirms).");
  });
});
