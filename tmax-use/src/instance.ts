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
 * control library. `close()` is idempotent and swallows teardown errors.
 */

import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import { existsSync, promises as fs, realpathSync, unlinkSync } from 'fs';
import { join } from 'path';
import { TaskEither, Either, TaskEitherUtils } from '../../src/utils/task-either.ts';
import { TmaxUseError, leftT, rightT, rightE, leftE } from './errors.ts';
import { Frame } from './frame.ts';
import { createRealClient, TmaxClient, ClientOptions } from './client.ts';

const PROJECT_ROOT = realpathSync(join(new URL('..', import.meta.url).pathname, '..'));

/** Path to `src/server/server.ts` resolved from the project root. */
export const DEFAULT_SERVER_PATH = join(PROJECT_ROOT, 'src', 'server', 'server.ts');

export interface InstanceOptions {
  /** Socket path the daemon will listen on. Defaults to `TMAX_SOCKET`;
   *  without it the default socket is refused (#380). */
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
  /** Stop a previously spawned daemon: best-effort `(editor-quit)`, poll, SIGKILL. */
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
function spawnDaemonReal(spec: SpawnSpec): TaskEither<TmaxUseError, ChildProcessWithoutNullStreams> {
  return TaskEither.from(async () => {
    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn('bun', [spec.serverPath], {
        cwd: spec.cwd,
        stdio: 'ignore',
        env: { ...process.env, TMAX_SOCKET: spec.socketPath, ...spec.env },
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
 *  with the instance (`stopDaemonReal`); a client makes the `home` itself when it is spawned. */
const clientHomeFolderOf = (socketPath: string): string => `${socketPath}-env`;

/** Has the child exited — now, or within `ms`? */
function exitedWithin(child: ChildProcessWithoutNullStreams, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) { resolve(true); return; }
    const watch = setTimeout(() => resolve(false), ms);
    child.once('exit', () => { clearTimeout(watch); resolve(true); });
  });
}

/** Remove what the instance owns once its daemon is gone: the workspace folder (BUG-61) and the
 *  private folder (#506). Only absence is tolerated: a folder that stays is said (#506, round 1,
 *  F-9), and each folder is tried INDEPENDENTLY (round 2, F-24): a folder that fails does not
 *  stop the other. The failure names every folder that stayed. */
async function removeFoldersOf(socketPath: string): Promise<Either<TmaxUseError, void>> {
  const left: string[] = [];
  for (const folder of [`${socketPath}-ws`, clientHomeFolderOf(socketPath)]) {
    try {
      await fs.rm(folder, { recursive: true, force: true });
    } catch (error) {
      if (!isAbsent(error)) left.push(folder);
    }
  }
  return left.length === 0
    ? rightE<void>(undefined)
    : leftE<void>(TmaxUseError.daemonNotResponsive(socketPath, `the daemon is gone and these folders of the instance are left behind: ${left.join(', ')}`));
}

/** The failures of a launch, kept beside each other (round 2, F-15): the FIRST error is the
 *  error of the launch; every failure of the rollback is appended, with what stayed behind. */
function combine(launch: TmaxUseError, rollback: Either<TmaxUseError, void>): TmaxUseError {
  if (Either.isRight(rollback)) return launch;
  const kept = rollback.left._tag === 'DaemonNotResponsive' && rollback.left.daemonStillRunning === true
    ? 'the daemon is STILL THERE and its files are kept'
    : 'these folders of the instance are left behind';
  return TmaxUseError.daemonNotResponsive(
    launch._tag === 'DaemonNotResponsive' ? launch.socketPath : '',
    `${launch.message}; the rollback: ${kept}${rollback.left.message === undefined ? '' : ` (${rollback.left.message.replace(/^daemon not responsive on [^:]*: /, '')})`}`,
  );
}

/** Real teardown: send `(editor-quit)`, poll the socket away, SIGKILL fallback. The workspace
 *  folder of the instance and its private folder go in both ways (#506: the daemon's home is in
 *  the private folder now) — and ONLY once the daemon has exited (#506, round 1, F-3): the
 *  daemon writes its workspace and its log as it goes. A daemon that does not exit is SAID to
 *  be still there (`daemonLeftBehind`), and its folders are kept: nothing is removed from under
 *  a living daemon.
 *  WITHOUT a child (#506, round 2, F-14): the caller is preparing a socket, and a daemon may be
 *  THERE — ours from a former instance, or nobody's (another program bound the path). Without
 *  the child handle there is no exit to wait for, so the socket may be unlinked only when
 *  NOTHING answers on it any more (a request would reach a daemon and would be answered). When
 *  something still answers, the daemon is said to be still there and NOTHING is removed: its
 *  folders are the folders of a daemon whose exit nobody can confirm here. What could not be
 *  removed (and only that) is said; the caller decides whether that is fatal. */
function stopDaemonReal(child: ChildProcessWithoutNullStreams | null, socketPath: string): TaskEither<TmaxUseError, void> {
  return TaskEither.from(async () => {
    if (child) {
      // Best-effort: send editor-quit via the CLI. Swallow all errors.
      try {
        const { runClientReal } = await import('./client.ts');
        await runClientReal({ socketPath, cwd: PROJECT_ROOT, clientHomeFolder: clientHomeFolderOf(socketPath) })(['--eval', '(editor-quit)']).run();
      } catch { /* daemon may already be down */ }
      // Poll for the socket file to disappear (up to 3s): the daemon closes its socket before it exits.
      let gone = false;
      for (let i = 0; i < 30 && !gone; i++) {
        gone = !existsSync(socketPath);
        if (!gone) await new Promise((r) => setTimeout(r, 100));
      }
      if (!(await exitedWithin(child, gone ? 3000 : 0))) {
        // It did not go by itself: it is made to, and its exit is waited for.
        try { child.kill('SIGKILL'); } catch { /* noop */ }
        if (!(await exitedWithin(child, 1000))) {
          return leftE<void>(TmaxUseError.daemonLeftBehind(socketPath, 'it did not exit after SIGKILL'));
        }
      }
    } else {
      // Preparation. A request that is ANSWERED means a daemon is still there: it is said, and
      // its files are not touched. A request that is not answered (no listener, an error, three
      // seconds) means nobody is there to defend the files (round 2, F-14).
      const { TmaxClient } = await import(`file://${join(PROJECT_ROOT, 'src/client/rpc-client.ts')}`);
      const probe = new TmaxClient(socketPath);
      const answered = await probe.connect()
        .then(() => probe.ping())
        .catch(() => false); // a socket with no listener does not connect
      probe.close();
      if (answered) return leftE<void>(TmaxUseError.daemonLeftBehind(socketPath, 'a daemon answers on the socket and no child of this instance is known for it'));
    }
    try { unlinkSync(socketPath); } catch (error) {
      if (!isAbsent(error)) return leftE<void>(TmaxUseError.daemonNotResponsive(socketPath, `the socket file is left behind: ${why(error)}`));
    }
    return removeFoldersOf(socketPath);
  });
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
    /** The teardown of this handle, when it ran (round 2, F-20): a second `close` answers the
     *  RESULT of the first — the memo holds the run's promise, not the task (a TaskEither run
     *  twice runs twice). */
    private closed?: Promise<Either<TmaxUseError, void>>,
  ) {}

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
    // its messages into the log of the account.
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
    // the launch is the first one.
    return TaskEither.from(async (): Promise<Either<TmaxUseError, TmaxInstance>> => {
      // 1. What a former instance left on this socket goes, and the home of the daemon is made.
      //    The stale sweep-up has a child of nobody: it refuses a socket a daemon still answers
      //    (round 2, F-14) and says so. Only absence is tolerated on the rest: a daemon spawned
      //    over what an old folder holds would run its init file and write its log.
      const swept = await fullDeps.stopDaemon(null, socketPath).run().catch((): Either<TmaxUseError, void> => Either.left<TmaxUseError, void>(notReady('the sweep-up of the socket could not run')));
      if (Either.isLeft(swept)) return leftE<TmaxInstance>(swept.left);
      try { await fs.unlink(socketPath); } catch (error) {
        if (!isAbsent(error)) return leftE<TmaxInstance>(notReady(`the old socket file could not be removed: ${why(error)}`));
      }
      let homeReady = false;
      try {
        await fs.rm(`${socketPath}-ws`, { recursive: true, force: true });
        await fs.rm(privateFolder, { recursive: true, force: true });
        await fs.mkdir(`${privateFolder}/home`, { recursive: true });
        homeReady = true;
      } catch (error) {
        return leftE<TmaxInstance>(combine(notReady(`the folders of the instance could not be made ready: ${why(error)}`), await removeFoldersOf(socketPath)));
      }
      // 2. The daemon is started. A spawn that fails — thrown or answered Left (round 2, F-22) —
      //    unwinds the folders; the failure of the unwind is said beside the spawn's.
      let spawned: Either<TmaxUseError, ChildProcessWithoutNullStreams>;
      try {
        spawned = await fullDeps.spawnDaemon(spec).run();
      } catch (error) {
        spawned = Either.left<TmaxUseError, ChildProcessWithoutNullStreams>(notReady(`the spawn could not be started: ${why(error)}`));
      }
      if (Either.isLeft(spawned)) {
        return leftE<TmaxInstance>(combine(spawned.left, await removeFoldersOf(socketPath)));
      }
      const child = spawned.right;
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
      let ready: Either<TmaxUseError, void>;
      try {
        const client = fullDeps.makeClient({ socketPath, cwd, clientPath: undefined, clientHomeFolder: clientHomeFolderOf(socketPath) });
        ready = await socketReady.flatMap(() => evalReady(client)).run();
        if (Either.isRight(ready)) return rightE<TmaxInstance>(new TmaxInstance(socketPath, client, fullDeps, child, false, undefined));
      } catch (error) {
        ready = Either.left<TmaxUseError, void>(notReady(`the launch failed: ${why(error)}`));
      }
      // 4. It did not answer: it is stopped, and its folders go with it. The error of the launch
      //    is kept; every failure of the stop is said beside it (round 2, F-15, F-23): a stop
      //    that THREW is a daemon whose exit nobody confirmed, so it is said to be still there.
      let stopped: Either<TmaxUseError, void>;
      try {
        stopped = await fullDeps.stopDaemon(child, socketPath).run();
      } catch (error) {
        stopped = Either.left<TmaxUseError, void>(TmaxUseError.daemonLeftBehind(socketPath, `the stop could not run: ${why(error)}`));
      }
      const daemonStillRunning = Either.isLeft(stopped) && stopped.left._tag === 'DaemonNotResponsive' && stopped.left.daemonStillRunning === true;
      const failure = ready._tag === 'Left' ? ready.left : notReady('it did not answer');
      if (daemonStillRunning) return leftE<TmaxInstance>(TmaxUseError.daemonLeftBehind(socketPath, `it did not answer (${failure.message})`));
      // The launch owns what it acquired (round 2, F-15): its rollback removes the folders itself,
      // beside whatever the stop did or did not do.
      return leftE<TmaxInstance>(combine(failure, Either.isLeft(stopped) ? stopped : await removeFoldersOf(socketPath)));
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

  /** Tear down the daemon (only if we spawned it). Idempotent (round 2, F-20): the second
   *  `close` answers what the first said, and stops nobody again — a successor on the same
   *  socket is never sent a quit by a handle whose daemon is already gone. */
  close(): TaskEither<TmaxUseError, void> {
    if (this.attached || this.spawnedChild === null) {
      // We attached; do not kill the daemon the caller owns.
      return rightT<void>(undefined);
    }
    const fromMemo = async (): Promise<Either<TmaxUseError, void>> => {
      // The memo holds the run's PROMISE: a second close answers the first close's result, and
      // runs the stop nobody's second time (a TaskEither run twice runs twice).
      if (this.closed === undefined) {
        this.closed = this.deps.stopDaemon(this.spawnedChild, this.socketPath).run();
      }
      return this.closed;
    };
    return TaskEither.from(fromMemo);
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
 */
function instanceSocketPath(opts: InstanceOptions): Either<TmaxUseError, string> {
  const socketPath = opts.socketPath ?? defaultSocketPath();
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
