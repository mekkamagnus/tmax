/**
 * @file instance.ts
 * @description TmaxInstance — daemon lifecycle management.
 *
 * Two ways to obtain an instance:
 *   - `TmaxInstance.launch(opts)` — spawn a fresh daemon from a clean slate,
 *     poll readiness, hand back a connected instance. Mirrors the proven
 *     spawn+poll pattern from `adws/adw-run-e2e.ts:startDaemon`.
 *   - `TmaxInstance.connect(opts)` — attach to a daemon already running on
 *     `socketPath`, verifying it responds to `(+ 1 1)`.
 *
 * Both are TaskEither chains so failures compose with the rest of the
 * control library. `close()` is idempotent: a second call answers what the
 * first said, and its failures are in the Either it answers.
 */

import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import { existsSync, promises as fs, readFileSync, realpathSync, unlinkSync } from 'fs';
import { isAbsolute, join, resolve } from 'path';
import { TaskEither, Either, TaskEitherUtils } from '../../src/utils/task-either.ts';
import {
  describeTeardownFailure, describeTmaxUseError, isDaemonStillThere, leftE, leftT, rightE, rightT,
  TmaxUseError, type TeardownFailure,
} from './errors.ts';
import { Frame } from './frame.ts';
import { createRealClient, TmaxClient, ClientOptions } from './client.ts';
import { lockPid, socketHolders } from '../../src/server/socket-holders.ts';
import { lockPathFor, readLockRaw } from '../../src/server/lock-file.ts';

const PROJECT_ROOT = realpathSync(join(new URL('..', import.meta.url).pathname, '..'));

/** Path to `src/server/server.ts` resolved from the project root. */
export const DEFAULT_SERVER_PATH = join(PROJECT_ROOT, 'src', 'server', 'server.ts');

export interface InstanceOptions {
  /** Socket path the daemon will listen on. Defaults to `TMAX_SOCKET`;
   *  without it the default socket is refused (#380). A RELATIVE path is resolved once, against the
   *  working directory of the HARNESS (#506, round 4): the daemon is given that absolute name, so
   *  the folder the harness makes and the folder the daemon uses are one. An empty path is refused. */
  readonly socketPath?: string;
  /** Override the daemon script (defaults to src/server/server.ts). */
  readonly serverPath?: string;
  /** Override the cwd for the daemon subprocess (defaults to project root). */
  readonly cwd?: string;
  /** Extra env vars passed to the daemon. TMAX_SOCKET is always set. */
  readonly env?: Record<string, string>;
}

/**
 * Injectable subprocess hooks so unit tests don't actually spawn a daemon.
 * Real callers use the defaults; tests pass stubs.
 */
export interface InstanceDeps {
  /** Spawn the daemon subprocess. Return the child handle (do not await exit). */
  readonly spawnDaemon: (spec: SpawnSpec) => TaskEither<TmaxUseError, ChildProcessWithoutNullStreams>;
  /** WITH a child (#506, round 4, F-71): bring that daemon to a confirmed exit (best-effort
   *  `(editor-quit)`, poll, SIGKILL) and REMOVE NOTHING — the harness releases the socket and the
   *  two folders once, after this answered. WITHOUT a child: the preparation of the socket — act
   *  only on the proof that nothing listens there, then release the path. */
  readonly stopDaemon: (child: ChildProcessWithoutNullStreams | null, socketPath: string) => TaskEither<TmaxUseError, void>;
  /** Construct a client bound to this socket (real or stub). */
  readonly makeClient: (opts: ClientOptions) => TmaxClient;
  /** How long a launch waits for the daemon (#506, round 1): the socket file, then `(+ 1 1)`.
   *  Real callers give none (400 and 20 attempts of 100 ms: a daemon takes ~6 s under load);
   *  a row gives short waits, so a daemon that never answers is judged in a second. */
  readonly readiness?: Readonly<{ socketAttempts: number; evalAttempts: number; stepMs: number }>;
}

/** The waits of a launch when none are given. */
const DEFAULT_READINESS = { socketAttempts: 400, evalAttempts: 20, stepMs: 100 } as const;

/** Is an error of the file system "there is no such file"? Nothing else is tolerated. */
const isAbsent = (error: unknown): boolean => (error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT';
const why = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** The daemon is still there: said with its mark, and with what came of it. */
const kept = (socketPath: string, detail: string): TmaxUseError => TmaxUseError.daemonLeftBehind(socketPath, detail);

export interface SpawnSpec {
  readonly socketPath: string;
  readonly serverPath: string;
  readonly cwd: string;
  readonly env: Record<string, string>;
}

/** Real spawn that starts `bun src/server/server.ts` with `TMAX_SOCKET` set. The acquisition
 *  SETTLES (#506, round 1, F-6): the answer comes when the process is spawned, or when the spawn
 *  itself fails (no such program, no such folder) — a failure that used to surface forty seconds
 *  later as a daemon "not responsive", with no process and no way to tell. */
export function spawnDaemonReal(spec: SpawnSpec): TaskEither<TmaxUseError, ChildProcessWithoutNullStreams> {
  return TaskEither.from(async () => {
    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn('bun', [spec.serverPath], {
        cwd: spec.cwd,
        stdio: 'ignore',
        // The socket of the daemon is the one this launch owns: it wins over any `TMAX_SOCKET` an
        // environment given to `launch` (or the harness process) may carry (round 3, F-42).
        env: { ...process.env, ...spec.env, TMAX_SOCKET: spec.socketPath },
      }) as ChildProcessWithoutNullStreams;
    } catch (err) {
      return leftE<ChildProcessWithoutNullStreams>(TmaxUseError.daemonNotResponsive(spec.socketPath, `spawn failed: ${why(err)}`));
    }
    // An error after the spawn (a late one) is not an unhandled event of the harness.
    child.on('error', () => { /* settled below, or nothing to settle */ });
    return new Promise<Either<TmaxUseError, ChildProcessWithoutNullStreams>>((resolve) => {
      child.once('error', (error) => resolve(leftE<ChildProcessWithoutNullStreams>(TmaxUseError.daemonNotResponsive(spec.socketPath, `spawn failed: ${why(error)}`))));
      child.once('spawn', () => resolve(rightE<ChildProcessWithoutNullStreams>(child)));
    });
  });
}

/** #502, #506: the private folder of an instance, beside its workspace (`<socket>-env`): what
 *  its client gets as its private HOME and TMPDIR (`tmaxclient --eval` and the others are
 *  refused without them), and what its DAEMON gets too (the daemon of a sweep ran the init file
 *  of the account and wrote its messages into the log of the account). The daemon's home is
 *  `home` under it. The folder is made before the daemon is spawned (`launch`), and removed
 *  with the instance (after its daemon has exited); a client makes the `home` itself when it is spawned. */
const clientHomeFolderOf = (socketPath: string): string => `${socketPath}-env`;

/** The workspace folder of an instance (BUG-61) and its private folder (#506). */
const foldersOf = (socketPath: string): readonly string[] => [`${socketPath}-ws`, clientHomeFolderOf(socketPath)];

/** Has the child exited — now, or within `ms`? */
function exitedWithin(child: ChildProcessWithoutNullStreams, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) { resolve(true); return; }
    const watch = setTimeout(() => resolve(false), ms);
    child.once('exit', () => { clearTimeout(watch); resolve(true); });
  });
}

/** Remove the two folders of an instance, each on its own (#506, round 2, F-24): a folder that
 *  fails does not stop the other, and every folder that stayed is kept WITH ITS CAUSE (round 4,
 *  F-69). Only absence is tolerated. */
async function removeFoldersOf(socketPath: string): Promise<TeardownFailure[]> {
  const failures: TeardownFailure[] = [];
  for (const folder of foldersOf(socketPath)) {
    try {
      await fs.rm(folder, { recursive: true, force: true });
    } catch (error) {
      if (!isAbsent(error)) failures.push({ kind: 'leftBehind', path: folder, why: why(error) });
    }
  }
  return failures;
}

/** Release the path of an instance ONCE its daemon is gone (#506, round 3, F-35; round 4, F-71):
 *  the socket file and BOTH folders are tried INDEPENDENTLY — a socket that cannot be unlinked
 *  does not stop the folders from going — and every failure is kept, each with what stayed and
 *  why. Each completed lifecycle comes here exactly once. */
async function releasePath(socketPath: string): Promise<TeardownFailure[]> {
  const failures: TeardownFailure[] = [];
  try { unlinkSync(socketPath); } catch (error) {
    if (!isAbsent(error)) failures.push({ kind: 'leftBehind', path: `the socket file ${socketPath}`, why: why(error) });
  }
  failures.push(...(await removeFoldersOf(socketPath)));
  return failures;
}

/** The answer of a release (#506, round 4, F-60): nothing is said when nothing stayed; when
 *  something stayed, it is said — every one with its cause — on an error that keeps them TYPED
 *  (`leftBehind`), so a caller reads them by their kind and never in the text of the message. */
function released(socketPath: string, failures: readonly TeardownFailure[]): Either<TmaxUseError, void> {
  if (failures.length === 0) return rightE<void>(undefined);
  // The FIRST error says what happened (round 7, a LOW finding of the verdict of 9): something of
  // the path STAYED — the path could not be released; or only the STOP failed and the path was
  // released — the daemon was stopped, not as it should have been. It used to answer the first
  // sentence in both cases, which was false in the second.
  const first = failures.some((failure) => failure.kind === 'leftBehind')
    ? TmaxUseError.daemonNotResponsive(socketPath, 'the path of the instance could not be released')
    : TmaxUseError.subprocessFailed('the daemon was stopped, but not as it should have been', 'tmaxclient');
  return leftE<void>(withTeardownFailures(socketPath, first, failures));
}

/** The failures of a teardown or of a rollback, beside the FIRST error (#506, round 2, F-15;
 *  round 3, F-46; round 4, F-60, F-86). The first error is kept as it was (`first`), and every
 *  failure is typed on the error that is answered. A daemon whose exit nobody established keeps
 *  the MARK (`daemonStillRunning`: the caller must not remove the folder of a run) — whatever the
 *  tag of the first error was — and nothing is released after it. Without that mark the error
 *  answered IS the first error, with its own tag and the failures said beside its message. */
function withTeardownFailures(socketPath: string, first: TmaxUseError, failures: readonly TeardownFailure[]): TmaxUseError {
  if (failures.length === 0) return first;
  const said = failures.map(describeTeardownFailure).join('; ');
  const typed = { first, leftBehind: failures };
  // Round 6 (the coach, MEMBER-6): the mark is kept when the FIRST error carries it too — a list
  // of its own that holds no survival was enough to lose it.
  return isDaemonStillThere(first) || failures.some((failure) => failure.kind === 'daemonStillThere')
    ? { ...kept(socketPath, `${first.message}; ${said}`), ...typed }
    : { ...first, message: `${first.message}; ${said}`, ...typed };
}

/** The two witnesses of #380 (`src/server/socket-holders.ts`) for a connect that was refused or could
 *  not be made: `true` only when nobody is KNOWN to hold the socket. The second witness is read
 *  here with one more rule than the module's (round 7): A LOCK THAT CANNOT BE INSPECTED IS NOT THE
 *  ABSENCE OF ONE. `lockPid` answers "dead" for a lock that is missing AND for one that cannot be
 *  read; under a name lsof cannot read (104 bytes or more — what the sockets of a test file are
 *  under a temp folder of about 60 bytes or more, as the wrapper of the unit suite gives one) that
 *  made a folder nobody may search into a proof. So: a lock whose pid is alive
 *  keeps the path; a lock that speaks of THIS socket and whose pid is dead is the daemon that is
 *  gone (a proof); a lock that names nothing (ENOENT; ENOTDIR: a path through a regular file) is no
 *  reason to keep anything; a lock that is there and says nothing else is — it cannot be read, or
 *  it was written for another socket. The error is read, never `existsSync`: it says false under a
 *  folder nobody may search (#506, round 5, F-98, F-120). */
function nobodyHolds(socketPath: string): true | string {
  const holders = socketHolders(socketPath);
  if (holders.kind === 'held') return `pid ${holders.pids.join(', ')} holds the socket`;
  if (holders.kind === 'free') return true;
  // lsof could not answer: the lock a tmax daemon writes beside its socket before it listens.
  const lockPath = lockPathFor(socketPath);
  if (lockPid(lockPath, socketPath).kind === 'live') return 'lsof could not answer, and a live process has the pid in the lock beside the socket';
  const lock = readLockRaw(lockPath);
  if (lock !== null && typeof lock.pid === 'number' && lock.socketPath === socketPath) return true; // the daemon that wrote it is gone
  // The module's reader answers null for a lock it cannot READ and for one that says nothing of
  // this socket. The file is read once more here to tell them apart.
  try {
    readFileSync(lockPath);
    return 'the lock beside the socket is there and does not speak for this socket';
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | undefined)?.code;
    return code === 'ENOENT' || code === 'ENOTDIR'
      ? true
      : `the lock beside the socket cannot be inspected (${code ?? why(error)})`;
  }
}

/** PROOF that nothing listens at `socketPath` (round 3, F-32; round 6, F-129): `true` only on
 *  a connect that finds NO SOCKET (ENOENT: no file; ENOTSOCK: a regular file or a folder — a unix
 *  socket cannot be bound over either; MEASURED on macOS, `GRADE/guard2/506/probe-codes.ts`), or
 *  on a connect that is REFUSED while the two witnesses of #380 say that NOBODY HOLDS the socket
 *  (`src/server/socket-holders.ts`: lsof, then the lock beside the socket). A refusal alone is no
 *  proof: on macOS a live listener whose accept queue is full REFUSES the next connection (MEASURED
 *  by #380, `docs/learnings.md`; a row of this piece makes that listener). Rounds 3 to 5 took every
 *  refusal for absence, and the sweep-up removed the socket and both folders of a living daemon.
 *  A connection that is ACCEPTED (something is there), a connect that times out, any other error,
 *  a refusal whose holder is seen or not known: NOT proof — the answer says WHY (round 5, F-113).
 *  `EINVAL` is read like a refusal (round 7): MEASURED on macOS through the real client
 *  (`GRADE/guard2/506/files/measures-round-7/codes-long-short.ts`): a connect THROUGH A REGULAR FILE
 *  answers ECONNREFUSED under a short name and EINVAL under one of 104 bytes or more — the length
 *  the sockets of a test file have under a temp folder of about 60 bytes or more, as the wrapper of
 *  the unit suite gives one. On no list of proofs, it refused every launch at such a path; the
 *  witnesses decide it as they decide a refusal. */
async function nobodyListens(socketPath: string): Promise<true | string> {
  const { TmaxClient } = await import(`file://${join(PROJECT_ROOT, 'src/client/rpc-client.ts')}`);
  const probe = new TmaxClient(socketPath);
  try {
    await probe.connect();
    return 'a connection was accepted'; // something is there
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | undefined)?.code;
    if (code === 'ENOENT' || code === 'ENOTSOCK') return true;
    if (code === 'ECONNREFUSED' || code === 'EINVAL') {
      const free = nobodyHolds(socketPath);
      return free === true ? true : `the connect ended with ${code}, and the socket is not known to be free (${free})`;
    }
    return `the connect ended with ${code ?? why(error)}`;
  } finally {
    probe.close();
  }
}

/** Real teardown. WITH a child (#506, round 4, F-71): `(editor-quit)`, the socket polled away,
 *  SIGKILL as the fallback — and NOTHING is removed here. A daemon that does not exit is SAID to
 *  be still there (`daemonLeftBehind`). WITHOUT a child: the preparation of a socket (rounds 2
 *  and 3, F-14, F-32) — a daemon may be THERE, ours from a former instance, or nobody's. Without
 *  the child handle there is no exit to wait for, so the path is released only on the PROOF that
 *  nothing listens there (`nobodyListens`). Silence is not absence: something that accepts the
 *  connection and says nothing is a daemon whose exit nobody established — it is said to be still
 *  there, and NOTHING of the path is removed. */
export function stopDaemonReal(child: ChildProcessWithoutNullStreams | null, socketPath: string): TaskEither<TmaxUseError, void> {
  return TaskEither.from(async () => {
    if (child === null) {
      const free = await nobodyListens(socketPath);
      if (free !== true) return leftE<void>(kept(socketPath, `nothing proves that nobody listens on the socket (${free}): whatever is there is kept`));
      return released(socketPath, await releasePath(socketPath));
    }
    // What this stop could not do on its way is KEPT (#506, round 5, F-97; round 6, F-130): each
    // failure TYPED, with what the client said — whether or not the daemon exited. A daemon that is
    // gone already is sent no quit: a quit that could only fail says nothing.
    const failed: TeardownFailure[] = [];
    const couldNot = (detail: string): void => { failed.push({ kind: 'stopFailed', error: TmaxUseError.subprocessFailed(detail, 'tmaxclient') }); };
    if (!(await exitedWithin(child, 0))) {
      try {
        const { runClientReal } = await import('./client.ts');
        const quit = await runClientReal({ socketPath, cwd: PROJECT_ROOT, clientHomeFolder: clientHomeFolderOf(socketPath) })(['--eval', '(editor-quit)']).run();
        if (Either.isLeft(quit)) couldNot(`the quit did not go through (${describeTmaxUseError(quit.left)})`);
      } catch (error) {
        couldNot(`the quit threw: ${why(error)}`);
      }
    }
    // Poll for the socket file to disappear (up to 3s): the daemon closes its socket before it exits.
    let gone = false;
    for (let i = 0; i < 30 && !gone; i++) {
      gone = !existsSync(socketPath);
      if (!gone) await new Promise((r) => setTimeout(r, 100));
    }
    if (!(await exitedWithin(child, gone ? 3000 : 0))) {
      // It did not go by itself: it is made to, and its exit is waited for.
      try {
        if (!child.kill('SIGKILL')) failed.push({ kind: 'stopFailed', error: TmaxUseError.daemonNotResponsive(socketPath, 'SIGKILL was not delivered') });
      } catch (error) {
        failed.push({ kind: 'stopFailed', error: TmaxUseError.daemonNotResponsive(socketPath, `SIGKILL threw: ${why(error)}`) });
      }
      if (!(await exitedWithin(child, 1000))) {
        return leftE<void>(withTeardownFailures(socketPath, kept(socketPath, 'it did not exit after SIGKILL'), failed));
      }
    }
    // The daemon is gone and its path may be released; what the stop could not do is answered
    // beside a failure of the stop, typed — the caller reads the kinds (round 6, F-130).
    return failed.length === 0
      ? rightE<void>(undefined)
      : leftE<void>(withTeardownFailures(socketPath, TmaxUseError.subprocessFailed('the daemon was stopped, but not as it should have been', 'tmaxclient'), failed));
  });
}

/** Run a hook of the lifecycle and SETTLE it (round 3, F-45; round 4, F-70, F-85): a hook that
 *  cannot be built, that is no task, that THROWS or REJECTS while it runs — nothing of that
 *  escapes as a rejection. Without a child (the sweep-up) and for a stop that was not established
 *  the answer is the mark: a daemon may be there whose exit nobody confirmed. */
async function settled(run: () => TaskEither<TmaxUseError, void>, socketPath: string, notEstablished: (cause: string) => string): Promise<Either<TmaxUseError, void>> {
  try {
    const task = run();
    if (!(task instanceof TaskEither)) return leftE<void>(kept(socketPath, notEstablished('it is no task')));
    return await task.run();
  } catch (error) {
    return leftE<void>(kept(socketPath, notEstablished(`it threw: ${why(error)}`)));
  }
}

/** The stop of an acquired child, behind the OWNERSHIP check (round 3, F-33, F-41; round 4, F-70):
 *  a handle whose child is ALIVE owns the path (it holds the process); a handle whose child is
 *  GONE proves the path free BEFORE anything is sent to it. The child that was started is gone
 *  and something LISTENS on the path — a successor, not the daemon that was started: no quit is
 *  sent to it and nothing of the path is touched. The check and the stop are in ONE boundary: a
 *  check that throws settles as a daemon still there, with its cause — never as a rejection. */
async function stopChecked(socketPath: string, child: ChildProcessWithoutNullStreams, stop: InstanceDeps['stopDaemon']): Promise<Either<TmaxUseError, void>> {
  try {
    if (await exitedWithin(child, 0)) {
      const listens = await nobodyListens(socketPath);
      if (listens !== true) {
        return leftE<void>(kept(socketPath, `the daemon that was started is gone and something listens on the socket now (${listens}; a successor?): nothing is touched`));
      }
    }
    return await settled(() => stop(child, socketPath), socketPath, (cause) => `the stop could not be established: ${cause}`);
  } catch (error) {
    return leftE<void>(kept(socketPath, `the ownership of the socket could not be established (${why(error)}): nothing is touched`));
  }
}

/** The mark and the typed list of a daemon that was stopped say ONE thing (round 8, F-153; the
 *  coach, MEMBER-1): a daemon still there is the mark AND a survival in the list — and a list
 *  that holds no survival says the daemon is gone. The two used to be read as two sources. The
 *  real stop answered the mark with a list of its own failures and no survival: the runner built
 *  its steps from the list, so no step said "the daemon did not exit", and a caller that reads the
 *  kinds concluded the daemon was gone. And a stop that answered WITHOUT the mark but WITH a
 *  survival in its list let the close release the socket and both folders. Here they are made to
 *  agree, in both directions, ONCE: the survival is one failure of the list, the first, with the
 *  daemon's own words; every other failure stays as it came. */
function survivalOnce(socketPath: string, stopped: Either<TmaxUseError, void>): Either<TmaxUseError, void> {
  if (Either.isRight(stopped)) return stopped;
  const error = stopped.left;
  const list = error.leftBehind ?? [];
  if (!isDaemonStillThere(error) && !list.some((failure) => failure.kind === 'daemonStillThere')) return stopped;
  // The daemon's own words: those of the FIRST error (the failures came beside it), without the
  // prefix and the suffix the mark gives to its message.
  const first = error.first ?? error;
  const own = isDaemonStillThere(first)
    ? first.message.slice(`daemon still running on ${socketPath}`.length).replace(/^: /, '').replace(/ — its folders are kept$/, '')
    : first.message;
  const others = list.filter((failure) => failure.kind !== 'daemonStillThere');
  return leftE<void>(withTeardownFailures(socketPath, kept(socketPath, own), [{ kind: 'daemonStillThere', why: own }, ...others]));
}

/** Stop the daemon of a child and release its path — the ONE teardown of a completed lifecycle
 *  (#506, round 4, F-60, F-71): the stop, then, only on an exit that was established, ONE release.
 *  A daemon still there keeps everything and is said — by the mark AND by its typed list
 *  (`survivalOnce`, round 8). A stop that failed otherwise is a typed failure beside the others:
 *  the daemon is gone, so the release still runs, and every failure of it is kept. */
async function stopAndRelease(socketPath: string, child: ChildProcessWithoutNullStreams, stop: InstanceDeps['stopDaemon']): Promise<Either<TmaxUseError, void>> {
  const stopped = survivalOnce(socketPath, await stopChecked(socketPath, child, stop));
  if (Either.isLeft(stopped) && isDaemonStillThere(stopped.left)) return stopped;
  // A stop that answers typed failures of its own keeps them as they are (round 5, F-114).
  const ofTheStop: readonly TeardownFailure[] = Either.isLeft(stopped) ? (stopped.left.leftBehind ?? [{ kind: 'stopFailed', error: stopped.left }]) : [];
  return released(socketPath, [...ofTheStop, ...(await releasePath(socketPath))]);
}

/** A failure the launch answers: thrown inside the acquisition, caught at its one boundary. */
class Unwound extends Error {
  constructor(readonly error: TmaxUseError) { super(error.message); }
}

/**
 * tmax-use daemon handle. Owns (or attaches to) the daemon subprocess and
 * produces `Frame` instances bound to its socket.
 */
export class TmaxInstance {
  private constructor(
    readonly socketPath: string,
    readonly client: TmaxClient,
    private readonly deps: InstanceDeps,
    private readonly spawnedChild: ChildProcessWithoutNullStreams | null,
    private readonly attached: boolean,
  ) {}

  /** The teardown of this handle, when it began (round 2, F-20; round 4, F-59): the promise is
   *  published SYNCHRONOUSLY, before any `await` — two closes that start together share it, and
   *  the stop runs once. It is the run's PROMISE, not the task (a TaskEither run twice runs twice). */
  private closed?: Promise<Either<TmaxUseError, void>>;

  /** Spawn a fresh daemon and wait for it to be responsive. */
  static launch(opts: InstanceOptions = {}, deps?: Partial<InstanceDeps>): TaskEither<TmaxUseError, TmaxInstance> {
    const guarded = instanceSocketPath(opts);
    if (Either.isLeft(guarded)) return leftT<TmaxInstance>(guarded.left);
    const socketPath = guarded.right;
    const serverPath = opts.serverPath ?? DEFAULT_SERVER_PATH;
    const cwd = opts.cwd ?? PROJECT_ROOT;
    // BUG-61: isolate the daemon's workspace per instance so it does NOT
    //    restore the real ~/.config/tmax/workspaces/default.json (stale test
    //    buffers were polluting playbook runs — e.g. eval-24's 3-buffer cycle
    //    broke when a leftover buffer was restored). core/workspace.ts:42
    //    honors TMAX_WORKSPACE_DIR over the HOME-based default. Derived from
    //    the unique socketPath so it pairs with the socket (+ cleanup).
    const workspaceDir = `${socketPath}-ws`;
    // #506: the daemon runs under a private HOME and TMPDIR too — the private folder of its
    // client — whatever the environment of the harness process holds, and whatever an
    // environment given here names (the user, 2026-12-17: "Private home too"). In a sweep
    // without typed settings the daemon used to run the init file of the account and to write
    // its messages into the log of the account. `socketPath` is absolute (round 4, F-58): the
    // daemon, which resolves a relative path against ITS working directory, gets this one.
    const privateFolder = clientHomeFolderOf(socketPath);
    const env = { TMAX_WORKSPACE_DIR: workspaceDir, ...opts.env, HOME: `${privateFolder}/home`, TMPDIR: privateFolder };
    const fullDeps: InstanceDeps = {
      spawnDaemon: deps?.spawnDaemon ?? spawnDaemonReal,
      stopDaemon: deps?.stopDaemon ?? stopDaemonReal,
      makeClient: deps?.makeClient ?? ((c) => createRealClient(c)),
    };

    const spec: SpawnSpec = { socketPath, serverPath, cwd, env };
    const readiness = deps?.readiness ?? DEFAULT_READINESS;
    const notReady = (detail: string): TmaxUseError => TmaxUseError.daemonNotResponsive(socketPath, detail);

    // A LAUNCH KEEPS WHAT IT MADE ONLY WHEN IT SUCCEEDS (#506, round 1, F-1, F-2, F-7, F-8):
    // every step is inside one boundary. A folder that cannot be made ready, a spawn that fails,
    // a daemon that never answers — each unwinds what was acquired before it, and the error of
    // the launch is the first one. EVERY exception of the acquisition settles inside that boundary
    // too (round 4, F-85): a caller is answered an Either, never a rejection.
    return TaskEither.from(async (): Promise<Either<TmaxUseError, TmaxInstance>> => {
      // 1. What a former instance left on this socket goes, and the home of the daemon is made.
      //    The sweep-up has a child of nobody: it refuses a socket a daemon still answers (round
      //    2, F-14) and says so. Only absence is tolerated on the rest: a daemon spawned over what
      //    an old folder holds would run its init file and write its log. There is ONE destructive
      //    preparation (round 3, F-40): the sweep-up releases the path on its proof, and what
      //    remains here is the home.
      const swept = await settled(() => fullDeps.stopDaemon(null, socketPath), socketPath, (cause) => `the sweep-up of the socket could not be established: ${cause}`);
      if (Either.isLeft(swept)) return leftE<TmaxInstance>(swept.left);
      let child: ChildProcessWithoutNullStreams | null = null;
      let first: TmaxUseError;
      try {
        try {
          await fs.mkdir(`${privateFolder}/home`, { recursive: true });
        } catch (error) {
          throw new Unwound(notReady(`the folders of the instance could not be made ready: ${why(error)}`));
        }
        // 2. The daemon is started. A spawn that fails — thrown or answered Left (round 2, F-22) —
        //    unwinds the folders; the failure of the unwind is said beside the spawn's.
        let spawned: Either<TmaxUseError, ChildProcessWithoutNullStreams>;
        try {
          spawned = await fullDeps.spawnDaemon(spec).run();
        } catch (error) {
          throw new Unwound(notReady(`the spawn could not be started: ${why(error)}`));
        }
        if (Either.isLeft(spawned)) throw new Unwound(spawned.left);
        child = spawned.right;
        // 3. It is waited for: the socket file (#138: a daemon takes ~6 s under load), then `(+ 1 1)`.
        const socketReady: TaskEither<TmaxUseError, void> = TaskEitherUtils.retry(
          () => TaskEither.from(async () =>
            existsSync(socketPath) ? rightE<void>(undefined) : leftE<void>(notReady('socket not yet present')),
          ),
          readiness.socketAttempts,
          readiness.stepMs,
        );
        const evalReady = (client: TmaxClient): TaskEither<TmaxUseError, void> => TaskEitherUtils.retry(
          () => client.eval('(+ 1 1)').flatMap((v) =>
            v.trim() === '2' ? rightT<void>(undefined) : leftT<void>(notReady(`(+ 1 1) returned ${JSON.stringify(v)}`)),
          ),
          readiness.evalAttempts,
          readiness.stepMs,
        );
        const client = fullDeps.makeClient({ socketPath, cwd, clientPath: undefined, clientHomeFolder: clientHomeFolderOf(socketPath) });
        const ready = await socketReady.flatMap(() => evalReady(client)).run();
        if (Either.isRight(ready)) return rightE<TmaxInstance>(new TmaxInstance(socketPath, client, fullDeps, child, false));
        throw new Unwound(ready.left);
      } catch (error) {
        first = error instanceof Unwound ? error.error : notReady(`the launch failed: ${why(error)}`);
      }
      // 4. It did not answer: what was acquired is unwound, and the error of the launch is the
      //    FIRST one, every failure of the unwind beside it (typed: round 4, F-60). WITH a child
      //    it is the teardown of a close (round 3, F-41): the ownership check, the stop, one
      //    release — nothing is touched over a successor. WITHOUT a child (the spawn failed, or
      //    the folders could not be made) the folders are removed only on the proof that nothing
      //    listens there (round 4, F-85): a spawn that threw may have started something.
      const rolled = survivalOnce(socketPath, child === null
        ? await settled(() => stopDaemonReal(null, socketPath), socketPath, (cause) => `the rollback could not be established: ${cause}`)
        : await stopAndRelease(socketPath, child, fullDeps.stopDaemon));
      // A failure the rollback answers without its typed list is one it settled itself: the mark
      // on it says a daemon may be there (kept); anything else is a stop that failed. The mark and
      // the list agree (`survivalOnce`, round 8): a survival in the list IS the mark — round 6
      // (the coach, MEMBER-6) composed that here, for the rollback alone; it is one function now.
      const failures: readonly TeardownFailure[] = Either.isRight(rolled) ? [] : rolled.left.leftBehind ?? [isDaemonStillThere(rolled.left)
        ? { kind: 'daemonStillThere', why: describeTmaxUseError(rolled.left) }
        : { kind: 'stopFailed', error: rolled.left }];
      return leftE<TmaxInstance>(failures.length === 0 ? first : withTeardownFailures(socketPath, first, failures));
    });
  }

  /** Attach to an already-running daemon. Verifies `(+ 1 1)` responds. */
  static connect(opts: InstanceOptions = {}, deps?: Partial<InstanceDeps>): TaskEither<TmaxUseError, TmaxInstance> {
    const guarded = instanceSocketPath(opts);
    if (Either.isLeft(guarded)) return leftT<TmaxInstance>(guarded.left);
    const socketPath = guarded.right;
    const cwd = opts.cwd ?? PROJECT_ROOT;
    const fullDeps: InstanceDeps = {
      spawnDaemon: deps?.spawnDaemon ?? spawnDaemonReal,
      stopDaemon: deps?.stopDaemon ?? stopDaemonReal,
      makeClient: deps?.makeClient ?? ((c) => createRealClient(c)),
    };
    if (!existsSync(socketPath)) {
      return leftT<TmaxInstance>(TmaxUseError.daemonNotResponsive(socketPath, 'socket not present'));
    }
    const client = fullDeps.makeClient({ socketPath, cwd, clientPath: undefined, clientHomeFolder: clientHomeFolderOf(socketPath) });
    return client.eval('(+ 1 1)').flatMap((v) =>
      v.trim() === '2'
        ? rightT<TmaxInstance>(new TmaxInstance(socketPath, client, fullDeps, null, true))
        : leftT<TmaxInstance>(TmaxUseError.daemonNotResponsive(socketPath, `(+ 1 1) returned ${JSON.stringify(v)}`)),
    );
  }

  /** Create a `Frame` bound to this instance's daemon socket. */
  frame(name?: string, opts?: { width?: number; height?: number; waitIterations?: number }): Frame {
    return new Frame(this.client, name, opts);
  }

  /** Tear down the daemon (only if we spawned it). Idempotent (round 2, F-20; round 4, F-59):
   *  the promise of the teardown is published before its first `await`, so every call — a second
   *  one, or one that starts before the first ended — answers the same result, and the stop runs
   *  once: a successor on the same socket is never sent a quit by a handle whose daemon is gone.
   *  A FIRST-AND-LATE close (round 3, F-33) is behind the ownership check of `stopChecked`.
   *  The answer is always an Either: a close that throws is a daemon whose exit nobody confirmed. */
  close(): TaskEither<TmaxUseError, void> {
    const child = this.spawnedChild;
    if (this.attached || child === null) {
      // We attached; do not kill the daemon the caller owns.
      return rightT<void>(undefined);
    }
    this.closed ??= stopAndRelease(this.socketPath, child, this.deps.stopDaemon).catch(
      (error: unknown): Either<TmaxUseError, void> => Either.left<TmaxUseError, void>(kept(this.socketPath, `the close threw: ${why(error)}`)),
    );
    return TaskEither.from(async () => this.closed!);
  }
}

/** Default socket path — delegates to the shared src/core/socket-path.ts (BUG-30). */
import { defaultSocketPath, namesCanonicalSocket } from "../../src/core/socket-path.ts";
export { defaultSocketPath };

/**
 * #380 — the socket an instance works on, or an error when that is the
 * default socket (`/tmp/tmax-<uid>/server`) and `TMAX_SOCKET` did not say
 * so. The default socket belongs to the editor the user is running:
 * `launch` evaluates `(editor-quit)` on its socket and removes the file,
 * so nothing may point it there by accident. Only `TMAX_SOCKET` names
 * that socket on purpose. The question is asked about the FILE
 * (`namesCanonicalSocket`), so another spelling of its path is refused too.
 *
 * #506, round 4 (F-58, F-66 to F-68): ONE identity for the socket. An EMPTY
 * explicit path is refused before any probe, any file operation and any
 * client: the consumers downstream would put their default socket in its
 * place. A RELATIVE path is anchored ONCE, here, to the working directory of
 * the harness — before it is guarded — and every path the instance derives
 * (its workspace, its private folder, the home of its daemon) is absolute:
 * the harness prepared and removed its paths against its own working
 * directory while the daemon resolved what it was given against its own.
 */
function instanceSocketPath(opts: InstanceOptions): Either<TmaxUseError, string> {
  if (opts.socketPath !== undefined && opts.socketPath.trim() === '') {
    return Either.left<TmaxUseError, string>(
      TmaxUseError.daemonNotResponsive(opts.socketPath, 'refused: the socket path is empty — pass a path or set TMAX_SOCKET'),
    );
  }
  // A RELATIVE path is RESOLVED here, once, against the working directory of the harness; an
  // ABSOLUTE path stays as it is written. The one name the instance gets is the one it uses
  // everywhere (the spawn, the client, both folders, the release), and the guard is asked about
  // THAT name. An absolute path is guarded (`namesCanonicalSocket`) as the kernel reads it — one
  // component at a time, every link before a later `..` — and a `resolve` here would fold that `..`
  // on the written characters first, sending `<a link>/../server` to another place than the one it
  // names (measured by the rows of #380 in test/unit/tmax-use/instance.test.ts). A RELATIVE path is
  // folded on the written characters, on purpose (round 5, F-103, withdrawn on a measure): an
  // unfolded spelling gives one instance two identities — the launcher resolves with `path.resolve`
  // — so `link/../s` names the lexical destination, and that is the one the guard is asked about.
  const asked = opts.socketPath ?? defaultSocketPath();
  const socketPath = isAbsolute(asked) ? asked : resolve(asked);
  if (!namesCanonicalSocket(socketPath) || process.env.TMAX_SOCKET === socketPath) {
    return Either.right<string, TmaxUseError>(socketPath);
  }
  return Either.left<TmaxUseError, string>(
    TmaxUseError.daemonNotResponsive(
      socketPath,
      'refused: that is the socket of the user\'s running editor — pass socketPath or set TMAX_SOCKET (#380)',
    ),
  );
}
