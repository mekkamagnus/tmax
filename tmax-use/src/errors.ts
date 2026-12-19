/**
 * @file errors.ts
 * @description Tagged-union domain errors for the tmax-use control library.
 *
 * Every failure that crosses the public TaskEither boundary is one of these
 * variants. Use `matchTmaxUseError` to switch on the variant safely.
 */

/** What stayed, or what could not be established, when the daemon of an instance was stopped or a
 *  launch was rolled back (#506, round 4, F-60, F-69, F-86). EVERY failure is kept, each with its
 *  cause: a caller reads them by their kind, never in the text of a message. */
export type TeardownFailure =
  /** The exit of the daemon was NOT established: its socket and both of its folders are kept. */
  | { readonly kind: 'daemonStillThere'; readonly why: string }
  /** The daemon is gone (or was never started), and the stop said something on its way. In a list
   *  that holds a `daemonStillThere` too, the daemon is STILL THERE: this then says only what the
   *  stop could not do (#506, round 8, F-153). */
  | { readonly kind: 'stopFailed'; readonly error: TmaxUseError }
  /** The daemon is gone, and this of its path could not be removed. */
  | { readonly kind: 'leftBehind'; readonly path: string; readonly why: string };

/** One line by failure of a teardown, as a report says it. */
export function describeTeardownFailure(failure: TeardownFailure): string {
  switch (failure.kind) {
    case 'daemonStillThere': return `the daemon did not exit (${failure.why}); its socket and both folders are kept`;
    case 'stopFailed': return `the stop of the daemon failed: ${describeTmaxUseError(failure.error)}`;
    case 'leftBehind': return `left behind after the daemon was gone: ${failure.path} (${failure.why})`;
  }
}

/** Every failure that crosses the public TaskEither boundary is one of these variants. Use
 *  `matchTmaxUseError` to switch on the variant safely. */
export type TmaxUseError = (
  | {
    /** `daemonStillRunning` (#506): the daemon this harness started did not exit. What is its — its
     *  folders, the folder of a run — is KEPT: nobody removes it from under a living daemon. */
    readonly _tag: 'DaemonNotResponsive'; readonly message: string; readonly socketPath: string; readonly daemonStillRunning?: true;
  }
  | { readonly _tag: 'CaptureFailed'; readonly message: string; readonly cause?: unknown }
  | { readonly _tag: 'KeySendFailed'; readonly message: string; readonly sequence?: string }
  | { readonly _tag: 'EvalError'; readonly message: string; readonly expression?: string }
  | { readonly _tag: 'AssertionFailed'; readonly message: string; readonly actual?: string; readonly expected?: string }
  | { readonly _tag: 'BaselineMismatch'; readonly message: string; readonly baselinePath: string; readonly diff: string }
  | { readonly _tag: 'BaselineMissing'; readonly message: string; readonly baselinePath: string }
  | { readonly _tag: 'PlaybookParseFailed'; readonly message: string; readonly path: string; readonly issues: readonly string[] }
  | { readonly _tag: 'SubprocessFailed'; readonly message: string; readonly command?: string; readonly stderr?: string }
  | { readonly _tag: 'Timeout'; readonly message: string; readonly timeoutMs: number }
) & {
  /** #506, round 4: what the teardown or the rollback failed to do, when anything. `first` is the
   *  error these failures came beside (the error of a launch that a rollback unwound): the error
   *  answered carries the mark and says them in its message, but keeps its own tag only when no
   *  daemon was left behind. */
  readonly leftBehind?: readonly TeardownFailure[];
  readonly first?: TmaxUseError;
};

/** #506: did the harness say its daemon is STILL THERE? Then nothing removes what is its. */
export const isDaemonStillThere = (error: TmaxUseError): boolean =>
  error._tag === 'DaemonNotResponsive' && error.daemonStillRunning === true;

export const TmaxUseError = {
  /** #506: the daemon is still there. A caller that removes the folder of a run must not. */
  daemonLeftBehind: (socketPath: string, detail = ''): TmaxUseError => ({
    _tag: 'DaemonNotResponsive',
    socketPath,
    daemonStillRunning: true,
    message: `daemon still running on ${socketPath}${detail ? `: ${detail}` : ''} — its folders are kept`,
  }),
  daemonNotResponsive: (socketPath: string, detail = ''): TmaxUseError => ({
    _tag: 'DaemonNotResponsive',
    socketPath,
    message: `daemon not responsive on ${socketPath}${detail ? `: ${detail}` : ''}`,
  }),
  captureFailed: (message: string, cause?: unknown): TmaxUseError => ({
    _tag: 'CaptureFailed',
    message,
    cause,
  }),
  keySendFailed: (message: string, sequence?: string): TmaxUseError => ({
    _tag: 'KeySendFailed',
    message,
    sequence,
  }),
  evalError: (message: string, expression?: string): TmaxUseError => ({
    _tag: 'EvalError',
    message,
    expression,
  }),
  assertionFailed: (message: string, actual?: string, expected?: string): TmaxUseError => ({
    _tag: 'AssertionFailed',
    message,
    actual,
    expected,
  }),
  baselineMismatch: (baselinePath: string, diff: string, message = 'baseline mismatch'): TmaxUseError => ({
    _tag: 'BaselineMismatch',
    baselinePath,
    diff,
    message,
  }),
  baselineMissing: (baselinePath: string): TmaxUseError => ({
    _tag: 'BaselineMissing',
    baselinePath,
    message: `baseline missing: ${baselinePath}`,
  }),
  playbookParseFailed: (path: string, issues: readonly string[]): TmaxUseError => ({
    _tag: 'PlaybookParseFailed',
    path,
    issues,
    message: `playbook ${path} failed to parse:\n${issues.map((i) => `  - ${i}`).join('\n')}`,
  }),
  subprocessFailed: (message: string, command?: string, stderr?: string): TmaxUseError => ({
    _tag: 'SubprocessFailed',
    message,
    command,
    stderr,
  }),
  timeout: (timeoutMs: number, what: string): TmaxUseError => ({
    _tag: 'Timeout',
    timeoutMs,
    message: `timed out after ${timeoutMs}ms waiting for ${what}`,
  }),
};

/**
 * Structural pattern-match over a `TmaxUseError`. Returns the value of the
 * matching arm. The fallback arm (`_`) is required so adding a new variant
 * produces a compile error in every consumer (exhaustiveness check).
 */
export function matchTmaxUseError<R>(
  error: TmaxUseError,
  arms: {
    DaemonNotResponsive: (e: Extract<TmaxUseError, { _tag: 'DaemonNotResponsive' }>) => R;
    CaptureFailed: (e: Extract<TmaxUseError, { _tag: 'CaptureFailed' }>) => R;
    KeySendFailed: (e: Extract<TmaxUseError, { _tag: 'KeySendFailed' }>) => R;
    EvalError: (e: Extract<TmaxUseError, { _tag: 'EvalError' }>) => R;
    AssertionFailed: (e: Extract<TmaxUseError, { _tag: 'AssertionFailed' }>) => R;
    BaselineMismatch: (e: Extract<TmaxUseError, { _tag: 'BaselineMismatch' }>) => R;
    BaselineMissing: (e: Extract<TmaxUseError, { _tag: 'BaselineMissing' }>) => R;
    PlaybookParseFailed: (e: Extract<TmaxUseError, { _tag: 'PlaybookParseFailed' }>) => R;
    SubprocessFailed: (e: Extract<TmaxUseError, { _tag: 'SubprocessFailed' }>) => R;
    Timeout: (e: Extract<TmaxUseError, { _tag: 'Timeout' }>) => R;
  },
): R {
  switch (error._tag) {
    case 'DaemonNotResponsive': return arms.DaemonNotResponsive(error);
    case 'CaptureFailed': return arms.CaptureFailed(error);
    case 'KeySendFailed': return arms.KeySendFailed(error);
    case 'EvalError': return arms.EvalError(error);
    case 'AssertionFailed': return arms.AssertionFailed(error);
    case 'BaselineMismatch': return arms.BaselineMismatch(error);
    case 'BaselineMissing': return arms.BaselineMissing(error);
    case 'PlaybookParseFailed': return arms.PlaybookParseFailed(error);
    case 'SubprocessFailed': return arms.SubprocessFailed(error);
    case 'Timeout': return arms.Timeout(error);
  }
}

/** Human-readable description used by reporters and CLI output. */
export function describeTmaxUseError(error: TmaxUseError): string {
  return matchTmaxUseError(error, {
    DaemonNotResponsive: (e) => e.message,
    CaptureFailed: (e) => `capture failed: ${e.message}`,
    KeySendFailed: (e) => `key send failed: ${e.message}${e.sequence ? ` (sequence: ${JSON.stringify(e.sequence)})` : ''}`,
    EvalError: (e) => `eval failed: ${e.message}${e.expression ? ` (expression: ${e.expression})` : ''}`,
    AssertionFailed: (e) => e.message,
    BaselineMismatch: (e) => `baseline mismatch (${e.baselinePath}):\n${e.diff}`,
    BaselineMissing: (e) => e.message,
    PlaybookParseFailed: (e) => e.message,
    SubprocessFailed: (e) => e.message,
    Timeout: (e) => e.message,
  });
}

// ---------------------------------------------------------------------------
// TaskEither convenience constructors with TmaxUseError fixed as the Left.
//
// The base class has inconsistent type-arg order: `right<R, L>` vs `left<L, R>`.
// These helpers give the control library a single consistent shape.
// ---------------------------------------------------------------------------

import { TaskEither, Either } from '../../src/utils/task-either.ts';

export const rightT = <T>(value: T): TaskEither<TmaxUseError, T> =>
  TaskEither.right<T, TmaxUseError>(value);

export const leftT = <T = never>(error: TmaxUseError): TaskEither<TmaxUseError, T> =>
  TaskEither.left<TmaxUseError, T>(error);

export const rightE = <T>(value: T): Either<TmaxUseError, T> =>
  Either.right<T, TmaxUseError>(value);

export const leftE = <T = never>(error: TmaxUseError): Either<TmaxUseError, T> =>
  Either.left<TmaxUseError, T>(error);
