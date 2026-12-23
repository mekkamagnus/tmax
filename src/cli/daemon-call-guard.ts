/**
 * @file daemon-call-guard.ts
 * @description #502 — the guard of the calls of a daemon.
 *
 *   A call that evaluates, types into, captures or changes an editor through a
 *   daemon — or that starts a daemon for such a call — is admitted only when the
 *   settings it receives name private things: a socket that is not the default
 *   one, a HOME that is not the home of the account, a TMPDIR that is not the temp
 *   folder of the system or of the user, and, when the call carries them, a
 *   TMAX_WORKSPACE_DIR, a TMAX_LOG_PATH and an `--init-file` that are not inside the
 *   home of the account (the daemon takes the first two from their own setting, not
 *   from HOME, and runs the third as it is given). Otherwise it is
 *   refused before any socket is opened and before any daemon starts, and the
 *   refusal names `scripts/run-tmax-private.ts`. A person who means their own
 *   editor types `--not-private` once.
 *
 *   A process cannot see whether a setting was typed in the command line or
 *   inherited: it receives values only. So the guard judges VALUES. It has no
 *   effect of its own: the two doors (`runLauncher`, `runTmaxClient`) call
 *   `gateDaemonCall` first and act on what it answers.
 *
 *   Everything here is pure. What the system says (the home of the account, the
 *   temp folder of the user) comes in through `GuardDeps.facts`, so a test can
 *   stand private folders in for them.
 */

import { isAbsolute } from 'node:path';
import { Either } from '../utils/task-either.ts';
import { isInsideFolder, namesSamePath } from '../core/socket-path.ts';

/** The flag of a person who means their own editor. Read once, wherever it stands before `--`. */
export const NOT_PRIVATE_FLAG = '--not-private';
/** The private way, named by every refusal. */
export const PRIVATE_WAY = 'scripts/run-tmax-private.ts';

/** The verbs of the client that evaluate, type into, capture or change an editor through a daemon.
 *  `--stop` changes one: it ends the editor of the socket (#505). `--agent-report` writes to one:
 *  it records what an agent's hook reported (#811 piece 3). */
export const GUARDED_FLAGS: ReadonlySet<string> = new Set([
  '--eval', '--script', '--key', '--keys', '--command', '--insert', '--insert-stdin',
  '--capture', '--capture-html', '--list-buffers', '--kill-buffer', '--save', '--save-as',
  '--last-error', '--backtrace', '--workspace-new', '--workspace-kill', '--stop', '--agent-report',
]);

/**
 * What the launcher adds: its own names of a guarded call, and the verbs that start a
 * daemon. `-w` is among them: with no daemon on the socket it starts one there, with the
 * HOME of the caller (`tmax file.txt` never starts one).
 */
export const LAUNCHER_GUARDED_FLAGS: ReadonlySet<string> = new Set(['-e', '--test', '--workspaces', '--daemon', '-w', '--workspace']);

/** The calls that start nothing and open no editor. */
export const FREE_FLAGS: ReadonlySet<string> = new Set([
  '--help', '--version', '--ping', '--status', '--server-info', '--frames', '--clients',
  '--diagnostics', '--since-request', '--messages', '--workspaces', '--sweep',
  '-t', '--tui',
]);

/** The options that only modify another verb. `--agent` and `--terminal` name what `--agent-report` reports for. */
export const MODIFIER_FLAGS: ReadonlySet<string> = new Set([
  '-s', '--socket', '--frame', '--workspace', '--json', '-n', '-c', '-nw',
  '--init-file', '--clean', '--tab-bar', '--dev', '--no-tty', '--size', '--no-wait',
  '--agent', '--terminal',
]);

/**
 * The verbs the three private settings do not make private: only `--not-private` admits
 * them (#505). `--apply` makes the sweep act, and a sweep acts on every daemon of the
 * account whatever socket the call names: it signals each daemon whose parent is gone
 * and removes each stale lock it finds, and with `--force` it stops the daemon of the
 * default socket too. `--force` is in the set for the same reason: on its own it makes
 * the sweep of the default socket the target of the dry run's count, and with `--apply`
 * (which alone does not touch a canonical daemon) it stops the daemon of the default
 * socket. The user, 2026-12-17: "Only --not-private". The dry run (`--sweep` alone)
 * is free: it acts on nothing.
 */
export const FLAG_ONLY_FLAGS: ReadonlySet<string> = new Set(['--apply', '--force']);

/** A value that carries another setting: what a shell variable that was not split leaves. */
const ANOTHER_SETTING = /\s[A-Za-z_][A-Za-z0-9_]*=/;

export type Door = 'launcher' | 'client';

/**
 * Does the command line carry a verb that only the flag admits? Read EVERYWHERE in the command
 * line: a parser of a door may read a verb behind `--` (the sweep's own entry does, and the
 * guard of #502 judged a verb behind `--` on both doors for the same reason). What the tail is
 * allowed to answer is decided by the caller of this function, not here.
 */
export const isFlagOnlyCall = (argv: readonly string[]): boolean =>
  argv.some((arg) => FLAG_ONLY_FLAGS.has(arg));

/** A command line with the flag taken out. */
export interface Split {
  readonly notPrivate: boolean;
  readonly rest: readonly string[];
}

/** Takes `--not-private` out of a command line (the words after `--` are files and are not read). */
export const takeNotPrivateFlag = (argv: readonly string[]): Split => {
  const end = argv.indexOf('--');
  const head = end === -1 ? argv : argv.slice(0, end);
  const tail = end === -1 ? [] : argv.slice(end);
  const rest = head.filter((arg) => arg !== NOT_PRIVATE_FLAG);
  return { notPrivate: rest.length !== head.length, rest: [...rest, ...tail] };
};

/**
 * Is this command line one the guard judges? It is when it carries a guarded
 * verb of its door anywhere, or a long flag that neither list names (the call
 * fails closed: a verb added later is guarded before somebody sorts it). `--`
 * is no verb: it stops nothing here (the client's parser has no end-of-options
 * and reads a verb wherever it stands, and so does the launcher's diagnostic
 * pass-through).
 */
export const isGuardedCall = (argv: readonly string[], door: Door): boolean => {
  for (const arg of argv) {
    if (arg === '--') continue;
    if (GUARDED_FLAGS.has(arg)) return true;
    if (FLAG_ONLY_FLAGS.has(arg)) return true;
    if (door === 'launcher' && LAUNCHER_GUARDED_FLAGS.has(arg)) return true;
    if (!arg.startsWith('--') || arg.startsWith('--size=')) continue;
    if (!FREE_FLAGS.has(arg) && !MODIFIER_FLAGS.has(arg)) return true;
  }
  return false;
};

/** The settings of a call that name a place. A missing one is `undefined`. */
export interface CallSettings {
  readonly socket: string | undefined;
  readonly home: string | undefined;
  readonly tmpdir: string | undefined;
  /** Where a daemon keeps its saved workspaces, when the call names it. */
  readonly workspaceDir: string | undefined;
  /** Where a daemon writes its log, when the call names it. */
  readonly logPath: string | undefined;
  /** The init file the launcher hands to the daemon it starts (`--init-file FILE`), when the call names it. */
  readonly initFile: string | undefined;
}

/**
 * Reads the settings of a call as its DOOR uses them. The launcher has no `-s` and no
 * `--socket`: its socket is `TMAX_SOCKET`, else the default one. The client reads the
 * first `-s`, and the first `--socket` replaces it when both are given; `TMAX_SOCKET`
 * names it when the command line names neither. (A `-s` typed to the launcher stops
 * the call as an unknown flag on the routes of the launcher; on the diagnostic
 * pass-through it stands behind the `-s` the launcher puts first.)
 */
export const readSettings = (argv: readonly string[], env: Readonly<Record<string, string | undefined>>, door: Door): CallSettings => {
  const wordAfter = (flag: string): string | undefined => {
    const at = argv.indexOf(flag);
    const value = at === -1 ? undefined : argv[at + 1];
    // As the client reads it: a word that starts with `-` is no value.
    return value !== undefined && !value.startsWith('-') ? value : undefined;
  };
  const typed = door === 'client' ? (wordAfter('--socket') ?? wordAfter('-s')) : undefined;
  const orMissing = (value: string | undefined): string | undefined => (value === undefined || value === '' ? undefined : value);
  return {
    socket: orMissing(typed) ?? orMissing(env.TMAX_SOCKET),
    home: orMissing(env.HOME),
    tmpdir: orMissing(env.TMPDIR),
    workspaceDir: orMissing(env.TMAX_WORKSPACE_DIR),
    logPath: orMissing(env.TMAX_LOG_PATH),
    // The launcher's own: `--init-file FILE` is handed to the daemon it starts. The client has no such flag.
    initFile: orMissing(door === 'launcher' ? wordAfter('--init-file') : undefined),
  };
};

/** What the system says is the user's own. A folder is `undefined` when the system did not answer (see the field that says why). */
export interface GuardFacts {
  readonly defaultSocket: string;
  readonly accountHome: string | undefined;
  /** Why the home of the account is not known; empty when it is. */
  readonly accountHomeNotKnown: string;
  readonly userTempFolder: string | undefined;
  /** Why the temp folder of the user is not known; empty when it is, and where the system has no name for it (Linux). */
  readonly userTempFolderNotKnown: string;
}

/** The one effect of the guard: what the system says. Real: `daemon-call-guard-deps.ts`. */
export interface GuardDeps {
  readonly facts: () => GuardFacts;
}

/** The temp folder of the system on every POSIX system: what `os.tmpdir()` answers with no `TMPDIR`. */
const SYSTEM_TEMP_FOLDER = '/tmp';

/** The five settings of the environment that name a place, and the one argument that does. */
export type Setting = 'TMAX_SOCKET' | 'HOME' | 'TMPDIR' | 'TMAX_WORKSPACE_DIR' | 'TMAX_LOG_PATH' | '--init-file';

/** One setting that is not private, and why. */
export interface Problem {
  readonly setting: Setting;
  readonly reason: string;
}

/** What a door needs to act: the command line without the flag, and the refusal when there is one. */
export interface Gate extends Split {
  readonly refusal: string | null;
}

/**
 * Judges the settings of a call. `Right` holds them when each names a private
 * thing; `Left` holds one problem by setting that does not (all of them: a
 * caller is told everything at once).
 */
export const judgeSettings = (given: CallSettings, facts: GuardFacts): Either<readonly Problem[], CallSettings> => {
  const problems: Problem[] = [];
  // An empty value is a missing one (TMAX_SOCKET="" is the shape of "no socket").
  const orMissing = (value: string | undefined): string | undefined => (value === undefined || value === '' ? undefined : value);
  const settings: CallSettings = {
    socket: orMissing(given.socket), home: orMissing(given.home), tmpdir: orMissing(given.tmpdir),
    workspaceDir: orMissing(given.workspaceDir), logPath: orMissing(given.logPath), initFile: orMissing(given.initFile),
  };
  const carries = (value: string | undefined): boolean => value !== undefined && ANOTHER_SETTING.test(value);
  // A relative name would be judged against the working folder of the CALLER, and the daemon of
  // the source tree reads it against the root of the repository (and a relative socket would be
  // sought by the client in one folder and listened on by its daemon in another): what is judged
  // is not what is used. A relative name is refused; the caller gives an absolute one.
  const relative = (setting: Setting, value: string | undefined): boolean => {
    if (value === undefined || isAbsolute(value)) return false;
    problems.push({ setting, reason: `is a relative name ("${value}"): it would be judged against your working folder, and a daemon reads it against another one. Give an absolute name.` });
    return true;
  };
  const notSplit = (setting: Setting, value: string): void => {
    problems.push({ setting, reason: `carries more than one setting ("${value}"): a shell variable that was not split. The settings are written out, one by one.` });
  };

  if (settings.socket === undefined) {
    problems.push({ setting: 'TMAX_SOCKET', reason: `is not set: the call goes to the default socket ${facts.defaultSocket}, the socket of your editor. It would reach the editor that owns it, or start a daemon there.` });
  } else if (relative('TMAX_SOCKET', settings.socket)) {
    // Named by the rule of the relative name.
  } else if (namesSamePath(settings.socket, facts.defaultSocket)) {
    problems.push({ setting: 'TMAX_SOCKET', reason: `names the default socket ${facts.defaultSocket}, the socket of your editor. It would reach the editor that owns it, or start a daemon there.` });
  } else if (carries(settings.socket)) {
    notSplit('TMAX_SOCKET', settings.socket);
  }

  if (settings.home === undefined) {
    problems.push({ setting: 'HOME', reason: 'is not set: a daemon started without a home looks for its files in the working folder.' });
  } else if (relative('HOME', settings.home)) {
    // Named by the rule of the relative name.
  } else if (facts.accountHome === undefined) {
    problems.push({ setting: 'HOME', reason: `cannot be judged: the home of this account is not known (${facts.accountHomeNotKnown}).` });
  } else if (namesSamePath(settings.home, facts.accountHome)) {
    problems.push({ setting: 'HOME', reason: `is the home of your account (${facts.accountHome}): a daemon started there reads your init file and your saved workspace, and writes the workspace back.` });
  } else if (carries(settings.home)) {
    notSplit('HOME', settings.home);
  }

  if (settings.tmpdir === undefined) {
    problems.push({ setting: 'TMPDIR', reason: `is not set: the temp folder of the system (${SYSTEM_TEMP_FOLDER}) would be used, and every program on the machine writes there.` });
  } else if (relative('TMPDIR', settings.tmpdir)) {
    // Named by the rule of the relative name.
  } else if (namesSamePath(settings.tmpdir, SYSTEM_TEMP_FOLDER)) {
    problems.push({ setting: 'TMPDIR', reason: `is the temp folder of the system (${SYSTEM_TEMP_FOLDER}): every program on the machine writes there.` });
  } else if (facts.userTempFolderNotKnown !== '') {
    problems.push({ setting: 'TMPDIR', reason: `cannot be judged: the temp folder of your user is not known (${facts.userTempFolderNotKnown}).` });
  } else if (facts.userTempFolder !== undefined && namesSamePath(settings.tmpdir, facts.userTempFolder)) {
    problems.push({ setting: 'TMPDIR', reason: `is the temp folder of your user (${facts.userTempFolder}): every program you run writes there.` });
  } else if (carries(settings.tmpdir)) {
    notSplit('TMPDIR', settings.tmpdir);
  }

  // The places a daemon uses as they are given, whatever its HOME: the two settings it
  // takes from their own setting and not from HOME, and the init file the launcher hands
  // it. Inside the home of the account, they name the saved workspaces, the log or the
  // init file of the user.
  const insideAccount = (setting: 'TMAX_WORKSPACE_DIR' | 'TMAX_LOG_PATH' | '--init-file', value: string | undefined, what: string): void => {
    if (value === undefined) return;
    if (relative(setting, value)) {
      // Named by the rule of the relative name.
    } else if (facts.accountHome === undefined) {
      problems.push({ setting, reason: `cannot be judged: the home of this account is not known (${facts.accountHomeNotKnown}).` });
    } else if (isInsideFolder(value, facts.accountHome)) {
      problems.push({ setting, reason: `names a place inside the home of your account (${value} is inside ${facts.accountHome}): ${what}.` });
    } else if (carries(value)) {
      notSplit(setting, value);
    }
  };
  insideAccount('TMAX_WORKSPACE_DIR', settings.workspaceDir, 'a daemon reads your saved workspaces there, and writes them back');
  insideAccount('TMAX_LOG_PATH', settings.logPath, 'a daemon writes its log there');
  insideAccount('--init-file', settings.initFile, 'a daemon runs that init file');

  return problems.length === 0 ? Either.right(settings) : Either.left(problems);
};

/** The refusal: one line by setting, then the private way and the flag. */
export const refusalText = (problems: readonly Problem[]): string => {
  const lines = problems.map((problem) => `  ${problem.setting} ${problem.reason}`);
  return [
    'tmax: refused. This call works through a daemon, and its settings are not all private:',
    ...lines,
    'The private way, each setting typed in the command line itself:',
    '  TMAX_SOCKET=<a private folder>/s TMPDIR=<a private folder> HOME=<a private home> tmax <the same arguments>',
    `or: bun ${PRIVATE_WAY} <the same arguments>`,
    'You are a person and mean your own editor: tmax --not-private <the same arguments>',
  ].join('\n');
};

/** The refusal of a verb that only the flag admits: the three private settings are not the way to
 *  it. It names the flag and says what each verb does, so the dry run (`--sweep --force`) is not
 *  read as an invitation to apply (round 2, F-3), and it names NO command: whatever entry refused
 *  the call, the way back is the consent before the same arguments (round 3, F-33). */
export const flagOnlyRefusalText = (): string => [
  'tmax: refused. This command is admitted by --not-private alone: the sweep looks at every',
  'daemon of this account, whatever socket the call names. --apply signals and removes; --force',
  'adds the daemon of the default socket as a target. Without --apply every sweep is a dry run;',
  'that daemon is reaped only when --apply and --force are given together. The three private',
  'settings admit neither.',
  'You are a person and mean your own daemons: type the SAME command on the SAME entry with',
  '--not-private as its first argument.',
].join('\n');

/**
 * The gate a door calls first. The flag admits the call. A call that is not
 * guarded is not judged. A call that carries a verb only the flag admits is
 * refused, whatever its settings. Otherwise the settings are judged, and
 * `refusal` holds the text of the refusal (`null` when the call is admitted).
 */
export const gateDaemonCall = (argv: readonly string[], door: Door, env: Readonly<Record<string, string | undefined>>, deps: GuardDeps): Gate => {
  const split = takeNotPrivateFlag(argv);
  if (split.notPrivate || !isGuardedCall(split.rest, door)) return { ...split, refusal: null };
  return judgeDaemonCall(argv, door, env, deps);
};

/**
 * The judgment of a call whose command line is DATA and carries no option: the
 * confirmation bridge of #505 (a source, a token, maybe a socket). The ONE
 * value the call uses is its socket, and it is judged as ITSELF — an empty
 * command line, the socket named by TMAX_SOCKET — so nothing that looks like
 * an option can move the judged socket away from the dialed one. The caller
 * reads the consent itself (the first word of its command line).
 */
export const judgeSocketCall = (socket: string, env: Readonly<Record<string, string | undefined>>, deps: GuardDeps): Either<readonly Problem[], CallSettings> =>
  judgeSettings(readSettings([], { ...env, TMAX_SOCKET: socket }, 'client'), deps.facts());

/**
 * The judgment of a GUARDED call, its command line WHOLE (the consent first, or nothing): the
 * flag admits the call; a verb only the flag admits is refused, whatever its settings; otherwise
 * the settings are judged as its door uses them. `gateDaemonCall` calls it once it knows the call
 * is guarded and not admitted by the flag. Each rule stands here ONCE: the mutation run after
 * round 8 found a copy of the flag's line that no door reached.
 */
export const judgeDaemonCall = (argv: readonly string[], door: Door, env: Readonly<Record<string, string | undefined>>, deps: GuardDeps): Gate => {
  const split = takeNotPrivateFlag(argv);
  if (split.notPrivate) return { ...split, refusal: null };
  if (isFlagOnlyCall(split.rest)) return { ...split, refusal: flagOnlyRefusalText() };
  const judged = judgeSettings(readSettings(split.rest, env, door), deps.facts());
  return Either.isLeft(judged) ? { ...split, refusal: refusalText(judged.left) } : { ...split, refusal: null };
};

/** What the launcher tells a daemon it starts: the flag travels when the call was admitted by it
 *  (the compiled binary starts a daemon by running `tmax --daemon`, a guarded verb). */
export const daemonArgsWithFlag = (args: readonly string[], notPrivate: boolean): string[] =>
  notPrivate ? [...args, NOT_PRIVATE_FLAG] : [...args];
