/**
 * @file src/server/sweep.ts
 * @description BUG-29 — PID-reviewed sweep of orphaned tmax daemons + stale
 *   socket/lock files. Fills ADR-0117's deferred pre-existing-orphan cleanup.
 *
 *   tmax --sweep              dry-run: list candidates (pid, kind, socket)
 *   tmax --sweep --apply      reap orphans (SIGTERM→grace→SIGKILL) + remove stale
 *   tmax --sweep --force      also include the canonical daemon (off by default)
 *
 * Discovery is PROCESS-driven + PID-reviewed: the process table is scanned for
 * tmax daemons by inspecting each pid's command line (no name-based
 * `pkill`/`killall`). A daemon is canonical if it owns /tmp/tmax-<uid>/server
 * (via lsof) → kept, and reaped only when the sweep applies AND --force is given (#505).
 * A non-canonical live daemon whose parent is
 * gone (reparented to init) is an orphan → reap candidate. Separately, stale
 * lock files (pid dead, or pid alive but no longer a tmax daemon) are removed
 * along with their socket files. The pure classifiers are exported for unit tests.
 */
import { spawnSync } from 'child_process';
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from 'fs';
import { namesSamePath, resolveUid } from '../core/socket-path.ts';
import { readLockRaw } from './lock-file.ts';
import { gateDaemonCall, type Gate, type GuardDeps } from '../cli/daemon-call-guard.ts';
import { realGuardDeps } from '../cli/daemon-call-guard-deps.ts';
import path from 'path';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PsEntry {
  pid: number;
  ppid: number;
  command: string;
}

export type DaemonKind =
  | 'canonical-live' // owns /tmp/tmax-<uid>/server → KEEP (reaped only under apply && --force)
  | 'owned' // live, non-canonical, parent alive (running test/tool) → KEEP
  | 'orphan' // live, non-canonical, reparented to init → reap
  | 'stale-dead' // lock pid is not alive → remove lock + socket
  | 'stale-recycled' // lock pid is alive but no longer a tmax daemon → remove lock + socket
  | 'stale-unknown'; // #505 (round 7, F-107): the lock names no pid (unreadable) → only --force removes it

export interface LockEntry {
  lockFile: string;
  socketPath: string;
  pid: number | undefined;
}

export interface DaemonCandidate {
  pid: number | undefined;
  ppid: number | undefined;
  command: string | undefined;
  socketPath: string | undefined; // from the pid's lock, if any (lockless daemons have none)
  lockFile: string | undefined;
  kind: DaemonKind;
  ageMs: number | undefined;
  /** #505: lsof named this daemon as an owner of the canonical socket — the one word that
   *  authorizes a canonical reap. A daemon the sidecar alone names is protected, not confirmed. */
  confirmed: boolean;
}

export interface SweepDeps {
  /** The process table; `null` when it could not be read (#505, round 7, F-118): a failed call
   *  is not an empty table. */
  ps: () => PsEntry[] | null;
  canonicalPids: () => Set<number>; // pids owning /tmp/tmax-<uid>/server (lsof)
  /** The pids the listing names as owners of a socket (#505, round 7, F-108): a lock is a live
   *  daemon's on that word alone, never on the pid its TEXT names. */
  ownersOf: (socket: string) => Set<number>;
  /** `sig` is a signal name or the numeric 0 liveness probe (#251: Bun
   *  rejects the STRING '0' — the probe must pass a number). */
  kill: (pid: number, sig: string | number) => void;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  graceMs: number;
}

export interface SweepOptions {
  apply: boolean;
  force: boolean;
  uid: number;
  scanRoot?: string; // default /tmp (injectable for tests)
  deps?: Partial<SweepDeps>;
}

export interface SweepReport {
  candidates: DaemonCandidate[];
  reaped: number[];
  removedLocks: string[];
  removedSockets: string[];
  kept: number;
  /** #505 (round 6, F-104): the daemons the sweep tried to reap and could not end: they
   *  keep their files, and the report says so instead of leaving them out. */
  survived: number[];
  /** #505 (round 7, F-118): the process table could not be read, so no daemon could be told
   *  from a stale lock: the sweep signalled and removed nothing, and says so. */
  tableUnreadable: boolean;
}

// ---------------------------------------------------------------------------
// PID-reviewed identity
// ---------------------------------------------------------------------------

/**
 * Matches a tmax *daemon* command line: source form `bun …/src/server/server.ts`,
 * installed form `bun …/bin/tmax` (a script named `tmax` run by bun), the #244 compiled
 * binary (the program itself is named `tmax`: `…/dist/tmax …`), or the embedded-Steep path
 * `bun <the root of this code>/src/main.ts <file>` (#246 — one process binding + serving the
 * daemon socket).
 * The shape must be the OPERAND of the interpreter (#505, round 7, F-109, F-120, F-121):
 * the script of `bun` after its options and `run`, the program itself for the compiled
 * binary — never a word behind it. So `bun …/bin/tmax-mcp-confirmation.ts` (a neighbor of the
 * name), `bun run build --entry src/main.ts` and `bun scripts/x.ts bin/tmax` (the shape as an
 * argument) are not daemons; and `src/main.ts` counts only under the root THIS code runs
 * from: it is a stock Bun entrypoint name, `bun /elsewhere/src/main.ts` is another project's.
 * A daemon whose shape is not known here is still found by its lock, on the word of the
 * listing (`discover`).
 * This is the only place process identity is decided by the command line.
 */
const CODE_ROOT = path.resolve(import.meta.dir, "..", "..");
const EMBEDDED_ENTRY = path.join(CODE_ROOT, "src", "main.ts");
/** The same entry as the launcher of the repository spells it (`bin/tmax <file>` runs `bun src/main.ts <file>` from the root). */
const EMBEDDED_ENTRY_RELATIVE = "src/main.ts";
/** Is `operand` the file `entry` — at a root of its own (`/repo/src/server/server.ts`), or relative (`src/server/server.ts`)? */
const isEntry = (operand: string, entry: string): boolean => operand === entry || operand.endsWith(`/${entry}`);

export function isTmaxDaemonCommand(command: string | undefined): boolean {
  if (!command) return false;
  const tokens = command.trim().split(/\s+/);
  const program = tokens[0] ?? "";
  // The compiled binary: no `bun` in the command line at all. A client of the same family
  // (`tmaxclient`) has another name.
  if (path.basename(program) === "tmax") return true;
  if (path.basename(program) !== "bun") return false;
  let at = 1;
  if (tokens[at] === "run") at++;
  while (tokens[at]?.startsWith("-")) at++;
  const operand = tokens[at];
  if (operand === undefined) return false;
  if (isEntry(operand, "src/server/server.ts") || path.basename(operand) === "tmax") return true;
  // The embedded entry: an absolute path counts only under the root this code runs from. A
  // relative one is the shape the launcher of the repository spells; its root is not known here
  // (never the working directory of the sweep: that would make identity depend on where it ran).
  return path.isAbsolute(operand) ? namesSamePath(operand, EMBEDDED_ENTRY) : operand === EMBEDDED_ENTRY_RELATIVE;
}

export function canonicalSocket(uid: number): string {
  return `/tmp/tmax-${uid}/server`;
}

// ---------------------------------------------------------------------------
// Lock discovery + parsing (for stale-lock cleanup + socket lookup)
// ---------------------------------------------------------------------------

export function findLocks(scanRoot = '/tmp'): string[] {
  const locks: string[] = [];
  let top: string[];
  try {
    top = readdirSync(scanRoot);
  } catch {
    return locks;
  }
  for (const name of top) {
    if (!name.startsWith('tmax')) continue;
    const full = path.join(scanRoot, name);
    let st: ReturnType<typeof statSync>;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isFile()) {
      if (name.endsWith('.lock')) locks.push(full);
    } else if (st.isDirectory()) {
      collectLocksRecursive(full, locks, 0, 3);
    }
  }
  return locks;
}

function collectLocksRecursive(dir: string, out: string[], depth: number, maxDepth: number): void {
  if (depth > maxDepth) return;
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const full = path.join(dir, name);
    let st: ReturnType<typeof statSync>;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isFile()) {
      if (name.endsWith('.lock')) out.push(full);
    } else if (st.isDirectory()) {
      collectLocksRecursive(full, out, depth + 1, maxDepth);
    }
  }
}

export function readLock(lockFile: string): LockEntry {
  const inferred = lockFile.endsWith('.lock') ? lockFile.slice(0, -'.lock'.length) : lockFile;
  const raw = readLockRaw(lockFile);
  if (!raw) return { lockFile, socketPath: inferred, pid: undefined };
  const pid = typeof raw.pid === 'number' ? raw.pid : undefined;
  const socketPath = typeof raw.socketPath === 'string' ? raw.socketPath : inferred;
  return { lockFile, socketPath, pid };
}

// ---------------------------------------------------------------------------
// Classification (pure — unit-tested with mock ps + canonical sets)
// ---------------------------------------------------------------------------

/** Classify a LIVE tmax daemon (caller has already confirmed isTmaxDaemonCommand). */
export function classifyLiveDaemon(entry: PsEntry, psMap: Map<number, PsEntry>, canonicalPids: Set<number>): DaemonKind {
  if (canonicalPids.has(entry.pid)) return 'canonical-live';
  if (entry.ppid <= 1) return 'orphan'; // reparented to init
  return psMap.has(entry.ppid) ? 'owned' : 'orphan';
}

/** Classify a LOCK whose pid is NOT a tracked live daemon. */
export function classifyStaleLock(lock: LockEntry, psMap: Map<number, PsEntry>): DaemonKind {
  const pid = lock.pid;
  // #505 (round 7, F-107): a lock the sweep could not read names nobody — the daemon that
  // wrote it may live. The sweep does not act on what it could not identify.
  if (pid === undefined || !Number.isFinite(pid)) return 'stale-unknown';
  return psMap.has(pid) ? 'stale-recycled' : 'stale-dead';
}

// ---------------------------------------------------------------------------
// Discovery
// ---------------------------------------------------------------------------

/** The socket a lock file is the sidecar of: the lock's own path without `.lock`. #505 (round
 *  6, F-105 and F-106): the sweep removes the socket BESIDE a lock, never a path the lock's
 *  TEXT names — a scanned lock must not be able to point the sweep at another file. */
const socketBeside = (lockFile: string | undefined): string | undefined =>
  lockFile === undefined ? undefined : (lockFile.endsWith('.lock') ? lockFile.slice(0, -'.lock'.length) : lockFile);

/** The pid the sidecar of the canonical socket names (the lock beside that socket, found by its
 *  PATH in the scan root — never a lock that merely says so in its text), when it names one. */
function sidecarPid(uid: number, scanRoot: string): number | undefined {
  const socket = canonicalSocket(uid);
  const sidecar = path.join(scanRoot, path.basename(path.dirname(socket)), `${path.basename(socket)}.lock`);
  try {
    if (!statSync(sidecar).isFile()) return undefined;
  } catch {
    return undefined;
  }
  return readLock(sidecar).pid;
}

export function discover(opts: { uid: number; scanRoot?: string; deps?: Partial<SweepDeps> }): DaemonCandidate[] {
  const deps = withDefaults(opts.deps, opts.uid);
  const scanRoot = opts.scanRoot ?? '/tmp';
  // #505 (round 7, F-118): a table that could not be read holds nobody; the sweep that asked
  // knows it (its report says so) and acts on nothing.
  const psList = deps.ps() ?? [];
  const psMap = new Map(psList.map((e) => [e.pid, e]));
  const now = deps.now();

  // pid → the locks naming it, for socket/lock lookup when reaping live daemons.
  const lockByPid = new Map<number, LockEntry[]>();
  const allLocks: { entry: LockEntry; mtime: number }[] = [];
  for (const lockFile of findLocks(scanRoot)) {
    const entry = readLock(lockFile);
    if (entry.pid !== undefined) lockByPid.set(entry.pid, [...(lockByPid.get(entry.pid) ?? []), entry]);
    let mtime = now;
    try {
      mtime = statSync(lockFile).mtimeMs;
    } catch {
      /* leave at now */
    }
    allLocks.push({ entry, mtime });
  }

  // #505 (rounds 5 and 6): the canonical daemon is known by witnesses, and a witness
  // is evidence for PROTECTION, never authority to signal.
  //  - `confirmedOwners` (lsof): the only witness that authorizes a canonical reap.
  //  - the sidecar's pid: when lsof answers nothing (it is not installed, it fails, or
  //    it names nobody), the daemon that wrote the sidecar — alive in the process
  //    table, with a daemon's command line — is still the canonical daemon: never an
  //    orphan, never signalled without lsof's word. (Measured 2026-12-17, macOS:
  //    `lsof -t -a -U <socket>` names the owner of a socket whose path is 101 bytes
  //    long; a path past 104 bytes cannot be bound. A long path is no known cause.)
  //  - a daemon with no lock at all may be the canonical one whose sidecar is
  //    unreadable: it is an orphan whose socket is UNKNOWN, and such an orphan is
  //    reaped only under --force (the sweep does not act on what it could not identify).
  const confirmedOwners = new Set<number>(deps.canonicalPids());
  const sidecar = sidecarPid(opts.uid, scanRoot);
  const canonicalSet = new Set<number>(confirmedOwners);
  if (sidecar !== undefined && psMap.has(sidecar) && isTmaxDaemonCommand(psMap.get(sidecar)?.command)) canonicalSet.add(sidecar);

  // #505 (round 7, F-108, F-119): a lock is a live daemon's on the word of the LISTING only —
  // the listing names the pid as an owner of the socket beside that lock. The pid a lock's TEXT
  // names is no identity: a stale lock of a previous occupant of the pid must not give a daemon
  // without a lock a "known" socket (that took the rule of F-88 away), and of two locks that
  // name one pid the first the listing confirms is its lock, not the last scanned.
  const listed = new Map<string, Set<number>>();
  const lockOf = (pid: number): LockEntry | undefined => {
    for (const lock of lockByPid.get(pid) ?? []) {
      const socket = socketBeside(lock.lockFile);
      if (socket === undefined) continue;
      if (!listed.has(socket)) listed.set(socket, deps.ownersOf(socket));
      if (listed.get(socket)?.has(pid)) return lock;
    }
    return undefined;
  };

  const out: DaemonCandidate[] = [];
  const livePids = new Set<number>();

  // 1. Live tmax daemons (process-driven, PID-reviewed). Identity is the
  // command shape, owning the canonical socket (#246), or a lock the listing
  // confirms as the daemon's (#505, round 7): launch paths the shapes have
  // not learned — another checkout's embedded entry, future entrypoints —
  // still hold their socket, and a live socket owner must never fall into the
  // stale-lock path (its lock+socket would be unlinked from under it).
  // classifyLiveDaemon maps owners of the canonical socket to 'canonical-live' (kept
  // unless the sweep applies AND --force is given). lsof lists only the listener, not connected clients,
  // so clients are never promoted to candidates.
  for (const entry of psList) {
    // #250: a compiled-binary sweep matches its OWN command line
    // (`dist/tmax --sweep`); never classify or signal ourselves.
    if (entry.pid === process.pid) continue;
    const byShape = isTmaxDaemonCommand(entry.command);
    const byCanonical = confirmedOwners.has(entry.pid);
    // Only a process a lock names can be found by its lock: no listing is asked of the others.
    if (!byShape && !byCanonical && !lockByPid.has(entry.pid)) continue;
    const lock = lockOf(entry.pid);
    if (!byShape && !byCanonical && lock === undefined) continue;
    livePids.add(entry.pid);
    const kind = classifyLiveDaemon(entry, psMap, canonicalSet);
    out.push({
      pid: entry.pid,
      ppid: entry.ppid,
      command: entry.command,
      socketPath: socketBeside(lock?.lockFile),
      lockFile: lock?.lockFile,
      kind,
      // lsof's word alone authorizes a canonical reap; the sidecar's does not.
      confirmed: confirmedOwners.has(entry.pid),
      ageMs: undefined,
    });
  }

  // 2. Stale locks whose pid is not a tracked live daemon — and not an owner lsof
  // named (the process table may have failed while lsof named him: #505). A lock
  // whose daemon is gone, the sidecar of a killed daemon among them, is a stale
  // lock: an ordinary --apply removes it. A lock that names nobody is `stale-unknown`:
  // only --force removes it (F-107).
  for (const { entry, mtime } of allLocks) {
    // Covered by a live daemon, or owned.
    if (entry.pid !== undefined && (livePids.has(entry.pid) || confirmedOwners.has(entry.pid))) continue;
    const kind = classifyStaleLock(entry, psMap);
    out.push({
      pid: entry.pid,
      ppid: undefined,
      command: undefined,
      socketPath: socketBeside(entry.lockFile),
      lockFile: entry.lockFile,
      kind,
      confirmed: false,
      ageMs: now - mtime,
    });
  }

  return out;
}

// ---------------------------------------------------------------------------
// Reap
// ---------------------------------------------------------------------------

async function reapPid(pid: number, deps: SweepDeps): Promise<boolean> {
  // #251: the liveness probe must pass signal 0 as a NUMBER — Bun rejects
  // the STRING '0' ("Unknown signal: 0"), which made alive() always false,
  // so reapPid returned "reaped" at entry WITHOUT EVER SIGNALLING (the sweep
  // reported reaped while the orphans lived).
  const alive = (): boolean => {
    try {
      deps.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  if (!alive()) return true;
  try {
    deps.kill(pid, 'SIGTERM');
  } catch {
    /* already gone */
  }
  const deadline = deps.now() + deps.graceMs;
  while (deps.now() < deadline) {
    if (!alive()) return true;
    await deps.sleep(50);
  }
  if (alive()) {
    try {
      deps.kill(pid, 'SIGKILL');
    } catch {
      /* gone */
    }
    // Poll for up to ~500ms after SIGKILL: signal 0 also succeeds on a
    // not-yet-reaped zombie, so a single 50ms check can misread a killed
    // process as surviving while its (reparented) parent reaps it.
    const killDeadline = deps.now() + 500;
    while (deps.now() < killDeadline) {
      if (!alive()) return true;
      await deps.sleep(50);
    }
  }
  return !alive();
}

function removeFile(p: string | undefined, bucket: string[]): void {
  if (!p) return;
  try {
    if (existsSync(p)) {
      unlinkSync(p);
      bucket.push(p);
    }
  } catch {
    /* best-effort */
  }
}

/** What a sweep with these options was given. `tableUnreadable`: the process table could not
 *  be read, so no daemon could be told from a stale lock (#505, round 7, F-118). */
export interface SweepRule {
  apply: boolean;
  force: boolean;
  tableUnreadable: boolean;
}

/** Why the sweep does NOT act on a candidate; `undefined` when the candidate is a target. The ONE
 *  rule: the sweep and its report share it (#505, round 6, F-90), and what the report says of
 *  what was kept is COUNTED here, candidate by candidate (#505, round 7, F-112) — never written
 *  by hand. */
export function keptReason(c: DaemonCandidate, opts: SweepRule): string | undefined {
  if (!opts.apply) return "nothing is applied: a dry run";
  if (opts.tableUnreadable) return "the process table could not be read";
  if (c.kind === "owned") return "owned daemon(s) (their parent is alive)";
  // The canonical daemon: only under --force, and only on lsof's word (the sidecar's
  // pid protects it, and never authorizes a signal).
  if (c.kind === "canonical-live") {
    if (opts.force && c.confirmed) return undefined;
    return c.confirmed ? "canonical daemon(s) without --force" : "canonical daemon(s) the owner lookup (lsof) did not name";
  }
  // An orphan with no lock: its socket is UNKNOWN, and it may be the canonical daemon
  // whose sidecar is unreadable. Only --force (the consent to sweep everything) reaches it.
  if (c.kind === "orphan") return c.lockFile === undefined && !opts.force ? "orphan(s) whose socket is unknown (no lock the listing confirms)" : undefined;
  // A lock that names nobody: the daemon that wrote it may live. Only --force removes it.
  if (c.kind === "stale-unknown") return opts.force ? undefined : "lock(s) that name no pid (unreadable)";
  // A stale lock (its daemon is gone, or its pid now belongs to another program).
  return undefined;
}

const isTarget = (c: DaemonCandidate, opts: SweepRule): boolean => keptReason(c, opts) === undefined;

/** Does a path name the canonical socket or its sidecar? */
const namesCanonicalFiles = (candidate: DaemonCandidate, canonical: string): boolean =>
  (candidate.socketPath !== undefined && namesSamePath(candidate.socketPath, canonical)) ||
  (candidate.lockFile !== undefined && namesSamePath(candidate.lockFile, `${canonical}.lock`));

async function reapCandidate(c: DaemonCandidate, deps: SweepDeps, report: SweepReport, canonical: string): Promise<void> {
  // Signal only a LIVE tmax daemon that is a target: an orphan, or the canonical
  // daemon when runSweep applies with --force on lsof's word. stale-recycled pids are NOT signalled — they belong to
  // an unrelated recycled process; only their stale lock/socket files go.
  if ((c.kind === 'orphan' || c.kind === 'canonical-live') && c.pid !== undefined) {
    // #505 (round 5, F-69): the end of the daemon is CONFIRMED by the probe. A daemon
    // that survived the signals keeps its files: the sweep never disconnects a living
    // daemon from its socket and lock, and does not count it as reaped.
    const gone = await reapPid(c.pid, deps);
    // #505 (round 6, F-104): a daemon the sweep could not end is NAMED in the report.
    if (!gone) {
      report.survived.push(c.pid);
      return;
    }
    report.reaped.push(c.pid);
  }
  // #505 (round 6, F-98): the lock an orphan is linked to may be another lock that
  // claims the canonical socket. On that word alone the canonical socket and its
  // sidecar are never removed; a STALE lock (its daemon is gone) is removed as before.
  const keepTheCanonical = c.kind === 'orphan' && namesCanonicalFiles(c, canonical);
  removeFile(keepTheCanonical ? undefined : c.socketPath, report.removedSockets);
  removeFile(keepTheCanonical ? undefined : c.lockFile, report.removedLocks);
}

export async function runSweep(opts: SweepOptions): Promise<SweepReport> {
  // The table is read ONCE (#505, round 7, F-118): `null` when it could not be read, and then
  // nothing is a target — not under --force either: the sweep acts only on what it can identify.
  const defaults = withDefaults(opts.deps, opts.uid);
  const table = defaults.ps();
  const deps: SweepDeps = { ...defaults, ps: () => table };
  const candidates = discover({ uid: opts.uid, scanRoot: opts.scanRoot, deps });
  const tableUnreadable = table === null;
  const rule: SweepRule = { apply: opts.apply, force: opts.force, tableUnreadable };
  const report: SweepReport = {
    candidates,
    reaped: [],
    removedLocks: [],
    removedSockets: [],
    kept: 0,
    survived: [],
    tableUnreadable,
  };
  // #505: what the sweep acts on is ONE rule (isTarget), shared with its report.
  // --force alone is a dry run; a canonical daemon is reaped only when the sweep
  // applies AND --force is there, on lsof's word.
  for (const c of candidates) {
    if (!isTarget(c, rule)) {
      report.kept++;
      continue;
    }
    await reapCandidate(c, deps, report, canonicalSocket(opts.uid));
  }
  return report;
}

// ---------------------------------------------------------------------------
// Deps defaults (real ps / lsof / process.kill)
// ---------------------------------------------------------------------------

/** What a call of a listing holds: the facts of its result, whoever made it. */
export interface ListingCall {
  error?: Error | undefined;
  status: number | null;
  stdout?: string | undefined;
}

const callPs = (): ListingCall => spawnSync("ps", ["-Ao", "pid=,ppid=,command="], { encoding: "utf8" });

/** The process table from what `ps` PRINTED, whatever its exit status (the rule of F-101). A call
 *  that failed and printed nothing is not a table: `null` (#505, round 7, F-118) — an empty
 *  table would make every lock stale and hand an ordinary --apply the files of living daemons.
 *  `call`: the call of ps (the real one by default), so a row can hand a result of its own. */
export function realPs(call: () => ListingCall = callPs): PsEntry[] | null {
  const res = call();
  const out: PsEntry[] = [];
  for (const line of (res.stdout ?? "").split("\n")) {
    const m = line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/);
    if (m) out.push({ pid: Number(m[1]), ppid: Number(m[2]), command: m[3] ?? "" });
  }
  if (out.length > 0) return out;
  return res.error !== undefined || res.status !== 0 ? null : [];
}

/** The pids the listing (lsof) names as owners of a socket, from what it PRINTED, whatever its
 *  exit status. `call`: the call of lsof (the real one by default). */
export function realOwnersOf(socket: string, call: () => ListingCall = () => callLsof(socket)): Set<number> {
  return pidsListedByLsof(call().stdout ?? "");
}

const callLsof = (socket: string): ListingCall => spawnSync('lsof', ['-t', '-a', '-U', socket], { encoding: 'utf8' });

/** The pids owning the canonical socket (/tmp/tmax-<uid>/server), by lsof.
 *  macOS lsof ORs selectors by default: `-U <path>` returns every process holding ANY unix
 *  socket (~170 pids), not just the one at <path>. The `-a` flag ANDs them: (unix socket) AND
 *  (at this path) — so only the canonical daemon's pid is returned. Without -a,
 *  classifyLiveDaemon mislabels every live tmax daemon as 'canonical-live', and sweep fails to
 *  reap orphans. #57 / BUG-46.
 *  #505 (round 6, F-101): the pids lsof PRINTED are its evidence, whatever its exit status —
 *  a non-zero exit with names on the stream must not discard them.
 *  #505 (round 7, F-111): `call` is the call of lsof (the real one by default), so a row can
 *  prove the CALLER's reading of a result — not a pure helper beside it. */
export function realCanonicalPids(uid: number, call: () => ListingCall = () => callLsof(canonicalSocket(uid))): Set<number> {
  return pidsListedByLsof(call().stdout ?? '');
}

/** The pids lsof printed (`-t`), or an empty set when it printed none. */
export function pidsListedByLsof(stdout: string): Set<number> {
  return new Set(
    stdout
      .split('\n')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0),
  );
}

function withDefaults(d: Partial<SweepDeps> | undefined, uid: number): SweepDeps {
  return {
    ps: d?.ps ?? realPs,
    canonicalPids: d?.canonicalPids ?? (() => realCanonicalPids(uid)),
    ownersOf: d?.ownersOf ?? ((socket) => realOwnersOf(socket)),
    kill: d?.kill ?? ((pid, sig) => process.kill(pid, sig as NodeJS.Signals)), // number 0 passes through the cast
    now: d?.now ?? Date.now,
    sleep: d?.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms))),
    graceMs: d?.graceMs ?? 3000,
  };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function formatAge(ms: number | undefined): string {
  if (ms === undefined) return '?';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.round(m / 60)}h`;
}

export function printReport(report: SweepReport, opts: SweepOptions): void {
  // #505 (round 5, F-52): an empty report gets its SUMMARY too (zero targets), not
  // the "nothing found" line alone: what the sweep says of itself does not depend
  // on what else runs on the machine.
  if (report.candidates.length === 0) console.log('tmax --sweep: no tmax daemons or stale locks found.');
  for (const c of report.candidates) {
    const pid = c.pid ?? '-';
    const sock = c.socketPath ?? '(no lock)';
    const flag = c.kind === 'canonical-live' ? ' (canonical)' : c.kind === 'owned' ? ' (owned)' : '';
    console.log(`pid ${pid}\tkind=${c.kind}${flag}\tage=${formatAge(c.ageMs)}\tsocket=${sock}`);
  }
  // #505 (round 7, F-112, F-123): what was kept is COUNTED from the candidates, by the one rule,
  // each with its reason — never an explanation written by hand.
  const rule: SweepRule = { apply: true, force: opts.force, tableUnreadable: report.tableUnreadable };
  const reasons = report.candidates.map((c) => keptReason(c, rule));
  const targets = reasons.filter((reason) => reason === undefined).length;
  const byReason = new Map<string, number>();
  // A table that could not be read has its own line above: the reason is not repeated for each candidate.
  for (const reason of reasons) if (reason !== undefined && !report.tableUnreadable) byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
  const ofEach = [...byReason].map(([reason, count]) => `${count} ${reason}`).join('; ');
  const ofTheKept = ofEach.length === 0 ? '' : ` ${ofEach}.`;
  if (report.tableUnreadable) {
    // #505 (round 7, F-118): nothing could be identified, so nothing was acted on.
    console.log('tmax --sweep: the process table could not be read. Nothing was signalled or removed: the sweep acts only on what it can identify.');
  }
  if (opts.apply) {
    // #505 (round 5, F-54): the count says what was reaped — daemons, the canonical
    // one among them when --force was given — not a narrower name.
    console.log(
      `--apply: reaped ${report.reaped.length} daemon(s), ` +
        `removed ${report.removedLocks.length} lock(s) + ${report.removedSockets.length} socket(s), ` +
        `kept ${reasons.length - targets}.` + (ofEach.length === 0 ? '' : ` Kept: ${ofTheKept.trim()}`) +
        (report.survived.length > 0 ? ` SURVIVED (still running, files kept): ${report.survived.join(' ')}.` : ''),
    );
  } else {
    // #505: the count of a dry run names what a sweep with --apply would ACT ON, with the same
    // condition as runSweep: a canonical daemon only when --force is there too.
    // #505 (round 6, F-90): the count is what a sweep with --apply would act on, by the
    // ONE rule the sweep follows (isTarget) — not a second guess at it.
    // #505 (round 3, F-45): a dry run names no command that acts. --force selects the canonical
    // daemon as a target; only --apply acts, and the daemon of the default socket is reaped only
    // when both are there.
    console.log(`dry-run: ${targets} candidate(s) would be swept. Nothing was signalled or removed: only --apply acts. --apply and --force are each admitted by --not-private alone (#505).` + (ofEach.length === 0 ? '' : ` Not swept under --apply: ${ofTheKept.trim()}`));
  }
}

function printUsage(): void {
  console.log(
    'Usage: tmax [--not-private] --sweep [--apply] [--force]\n' +
      '  --apply   Reap orphaned daemons and remove stale lock/socket files.\n' +
      '  --force   Also include the canonical daemon on /tmp/tmax-<uid>/server as a target.\n' +
      '            It is reaped only when --apply is given too; alone it changes nothing.\n' +
      '#505: the sweep looks at every daemon of the account, whatever socket the call names.\n' +
      '--apply acts on them; --force only adds the canonical daemon as a target. Each of the\n' +
      'two is admitted by --not-private alone; the three private settings admit neither.\n' +
      'Without --apply the sweep is a dry run (a read), whatever --force says.\n' +
      'PID-reviewed: only confirmed tmax daemons are signalled; the canonical\n' +
      'daemon is never touched without --apply and --force together.',
  );
}

/** #505: the gate of the daemon calls for the sweep's own entry (`bun src/server/sweep.ts --apply`).
 *  The launcher judges a sweep on its door first and hands the flag on; this gate stands for the
 *  entry that takes no door. `deps`: the facts of the system (real: `realGuardDeps()`). */
export const gateOfSweep = (argv: readonly string[], env: Readonly<Record<string, string | undefined>>, deps: GuardDeps): Gate =>
  gateDaemonCall(argv, 'client', env, deps);

/** What the entry does with the options it read: the sweep itself (real: `runSweep`). */
export type SweepRunner = (opts: SweepOptions) => Promise<SweepReport>;

/**
 * The sweep's own entry (`bun src/server/sweep.ts …`). `run` is the sweep it
 * performs: a test hands a recorder, so the entry is exercised without a sweep
 * (#505, round 3: a real sweep with `--force` must never be run by a test).
 */
export async function main(argv: string[], run: SweepRunner = runSweep): Promise<number> {
  // #505: a sweep is admitted by --not-private alone, before anything is swept. The command line
  // is judged WHOLE (--apply behind `--` included), and the flag is read ONCE here: the sweep's
  // own entry takes it out, and its parser reads the rest wherever it stands.
  const gate = gateOfSweep(argv, process.env, realGuardDeps());
  if (gate.refusal !== null) {
    console.error(gate.refusal);
    return 1;
  }
  // #380: the same uid rule as every other site (socket-path.ts, BUG-30).
  const uid = Number(resolveUid());
  const opts: SweepOptions = { apply: false, force: false, uid };
  for (const a of gate.rest) {
    if (a === '--apply') opts.apply = true;
    else if (a === '--force') opts.force = true;
    else if (a === '-h' || a === '--help') {
      printUsage();
      return 0;
    }
  }
  const report = await run(opts);
  printReport(report, opts);
  // #505 (round 7, F-118): a sweep that could not read the process table did nothing: the entry
  // says so by its status too.
  return report.tableUnreadable ? 1 : 0;
}

if (import.meta.main) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
