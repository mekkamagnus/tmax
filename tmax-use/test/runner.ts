/**
 * @file runner.ts
 * @description Test runner — orchestrates daemon lifecycle, executes YAML
 *   playbooks and TypeScript test files, collects results, invokes reporters.
 *
 * Execution model:
 *   - Each playbook gets a fresh daemon (per-playbook isolation).
 *   - Steps execute sequentially: setup → open → for each step: setup_cursor
 *     (optional) → keys/eval → wait → expect assertions.
 *   - A frame is captured after each step for the HTML reporter.
 *   - Cleanup runs unconditionally (kill buffer, delete temp files).
 *
 * TypeScript test files (`*.tmax-use.ts`) register tests via the runner-local
 * `test()` API exported from `tmax-use/test/index.ts`. They are dynamically
 * imported with a cache-busting query string and executed sequentially.
 */

import { spawn } from 'child_process';
import { promises as fs, existsSync, mkdirSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join, dirname, isAbsolute, resolve as pathResolve } from 'path';
import { pathToFileURL } from 'url';
import { isInDefaultSocketFolder } from '../../src/core/socket-path.ts';
import { TaskEither, Either, TaskEitherUtils } from '../../src/utils/task-either.ts';
import { TmaxUseError, rightT, leftT, rightE, leftE, describeTmaxUseError, describeTeardownFailure, isDaemonStillThere, type TeardownFailure } from '../src/errors.ts';
import { Frame, CaptureResult } from '../src/frame.ts';
import { TmaxInstance, InstanceOptions } from '../src/instance.ts';
import {
  Playbook, PlaybookStep, PlaybookAssert, PlaybookSetup, parsePlaybook,
} from './playbook.ts';
import {
  assertMode, assertCursorAt, assertCursorAtLine, assertBufferTextContains, assertStatusLineContains,
  AssertionResult,
} from '../assert/text.ts';
import { assertScreenContains, assertScreenNotContains } from '../assert/screen.ts';
import { matchBaseline } from '../assert/baseline.ts';
import { PromiseFrame } from './promise-frame.ts';
import { parseKeys, tmuxDispatch, TmuxKey } from '../src/keys.ts';
import {
  resolveHeadedMode, startHeadedSession, killHeadedSession, cleanupHeadedSession, sendKeys as tmuxSendKeys,
  capturePane as tmuxCapturePane, paneDimensions as tmuxPaneDimensions,
  waitForAttachedFrame, type TmuxSession,
} from './headed.ts';

// #140: one-shot warning flag for screen_contains headless-assert trap.
let screenWarned = false;

export interface StepResult {
  readonly name: string;
  readonly passed: boolean;
  readonly details: readonly string[];
  readonly frame?: CaptureResult;
  readonly durationMs: number;
  /**
   * True when the step's key dispatch went through the headless JSON-RPC
   * `keypress` path (i.e. NOT through tmux `send-keys`). Spec Step 12a
   * requires this marker so reports can distinguish UI-fidelity (headed)
   * steps from protocol-level (non-headed) steps. Undefined on steps that
   * did no key dispatch (e.g. eval/open/assert-only).
   */
  readonly nonHeadedDispatch?: boolean;
}

export interface TestResult {
  readonly name: string;
  readonly source: string;
  readonly passed: boolean;
  readonly steps: readonly StepResult[];
  readonly failureMessage?: string;
  readonly durationMs: number;
}

export interface SuiteResult {
  readonly results: readonly TestResult[];
  readonly passed: number;
  readonly failed: number;
  readonly durationMs: number;
}

export interface RunnerOptions {
  /** Socket path for the daemon (default: project-default per-instance). */
  readonly socketPath?: string;
  /** Width passed to the daemon for capture (default 80). */
  readonly width?: number;
  /** Height passed to the daemon for capture (default 24). */
  readonly height?: number;
  /** Headed (tmux) mode: spawn a real TUI per playbook that has headed steps. */
  readonly headed?: boolean;
  /** `--headed=strict`: fail if tmux is unavailable rather than falling back to headless. */
  readonly headedStrict?: boolean;
  /** Force headless: refuse to spawn tmux (CI default). */
  readonly headless?: boolean;
  /** Update baselines instead of comparing. */
  readonly updateBaselines?: boolean;
  /** Output directory for reports + artifacts. */
  readonly outputDir?: string;
  /** Where to find baseline files (default: tmax-use/baselines). */
  readonly baselinesDir?: string;
  /** Project root for daemon + setup files. */
  readonly projectRoot?: string;
  /**
   * Existing tmux session name. When set, headed mode creates a new window
   * inside this session instead of a standalone detached session. The window
   * is killed after the test; the session is left intact.
   */
  readonly session?: string;
  /**
   * BUG-28: cooperative-abort signal. When aborted, runAll stops launching new
   * playbooks/tests after the in-flight one drains its cleanup, so an interrupt
   * (SIGINT/SIGTERM/SIGHUP) no longer leaks every started workspace dir.
   */
  readonly abortSignal?: AbortSignal;
}

const DEFAULT_WIDTH = 80;
const DEFAULT_HEIGHT = 24;

/** Default project root (resolved from this file's location). */
const DEFAULT_PROJECT_ROOT = pathResolve(new URL('..', import.meta.url).pathname, '..');

/** What a per-run folder adds to its root: `mkdtemp` keeps the six X's unique. */
const RUN_FOLDER_SUFFIX = join("tmax-use-XXXXXX", "server");
/** The kernel of macOS cuts a Unix socket name past about 100 bytes; a longer one binds another name, silently. */
const MAX_SOCKET_BYTES = 100;

const fitsASocket = (root: string): boolean => Buffer.byteLength(join(root, RUN_FOLDER_SUFFIX)) < MAX_SOCKET_BYTES;

/**
 * The folder the sweep puts its per-run folders in (#380).
 *
 * - Without `TMAX_SOCKET`: the project's convention `/tmp/tmax-<uid>/`.
 * - With `TMAX_SOCKET`: beside that socket — but only when the socket name
 *   of the per-run folder fits (counted in bytes), and never in the folder
 *   of the default socket, which is the one of the user's running editor.
 *   Else the temp folder, and failing that `/tmp`.
 */
export function socketRoot(): string {
  const defaultRoot = `/tmp/tmax-${process.getuid?.() ?? 501}`;
  const privateSocket = process.env.TMAX_SOCKET;
  if (!privateSocket) return defaultRoot;
  const candidates = [dirname(privateSocket), tmpdir(), "/tmp"].filter((root) => !isInDefaultSocketFolder(root));
  const root = candidates.find(fitsASocket);
  if (root === undefined) {
    throw new Error(
      `tmax-use: no folder was found in which a socket name stays under ${MAX_SOCKET_BYTES} bytes (looked at: ${candidates.join(", ")}). Give TMAX_SOCKET a shorter path.`,
    );
  }
  return root;
}

/**
 * Make an isolated folder for one daemon launch and return the socket path
 * in it, so concurrent playbook runs and stale user daemons cannot collide.
 *
 * The folder is made with mkdtemp: it is unique and it belongs to THIS run,
 * so `removeRunFolder` can never remove a folder the caller had. A short
 * name keeps the socket path under the ~100 characters macOS allows.
 *
 * #380: `/tmp/tmax-<uid>/` is the folder of the default socket — the one of
 * the user's running editor. When TMAX_SOCKET names another socket, the
 * per-run folder sits beside THAT socket, and the sweep never writes into
 * the default folder.
 */
export function isolatedSocketPath(root: string = socketRoot()): string {
  mkdirSync(root, { recursive: true });
  return join(mkdtempSync(join(root, 'tmax-use-')), 'server');
}

/**
 * Remove the per-run folder `isolatedSocketPath` made for a socket. Only for
 * a socket the sweep made: a socket path the caller gave with `--socket`
 * owns its folder, and the callers of this function leave it alone.
 * Best-effort.
 */
export async function removeRunFolder(socketPath: string): Promise<string | undefined> {
  // #506, round 5 (the incident of 2026-12-19 at 04:03): a folder of a run is named by an ABSOLUTE
  // socket path under a folder that is a folder of a run. An EMPTY path names `.` — the working
  // directory: a row of round 5 removed the worktree of the tab with it. A relative path names a
  // folder by where the process stands; the root is nobody's folder of a run. Such a path is
  // REFUSED and said — never removed, whatever the caller decided.
  const folder = dirname(socketPath);
  if (!isAbsolute(socketPath) || folder === '/' || folder === '.' || folder === socketPath) {
    return `the folder of the run was not removed: the socket ${JSON.stringify(socketPath)} names no folder of a run`;
  }
  try {
    await fs.rm(dirname(socketPath), { recursive: true, force: true });
    return undefined;
  } catch (error) {
    // #506, round 3, F-28: a folder that could not be removed is SAID, with its path.
    return `the folder of the run could not be removed (${error instanceof Error ? error.message : String(error)}): ${dirname(socketPath)}`;
  }
}

/** #506: did the harness say its daemon is STILL THERE (it did not exit)? Then nothing removes
 *  the folder of a run from under it: the folder is kept, and the failure is said. The harness
 *  says it by its mark OR by a survival in its typed list (round 8, F-153: the two are made to
 *  agree by the harness; a reader that reads one source alone can be told the other by a double). */
const daemonLeftBehind = (result: { readonly _tag: 'Left'; readonly left: TmaxUseError } | { readonly _tag: 'Right' }): boolean =>
  result._tag === 'Left' && (isDaemonStillThere(result.left) || (result.left.leftBehind ?? []).some((failure) => failure.kind === 'daemonStillThere'));

/** What the runner does with the folder of a run once the harness answered (#506, round 1, F-10):
 *  the folder is REMOVED when the socket was the sweep's own (`autoSocket`) and the daemon is
 *  gone; it is KEPT when the harness said the daemon is still there — nothing is removed from
 *  under a living daemon — and always when the caller gave the socket (`--socket`: its folder is
 *  the caller's). The answer of the harness is handed back unchanged. Answers `undefined`, or
 *  the failure to remove the folder (#506, round 3, F-28): the caller says it. */
export async function finishRun(socketPath: string, autoSocket: boolean, answer: Either<TmaxUseError, unknown>): Promise<string | undefined> {
  return autoSocket && !daemonLeftBehind(answer) ? await removeRunFolder(socketPath) : undefined;
}

/** The failed step of a folder of a run that could not be removed (round 3, F-28). */
export function runFolderStepOf(failure: string): StepResult {
  return { name: 'the folder of the run could not be removed', passed: false, details: [failure], durationMs: 0 };
}

const whyOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Is this error of the file system the absence of what was named? */
const isAbsent = (error: unknown): boolean => {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === 'ENOENT' || code === 'ENOTDIR';
};

/** A launch of the runner, settled: the socket the options named (`undefined`: they could not be
 *  made) and ALWAYS an Either (#506, round 4, F-85). */
interface LaunchAttempt {
  readonly socketPath: string | undefined;
  /** #506, round 6 (F-133): was the socket THE SWEEP'S OWN (made by the runner), or the caller's
   *  (given in the options)? It is read ONCE, here, at the acquisition, and carried to every
   *  finalization. It used to be read again from the options object at the end of the run — a
   *  caller that cleared its property meanwhile turned its own socket into an automatic one, and
   *  the folder of the caller was removed. */
  readonly own: boolean;
  readonly answer: Either<TmaxUseError, TmaxInstance>;
}

/** Did the caller GIVE the socket (`opts.socketPath`)? The one question `launchSocketOpts` and
 *  `launchSettled` both ask, written once. */
const socketIsTheCallers = (opts: RunnerOptions): boolean => opts.socketPath !== undefined;

/** Launch the daemon of a run. ALWAYS an Either (#506, round 4, F-85): a launch that threw or
 *  rejected is answered as a daemon whose state nobody established — its mark keeps the folder of
 *  the run — never as an exception past the runner. */
async function launchSettled(opts: RunnerOptions, makeOptions: (opts: RunnerOptions) => InstanceOptions = launchSocketOpts): Promise<LaunchAttempt> {
  // #506, round 6 (F-133): who owns the socket is read BEFORE any work of the run, and never again.
  const own = !socketIsTheCallers(opts);
  // #506, round 5 (F-95, F-108): the OPTIONS of the launch are made inside the boundary too. A run
  // folder that cannot be made used to throw past both entry points; it is a failed result now,
  // and there is no socket and no folder of a run to decide.
  let instanceOpts: InstanceOptions;
  try {
    instanceOpts = makeOptions(opts);
  } catch (error) {
    return { socketPath: undefined, own, answer: Either.left<TmaxUseError, TmaxInstance>(TmaxUseError.daemonNotResponsive('', `the socket of the run could not be made: ${whyOf(error)}`)) };
  }
  try {
    return { socketPath: instanceOpts.socketPath, own, answer: await TmaxInstance.launch(instanceOpts).run() };
  } catch (error) {
    return { socketPath: instanceOpts.socketPath, own, answer: Either.left<TmaxUseError, TmaxInstance>(TmaxUseError.daemonLeftBehind(instanceOpts.socketPath ?? '', `the launch threw: ${whyOf(error)}`)) };
  }
}

/**
 * Resolve the socket path for a launch:
 *   - explicit `opts.socketPath` wins (caller owns lifecycle)
 *   - otherwise generate a fresh isolated path per launch
 */
function launchSocketOpts(opts: RunnerOptions): InstanceOptions {
  // #506, round 5 (F-93): the socket of the caller is handed over AS IT WAS GIVEN. The instance
  // anchors a relative one and guards an absolute one as the kernel reads it; a `resolve` here
  // would fold a `..` on the written characters first and hand over ANOTHER path. An EMPTY one is
  // handed over too: the instance refuses it (a falsy test here used to put an automatic socket in
  // its place).
  return socketIsTheCallers(opts) ? { socketPath: opts.socketPath } : { socketPath: isolatedSocketPath() };
}

/** The failed step the runner adds when the teardown of a daemon failed (#506, round 2, F-17;
 *  round 3, F-48): NAMED by what happened. A daemon that did not exit is one thing (its folders
 *  are kept); a teardown that failed otherwise (a folder it could not remove) is another — the
 *  second is never dressed up as the first. The name comes from the MARK of the error, never
 *  from the text of its message. */
export function teardownStepOf(left: TmaxUseError): StepResult {
  return { name: isDaemonStillThere(left) ? 'the daemon did not exit' : 'the teardown of the daemon failed', passed: false, details: [describeTmaxUseError(left)], durationMs: 0 };
}

/** The failed steps of what a teardown left behind (#506, round 4, F-63, F-86): one by TYPED
 *  failure the error carries — a daemon that did not exit is a step of its own, so every reporter
 *  carries the survival; a stop that failed and a path that stayed are teardown failures. An
 *  error that carries no typed failure is one step, named by its mark. */
export function teardownStepsOf(error: TmaxUseError): StepResult[] {
  const failures = error.leftBehind ?? [];
  // An error that settled without its typed list: the mark alone says a daemon is still there.
  if (failures.length === 0) return [teardownStepOf(error)];
  // Round 8 (F-153): a MARKED error whose list holds no survival gets its step all the same, FIRST.
  // The steps were built from the list alone: a daemon that survived its quit was reported as "the
  // teardown of the daemon failed", its folder was kept in silence, and a caller that reads the
  // steps concluded the daemon was gone. The harness makes the mark and the list agree; a reader
  // reads both.
  const marked = isDaemonStillThere(error) && !failures.some((failure) => failure.kind === 'daemonStillThere');
  return marked ? [teardownStepOf(error), ...stepsOf(failures)] : stepsOf(failures);
}

/** One failed step by typed failure, named for what it is. */
function stepsOf(failures: readonly TeardownFailure[]): StepResult[] {
  return failures.map((failure) => ({
    name: failure.kind === 'daemonStillThere' ? 'the daemon did not exit' : 'the teardown of the daemon failed',
    passed: false,
    details: [describeTeardownFailure(failure)],
    durationMs: 0,
  }));
}

/** The failed steps of a daemon that could NOT be launched (#506, round 4, F-63): the failure of
 *  the launch — the FIRST failure, as the harness typed it — then every typed failure of its
 *  rollback, then the folder of the run that stayed. A failed launch is a failed RESULT with
 *  these steps, in both entry points of the runner; it is never a bare `Left` that became
 *  `steps: []`. */
function failedLaunchStepsOf(error: TmaxUseError, leftover: string | undefined): StepResult[] {
  const failures = error.leftBehind ?? [];
  return [
    { name: 'launch: start the daemon', passed: false, details: [describeTmaxUseError(error.first ?? error)], durationMs: 0 },
    // #506, round 5 (F-96): a failure the rollback did NOT have is not invented. After a clean
    // rollback the failure of the launch is the only step; the mark alone (a sweep-up that refused)
    // is one step of a daemon still there; each typed failure is its own.
    ...(failures.length > 0 || isDaemonStillThere(error) ? teardownStepsOf(error) : []),
    ...(leftover === undefined ? [] : [runFolderStepOf(leftover)]),
  ];
}

/** The result of a run whose daemon could not be launched (#506, round 4, F-63): the folder of
 *  the run is decided by `finishRun` on what the harness typed — it stays over a daemon that is
 *  still there — and the first failure is the failure of the launch. */
async function failedLaunch(name: string, source: string, socketPath: string | undefined, autoSocket: boolean, launched: TmaxUseError, start: number): Promise<TestResult> {
  // No socket, no folder of a run (the options of the launch could not even be made).
  const leftover = socketPath === undefined ? undefined : await finishRun(socketPath, autoSocket, Either.left<TmaxUseError, never>(launched));
  return {
    name,
    source,
    passed: false,
    steps: failedLaunchStepsOf(launched, leftover),
    failureMessage: describeTmaxUseError(launched.first ?? launched),
    durationMs: Date.now() - start,
  };
}

// ---------------------------------------------------------------------------
// Playbook execution
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Playbook execution
// ---------------------------------------------------------------------------

interface PlaybookContext {
  playbook: Playbook;
  tempFiles: string[];
  vars: Map<string, string>;
  options: RunnerOptions;
  instance: TmaxInstance;
  frame: Frame;
  artifacts: CaptureResult[];
  width: number;
  height: number;
  /**
   * Active tmux session if a headed mode was launched for this playbook.
   * When defined, `headed: true` steps dispatch keys via tmux `send-keys`
   * and capture via `tmux capture-pane` for UI fidelity. When undefined,
   * all steps fall back to protocol-level JSON-RPC dispatch.
   */
  headedSession?: TmuxSession;
  /** When true, all steps use headed dispatch (not just those with `headed: true`). */
  forceHeaded?: boolean;
}

/** Resolve capture dimensions for a playbook: playbook.terminal → CLI/runner defaults → 80x24. */
function resolveDimensions(playbook: Playbook | undefined, opts: RunnerOptions): { width: number; height: number } {
  const width = playbook?.terminal?.width ?? opts.width ?? DEFAULT_WIDTH;
  const height = playbook?.terminal?.height ?? opts.height ?? DEFAULT_HEIGHT;
  return { width, height };
}

/** Resolve ${VAR} references in a string. */
function resolveVars(value: string, ctx: PlaybookContext): string {
  return value.replace(/\$\{(\w+)\}/g, (_m, key: string) => ctx.vars.get(key) ?? `\${${key}}`);
}

/** Resolve a relative path against the project root. */
function resolveProjectPath(p: string, projectRoot: string): string {
  return isAbsolute(p) ? p : join(projectRoot, p);
}

/** Write setup files to the project root so the daemon can see them. */
function writeSetupFiles(ctx: PlaybookContext): TaskEither<TmaxUseError, void> {
  const setups = ctx.playbook.setup ?? [];
  const tasks = setups.map((s) => {
    const filePath = resolveProjectPath(s.name, ctx.options.projectRoot ?? DEFAULT_PROJECT_ROOT);
    ctx.tempFiles.push(filePath);
    if (s.var) ctx.vars.set(s.var, filePath);
    return TaskEitherUtils.writeFile(filePath, s.content).mapLeft((err): TmaxUseError =>
      TmaxUseError.subprocessFailed(`setup_file ${s.name}: ${err}`),
    );
  });
  return TaskEither.sequence(tasks).map(() => undefined);
}

/** Apply a step's optional pre-positioning cursor. */
function applySetupCursor(step: PlaybookStep, ctx: PlaybookContext): TaskEither<TmaxUseError, void> {
  if (!step.setup_cursor) return rightT<void>(undefined);
  const [line, col] = step.setup_cursor;
  return ctx.frame.eval(`(cursor-move ${line} ${col})`).flatMap(() =>
    TaskEitherUtils.delay(60) as unknown as TaskEither<TmaxUseError, void>,
  ).mapLeft((): TmaxUseError => TmaxUseError.subprocessFailed('cursor-move failed'));
}

/** Compute the effective wait for a step (defaults: keys=120ms, eval=150ms, screen-assert=300ms). */
function effectiveWait(step: PlaybookStep, branch: 'keys' | 'eval'): number {
  const usesScreen = step.expect?.screen_contains !== undefined || step.expect?.screen_not_contains !== undefined;
  if (step.wait !== undefined) return step.wait;
  if (usesScreen) return 300;
  return branch === 'keys' ? 120 : 150;
}

/**
 * Dispatch a key sequence to a tmux pane using `send-keys`. Consecutive
 * same-kind tokens (named vs. literal) are batched into a single tmux call to
 * minimize subprocess overhead. Named tokens go as `send-keys N1 N2 …`; literal
 * runs go as `send-keys -l "..."` to preserve case and special chars.
 */
function dispatchHeadedKeys(session: TmuxSession, sequence: string): TaskEither<TmaxUseError, void> {
  const parsed = parseKeys(sequence);
  if (Either.isLeft(parsed)) return TaskEither.left(parsed.left);
  const tokens = tmuxDispatch(parsed.right);
  // Group consecutive same-kind tokens to minimize tmux invocations.
  const groups: TmuxKey[][] = [];
  for (const t of tokens) {
    const last = groups[groups.length - 1];
    if (last && last[0]!.kind === t.kind) last.push(t);
    else groups.push([t]);
  }
  let chain: TaskEither<TmaxUseError, void> = rightT<void>(undefined);
  for (const g of groups) {
    chain = chain.flatMap(() => {
      if (g[0]!.kind === 'named') {
        return tmuxSendKeys(session, g.map((t) => t.value).join(' '));
      }
      // Literal: join the literal values and send via -l so case/specials survive.
      const text = g.map((t) => t.value).join('');
      return tmuxSendKeys(session, text, true);
    });
  }
  return chain;
}

/**
 * Capture a frame from a tmux pane. Returns the visible pane content as ANSI
 * lines plus the live pane dimensions. Used for `headed: true` steps where the
 * TUI is the rendering surface (vs. the headless capture RPC for non-headed
 * steps).
 */
function captureHeadedFrame(session: TmuxSession): TaskEither<TmaxUseError, CaptureResult> {
  return tmuxPaneDimensions(session).flatMap((dims) =>
    tmuxCapturePane(session, { ansi: true }).map((out) => {
      // capture-pane -p prints one pane line per output line. Trim the trailing
      // newline but preserve internal blank lines (the editor may render them).
      const lines = out.endsWith('\n') ? out.slice(0, -1).split('\n') : out.split('\n');
      return { lines, width: dims.width, height: dims.height } as CaptureResult;
    }),
  );
}

/** Capture a frame appropriate to the step's dispatch mode. */
function captureForStep(ctx: PlaybookContext, headed: boolean): TaskEither<TmaxUseError, CaptureResult | undefined> {
  if (headed && ctx.headedSession) {
    return captureHeadedFrame(ctx.headedSession).flatMap((r) => {
      ctx.artifacts.push(r);
      return rightT<CaptureResult | undefined>(r);
    }).mapLeft((): TmaxUseError => TmaxUseError.captureFailed('could not capture headed frame for report (continuing)'));
  }
  return captureStepFrame(ctx);
}

/**
 * Execute one step. Captures a frame after the action for the reporter.
 * Returns either Right(StepResult) or Left(error) — the latter aborts the
 * playbook (a transport failure, not just an assertion failure).
 *
 * Dispatch selection: if the step has `headed: true` and a tmux session is
 * active in `ctx`, keys are sent via `tmux send-keys` for UI fidelity.
 * Otherwise, keys go through the headless JSON-RPC `keypress` path and the
 * StepResult carries `nonHeadedDispatch: true` per spec Step 12a.
 */
function runStep(step: PlaybookStep, index: number, ctx: PlaybookContext): TaskEither<TmaxUseError, StepResult> {
  const label = step.name ?? `step ${index + 1}`;
  const start = Date.now();
  const details: string[] = [];
  let evalResult = '';
  // A step is "headed" only when both the step opts in AND the runner has an
  // active tmux session for this playbook. Otherwise it falls back to the
  // protocol-level dispatch path (and is marked non-headed in the result).
  const useHeadedDispatch = !!ctx.headedSession && (!!step.headed || !!ctx.forceHeaded);

  return applySetupCursor(step, ctx).flatMap(() => {
    // Action: open XOR keys XOR eval.
    const actionFields = (['open', 'keys', 'eval'] as const).filter((k) => step[k] !== undefined);
    if (actionFields.length > 1) {
      return rightT<StepResult>({
        name: label, passed: false,
        details: [`step has multiple actions (${actionFields.join(', ')}) — they are mutually exclusive`],
        durationMs: Date.now() - start,
      });
    }
    // Build the action task. `keys` chooses headed vs. headless dispatch; open
    // and eval always go through the daemon (open is a buffer op; eval is
    // T-Lisp and has no UI-fidelity analog).
    let action: TaskEither<TmaxUseError, void>;
    let dispatchedNonHeaded = false;
    if (step.open) {
      action = ctx.frame.openFile(resolveVars(step.open, ctx)).flatMap(() => TaskEitherUtils.delay(effectiveWait(step, 'eval')) as unknown as TaskEither<TmaxUseError, void>);
    } else if (step.keys) {
      if (useHeadedDispatch) {
        action = dispatchHeadedKeys(ctx.headedSession!, resolveVars(step.keys, ctx)).flatMap(() => TaskEitherUtils.delay(effectiveWait(step, 'keys')) as unknown as TaskEither<TmaxUseError, void>);
      } else {
        // Step opted out of headed (or no session active) — protocol-level
        // dispatch. Flag for the StepResult marker.
        dispatchedNonHeaded = true;
        action = ctx.frame.keys(resolveVars(step.keys, ctx)).flatMap(() => TaskEitherUtils.delay(effectiveWait(step, 'keys')) as unknown as TaskEither<TmaxUseError, void>);
      }
    } else if (step.eval) {
      action = ctx.frame.eval(resolveVars(step.eval, ctx)).flatMap((r) => {
        evalResult = r;
        return TaskEitherUtils.delay(effectiveWait(step, 'eval')) as unknown as TaskEither<TmaxUseError, void>;
      });
    } else {
      action = rightT<void>(undefined);
    }

    return action.flatMap(() => {
      // If no expect block, this is a pure action step.
      if (!step.expect || Object.keys(step.expect).length === 0) {
        return captureForStep(ctx, useHeadedDispatch).map((frame) => ({
          name: label, passed: true, details, frame,
          ...(dispatchedNonHeaded ? { nonHeadedDispatch: true } : {}),
          durationMs: Date.now() - start,
        } as StepResult));
      }
      // Run assertions.
      return evaluateExpect(step.expect, evalResult, ctx).flatMap((outcomes) => {
        let passed = true;
        for (const o of outcomes) {
          details.push(o.detail);
          if (!o.pass) passed = false;
        }
        return captureForStep(ctx, useHeadedDispatch).map((frame) => ({
          name: label, passed, details, frame,
          ...(dispatchedNonHeaded ? { nonHeadedDispatch: true } : {}),
          durationMs: Date.now() - start,
        } as StepResult));
      });
    });
  });
}

/** Capture a frame for the reporter (best-effort — never fail a step on capture). Forwards dimensions. */
function captureStepFrame(ctx: PlaybookContext): TaskEither<TmaxUseError, CaptureResult | undefined> {
  return ctx.frame.capture({ width: ctx.width, height: ctx.height }).flatMap((r) => {
    ctx.artifacts.push(r);
    return rightT<CaptureResult | undefined>(r);
  }).mapLeft((): TmaxUseError => TmaxUseError.captureFailed('could not capture frame for report (continuing)'));
}

/** Evaluate every field of a `PlaybookAssert` against the live frame state. */
function evaluateExpect(expect: PlaybookAssert, evalResult: string, ctx: PlaybookContext): TaskEither<TmaxUseError, Array<{ pass: boolean; detail: string }>> {
  const outcomes: Array<{ pass: boolean; detail: string }> = [];

  // Helper: run a TaskEither assertion, push its result, accumulate.
  const collect = (task: TaskEither<TmaxUseError, AssertionResult>): TaskEither<TmaxUseError, void> =>
    task.flatMap((r) => {
      outcomes.push({ pass: r.passed, detail: r.message });
      return rightT<void>(undefined);
    });

  let chain: TaskEither<TmaxUseError, void> = rightT<void>(undefined);
  const cursorLine = expect.cursor_line;
  const cursorCol = expect.cursor_column;
  if (cursorLine !== undefined && cursorCol !== undefined) {
    chain = chain.flatMap(() => collect(assertCursorAt(ctx.frame, cursorLine, cursorCol)));
  } else if (cursorLine !== undefined) {
    chain = chain.flatMap(() => collect(assertCursorAtLine(ctx.frame, cursorLine)));
  } else if (cursorCol !== undefined) {
    chain = chain.flatMap(() => collect(assertCursorAt(ctx.frame, 0, cursorCol)));
  }
  const expectedMode = expect.mode;
  if (expectedMode !== undefined) {
    chain = chain.flatMap(() => collect(assertMode(ctx.frame, expectedMode)));
  }
  const bufferContains = expect.buffer_contains;
  if (bufferContains !== undefined) {
    chain = chain.flatMap(() => collect(assertBufferTextContains(ctx.frame, bufferContains)));
  }
  const statusMessage = expect.status_message;
  if (statusMessage !== undefined) {
    chain = chain.flatMap(() => collect(assertStatusLineContains(ctx.frame, statusMessage)));
  }
  const lineText = expect.line_text;
  if (lineText !== undefined) {
    chain = chain.flatMap(() =>
      ctx.frame.eval('(buffer-get-line (cursor-line))').flatMap((actual) => {
        const ok = actual === lineText;
        outcomes.push({ pass: ok, detail: `line_text: expected ${JSON.stringify(lineText)}, got ${JSON.stringify(actual)}` });
        return rightT<void>(undefined);
      }),
    );
  }
  const lineTextMatches = expect.line_text_matches;
  if (lineTextMatches !== undefined) {
    let regex: RegExp | undefined;
    try { regex = new RegExp(lineTextMatches); } catch (e) {
      outcomes.push({ pass: false, detail: `line_text_matches: invalid regex: ${e instanceof Error ? e.message : String(e)}` });
    }
    if (regex) {
      const re = regex;
      chain = chain.flatMap(() =>
        ctx.frame.eval('(buffer-get-line (cursor-line))').flatMap((actual) => {
          const ok = re.test(actual);
          outcomes.push({ pass: ok, detail: `line_text_matches: /${lineTextMatches}/ ${ok ? 'matched' : 'did not match'} ${JSON.stringify(actual)}` });
          return rightT<void>(undefined);
        }),
      );
    }
  }
  const resultContains = expect.result_contains;
  if (resultContains !== undefined) {
    const ok = evalResult.includes(resultContains);
    outcomes.push({ pass: ok, detail: `result_contains: ${JSON.stringify(resultContains)} ${ok ? 'found' : 'NOT found'} in eval result` });
  }
  const screenContains = expect.screen_contains;
  if (screenContains !== undefined) {
    // #140: warn that screen_contains asserts against the headless daemon-capture
    // render, NOT the real TUI/Steep frontend. This is the BUG-24 false-green
    // trap — use --headed + headed: true for real-TUI assertions.
    if (!screenWarned) {
      screenWarned = true;
      process.stderr.write('WARNING: screen_contains/screen_not_contains assert against the headless daemon-capture render, not the real TUI. Use --headed for real-TUI assertions. (#140)\n');
    }
    chain = chain.flatMap(() => collect(assertScreenContains(ctx.frame, screenContains)));
  }
  const screenNotContains = expect.screen_not_contains;
  if (screenNotContains !== undefined) {
    chain = chain.flatMap(() => collect(assertScreenNotContains(ctx.frame, screenNotContains)));
  }
  return chain.map(() => outcomes);
}

/** The preliminary teardown of a playbook (#506, round 4, F-84): the buffer is killed and the
 *  temporary files go. It used to answer "always succeeds": a buffer that could not be killed and
 *  a file that stayed were dropped before the daemon was finalized. It answers what failed, each
 *  with its cause, and throws nothing — so nothing of it keeps the daemon from being closed. A
 *  file that is gone already stayed nowhere: absence is not a failure. */
async function preliminaryTeardown(ctx: PlaybookContext): Promise<string[]> {
  const said: string[] = [];
  let killed: Either<TmaxUseError, string>;
  try {
    killed = await ctx.frame.eval('(kill-buffer)').run();
  } catch (error) {
    killed = Either.left<TmaxUseError, string>(TmaxUseError.evalError(whyOf(error)));
  }
  if (Either.isLeft(killed)) said.push(`the buffer of the playbook could not be killed: ${describeTmaxUseError(killed.left)}`);
  for (const file of ctx.tempFiles) {
    try {
      await fs.unlink(file);
    } catch (error) {
      // A file that is not there was never written (a setup write that failed) or is gone: nothing
      // stayed. Absence is read from the ERROR (#506, round 5, F-98): ENOENT, or ENOTDIR (a path
      // through a regular file names nothing). `existsSync` says false under a folder nobody may
      // search, where the file is very much there.
      if (isAbsent(error)) continue;
      said.push(`the temporary file ${file} could not be removed: ${whyOf(error)}`);
    }
  }
  return said;
}

/** Bring a launched daemon down and ALWAYS answer an Either (#506, round 3, F-47; round 4, F-73):
 *  a close that throws or rejects is a daemon whose exit nobody confirmed — the mark, never an
 *  exception past the runner. */
async function closeSettled(instance: TmaxInstance): Promise<Either<TmaxUseError, void>> {
  try {
    return await instance.close().run();
  } catch (error) {
    return Either.left<TmaxUseError, void>(TmaxUseError.daemonLeftBehind(instance.socketPath, `the close threw: ${whyOf(error)}`));
  }
}

/** Open the first setup file (typical entry point). */
function openFirstSetupFile(ctx: PlaybookContext): TaskEither<TmaxUseError, void> {
  if (!ctx.vars.size) return rightT<void>(undefined);
  const firstFile = Array.from(ctx.vars.values())[0]!;
  return ctx.frame.openFile(firstFile).flatMap(() => TaskEitherUtils.delay(400) as unknown as TaskEither<TmaxUseError, void>);
}

/** Execute a single playbook end-to-end. ALWAYS a result (#506, round 4, F-63, F-82): a daemon
 *  that could not be launched, a playbook that cannot be read, an exception anywhere in the run —
 *  each is a failed step of the one result, built after the teardown. */
export function runPlaybook(playbookPath: string, opts: RunnerOptions): Promise<TestResult> {
  return runPlaybookTE(playbookPath, opts).run().then(
    (r) => Either.isLeft(r)
      ? { name: playbookPath, source: playbookPath, passed: false, steps: [r.left.step], failureMessage: r.left.step.details[0], durationMs: r.left.durationMs }
      : r.right,
    (error: unknown): TestResult => ({
      name: playbookPath, source: playbookPath, passed: false,
      steps: [{ name: 'the playbook threw', passed: false, details: [whyOf(error)], durationMs: 0 }],
      failureMessage: whyOf(error), durationMs: 0,
    }),
  );
}

/** A playbook that cannot be read or parsed: its failed step, carried as a Left. */
interface UnreadablePlaybook { readonly step: StepResult; readonly durationMs: number }

function runPlaybookTE(playbookPath: string, opts: RunnerOptions): TaskEither<UnreadablePlaybook, TestResult> {
  return TaskEither.from(async () => {
    const start = Date.now();
    // 1. Read and parse (#506, round 4, F-82): a file that cannot be read is a failed step, as a
    //    file that cannot be parsed always was — never a rejection past the runner.
    let playbook: Playbook;
    try {
      const content = await fs.readFile(playbookPath, 'utf-8');
      const parsed = parsePlaybook(content, playbookPath);
      if (Either.isLeft(parsed)) {
        return Either.left<UnreadablePlaybook, TestResult>({ step: { name: 'parse: read the playbook', passed: false, details: [describeTmaxUseError(parsed.left)], durationMs: 0 }, durationMs: Date.now() - start });
      }
      playbook = parsed.right;
    } catch (error) {
      return Either.left<UnreadablePlaybook, TestResult>({ step: { name: 'parse: read the playbook', passed: false, details: [whyOf(error)], durationMs: 0 }, durationMs: Date.now() - start });
    }
    // 2. Launch daemon (fresh, isolated per playbook).
    const launched = await launchSettled(opts);
    if (Either.isLeft(launched.answer)) {
      // #380: the per-run folder was made before the launch; a launch that failed must not leave it
      // behind. #506: unless the daemon that failed to answer is still there (its folders are kept).
      return Either.right<TestResult, UnreadablePlaybook>(await failedLaunch(playbook.name, playbookPath, launched.socketPath, launched.own, launched.answer.left, start));
    }
    return Either.right<TestResult, UnreadablePlaybook>(await runPlaybookOn(playbook, playbookPath, opts, launched.answer.right, launched.socketPath ?? '', start, launched.own));
  });
}

/** The body of a playbook on its launched daemon (#506, round 4, F-81 to F-84): everything after
 *  the acquisition is inside ONE protected region. Every failure on the way is a named failed
 *  step — the setup write, the first open, the headed session, the mode, a step, an exception —
 *  and the FIRST of them is the message of the result. The teardown runs in `finally`: what it
 *  failed to do are steps BESIDE the others (the failure of the test is never displaced), and
 *  the one result is built after it. `socketPath` is the socket the folder of the run holds;
 *  `own` says whether that socket was the sweep's own — decided at the acquisition (#506, round 6,
 *  F-133) and handed in, never read again from `opts`. Without it no folder of a run is removed. */
async function runPlaybookOn(playbook: Playbook, playbookPath: string, opts: RunnerOptions, instance: TmaxInstance, socketPath: string, start: number, own = false): Promise<TestResult> {
  const stepResults: StepResult[] = [];
  let failureMessage: string | undefined;
  /** A failed step said by the runner: the first of them is the failure of the result. */
  const note = (step: StepResult): void => {
    stepResults.push(step);
    failureMessage ??= step.details[0] ?? step.name;
  };
  const failed = (name: string, detail: string): void => note({ name, passed: false, details: [detail], durationMs: 0 });
  let ctx: PlaybookContext | undefined;
  let headedSession: TmuxSession | undefined;
  let headedSessionIsExisting = false;
  try {
    const { width, height } = resolveDimensions(playbook, opts);
    const frame = instance.frame(playbook.name, { width, height });
    ctx = { playbook, tempFiles: [], vars: new Map(), options: opts, instance, frame, artifacts: [], width, height };

    // 3. Write setup files. A failure here is a failed STEP (#506, round 3, F-36): the dependent
    //    work is skipped; the one result is built after the teardown.
    const write = await writeSetupFiles(ctx).run();
    if (Either.isLeft(write)) failed('setup: write the setup files', describeTmaxUseError(write.left));

    // 4. Open first setup file.
    if (failureMessage === undefined) {
      const open = await openFirstSetupFile(ctx).run();
      if (Either.isLeft(open)) failed('setup: open the first setup file', describeTmaxUseError(open.left));
    }

    // 4a. If headed mode is requested AND any step opts in, launch a tmux
    //     session bound to the daemon socket. The session is shared by all
    //     headed steps in this playbook and torn down in `finally`.
    //     When --session is specified, all steps are promoted to headed.
    const wantsHeaded = failureMessage === undefined && !!opts.headed && (opts.session || playbook.steps.some((s) => s.headed));
    if (wantsHeaded) {
      const decision = resolveHeadedMode(true, opts.headedStrict ?? false);
      if (decision.kind === 'fail') {
        // #506, round 4, F-81: a fatal headed decision is a failed STEP, not a message alone.
        failed('setup: start the headed session', `--headed failed: ${decision.reason}`);
      } else if (decision.kind === 'skip') {
        process.stderr.write(`tmax-use: skipping headed steps for ${playbook.name} — ${decision.reason}\n`);
      } else if (decision.kind === 'fallback') {
        process.stderr.write(`tmax-use: warning for ${playbook.name} — ${decision.reason}; running headed steps headlessly\n`);
      } else {
        // launch: spawn tmux session (or window in existing session), then
        // wait for the TUI client to attach.
        const isExisting = !!opts.session;
        const sessionName = isExisting ? opts.session! : `tmax-use-${process.pid}-${Date.now()}`;
        const windowName = isExisting ? `tmax-use-${Date.now()}` : 'tmax';
        const started = await startHeadedSession({
          sessionName,
          windowName,
          socketPath: instance.socketPath,
          width,
          height,
          existingSession: isExisting ? opts.session : undefined,
        }).run();
        if (Either.isLeft(started)) {
          failed('setup: start the headed session', `headed session failed to start: ${describeTmaxUseError(started.left)}`);
        } else {
          // #506, round 6 (the coach, MEMBER-7): whose session it is kept WITH the session, before
          // the wait for the attachment. A wait that threw between the two left the flag at "the
          // runner's", and the finalization destroyed a session that belonged to the caller.
          headedSession = started.right;
          headedSessionIsExisting = isExisting;
          ctx.headedSession = headedSession;
          ctx.forceHeaded = !!opts.session;
          // Wait for the TUI client to attach to the daemon so subsequent
          // `tmux send-keys` calls land on a real rendering surface.
          const attached = await waitForAttachedFrame(instance.socketPath, 30).run();
          if (Either.isLeft(attached)) {
            // Don't fail the whole playbook — just warn and continue. The
            // pane still has a shell; the next capture will surface empty
            // frames which the test author can interpret.
            process.stderr.write(
              `tmax-use: warning — TUI client did not attach within timeout (${describeTmaxUseError(attached.left)}); headed captures may be empty\n`,
            );
          }
        }
      }
    }

    // 5. (Optional) major-mode verification (#506, round 4, F-81: a failed step).
    if (failureMessage === undefined && playbook.mode) {
      const m = await frame.majorMode().run();
      if (Either.isLeft(m) || m.right !== playbook.mode) {
        failed('setup: check the major mode', `expected mode ${JSON.stringify(playbook.mode)}, got ${Either.isRight(m) ? JSON.stringify(m.right) : `an error: ${describeTmaxUseError(m.left)}`}`);
      }
    }

    // 6. Execute steps.
    if (failureMessage === undefined) {
      for (let i = 0; i < playbook.steps.length; i++) {
        const step = playbook.steps[i]!;
        const r = await runStep(step, i, ctx).run();
        if (Either.isLeft(r)) {
          failed(step.name ?? `step ${i + 1}`, describeTmaxUseError(r.left));
          break;
        }
        stepResults.push(r.right);
        if (!r.right.passed) {
          failureMessage = `step "${r.right.name}" failed: ${r.right.details.join('; ')}`;
          break;
        }
      }
    }
  } catch (error) {
    // #506, round 4, F-82: an exception before or inside the body is a failed step of the same
    // result; the finalization below runs all the same.
    failed('the playbook threw', whyOf(error));
  } finally {
    // 7. Tear down: the headed session first, so the TUI client exits cleanly; then the buffer and
    // the temporary files; then the daemon. What the first two failed to do are said (#506, round
    // 4, F-84) and stop nothing: the daemon is closed and its folder decided on every path.
    if (headedSession) {
      try {
        const cleaned = await cleanupHeadedSession(headedSession, headedSessionIsExisting).run();
        if (Either.isLeft(cleaned)) note({ name: 'the teardown of the headed session failed', passed: false, details: [describeTmaxUseError(cleaned.left)], durationMs: 0 });
      } catch (error) {
        note({ name: 'the teardown of the headed session failed', passed: false, details: [`the cleanup of the headed session threw: ${whyOf(error)}`], durationMs: 0 });
      }
    }
    if (ctx !== undefined) {
      for (const said of await preliminaryTeardown(ctx)) note({ name: 'the teardown of the playbook failed', passed: false, details: [said], durationMs: 0 });
    }
    const closed = await closeSettled(instance);
    if (Either.isLeft(closed)) {
      // #506: a daemon that did not exit keeps its folder; the failure is said BESIDE the first
      // one (round 2, F-17): the caller learns that a daemon survived even when the playbook
      // failed — as its own step, so every reporter carries it (round 4, F-63).
      for (const step of teardownStepsOf(closed.left)) note(step);
    }
    // BUG-28: the folder of the run goes when the socket was the sweep's own and the daemon is
    // gone (#506: finishRun).
    const leftover = await finishRun(socketPath, own, closed);
    if (leftover !== undefined) note(runFolderStepOf(leftover));
  }

  const passed = failureMessage === undefined && stepResults.every((s) => s.passed);
  return {
    name: playbook.name,
    source: playbookPath,
    passed,
    steps: stepResults,
    failureMessage,
    durationMs: Date.now() - start,
  };
}

// ---------------------------------------------------------------------------
// TypeScript test file execution
// ---------------------------------------------------------------------------

export interface RegisteredTest {
  readonly name: string;
  readonly fn: (ctx: TmaxUseTestContext) => Promise<void>;
}

export interface TmaxUseTestContext {
  readonly instance: TmaxInstance;
  /** Promise-based frame fixture — user tests `await frame.keys(...)` etc. */
  readonly frame: PromiseFrame;
  readonly tmpDir: string;
  readonly artifactsDir: string;
}

let activeRegistry: RegisteredTest[] | null = null;

/**
 * The `test()` registration function exported to user test files via
 * `tmax-use/test/index.ts`. It pushes into the currently-active registry. If
 * no registry is active (file was discovered outside the runner), it is a
 * silent no-op — so an accidentally-imported file has zero daemon side
 * effects.
 */
export function registerTest(name: string, fn: (ctx: TmaxUseTestContext) => Promise<void>): void {
  if (activeRegistry === null) return;
  activeRegistry.push({ name, fn });
}

/** Execute a single `*.tmax-use.ts` file under a fresh daemon + isolated registry. ALWAYS a
 *  result (#506, round 4, F-63, F-83): a daemon that could not be launched, a folder that could
 *  not be made, an exception — each is a failed step of the one result. */
export async function runTestFile(testPath: string, opts: RunnerOptions): Promise<TestResult> {
  const start = Date.now();
  const runId = `${process.pid}-${Date.now()}`;
  const local: RegisteredTest[] = [];
  const previous = activeRegistry;
  activeRegistry = local;
  try {
    // Cache-bust: force a fresh module instance each run so multiple files with
    // same-named tests don't collide.
    const url = pathToFileURL(testPath).href + `?tmaxUseRun=${runId}`;
    await import(url);
  } catch (e) {
    return {
      name: testPath,
      source: testPath,
      passed: false,
      // #506, round 5 (F-109): a named failed step, as every other failure of a run.
      steps: [{ name: 'setup: import the test file', passed: false, details: [`failed to import test file: ${e instanceof Error ? e.message : String(e)}`], durationMs: 0 }],
      failureMessage: `failed to import test file: ${e instanceof Error ? e.message : String(e)}`,
      durationMs: Date.now() - start,
    };
  } finally {
    activeRegistry = previous;
  }

  if (local.length === 0) {
    return {
      name: testPath,
      source: testPath,
      passed: false,
      steps: [{ name: 'setup: register the tests', passed: false, details: ['no tmax-use tests registered — did you import { test } from "../test/index.ts" instead of bun:test?'], durationMs: 0 }],
      failureMessage: 'no tmax-use tests registered — did you import { test } from "../test/index.ts" instead of bun:test?',
      durationMs: Date.now() - start,
    };
  }

  const launched = await launchSettled(opts);
  if (Either.isLeft(launched.answer)) {
    // #380: the per-run folder was made before the launch; a launch that failed must not leave it
    // behind. #506: unless the daemon that failed to answer is still there (its folders are kept).
    return failedLaunch(testPath, testPath, launched.socketPath, launched.own, launched.answer.left, start);
  }
  return runRegisteredTests(local, testPath, opts, launched.answer.right, launched.socketPath ?? '', start, launched.own);
}

/** The tests a file registered, on their launched daemon (#506, round 4, F-83): the work that
 *  follows the launch is inside ONE protected region. A frame that cannot be made and a folder
 *  that cannot be created are failed STEPS (they were accepted in silence), and no test runs
 *  after either; an exception is a failed step too. The daemon is closed and its folder decided
 *  on every path, and the one result is built after that. `own`: was the socket the sweep's own —
 *  decided at the acquisition (#506, round 6, F-133); without it no folder of a run is removed. */
async function runRegisteredTests(local: readonly RegisteredTest[], testPath: string, opts: RunnerOptions, instance: TmaxInstance, socketPath: string, start: number, own = false): Promise<TestResult> {
  const runId = `${process.pid}-${start}`;
  const stepResults: StepResult[] = [];
  let failureMessage: string | undefined;
  /** A failed step said by the runner: the first of them is the failure of the result. */
  const note = (step: StepResult): void => {
    stepResults.push(step);
    failureMessage ??= step.details[0] ?? step.name;
  };
  try {
    const width = opts.width ?? DEFAULT_WIDTH;
    const height = opts.height ?? DEFAULT_HEIGHT;
    const frame = ((): Frame | undefined => {
      try {
        return instance.frame(testPath, { width, height });
      } catch (error) {
        note({ name: 'setup: make the frame of the run', passed: false, details: [whyOf(error)], durationMs: 0 });
        return undefined;
      }
    })();
    const tmpDir = opts.outputDir ? join(opts.outputDir, `tmp-${runId}`) : `/tmp/tmax-use-${runId}`;
    const artifactsDir = opts.outputDir ? join(opts.outputDir, `artifacts-${runId}`) : `/tmp/tmax-use-artifacts-${runId}`;
    for (const dir of frame === undefined ? [] : [tmpDir, artifactsDir]) {
      try {
        await fs.mkdir(dir, { recursive: true });
      } catch (error) {
        note({ name: 'setup: make the folders of the run', passed: false, details: [`${dir} could not be made: ${whyOf(error)}`], durationMs: 0 });
      }
    }
    if (frame !== undefined && failureMessage === undefined) {
      const promiseFrame = new PromiseFrame(frame);
      for (const t of local) {
        const stepStart = Date.now();
        const ctx: TmaxUseTestContext = { instance, frame: promiseFrame, tmpDir, artifactsDir };
        try {
          await t.fn(ctx);
          stepResults.push({ name: t.name, passed: true, details: [], durationMs: Date.now() - stepStart });
        } catch (e) {
          note({ name: t.name, passed: false, details: [e instanceof Error ? e.message : String(e)], durationMs: Date.now() - stepStart });
        }
      }
    }
  } catch (error) {
    note({ name: 'the test file threw', passed: false, details: [whyOf(error)], durationMs: 0 });
  } finally {
    const closed = await closeSettled(instance);
    if (Either.isLeft(closed)) {
      // #506: the failure of the teardown is said as its own step, beside the first failure —
      // and NAMED by what happened (round 2, F-17; round 3, F-48; round 4, F-63).
      for (const step of teardownStepsOf(closed.left)) note(step);
    }
    // BUG-28: the folder of the run goes when the socket was the sweep's own and the daemon is gone (#506: finishRun).
    const leftover = await finishRun(socketPath, own, closed);
    if (leftover !== undefined) note(runFolderStepOf(leftover));
  }

  const passed = failureMessage === undefined && stepResults.every((s) => s.passed);
  return {
    name: testPath,
    source: testPath,
    passed,
    steps: stepResults,
    failureMessage,
    durationMs: Date.now() - start,
  };
}

// ---------------------------------------------------------------------------
// Discovery + suite execution
// ---------------------------------------------------------------------------

/** Discover playbook + test files matching the given glob-like patterns. */
export async function discoverTargets(patterns: readonly string[], opts: RunnerOptions): Promise<{ playbooks: string[]; tests: string[] }> {
  const playbooks: string[] = [];
  const tests: string[] = [];
  const projectRoot = opts.projectRoot ?? DEFAULT_PROJECT_ROOT;

  for (const pattern of patterns) {
    const abs = isAbsolute(pattern) ? pattern : pathResolve(projectRoot, pattern);
    // Directory: scan for *.yaml (playbooks) and *.tmax-use.ts (tests).
    if (await isDirectory(abs)) {
      const entries = await scanRecursive(abs);
      for (const e of entries) {
        if (e.endsWith('.yaml') || e.endsWith('.yml')) playbooks.push(e);
        else if (e.endsWith('.tmax-use.ts')) tests.push(e);
      }
      continue;
    }
    // Single file.
    if (abs.endsWith('.yaml') || abs.endsWith('.yml')) playbooks.push(abs);
    else if (abs.endsWith('.tmax-use.ts')) tests.push(abs);
  }

  return { playbooks: dedupe(playbooks).sort(), tests: dedupe(tests).sort() };
}

async function isDirectory(p: string): Promise<boolean> {
  try {
    const s = await fs.stat(p);
    return s.isDirectory();
  } catch {
    return false;
  }
}

async function scanRecursive(dir: string): Promise<string[]> {
  const out: string[] = [];
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop()!;
    let entries: import('fs').Dirent[];
    try {
      entries = await fs.readdir(cur, { withFileTypes: true });
    } catch { continue; }
    for (const e of entries) {
      const full = join(cur, e.name);
      if (e.isDirectory()) {
        if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
        stack.push(full);
      } else if (e.isFile()) {
        if (e.name.endsWith('.yaml') || e.name.endsWith('.yml') || e.name.endsWith('.tmax-use.ts')) {
          out.push(full);
        }
      }
    }
  }
  return out;
}

function dedupe<T>(xs: readonly T[]): T[] {
  return Array.from(new Set(xs));
}

/** Run every playbook + test file sequentially. */
export async function runAll(patterns: readonly string[], opts: RunnerOptions): Promise<SuiteResult> {
  const start = Date.now();

  // Headed availability decision: fail / skip / fallback / launch.
  if (opts.headed) {
    const decision = resolveHeadedMode(true, opts.headedStrict ?? false);
    if (decision.kind === 'fail') {
      return {
        results: [{
          name: '<headed-mode>', source: '<headed-mode>', passed: false, steps: [],
          failureMessage: `--headed failed: ${decision.reason}`, durationMs: 0,
        }],
        passed: 0, failed: 1, durationMs: Date.now() - start,
      };
    }
    if (decision.kind === 'skip') {
      process.stderr.write(`tmax-use: skipping headed tests in CI — ${decision.reason}\n`);
      return { results: [], passed: 0, failed: 0, durationMs: Date.now() - start };
    }
    if (decision.kind === 'fallback') {
      process.stderr.write(`tmax-use: warning — ${decision.reason}; falling back to headless\n`);
      opts = { ...opts, headed: false };
    }
  }

  const { playbooks, tests } = await discoverTargets(patterns, opts);
  const results: TestResult[] = [];

  for (const p of playbooks) {
    if (opts.abortSignal?.aborted) break; // BUG-28: stop after in-flight drains
    results.push(await runPlaybook(p, opts));
  }
  for (const t of tests) {
    if (opts.abortSignal?.aborted) break;
    results.push(await runTestFile(t, opts));
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;
  return { results, passed, failed, durationMs: Date.now() - start };
}

// Test-only exports.
export const __runnerInternals = {
  runStep, evaluateExpect, writeSetupFiles, resolveVars, rightE, leftE,
  // #506, round 4: the body of a run on a launched daemon, so a row can hand it a double.
  runPlaybookOn, runRegisteredTests, failedLaunchStepsOf, preliminaryTeardown, launchSettled, closeSettled,
};
