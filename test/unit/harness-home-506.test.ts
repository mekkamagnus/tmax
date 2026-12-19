/**
 * @file harness-home-506.test.ts
 * @description #506 — the daemon of the harness runs under a private HOME and TMPDIR, and a
 *   launch keeps what it made only when it succeeds (round 1). A REAL daemon and a REAL client
 *   for the two rows that need them; child doubles for the lifecycle. Everything is private:
 *   a socket and folders the rows make under the temp folder of the run; the home of the account
 *   is a STAND-IN (a private folder with an init file that leaves a mark, a saved workspace, a
 *   log and a marker). The real home of the account is never named, not even as a string.
 *   Four rows (round 7) make a SHORT private folder straight under the temp folder of the system
 *   instead (`shortPrivateFolder`): a socket name lsof must be able to read, or one the runner
 *   finds short. Each removes it in a `finally`, after its name was checked (round 8, F-156).
 *
 *   The daemon cannot be asked for its environment (no `getenv` in the editor's Lisp): it is
 *   asked what it SEES. `~` of a path is its HOME (file-ops expands it): a marker file written
 *   under a home is found through `~` only by a daemon whose HOME that is.
 *
 *   The red run (on the tree before the piece): the daemon of the harness took the HOME of the
 *   harness process — the marker of the stand-in was found through `~`, the init file of the
 *   stand-in ran, and the log of the stand-in grew. The red run of round 1 (on the tree before
 *   its fix): `GRADE/guard2/506/files/red-1/`.
 */
import { EventEmitter } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import type { ChildProcess, ChildProcessWithoutNullStreams } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { promises as fsPromises } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { Either, TaskEither } from "../../src/utils/task-either.ts";
import type { TeardownFailure, TmaxUseError } from "../../tmax-use/src/errors.ts";
import * as errorsOf from "../../tmax-use/src/errors.ts";
/** Read from the module BY NAME: this file must still load on a tree before the fix of a round,
 *  so that its rows are seen red on what they judge. */
const describeTmaxUseError = errorsOf.describeTmaxUseError;
/** The mark of an error: the harness said its daemon is still there. */
const isDaemonStillThere = (error: TmaxUseError): boolean => error._tag === "DaemonNotResponsive" && error.daemonStillRunning === true;
import { TmaxUseError as ErrorOf } from "../../tmax-use/src/errors.ts";
import { Frame } from "../../tmax-use/src/frame.ts";
import { createRealClient, type ClientOptions, type TmaxClient } from "../../tmax-use/src/client.ts";
import { TmaxInstance, type InstanceDeps, type InstanceOptions } from "../../tmax-use/src/instance.ts";
import { finishRun, removeRunFolder, runFolderStepOf, runPlaybook, runTestFile, teardownStepOf, __runnerInternals } from "../../tmax-use/test/runner.ts";
import type { RunnerOptions } from "../../tmax-use/test/runner.ts";
import { renderTest as renderInTerminal } from "../../tmax-use/test/reporter-term.ts";
import { renderHtmlReport } from "../../tmax-use/test/reporter-html.ts";
import { renderJUnit } from "../../tmax-use/test/reporter-junit.ts";
import * as microE2E from "../../bench/micro-e2e.ts";
/** Read from the module by name, for the same reason (undefined on a tree before the fix). */
const { finalizeE2E, runE2EBenchThrough } = microE2E;
import { claimRetention, isRetained, releaseRetention, removeOwnedDir, retentionFileOf, runDirOfTheWrapper } from "../../scripts/run-unit-tests-retention.ts";
import { closeSaturated, saturatedListener, type SaturatedListener } from "../helpers/saturated-listener.ts";
import { lsofReadsName } from "../../src/server/socket-holders.ts";
import * as headedReal from "../../tmax-use/test/headed.ts";
import type { TmuxSession } from "../../tmax-use/test/headed.ts";
import * as instanceOf from "../../tmax-use/src/instance.ts";
/** The REAL spawn and the REAL stop, read from the module BY NAME (round 6): a row that must see
 *  the child a real launch started wraps the real one (they are `undefined` on a tree before
 *  round 6, and the row that needs them fails there). */
const realSpawn: ((spec: instanceOf.SpawnSpec) => TaskEither<TmaxUseError, ChildProcessWithoutNullStreams>) | undefined = instanceOf.spawnDaemonReal;
const realStop: ((child: ChildProcessWithoutNullStreams | null, socketPath: string) => TaskEither<TmaxUseError, void>) | undefined = instanceOf.stopDaemonReal;

/** Round 6 (the coach, MEMBER-7): the headed module is DOUBLED for this file. The real one opens a
 *  window in a tmux session — in a session of the USER when a caller names one: no row may ever
 *  reach it. What the row of the runner needs is which session the cleanup was aimed at, and
 *  whether it took the caller's for its own. The rest of the module is the real one, untouched. */
const headedSeen: { readonly started: string[]; readonly cleaned: { readonly session: string; readonly ofTheCaller: boolean }[]; attach: () => Promise<Either<TmaxUseError, void>> } = { started: [], cleaned: [], attach: () => Promise.resolve(Either.right<void, TmaxUseError>(undefined)) };
mock.module("../../tmax-use/test/headed.ts", () => ({
  ...headedReal,
  resolveHeadedMode: () => ({ kind: "launch" }),
  startHeadedSession: (opts: { readonly sessionName: string; readonly existingSession?: string }) => {
    const session: TmuxSession = { sessionName: opts.existingSession ?? opts.sessionName, windowName: "the-window-of-the-runner", paneId: "%0" };
    headedSeen.started.push(session.sessionName);
    return TaskEither.right<TmuxSession, TmaxUseError>(session);
  },
  waitForAttachedFrame: (): TaskEither<TmaxUseError, void> => TaskEither.from(() => headedSeen.attach()),
  cleanupHeadedSession: (session: TmuxSession, isExisting: boolean) => {
    headedSeen.cleaned.push({ session: session.sessionName, ofTheCaller: isExisting });
    return TaskEither.right<void, TmaxUseError>(undefined);
  },
}));

/** Everything private, under the temp folder of the run. */
let root: string;
/** The STAND-IN for the home of the account. */
let account: string;
/** The marker: one file under a home; a daemon finds it through `~` only when that is ITS home. */
const MARKER = "sweep-506-marker.txt";
/** The function the init file of the stand-in defines: it is there only if that file ran. */
const FROM_INIT = "sweep-506-from-init";

/** Every entry under a folder — the folders too — with its size, the hash of its bytes and its
 *  time of change: a change of CONTENT at the same size is seen, and a folder that appears. */
const tree = (dir: string): string[] => {
  const out: string[] = [];
  const walk = (at: string): void => {
    for (const name of readdirSync(at).sort()) {
      const full = join(at, name);
      const st = statSync(full); // an entry that cannot be read is an error of the row, not a blind eye
      const relative = full.slice(dir.length + 1);
      if (st.isDirectory()) {
        out.push(`${relative}/\tdir\t${Math.round(st.ctimeMs)}`);
        walk(full);
      } else {
        out.push(`${relative}\tfile\t${st.size}\t${createHash("sha1").update(readFileSync(full)).digest("hex")}\t${Math.round(st.mtimeMs)}`);
      }
    }
  };
  walk(dir);
  return out;
};

/** What a daemon answers to a form: its text, or `ERROR: …` when the call failed. */
const answerOf = (instance: TmaxInstance) =>
  async (form: string): Promise<string> => {
    const got = await instance.client.eval(form).run();
    return got._tag === "Right" ? got.right.trim() : `ERROR: ${JSON.stringify(got.left)}`;
  };

/** THE TWO NEGATIVE PROOFS (round 1, F-12): each is an answer that could come ONLY from a daemon
 *  that answered. A call that failed on its way (no connection, a client that did not start) is
 *  no evidence of isolation. */
const NOT_THERE = "(file-exists-p \"~/sweep-506-marker.txt\")";
const notFoundThroughHome = (answer: string): boolean => answer === "false";
const initDidNotRun = (answer: string): boolean => answer.includes(`-32010: Undefined symbol: ${FROM_INIT}`);

/** A client that answers `(+ 1 1)` with what it is told, and nothing else. */
const clientSaying = (toReady: string): TmaxClient => ({
  eval: (expr: string): TaskEither<TmaxUseError, string> =>
    TaskEither.right<string, TmaxUseError>(expr.trim() === "(+ 1 1)" ? toReady : ""),
} as unknown as TmaxClient);

/** Round 6 (F-132): the REAL spawn, with the child it started handed to a watcher the moment it
 *  is there — before readiness, before the stop. The real spawn is read from the module by name:
 *  on a tree that does not export it the row fails HERE, outside the ledger. */
const spawnWatched = (watch: (child: ChildProcessWithoutNullStreams) => void): InstanceDeps["spawnDaemon"] => {
  if (realSpawn === undefined) throw new Error("this tree does not export the real spawn (round 6): the row cannot watch the child it starts");
  const spawn = realSpawn;
  return (spec) => TaskEither.from(async () => {
    const got = await spawn(spec).run();
    if (Either.isRight(got)) watch(got.right);
    return got;
  });
};

/** Round 6 (F-130; the coach's MEMBER-5): what the REAL stop answers for a DOUBLE — a child with
 *  no daemon behind it, so the quit cannot go through and the kill ends it. The daemon is gone
 *  (no mark: no survival), what the stop could not do is said TYPED as a failure of the stop, and
 *  nothing else is said. A row that judges something else reads the answer so — it never expects
 *  a clean Right over a quit that was not delivered. A clean Right is the answer of a REAL daemon
 *  that was asked to quit (the rows of the real rows, and `endedByTheQuit`). */
const stoppedByTheKill = (closed: Answer | undefined): boolean =>
  closed !== undefined && Either.isLeft(closed) && !isDaemonStillThere(closed.left)
  && (closed.left.leftBehind ?? []).length > 0 && (closed.left.leftBehind ?? []).every((failure) => failure.kind === "stopFailed");

/** MEASURED on 2026-12-19 (a real daemon of the harness, macOS, Bun 1.4.5; the close answered in
 *  213 ms): after `(editor-quit)` the child ends with code 0 and NO signal. A daemon that was killed
 *  ends with a signal, and one whose quit was never delivered has no exit to show for the quit. */
const endedByTheQuit = (exit: readonly { readonly code: number | null; readonly signal: string | null }[]): boolean =>
  exit.length === 1 && exit[0]!.code === 0 && exit[0]!.signal === null;

type ChildDouble = ChildProcessWithoutNullStreams & { readonly seenAtExit: () => boolean[] };

/** A child double with NULLABLE exit fields and real exit events (round 1, F-3). An EXITING double
 *  also closes its socket: a daemon closes its socket before it exits (the rule the teardown's
 *  proof leans on, round 3, F-32) — the double does the same, by removing the file at exit.
 *
 *  - `exits-on-kill`: `kill()` ends it 300 ms later;
 *  - `exits-after-a-wait`: it ends 400 ms after somebody starts waiting for its exit (a clean quit);
 *  - `never`: `kill()` does nothing, and it never ends;
 *  - `already-exited`: it is over before the teardown comes.
 *  `seenAtExit()`: were the folders it watches still there when it exited? */
function childDouble(mode: "exits-on-kill" | "exits-after-a-wait" | "never" | "already-exited", watched: readonly string[] = [], socketFile?: string): ChildDouble {
  const bus = new EventEmitter();
  let seen: boolean[] | undefined;
  let armed = false;
  const child = {
    exitCode: mode === "already-exited" ? 0 : null,
    signalCode: null as string | null,
    killed: mode === "already-exited",
    kill: (): boolean => {
      child.killed = true;
      if (mode === "exits-on-kill") setTimeout(end, 300);
      return true;
    },
    on: (event: string, listener: (...args: unknown[]) => void) => bus.on(event, listener),
    once: (event: string, listener: (...args: unknown[]) => void) => {
      bus.once(event, listener);
      if (event === "exit" && mode === "exits-after-a-wait" && !armed) {
        armed = true;
        setTimeout(end, 400);
      }
      return child;
    },
    seenAtExit: () => seen ?? [],
  };
  const end = (): void => {
    seen = watched.map((folder) => existsSync(folder));
    // A daemon closes its socket before it exits: the double does the same.
    if (socketFile !== undefined) rmSync(socketFile, { force: true });
    child.signalCode = "SIGKILL";
    child.exitCode = null;
    bus.emit("exit", "SIGKILL", null);
  };
  return child as unknown as ChildDouble;
}

/** Put back what a row changed in the environment of the process. */
const putBack = (name: "HOME" | "TMPDIR" | "TMAX_LOG_PATH", before: string | undefined): void => {
  if (before === undefined) delete process.env[name];
  else process.env[name] = before;
};
/** A folder under the run that holds nothing of an account. */
const folderOf = (name: string): string => {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  return dir;
};
const inTheRun = (name: string): string => join(folderOf(name), "s");

/** A spawn that CANNOT start a daemon (round 3, F-34): it counts, and answers Left. A row that
 *  expects a launch to be REFUSED hands this to it — if the refusal regresses, the launch
 *  reaches the spawn and the row fails on its count, and no real daemon is ever acquired by a
 *  row that meant to see a refusal. (Found the hard way: five real daemons were left running on
 *  the sockets of these rows by the passes in which the refusal did not hold.) */
const cannotSpawn = (count: { attempts: number }): InstanceDeps["spawnDaemon"] => () => {
  count.attempts += 1;
  return TaskEither.left<TmaxUseError, ChildProcessWithoutNullStreams>(ErrorOf.subprocessFailed("the launch was to be refused before any spawn", "a spawn that cannot start one"));
};

/** An answer of the lifecycle: what `launch` or `close` answered. */
type Answer = Either<TmaxUseError, unknown>;

/** What the fixtures of this file saw of the lifecycle (#506, round 4, F-61): the sockets of
 *  daemons that may STILL BE THERE — their exit was not established: a launch or a close that
 *  answered with the mark, or that rejected — and the failures no row judged. */
interface Ledger {
  readonly survivors: string[];
  readonly failures: string[];
  /** Round 6 (F-131): what may own a daemon NOW. An entry is written BEFORE the thing begins — a
   *  launch, a close, a holder, a run of the real runner — and leaves only when an answer that
   *  SETTLED establishes the disposal. A handle a row acquired and never closed is on it too. */
  readonly unresolved: string[];
  /** Round 6 (the coach, MEMBER-3): what a marked answer SAID, beside the socket it keeps. */
  readonly said: string[];
}
const newLedger = (): Ledger => ({ survivors: [], failures: [], unresolved: [], said: [] });
/** The ledger of the file. The end of it removes nothing over a survivor or over anything unresolved, and fails on a failure. */
const ledger: Ledger = newLedger();
const drop = (from: string[], entry: string): void => {
  const at = from.indexOf(entry);
  if (at >= 0) from.splice(at, 1);
};
/** Every entry a predicate names leaves the list — for a row that disposed of what they stood for. */
const dropWhere = (from: string[], named: (entry: string) => boolean): void => {
  for (let at = from.length - 1; at >= 0; at--) if (named(from[at]!)) from.splice(at, 1);
};

const whyText = (error: unknown): string => (error instanceof Error ? error.message : String(error));
const sleep = (ms: number): Promise<void> => new Promise((wait) => setTimeout(wait, ms));

/** Read the answer of a launch or of a close FOR the fixtures, before any assertion of a row
 *  (round 4, F-61, F-72, F-73). Nothing here throws, so the failure of a row is never displaced.
 *  An answer that REJECTED (it threw) is an exit nobody confirmed: the socket is a survivor. An
 *  answer that carries the mark is one too. A CLOSE that failed ordinarily, which no row of this
 *  file asks for, is written down, and the end of the file fails on it; a LAUNCH that failed is
 *  the row's to judge (`launchReal` tells it). The caller reads the answer itself. */
async function settled(socketPath: string, what: "launch" | "close", answer: () => Promise<Answer>, where: Ledger = ledger): Promise<{ readonly answer: Answer | undefined; readonly said: string | undefined }> {
  // Round 6, F-131: the call is on the ledger BEFORE it begins. A file that ends while it is still
  // in flight — a row killed by its limit of time — finds it there, and removes nothing.
  const inFlight = `the ${what} on ${socketPath}, still in flight`;
  where.unresolved.push(inFlight);
  let got: Answer;
  try {
    got = await answer();
  } catch (error) {
    const said = `the ${what} on ${socketPath} rejected: ${whyText(error)}`;
    where.survivors.push(socketPath);
    where.said.push(said);
    where.failures.push(said);
    return { answer: undefined, said };
  } finally {
    drop(where.unresolved, inFlight);
  }
  if (Either.isLeft(got)) {
    if (isDaemonStillThere(got.left)) {
      where.survivors.push(socketPath);
      // Round 6 (MEMBER-3): what the mark came with is kept too — a row that clears its handle in a
      // `finally` never reads this answer; the end of the file says it.
      where.said.push(`the ${what} on ${socketPath} says its daemon is still there: ${describeTmaxUseError(got.left)}`);
    }
    // A CLOSE that failed ordinarily is the fixture's to say: no row of this file asks for one.
    // A LAUNCH that failed is the row's to judge — `launchReal` tells it.
    else if (what === "close") where.failures.push(`the close on ${socketPath} failed and no row judged it: ${describeTmaxUseError(got.left)}`);
  }
  return { answer: got, said: undefined };
}

/** Name a socket in the claim of retention BEFORE a real daemon is acquired on it (round 4, F-75). */
function claim(socketPath: string): void {
  const runDir = runDirOfTheWrapper();
  if (runDir !== undefined) claimRetention(runDir, `${basename(import.meta.url)} launches a daemon on ${socketPath}`);
}

/** Launch a REAL daemon for a row (round 4, F-61, F-72). The socket is claimed first, and the
 *  answer is settled before the row sees it: a daemon that may still be there is on the ledger
 *  before anything is asserted — a row that then throws, on its expectation or on an assertion,
 *  cannot lose it. A launch that did not answer an instance is an error of the row. */
async function launchReal(socketPath: string, opts: InstanceOptions = { socketPath }, deps: Partial<InstanceDeps> | undefined = undefined, where: Ledger = ledger): Promise<TmaxInstance> {
  claim(socketPath);
  // Round 5, F-94: the socket a row GIVES in `opts` is the one the launch gets — a relative one
  // on purpose in the row of F-58 — while the ledger knows it by its absolute name.
  const { answer, said } = await settled(socketPath, "launch", () => TmaxInstance.launch(opts.socketPath === undefined ? { ...opts, socketPath } : opts, deps).run(), where);
  if (answer === undefined || Either.isLeft(answer)) {
    throw new Error(`the daemon of the harness did not start: ${said ?? describeTmaxUseError((answer as { left: TmaxUseError }).left)}`);
  }
  // Round 6, F-131: from here a daemon is there behind a handle. It is on the ledger until the
  // answer of its close settles — a row that never closes it, or is killed before it does, leaves
  // it there, and the end of the file removes nothing and releases no claim.
  where.unresolved.push(handleOf(socketPath));
  return answer.right as TmaxInstance;
}

/** How the ledger names a handle a row acquired and has not closed. */
const handleOf = (socketPath: string): string => `the daemon launched on ${socketPath}, behind a handle nobody has closed`;

/** Close a real instance of a row and answer what the close said (round 3, F-26, F-43; round 4,
 *  F-73): `undefined` when there was no instance. The answer is on the ledger before the row
 *  reads it, so a row that clears its handle first loses nothing. */
async function closeReal(instance: TmaxInstance | undefined, where: Ledger = ledger): Promise<Answer | undefined> {
  if (instance === undefined) return undefined;
  try {
    return (await settled(instance.socketPath, "close", () => instance.close().run(), where)).answer;
  } finally {
    // The close settled (a survivor is on the ledger by its mark; a rejection by its error).
    drop(where.unresolved, handleOf(instance.socketPath));
  }
}

/** What the end of the file does with its root (#506, round 3, F-26; round 4, F-61): nothing is
 *  removed over a survivor — it is said, with its sockets; with no survivor the root is removed,
 *  and a failure no row judged fails the file (the daemons are gone there). Round 6: nothing is
 *  removed and no claim is released while ANYTHING is unresolved (F-131); what a marked answer
 *  said is said with them (MEMBER-3); a claim of the run directory of the wrapper that cannot be
 *  released is said too (MEMBER-4). */
function endOfFile(where: Ledger, rootOfTheRun: string, remove: (root: string) => void, runDir?: string): void {
  const mayBeThere = [...new Set([...where.survivors, ...where.unresolved])];
  if (mayBeThere.length > 0) {
    // Round 5 (F-116): what else was seen is said WITH them — a survivor hides no failure.
    const seen = [...where.said, ...where.failures];
    const withThem = seen.length > 0 ? `; and these were seen: ${[...new Set(seen)].join(" | ")}` : "";
    throw new Error(`daemons of these rows may still be running, or nobody knows what became of them; their folders are kept under ${rootOfTheRun}: ${mayBeThere.join(", ")}${withThem}`);
  }
  remove(rootOfTheRun);
  // What is said after the removal: a claim that could not be released FIRST, then every failure
  // no row judged — the one beside the others, none replacing another.
  const saidAfter = [
    ...(runDir !== undefined && !releaseRetention(runDir)
      ? [`the claim of retention could not be released: ${runDir} still carries ${retentionFileOf(runDir)} (the file names it; remove it by hand once nothing runs there)`]
      : []),
    ...where.failures,
  ];
  if (saidAfter.length > 0) throw new Error(saidAfter.join("\n"));
}

/** How long the end of a stale-socket holder is waited for (round 4, F-74). */
const HOLDER_EXIT_MS = 5000;

/** A listener that holds a socket file (round 6, the coach, MEMBER-2): on the ledger BEFORE it is
 *  spawned, and until its exit is CONFIRMED — or until it could not start at all. Its wait for the
 *  bind and the wait for its exit were both uncovered: a file that ended in either found no entry. */
function staleSocketHolder(socketPath: string, where: Ledger = ledger): { readonly child: ChildProcess; readonly exited: Promise<void> } {
  const entry = `the holder of the socket ${socketPath}`;
  where.unresolved.push(entry);
  const child = spawn("bun", ["-e", `require("node:net").createServer(() => {}).listen(${JSON.stringify(socketPath)}, () => process.stdout.write("up\\n")); setInterval(() => {}, 1000);`], { stdio: ["ignore", "pipe", "ignore"] });
  // Round 4, F-74: its exit is registered at the SPAWN.
  const exited = new Promise<void>((done) => child.once("exit", () => { drop(where.unresolved, entry); done(); }));
  child.once("error", () => drop(where.unresolved, entry));
  return { child, exited };
}

/** Round 6 (F-127, MEMBER-1): a run through the REAL runner is on the ledger before it begins,
 *  and leaves it when its result SETTLED says no daemon survived. The socket of such a run is the
 *  runner's own: a survival is read from the step that says it, BEFORE any assertion of the row
 *  can fail; a run that rejects leaves its entry where it is. */
async function throughTheRunner<T extends { readonly steps: readonly { readonly name: string; readonly details: readonly string[] }[] }>(run: () => Promise<T>): Promise<T> {
  const entry = "a run of the real runner (its socket is the runner's own)";
  ledger.unresolved.push(entry);
  let result: T;
  try {
    result = await run();
  } catch (error) {
    ledger.failures.push(`the run of the real runner rejected: ${whyText(error)}`);
    throw error;
  }
  drop(ledger.unresolved, entry);
  for (const step of result.steps) {
    if (step.name === "the daemon did not exit") ledger.survivors.push(`a daemon of the real runner, which did not exit (${step.details.join(" ")})`);
  }
  return result;
}

/** Round 7 (a LOW finding of the verdict of 9): a saturated listener is a HOLDER of a socket — on
 *  the ledger before it is made, as `staleSocketHolder` does, until its exit is CONFIRMED.
 *  `closeSaturated` kills it and returns; a file killed in between left it running for a minute,
 *  burning a core, on its socket under the root. */
async function saturatedHolder(socketPath: string, scriptName: string, where: Ledger = ledger): Promise<SaturatedListener> {
  const entry = `the saturated listener on the socket ${socketPath}`;
  where.unresolved.push(entry);
  let full: SaturatedListener;
  try {
    full = await saturatedListener(socketPath, scriptName);
  } catch (error) {
    drop(where.unresolved, entry); // it never listened: the helper's own error says what became of it
    throw error;
  }
  full.child.once("exit", () => drop(where.unresolved, entry));
  full.child.once("error", () => drop(where.unresolved, entry));
  return full;
}

/** Stop a saturated listener of a row and WAIT for its exit. */
async function endSaturated(full: SaturatedListener): Promise<void> {
  const gone = new Promise<void>((done) => full.child.once("exit", () => done()));
  closeSaturated(full);
  await gone;
}

/** A SHORT private folder straight under the temp folder of the system, for a row whose socket
 *  name lsof must read (#380: 103 bytes at most) or that must stay under 100 bytes for the runner.
 *  Under the wrapper of the unit suite the folder of THIS file is past both lines (its temp folder
 *  is about 82 bytes long): a row that needs a short name makes its own, and is the same row in
 *  the suite and alone. */
const shortPrivateFolder = (prefix: string): string => mkdtempSync(prefix);

/** Remove a folder `shortPrivateFolder` made. The operand is CHECKED before anything is removed (the
 *  lesson of 2026-12-19 at 04:03): it is the folder THIS row made, under its own prefix, and nothing below it. */
const removeShortPrivateFolder = (folder: string, prefix: string): void => {
  if (!folder.startsWith(prefix) || folder.slice(prefix.length).includes("/")) throw new Error(`not a folder this row made: ${folder}`);
  rmSync(folder, { recursive: true, force: true });
};

/** Ask the holder of a stale socket to die and WAIT for its confirmed exit (round 4, F-74). A
 *  request to kill is not an exit: `exited` is the promise of its `exit` event, registered when
 *  it was spawned. `true`: it is gone. `false`: it is still there after `limitMs` — `retained` is
 *  told its socket, and nothing of it is removed by the caller. */
async function stopHolder(holder: { kill(signal?: NodeJS.Signals): boolean }, exited: Promise<void>, socketPath: string, retained: (socketPath: string) => void, limitMs: number = HOLDER_EXIT_MS): Promise<boolean> {
  try { holder.kill("SIGKILL"); } catch { /* gone already, or not ours to ask: the exit decides */ }
  let watch: ReturnType<typeof setTimeout> | undefined;
  const gone = await Promise.race([exited.then(() => true), new Promise<false>((wait) => { watch = setTimeout(() => wait(false), limitMs); })]);
  clearTimeout(watch);
  if (!gone) retained(socketPath);
  return gone;
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "tmax-506-home-"));
  account = join(root, "account");
  for (const dir of [join(account, ".config", "tmax", "workspaces"), join(account, ".config", "tmax", "snippets")]) {
    mkdirSync(dir, { recursive: true });
  }
  // The sentinels of the stand-in: what the home of an account holds.
  writeFileSync(join(account, ".config", "tmax", "init.tlisp"), `(defun ${FROM_INIT} () 42)\n`);
  writeFileSync(join(account, ".config", "tmax", "workspaces", "default.json"), "not json: a sentinel — a change of its bytes would be seen (a read would not: round 5, F-126)");
  writeFileSync(join(account, ".config", "tmax", "snippets", "sweep-506.txt"), "sentinel\n");
  writeFileSync(join(account, ".config", "tmax", "messages.log"), "the log of the account\n");
  writeFileSync(join(account, MARKER), "the account\n");
  // Round 4, F-75: BEFORE anything is acquired, the run directory of the wrapper of the unit
  // suite is claimed: a daemon this file cannot see gone keeps its folders under it, and the
  // wrapper must not remove them on its exit. The claim is released at the end, when nothing survived.
  const runDir = runDirOfTheWrapper();
  if (runDir !== undefined) claimRetention(runDir, `${basename(import.meta.url)} may keep a daemon under ${root}`);
});

afterAll(() => {
  if (root === undefined) return;
  // #506, round 3, F-26; round 4, F-61, F-75; round 6, F-131, MEMBER-4: a survivor — or anything
  // unresolved — keeps its folders, and with them the run directory of the wrapper that holds
  // them: the claim is released only when nothing may be there, and a release that fails is said.
  // A failure of the end at either of those two steps leaves the claim standing as it was.
  endOfFile(ledger, root, (rootOfTheRun) => rmSync(rootOfTheRun, { recursive: true, force: true }), runDirOfTheWrapper());
});

describe("#506: the daemon of the harness runs under a private HOME and TMPDIR", () => {
  test("C-2: with NO typed settings the daemon reads nothing of the configuration of the account and writes nothing under its home: its HOME is the private home, the init file of the stand-in does not run, the workspace and the log of the daemon are written under the instance, and no file of the stand-in changes", async () => {
    const socketPath = inTheRun("c2");
    const privateFolder = `${socketPath}-env`;
    const privateHome = `${socketPath}-env/home`;
    const workspaceFolder = `${socketPath}-ws`;
    expect(existsSync(privateFolder)).toBe(false);
    const before = tree(account);
    const homeOfTheRun = process.env.HOME;
    // The preload of the unit tests names a log for every process (`TMAX_LOG_PATH`): a sweep
    // names none. Taken away for this row, so the log of the daemon goes where its HOME says.
    const logOfTheRun = process.env.TMAX_LOG_PATH;
    let instance: TmaxInstance | undefined;
    try {
      // The harness process holds the home of the account (the stand-in) and types nothing:
      // `launch` is given no environment at all.
      process.env.HOME = account;
      delete process.env.TMAX_LOG_PATH;
      instance = await launchReal(socketPath);
      const ask = answerOf(instance);
      // (a) The HOME of the daemon is the private home: the marker of the stand-in is NOT found
      // through `~`… and a marker written under the private home IS.
      expect(notFoundThroughHome(await ask(NOT_THERE))).toBe(true);
      expect(existsSync(privateHome)).toBe(true);
      writeFileSync(join(privateHome, MARKER), "the private home\n");
      expect(await ask(NOT_THERE)).toBe("true");
      // (b) The init file of the stand-in did not run: the function it defines is not there.
      expect(initDidNotRun(await ask(`(${FROM_INIT})`))).toBe(true);
      // (c) A file is opened and saved, the workspace is saved, a message is written.
      // #504, landed on main in the night of the rebase of this branch: a daemon that NOBODY SEES
      // (started by a call, never with a frame) writes none of the saved workspace. A daemon of a
      // sweep is seen — its playbook works through a frame — so the row gives its daemon one, as a
      // playbook does: the door `connect-frame`, as the TUI does (the rows of #504).
      await instance.client.request("connect-frame", { clientType: "tui", clientName: "tmax-tui" }).run();
      const file = join(root, "a.md");
      writeFileSync(file, "hello\n");
      expect(await ask(`(find-file "${file}")`)).toContain("Opened");
      expect(await ask("(quick-save)")).toContain("Saved");
      expect(readFileSync(file, "utf8")).toBe("hello\n");
      await instance.client.request("workspace-save", {}).run();
      // (d) The workspace IS WRITTEN, in the folder of the instance: it holds the buffer opened.
      const workspaceFile = join(workspaceFolder, "default.json");
      expect(existsSync(workspaceFile)).toBe(true);
      expect(readFileSync(workspaceFile, "utf8")).toContain("a.md");
      // The log of the messages of the daemon IS WRITTEN, under ITS home: it holds the file it opened.
      const privateLog = join(privateHome, ".config", "tmax", "messages.log");
      expect(existsSync(privateLog)).toBe(true);
      expect(readFileSync(privateLog, "utf8")).toContain("a.md");
      // Nothing under the stand-in changed: not its log, not its workspace, no file, no folder.
      expect(tree(account)).toEqual(before);
      // The close: the folder of the instance goes with it — the private home of the daemon and of its client too.
      const closed = await closeReal(instance);
      instance = undefined;
      expect(closed !== undefined && Either.isRight(closed)).toBe(true);
      expect(existsSync(socketPath)).toBe(false);
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
      expect(tree(account)).toEqual(before);
    } finally {
      putBack("HOME", homeOfTheRun);
      putBack("TMAX_LOG_PATH", logOfTheRun);
      await closeReal(instance);
    }
  }, 90_000);

  test("C-4: through the REAL spawn: the private HOME wins over the harness process and over an environment that names it; what `launch` hands the daemon reaches it — its workspace folder too, the caller's wins", async () => {
    const socketPath = inTheRun("c4");
    const privateHome = `${socketPath}-env/home`;
    const workspaceOfTheRow = join(folderOf("c4-ws"), "workspaces");
    const logOfTheRow = join(root, "the-log-of-the-row.log");
    const homeOfTheRun = process.env.HOME;
    const tmpdirOfTheRun = process.env.TMPDIR;
    let instance: TmaxInstance | undefined;
    try {
      process.env.HOME = account;
      process.env.TMPDIR = root;
      // An environment given to `launch` names the two (the private ones must win), the log of
      // the daemon and its workspace folder (they must reach it: the caller's folder wins over the derived one).
      const opts: InstanceOptions = { socketPath, env: { HOME: join(root, "asked-by-a-caller"), TMPDIR: join(root, "asked-too"), TMAX_LOG_PATH: logOfTheRow, TMAX_WORKSPACE_DIR: workspaceOfTheRow } };
      instance = await launchReal(socketPath, opts);
      const ask = answerOf(instance);
      expect(notFoundThroughHome(await ask(NOT_THERE))).toBe(true);
      expect(existsSync(privateHome)).toBe(true);
      writeFileSync(join(privateHome, MARKER), "the private home\n");
      expect(await ask(NOT_THERE)).toBe("true");
      expect(initDidNotRun(await ask(`(${FROM_INIT})`))).toBe(true);
      // A frame, as a playbook gives one: since #504 a daemon that nobody sees writes none of the
      // saved workspace (the row of C-2 says it at length).
      await instance.client.request("connect-frame", { clientType: "tui", clientName: "tmax-tui" }).run();
      const file = join(root, "b.md");
      writeFileSync(file, "hello\n");
      expect(await ask(`(find-file "${file}")`)).toContain("Opened");
      await instance.client.request("workspace-save", {}).run();
      // The workspace is written where the CALLER said, not in the derived folder.
      expect(existsSync(join(workspaceOfTheRow, "default.json"))).toBe(true);
      expect(readFileSync(join(workspaceOfTheRow, "default.json"), "utf8")).toContain("b.md");
      expect(existsSync(join(`${socketPath}-ws`, "default.json"))).toBe(false);
      // What `launch` handed reached the daemon: its messages went to the file that was named.
      expect(statSync(logOfTheRow).size).toBeGreaterThan(0);
      const closed = await closeReal(instance);
      instance = undefined;
      expect(closed !== undefined && Either.isRight(closed)).toBe(true);
      // The private folder of the instance goes; a folder the caller owns stays.
      expect(existsSync(`${socketPath}-env`)).toBe(false);
      expect(existsSync(workspaceOfTheRow)).toBe(true);
    } finally {
      putBack("HOME", homeOfTheRun);
      putBack("TMPDIR", tmpdirOfTheRun);
      await closeReal(instance);
    }
  }, 90_000);

  test("C-1: the spawn is a recorder: the daemon is GIVEN a private HOME and TMPDIR (the folder of its client) whatever the harness process holds and whatever an environment names; the folder exists when the daemon is spawned; the caller's workspace folder wins; the folders survive until the daemon exits, and go after it", async () => {
    // No daemon is started: the recorder answers the spawn, makes the socket file so the launch
    // does not wait, and reads what it was given. The teardown is the REAL one, with a child
    // that ends 300 ms after it is killed.
    const socketPath = inTheRun("c1");
    const privateFolder = `${socketPath}-env`;
    const privateHome = `${socketPath}-env/home`;
    const workspaceFolder = `${socketPath}-ws`;
    const workspaceAsked = join(folderOf("c1-ws"), "workspaces");
    let given: Record<string, string> | undefined;
    let folderAtTheSpawn: boolean | undefined;
    let double: ChildDouble | undefined;
    const homeOfTheRun = process.env.HOME;
    const tmpdirOfTheRun = process.env.TMPDIR;
    try {
      // The harness process holds other folders (a stand-in for the home of an account), and types nothing else.
      process.env.HOME = account;
      process.env.TMPDIR = root;
      const launched = await TmaxInstance.launch(
        // An environment given to `launch` names the two: the private ones win. It names a
        // workspace folder: that one is the caller's.
        { socketPath, env: { SWEEP_506_ASKED: "yes", HOME: join(root, "asked-by-a-caller"), TMPDIR: join(root, "asked-too"), TMAX_WORKSPACE_DIR: workspaceAsked } },
        {
          spawnDaemon: (spec) => {
            given = spec.env;
            folderAtTheSpawn = existsSync(privateHome) && existsSync(privateFolder);
            mkdirSync(workspaceFolder, { recursive: true });
            writeFileSync(socketPath, "");
            double = childDouble("exits-on-kill", [privateFolder, workspaceFolder], socketPath);
            return TaskEither.right(double);
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      expect(given).toBeDefined();
      expect(given!.HOME).toBe(privateHome);
      expect(given!.TMPDIR).toBe(privateFolder);
      expect(given!.TMAX_WORKSPACE_DIR).toBe(workspaceAsked);
      expect(given!.SWEEP_506_ASKED).toBe("yes");
      expect(folderAtTheSpawn).toBe(true);
      // The real teardown: it waits for the exit of the daemon, and the folders go only then.
      const closed = await launched.right.close().run();
      // Round 6 (F-130, the coach's MEMBER-5): behind a DOUBLE there is no daemon, so the quit
      // cannot go through — the real stop says so, typed; the daemon is gone and the kill is not a survival.
      expect(stoppedByTheKill(closed)).toBe(true);
      expect(double!.seenAtExit()).toEqual([true, true]);
      expect(existsSync(socketPath)).toBe(false);
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
    } finally {
      putBack("HOME", homeOfTheRun);
      putBack("TMPDIR", tmpdirOfTheRun);
    }
  }, 30_000);

  test("C-1: after a clean quit (the socket is gone and the daemon ends a moment later) the teardown waits for its exit; the folders survive until then and go after", async () => {
    const socketPath = inTheRun("c1-quit");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    let double: ChildDouble | undefined;
    try {
      const launched = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            mkdirSync(workspaceFolder, { recursive: true });
            writeFileSync(socketPath, "");
            double = childDouble("exits-after-a-wait", [privateFolder, workspaceFolder], socketPath);
            return TaskEither.right(double);
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      // The daemon closed its socket and is on its way out: it ends when the wait begins.
      rmSync(socketPath);
      const closed = await launched.right.close().run();
      // Round 6 (the coach's MEMBER-5): this row used to expect a clean Right over a quit that
      // could not go through (nothing listens behind the double). The real stop keeps that failure
      // typed now; what THIS row judges is the wait for the exit and the folders after it.
      expect(stoppedByTheKill(closed)).toBe(true);
      expect(double!.seenAtExit()).toEqual([true, true]);
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
    } finally {
      rmSync(privateFolder, { recursive: true, force: true });
      rmSync(workspaceFolder, { recursive: true, force: true });
    }
  }, 30_000);

  test("C-1: a daemon that does NOT exit is said to be still there: the teardown answers it, and the daemon's folders — with what was planted in them — are kept byte for byte (round 2, F-16)", async () => {
    const socketPath = inTheRun("c1-stuck");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    const launched = await TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => {
          mkdirSync(workspaceFolder, { recursive: true });
          mkdirSync(join(privateFolder, "home"), { recursive: true });
          writeFileSync(socketPath, "");
          // What a daemon that runs leaves in its folders: the seed the row reads back.
          writeFileSync(join(workspaceFolder, "default.json"), "the workspace of a living daemon\n");
          writeFileSync(join(privateFolder, "home", "sweep-506.log"), "the log of a living daemon\n");
          return TaskEither.right(childDouble("never"));
        },
        makeClient: () => clientSaying("2"),
      },
    ).run();
    if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
    // The daemon did not close its socket (the double has no close): everything it holds is kept.
    const closed = await launched.right.close().run();
    expect(Either.isLeft(closed)).toBe(true);
    if (Either.isRight(closed)) throw new Error("unreachable");
    if (closed.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(closed.left)}`);
    expect(closed.left.daemonStillRunning).toBe(true);
    // Kept, with their contents: the socket, the private folder and the workspace folder.
    expect(existsSync(socketPath)).toBe(true);
    expect(readFileSync(join(workspaceFolder, "default.json"), "utf8")).toBe("the workspace of a living daemon\n");
    expect(readFileSync(join(privateFolder, "home", "sweep-506.log"), "utf8")).toBe("the log of a living daemon\n");
    // F-14 and F-19: a SECOND launch on this socket refuses: a daemon answers on it. A child
    // double cannot be pinged (a file at the path answers nothing, and rightly so), so the row
    // plants a REAL listener at the path: what the sweep-up's ping is for.
    // The double wrote a FILE at the path; a listener binds a socket there, so the file goes
    // first. The listener SPEAKS THE PROTOCOL: a plain listener accepts the connection and then
    // says nothing, and the probe's ping times out and answers false (measured, 3 s: a false
    // "nothing is there" on exactly the case the row is about).
    rmSync(socketPath, { force: true });
    const listener = createServer((peer) => {
      peer.setEncoding("utf8");
      let buffered = "";
      peer.on("data", (chunk: string) => {
        buffered += chunk;
        let eol: number;
        while ((eol = buffered.indexOf("\n")) !== -1) {
          const line = buffered.slice(0, eol);
          buffered = buffered.slice(eol + 1);
          if (!line.includes('"ping"')) continue;
          let id: unknown = null;
          try { id = (JSON.parse(line) as { id?: unknown }).id ?? null; } catch { /* not JSON: nothing to answer */ }
          peer.write(JSON.stringify({ jsonrpc: "2.0", id, result: { status: "running", server: "tmax" } }) + "\n");
        }
      });
    });
    await new Promise<void>((resolve) => listener.listen(socketPath, () => resolve()));
    // Both refusals are judged with a spawn that CANNOT start a daemon (round 3, F-34): a
    // refusal that regressed fails on the count, and never acquires a real child.
    const spawn = { attempts: 0 };
    const speaking = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn(spawn) }).run();
    listener.close();
    expect(Either.isLeft(speaking)).toBe(true);
    if (Either.isRight(speaking)) throw new Error("unreachable");
    if (speaking.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(speaking.left)}`);
    expect(speaking.left.daemonStillRunning).toBe(true);
    // ... and a listener that accepts and SAYS NOTHING (a wedged daemon) is refused too: three
    // seconds of silence is not absence (round 3, F-32). The sweep-up must not read its own
    // timeout as a proof.
    rmSync(socketPath, { force: true });
    const silent = createServer((peer) => { peer.destroySoon(); }); // accepts, never answers
    await new Promise<void>((resolve) => silent.listen(socketPath, () => resolve()));
    const wedged = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn(spawn) }).run();
    silent.close();
    expect(Either.isLeft(wedged)).toBe(true);
    if (Either.isRight(wedged)) throw new Error("unreachable");
    if (wedged.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(wedged.left)}`);
    expect(wedged.left.daemonStillRunning).toBe(true);
    // Neither refusal reached a spawn.
    expect(spawn.attempts).toBe(0);
    // The refusal happened BEFORE the folders: the daemon's work is read back, byte for byte.
    expect(existsSync(workspaceFolder)).toBe(true);
    expect(readFileSync(join(workspaceFolder, "default.json"), "utf8")).toBe("the workspace of a living daemon\n");
    expect(readFileSync(join(privateFolder, "home", "sweep-506.log"), "utf8")).toBe("the log of a living daemon\n");
    // F-20: the SECOND close of the same handle answers what the first said, and stops nobody
    // again: a successor on this socket is never sent a quit by a handle whose daemon is gone.
    const again = await launched.right.close().run();
    expect(again).toEqual(closed);
    // The row ends: what it planted goes only here, AFTER the assertions.
    try { listener.close(); } catch { /* already closed */ }
    rmSync(socketPath, { force: true });
    rmSync(privateFolder, { recursive: true, force: true });
    rmSync(workspaceFolder, { recursive: true, force: true });
  }, 60_000);

  test("C-1: a handle whose daemon is GONE never stops a successor on the same socket (round 2, F-20): the second close answers the first and sends no quit", async () => {
    const socketPath = inTheRun("f20");
    const quits: number[] = [];
    try {
      // A: a daemon that ends on a kill. Its handle is closed; then a successor B takes the socket.
      const a = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            writeFileSync(socketPath, "");
            return TaskEither.right(childDouble("exits-on-kill", [], socketPath));
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(a)) throw new Error(`A did not start: ${JSON.stringify(a.left)}`);
      const first = await a.right.close().run();
      expect(stoppedByTheKill(first)).toBe(true); // round 6: a double, so the quit is said failed, typed
      // B: a successor on the same path, whose quit is counted.
      const b = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            writeFileSync(socketPath, "");
            return TaskEither.right(childDouble("already-exited"));
          },
          stopDaemon: (child) => {
            if (child !== null) quits.push(1);
            return TaskEither.right(undefined);
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(b)) throw new Error(`B did not start: ${JSON.stringify(b.left)}`);
      // A is closed a second time: it answers what its first close said, and stops nobody.
      const second = await a.right.close().run();
      // Round 6: the answer is the one the FIRST close gave — the same typed answer, whatever it was.
      expect(second).toEqual(first);
      expect(quits).toEqual([]); // B was not touched
      expect(existsSync(socketPath)).toBe(true); // B's socket stands
      await b.right.close().run();
    } finally {
      rmSync(socketPath, { force: true });
      rmSync(`${socketPath}-env`, { recursive: true, force: true });
      rmSync(`${socketPath}-ws`, { recursive: true, force: true });
    }
  }, 30_000);

  test("C-1: a FIRST-AND-LATE close never touches a successor (round 3, F-33): A's daemon exits by itself, B takes the path, A is closed for the first time — A sends no quit, removes nothing", async () => {
    const socketPath = inTheRun("f33");
    const seed = "the successor's work\n";
    try {
      // A: a daemon that started and then exited by itself (the launch saw the socket, the eval
      // answered, the daemon is gone: the earliest exit there is).
      const a = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            writeFileSync(socketPath, "");
            return TaskEither.right(childDouble("already-exited"));
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(a)) throw new Error(`A did not start: ${JSON.stringify(a.left)}`);
      // B: a successor that answers on the path — a REAL protocol-speaking listener, so the
      // proof the close asks for (nobodyListens) has something to find. The file A's spawn
      // wrote goes first: a listener binds a SOCKET there (a file at the path is EADDRINUSE).
      rmSync(socketPath, { force: true });
      const listener = createServer((peer) => {
        peer.setEncoding("utf8");
        let buffered = "";
        peer.on("data", (chunk: string) => {
          buffered += chunk;
          let eol: number;
          while ((eol = buffered.indexOf("\n")) !== -1) {
            const line = buffered.slice(0, eol);
            buffered = buffered.slice(eol + 1);
            if (!line.includes('"ping"')) continue;
            let id: unknown = null;
            try { id = (JSON.parse(line) as { id?: unknown }).id ?? null; } catch { /* not JSON: nothing to answer */ }
            peer.write(JSON.stringify({ jsonrpc: "2.0", id, result: { status: "running", server: "tmax" } }) + "\n");
          }
        });
      });
      await new Promise<void>((resolve) => listener.listen(socketPath, () => resolve()));
      mkdirSync(join(`${socketPath}-ws`), { recursive: true });
      writeFileSync(join(`${socketPath}-ws`, "default.json"), seed);
      // A's FIRST close, when B owns the path: nothing of B is touched — no quit, no removal.
      const closed = await a.right.close().run();
      // B's socket file stands while B's listener is open (read BEFORE listener.close(): node
      // removes the file when a listener closes).
      const bSocketStands = existsSync(socketPath);
      listener.close();
      expect(Either.isLeft(closed)).toBe(true);
      if (Either.isRight(closed)) throw new Error("unreachable");
      if (closed.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(closed.left)}`);
      expect(closed.left.daemonStillRunning).toBe(true);
      // NOTHING of the path is touched: B's socket stood, B's work reads back, and A's own
      // folders stand too — the refusal is wholesale (the sweep-up of A never ran).
      expect(bSocketStands).toBe(true);
      expect(readFileSync(join(`${socketPath}-ws`, "default.json"), "utf8")).toBe(seed);
      expect(existsSync(`${socketPath}-env`)).toBe(true);
    } finally {
      rmSync(socketPath, { force: true });
      rmSync(`${socketPath}-env`, { recursive: true, force: true });
      rmSync(`${socketPath}-ws`, { recursive: true, force: true });
    }
  }, 30_000);

  test("C-1: the sweep-up of a launch refuses a socket a daemon still ANSWERS on, through the REAL teardown (round 2, F-14): the ping decides, nothing is removed", async () => {
    // A REAL daemon answers on the socket; a launch on the same path must refuse, and its
    // sweep-up must leave the daemon's folders — the private home of the account is the stand-in,
    // so what the daemon wrote there is the account's to lose: the refusal keeps it.
    const socketPath = inTheRun("f14-real");
    const homeOfTheRun = process.env.HOME;
    let instance: TmaxInstance | undefined;
    try {
      process.env.HOME = account;
      instance = await launchReal(socketPath);
      const sentinel = join(`${socketPath}-ws`, "default.json");
      expect(existsSync(sentinel)).toBe(true);
      const before = readFileSync(sentinel, "utf8");
      // A launch on the same socket: the sweep-up finds a daemon that answers and refuses. The
      // spawn cannot start a daemon (round 3, F-34): a regressed refusal acquires nothing.
      const spawn = { attempts: 0 };
      const second = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn(spawn) }).run();
      expect(Either.isLeft(second)).toBe(true);
      if (Either.isRight(second)) throw new Error("unreachable");
      if (second.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(second.left)}`);
      expect(second.left.daemonStillRunning).toBe(true);
      expect(second.left.message).toContain("still running");
      expect(spawn.attempts).toBe(0);
      // The daemon of the first instance stands: its workspace is what it was.
      expect(readFileSync(sentinel, "utf8")).toBe(before);
      expect(existsSync(`${socketPath}-env`)).toBe(true);
    } finally {
      putBack("HOME", homeOfTheRun);
      await closeReal(instance);
    }
  }, 90_000);

  test("C-1: the sweep-up of a launch removes the remains of a daemon that is GONE (its socket file is gone: the proof of absence is ENOENT): the launch goes on and succeeds (round 2, F-14, the other side)", async () => {
    const socketPath = inTheRun("f14-gone");
    // Round 3, F-32: the sweep-up acts on a PROOF of absence. The remains it sweeps here are those
    // whose socket file is GONE (ENOENT). A regular FILE at the path is ENOTSOCK — a proof too,
    // since no socket can be bound over it (the row of the proof sweeps it; round 7 corrected this
    // comment, which said the contrary).
    mkdirSync(dirname(socketPath), { recursive: true });
    writeFileSync(`${socketPath}-ws`, "the workspace folder of a dead daemon\n");
    // This launch is MEANT to go on and start a REAL daemon (the proof said ENOENT): the row
    // closes it, and a daemon it cannot see gone is remembered (round 3, F-26, F-43).
    let instance: TmaxInstance | undefined;
    try {
      instance = await launchReal(socketPath, { socketPath }, { makeClient: () => clientSaying("2") });
      // The launch made its own workspace folder (the planted FOLDER of a dead daemon is gone).
      expect(existsSync(join(`${socketPath}-ws`, "default.json"))).toBe(true);
      expect(statSync(`${socketPath}-ws`).isDirectory()).toBe(true);
    } finally {
      await closeReal(instance);
    }
  }, 60_000);
});

describe("#506: a launch keeps what it made only when it succeeds", () => {
  test("C-1: a spawn that FAILS leaves no folder of the instance behind, and the error of the launch is the error of the spawn", async () => {
    const socketPath = inTheRun("l-spawn");
    let stops = 0;
    const launched = await TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => TaskEither.left<TmaxUseError, ChildProcessWithoutNullStreams>(ErrorOf.subprocessFailed("no daemon today", "recorder")),
        stopDaemon: () => { stops += 1; return TaskEither.right(undefined); },
        makeClient: () => clientSaying("2"),
      },
    ).run();
    expect(Either.isLeft(launched)).toBe(true);
    if (Either.isRight(launched)) throw new Error("unreachable");
    expect(launched.left._tag).toBe("SubprocessFailed");
    expect(existsSync(`${socketPath}-env`)).toBe(false);
    expect(existsSync(`${socketPath}-ws`)).toBe(false);
    // No child was acquired: the teardown is not asked to stop one (the stale sweep-up without a child is not a stop).
    expect(stops).toBeLessThanOrEqual(1);
  }, 30_000);

  test("C-1: a daemon that never ANSWERS is stopped — exactly once, the child that was acquired — and BOTH folders it made go, with a recorder for the stop and with the real teardown; the error of the launch says why it did not answer", async () => {
    // Round 3, F-37, F-50, F-51: both folders are SEEDED on every acquired-child spawn (an
    // uncreated folder would make its absence prove no rollback), every scenario and every
    // attempt has a path of its own, and the rollback is read right after each failed launch.
    const scenarios = [["the socket never appears", undefined], ["it answers something else", "nope"]] as const;
    for (const [what, ready] of scenarios) {
      for (const stop of ["a recorder", "the real teardown"] as const) {
        const name = `${ready === undefined ? "l-no-socket" : "l-bad-answer"}-${stop === "a recorder" ? "rec" : "real"}`;
        const socketPath = inTheRun(name);
        const privateFolder = `${socketPath}-env`;
        const workspaceFolder = `${socketPath}-ws`;
        const stops: unknown[] = [];
        let double: ChildDouble | undefined;
        let atTheSpawn: boolean[] = [];
        const launched = await TmaxInstance.launch(
          { socketPath },
          {
            spawnDaemon: () => {
              // What a daemon makes as it starts — whether or not its socket ever appears.
              mkdirSync(join(privateFolder, "home"), { recursive: true });
              writeFileSync(join(privateFolder, "home", "sweep-506.log"), "planted\n");
              mkdirSync(workspaceFolder, { recursive: true });
              writeFileSync(join(workspaceFolder, "default.json"), "planted\n");
              if (ready !== undefined) writeFileSync(socketPath, ""); // the socket comes; the answer is wrong
              double = childDouble("already-exited");
              atTheSpawn = [existsSync(privateFolder), existsSync(workspaceFolder)];
              return TaskEither.right(double);
            },
            ...(stop === "a recorder"
              ? { stopDaemon: (child: ChildProcessWithoutNullStreams | null): TaskEither<TmaxUseError, void> => { if (child !== null) stops.push(child); return TaskEither.right(undefined); } }
              : {}),
            makeClient: () => clientSaying(ready ?? "2"),
            readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
          },
        ).run();
        expect(Either.isLeft(launched)).toBe(true);
        if (Either.isRight(launched)) throw new Error(`unreachable (${what}, ${stop})`);
        expect(launched.left._tag).toBe("DaemonNotResponsive");
        expect(launched.left.message).toContain(ready === undefined ? "socket not yet present" : "(+ 1 1) returned");
        // Both folders WERE there when the daemon was acquired…
        expect(atTheSpawn).toEqual([true, true]);
        if (stop === "a recorder") expect(stops).toEqual([double]);
        // …and the rollback of the launch removed them, whatever its stop did or did not do.
        expect(existsSync(privateFolder)).toBe(false);
        expect(existsSync(workspaceFolder)).toBe(false);
        // And so is the socket file of the "socket came" case: the launch releases the whole
        // path itself (round 3, F-35), whatever its stop did or did not remove.
        expect(existsSync(socketPath)).toBe(false);
        rmSync(socketPath, { force: true });
        void what;
      }
    }
  }, 90_000);

  test("C-1: a launch that throws after the daemon was started (the client cannot be made, the wait cannot be run) unwinds as the others: the child is stopped once and the folders go", async () => {
    for (const [name, deps] of [
      ["the client cannot be made", { makeClient: (): TmaxClient => { throw new Error("no client today"); } }],
      ["the wait throws", { makeClient: (): TmaxClient => ({ eval: (): TaskEither<TmaxUseError, string> => { throw new Error("the wait broke"); } } as unknown as TmaxClient) }],
    ] as const) {
      const socketPath = inTheRun(name === "the client cannot be made" ? "l-client" : "l-wait");
      const stops: unknown[] = [];
      let double: ChildDouble | undefined;
      const privateFolder = `${socketPath}-env`;
      const workspaceFolder = `${socketPath}-ws`;
      let atTheSpawn: boolean[] = [];
      const launched = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            // Both folders are seeded: what a daemon makes as it starts (round 3, F-37).
            mkdirSync(join(privateFolder, "home"), { recursive: true });
            writeFileSync(join(privateFolder, "home", "sweep-506.log"), "planted\n");
            mkdirSync(workspaceFolder, { recursive: true });
            writeFileSync(join(workspaceFolder, "default.json"), "planted\n");
            writeFileSync(socketPath, "");
            double = childDouble("already-exited");
            atTheSpawn = [existsSync(privateFolder), existsSync(workspaceFolder)];
            return TaskEither.right(double);
          },
          stopDaemon: (child) => { if (child !== null) stops.push(child); return TaskEither.right(undefined); },
          ...deps,
          readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
        },
      ).run();
      expect(Either.isLeft(launched)).toBe(true);
      if (Either.isRight(launched)) throw new Error("unreachable");
      expect(launched.left._tag).toBe("DaemonNotResponsive");
      expect(launched.left.message).toContain("the launch failed");
      expect(stops).toEqual([double]);
      // Both folders WERE there when the daemon was acquired…
      expect(atTheSpawn).toEqual([true, true]);
      // …and the rollback removed them, seeds and all — said before any cleanup of the row.
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
      expect(existsSync(socketPath)).toBe(false);
    }
  }, 30_000);

  test("C-1: through the REAL spawn, a spawn that fails (no such folder to start in) answers at once and leaves no private folder", async () => {
    const socketPath = inTheRun("l-real-spawn");
    let instance: TmaxInstance | undefined;
    try {
      // Round 3, F-44; round 4, F-72: the answer of the launch reaches the ledger BEFORE this
      // row judges its expectation — a daemon the spawn started all the same is closed, and a
      // daemon that may be there is kept, whatever the row fails on next.
      instance = await launchReal(socketPath, { socketPath, cwd: join(root, "no-such-folder") });
      throw new Error(`the spawn succeeded where no folder is: ${instance.socketPath}`);
    } catch (error) {
      expect(whyText(error)).toContain("spawn failed");
      expect(existsSync(`${socketPath}-env`)).toBe(false);
      expect(existsSync(`${socketPath}-ws`)).toBe(false);
    } finally {
      await closeReal(instance);
    }
  }, 30_000);

  test("C-1: what cannot be made ready is not spawned over: an old socket file that cannot be removed, a folder in its place, a folder of a former instance that cannot go — the launch fails and nothing is started", async () => {
    if (process.getuid?.() === 0) return; // root removes anything: the third case cannot be made
    // (1) A regular file where the socket's folder should be.
    const notAFolder = join(root, "not-a-folder");
    writeFileSync(notAFolder, "a file\n");
    // (2) A directory where the socket file should be.
    const socketOfADirectory = join(folderOf("p-dir"), "s");
    mkdirSync(socketOfADirectory);
    // (3) A workspace folder of a former instance that cannot be removed.
    const socketOfAStuckFolder = inTheRun("p-stuck");
    const stuck = join(`${socketOfAStuckFolder}-ws`, "stuck");
    mkdirSync(stuck, { recursive: true });
    writeFileSync(join(stuck, "x"), "x\n");
    chmodSync(stuck, 0o500);
    try {
      for (const socketPath of [join(notAFolder, "s"), socketOfADirectory, socketOfAStuckFolder]) {
        let spawns = 0;
        // The REAL sweep-up judges each case (no recorder for the stop): the proof lets it act,
        // and what it cannot release is said — never spawned over.
        const launched = await TmaxInstance.launch(
          { socketPath },
          {
            spawnDaemon: () => { spawns += 1; return TaskEither.left<TmaxUseError, ChildProcessWithoutNullStreams>(ErrorOf.subprocessFailed("never reached", "recorder")); },
            makeClient: () => clientSaying("2"),
          },
        ).run();
        expect(Either.isLeft(launched)).toBe(true);
        if (Either.isRight(launched)) throw new Error("unreachable");
        expect(launched.left.message).toMatch(/could not be (removed|made ready)|left behind/);
        expect(launched.left.message).not.toContain("never reached");
        expect(spawns).toBe(0);
      }
    } finally {
      chmodSync(stuck, 0o700);
    }
  }, 30_000);

  test("C-1: after the exit, a folder of the instance that cannot be removed is SAID (the teardown is not a success), and the other one is still removed", async () => {
    if (process.getuid?.() === 0) return; // root removes anything: the case cannot be made
    const socketPath = inTheRun("t-stuck-folder");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    // The launch succeeds on a clean folder.
    const launched = await TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => {
          mkdirSync(workspaceFolder, { recursive: true });
          writeFileSync(socketPath, "");
          return TaskEither.right(childDouble("already-exited", [], socketPath));
        },
        makeClient: () => clientSaying("2"),
      },
    ).run();
    if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
    // The daemon exited: it closed its socket (the rule the proof leans on). The double's file
    // stands until its exit event, which fires only inside the teardown — the row does what the
    // daemon did, before the close, so the proof can run and reach the stuck folder.
    rmSync(socketPath, { force: true });
    // Then a folder of the instance is made impossible to remove, BEFORE the close.
    const stuck = join(privateFolder, "stuck");
    mkdirSync(stuck, { recursive: true });
    writeFileSync(join(stuck, "x"), "x\n");
    chmodSync(stuck, 0o500);
    try {
      const closed = await launched.right.close().run();
      expect(Either.isLeft(closed)).toBe(true);
      if (Either.isRight(closed)) throw new Error("unreachable");
      expect(closed.left.message).toMatch(/left behind|STILL THERE|is free/);
      expect(closed.left.message).toContain(privateFolder);
      // The daemon is gone (not "still there"): the folder of a run may go.
      expect(closed.left._tag !== "DaemonNotResponsive" || closed.left.daemonStillRunning === undefined).toBe(true);
      // The other folder of the instance was removed all the same.
      expect(existsSync(workspaceFolder)).toBe(false);
      expect(existsSync(privateFolder)).toBe(true);
      expect(existsSync(socketPath)).toBe(false);
    } finally {
      chmodSync(stuck, 0o700);
    }
  }, 30_000);
});

describe("#506, round 3: the proof, the cleanup after exit, and the stop that cannot run", () => {
  test("C-1: the proof of absence — a stale socket file of a KILLED daemon (connect refused) and a regular file at the path (no socket can be bound there) are swept; a listener that accepts and says nothing is not", async () => {
    // MEASURED (macOS): connect answers ECONNREFUSED on the stale socket file of a process that
    // was killed, ENOTSOCK on a regular file, ENOENT when nothing is there. Each is a PROOF that
    // nothing listens (round 3, F-32); the sweep goes on. A listener that accepts the connection
    // and never answers is not a proof of anything but presence.
    const killed = inTheRun("p-killed");
    mkdirSync(dirname(killed), { recursive: true });
    // Round 6 (the coach, MEMBER-2): the holder is on the ledger from before it is spawned, until its exit is confirmed.
    const holder = staleSocketHolder(killed);
    const { child, exited: exitedOfTheHolder } = holder;
    try {
      await new Promise<void>((resolve, reject) => {
        const watch = setTimeout(() => reject(new Error("the holder never bound its socket")), 15000);
        child.stdout!.once("data", () => { clearTimeout(watch); resolve(); });
        child.once("exit", () => { clearTimeout(watch); reject(new Error("the holder exited before it bound")); });
      });
      // Killed -9: it leaves its socket file behind (the lifecycle of a daemon that crashed).
      // Round 4, F-74: the exit is WAITED for and confirmed; a holder still there keeps its socket.
      expect(await stopHolder(child, exitedOfTheHolder, killed, (socket) => ledger.survivors.push(socket))).toBe(true);
      expect(existsSync(killed)).toBe(true);
      writeFileSync(`${killed}-ws`, "the remains of a daemon that was killed\n");
      const swept = await TmaxInstance.launch({ socketPath: killed }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn({ attempts: 0 }) }).run();
      // The launch went PAST its sweep-up (the remains are gone) and reached the spawn, which cannot start.
      expect(Either.isLeft(swept)).toBe(true);
      if (Either.isRight(swept)) throw new Error("unreachable");
      expect(swept.left.message).toContain("was to be refused before any spawn");
      expect(existsSync(`${killed}-ws`)).toBe(false);
    } finally {
      await stopHolder(child, exitedOfTheHolder, killed, (socket) => ledger.survivors.push(socket));
    }
    // A regular FILE at the path: no socket can be bound over it — nothing can listen there.
    const filed = inTheRun("p-filed");
    writeFileSync(filed, "a file where a socket was\n");
    writeFileSync(`${filed}-ws`, "the remains beside a file\n");
    const overFile = await TmaxInstance.launch({ socketPath: filed }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn({ attempts: 0 }) }).run();
    expect(Either.isLeft(overFile)).toBe(true);
    expect(Either.isLeft(overFile) ? overFile.left.message : "").toContain("was to be refused before any spawn");
    expect(existsSync(`${filed}-ws`)).toBe(false);
    // A listener that accepts and says nothing: refused, nothing removed.
    const wedged = inTheRun("p-wedged");
    mkdirSync(dirname(wedged), { recursive: true });
    writeFileSync(`${wedged}-ws`, "the remains beside a wedged listener\n");
    const silent = createServer((peer) => { peer.on("error", () => undefined); });
    await new Promise<void>((resolve) => silent.listen(wedged, () => resolve()));
    const refused = await TmaxInstance.launch({ socketPath: wedged }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn({ attempts: 0 }) }).run();
    silent.close();
    expect(Either.isLeft(refused)).toBe(true);
    if (Either.isRight(refused)) throw new Error("unreachable");
    if (refused.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(refused.left)}`);
    expect(refused.left.daemonStillRunning).toBe(true);
    expect(existsSync(`${wedged}-ws`)).toBe(true);
    rmSync(`${wedged}-ws`, { force: true });
  }, 90_000);

  test("C-1: after the exit, a socket that cannot be unlinked (a folder sits at the path) does not stop the folders: both go, and the failure names the socket (round 3, F-35)", async () => {
    const socketPath = inTheRun("t35-socket");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    const launched = await TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => {
          mkdirSync(workspaceFolder, { recursive: true });
          writeFileSync(join(workspaceFolder, "default.json"), "seed\n");
          writeFileSync(socketPath, "");
          return TaskEither.right(childDouble("already-exited"));
        },
        makeClient: () => clientSaying("2"),
      },
    ).run();
    if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
    // The daemon is gone; a FOLDER sits where its socket was.
    rmSync(socketPath, { force: true });
    mkdirSync(socketPath);
    try {
      const closed = await launched.right.close().run();
      expect(Either.isLeft(closed)).toBe(true);
      if (Either.isRight(closed)) throw new Error("unreachable");
      if (closed.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(closed.left)}`);
      expect(closed.left.message).toContain("the socket file");
      // Not a daemon still there: the folders went all the same.
      expect(closed.left.daemonStillRunning).toBeUndefined();
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
      expect(existsSync(socketPath)).toBe(true); // the folder could not be unlinked: said, and left
    } finally {
      rmSync(socketPath, { recursive: true, force: true });
    }
  }, 60_000);

  test("C-1: a failed launch whose stop answers an ordinary Left (not a daemon still there) still rolls its folders back, and the error carries both causes (round 3, F-35, F-46)", async () => {
    const socketPath = inTheRun("t35-ordinary-left");
    const privateFolder = `${socketPath}-env`;
    const launched = await TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => {
          mkdirSync(join(privateFolder, "home"), { recursive: true });
          mkdirSync(`${socketPath}-ws`, { recursive: true });
          writeFileSync(socketPath, "");
          return TaskEither.right(childDouble("already-exited"));
        },
        // The sweep-up (no child) answers Right; the stop of the ACQUIRED child answers an ordinary Left.
        stopDaemon: (child) => child === null
          ? TaskEither.right<void, TmaxUseError>(undefined)
          : TaskEither.left<TmaxUseError, void>(ErrorOf.daemonNotResponsive(socketPath, "a folder it could not remove")),
        makeClient: () => clientSaying("nope"),
        readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
      },
    ).run();
    expect(Either.isLeft(launched)).toBe(true);
    if (Either.isRight(launched)) throw new Error("unreachable");
    expect(launched.left._tag).toBe("DaemonNotResponsive");
    // The FIRST error is the launch's; the rollback's is beside it.
    expect(launched.left.message).toContain("(+ 1 1) returned");
    expect(launched.left.message).toContain("a folder it could not remove");
    // What the launch acquired is gone, whatever its stop said.
    expect(existsSync(privateFolder)).toBe(false);
    expect(existsSync(`${socketPath}-ws`)).toBe(false);
    expect(existsSync(socketPath)).toBe(false);
  }, 30_000);

  test("C-1: a stop that THROWS — when it is built, when it runs, when it rejects — is an exit nobody confirmed: the close says the daemon is still there, and the folders are kept (round 3, F-45)", async () => {
    for (const [name, stop] of [
      ["built", (): never => { throw new Error("the stop cannot be built"); }],
      ["runs", (): TaskEither<TmaxUseError, void> => TaskEither.from(async (): Promise<Either<TmaxUseError, void>> => Promise.reject(new Error("the stop rejected")))],
    ] as const) {
      const socketPath = inTheRun(`t45-${name}`);
      const privateFolder = `${socketPath}-env`;
      const workspaceFolder = `${socketPath}-ws`;
      try {
        const launched = await TmaxInstance.launch(
          { socketPath },
          {
            spawnDaemon: () => {
              mkdirSync(workspaceFolder, { recursive: true });
              mkdirSync(join(privateFolder, "home"), { recursive: true });
              writeFileSync(socketPath, "");
              return TaskEither.right(childDouble("never"));
            },
            // The sweep-up (no child) answers Right; the stop of the ACQUIRED child is the one that throws.
            stopDaemon: ((child: unknown) => (child === null ? TaskEither.right<void, TmaxUseError>(undefined) : (stop as () => never)())) as unknown as InstanceDeps["stopDaemon"],
            makeClient: () => clientSaying("2"),
          },
        ).run();
        if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
        const closed = await launched.right.close().run();
        expect(Either.isLeft(closed)).toBe(true);
        if (Either.isRight(closed)) throw new Error("unreachable");
        if (closed.left._tag !== "DaemonNotResponsive") throw new Error(`another error: ${JSON.stringify(closed.left)}`);
        expect(closed.left.daemonStillRunning).toBe(true);
        expect(closed.left.message).toContain(name === "built" ? "cannot be built" : "rejected");
        expect(existsSync(privateFolder)).toBe(true);
        expect(existsSync(workspaceFolder)).toBe(true);
      } finally {
        rmSync(socketPath, { force: true });
        rmSync(privateFolder, { recursive: true, force: true });
        rmSync(workspaceFolder, { recursive: true, force: true });
      }
    }
  }, 30_000);

  test("C-4: the runner names the failed teardown by what happened, and never dresses an ordinary failure up as a daemon still there (round 3, F-48)", () => {
    const socket = inTheRun("t48");
    const survivor = teardownStepOf(ErrorOf.daemonLeftBehind(socket));
    expect(survivor.name).toBe("the daemon did not exit");
    expect(survivor.passed).toBe(false);
    expect(survivor.details[0]).toContain("still running");
    const ordinary = teardownStepOf(ErrorOf.daemonNotResponsive(socket, "left behind after the daemon was gone: a folder"));
    expect(ordinary.name).toBe("the teardown of the daemon failed");
    expect(ordinary.details[0]).not.toContain("still running");
    expect(teardownStepOf(ErrorOf.subprocessFailed("the client did not start")).name).toBe("the teardown of the daemon failed");
  });

  test("C-4: through the REAL runner — a playbook whose setup write fails says it as a FAILED STEP; the steps that depended on it are not run; the one result is built after the teardown (round 3, F-36)", async () => {
    // A real daemon is started for this playbook (under a private HOME) and closed by the runner.
    const projectRoot = folderOf("r36");
    writeFileSync(join(projectRoot, "not-a-folder"), "a file\n");
    const playbook = join(projectRoot, "playbook.yaml");
    writeFileSync(playbook, [
      "name: setup-fails",
      "setup:",
      "  - action: setup_file",
      "    name: not-a-folder/x.txt",
      "    content: hello",
      "steps:",
      "  - name: never reached",
      "    eval: '(+ 1 1)'",
      "    expect:",
      '      result_contains: "2"',
      "",
    ].join("\n"));
    const homeOfTheRun = process.env.HOME;
    try {
      process.env.HOME = account;
      // The socket is the runner's own (the row never sees it): the run is on the ledger BEFORE it
      // begins, and a survival goes on it from what the steps say — BEFORE any assertion of this
      // row can fail (round 5, F-92; round 6, F-127: the assertion on the list of steps used to
      // stand first, and a survival step made it throw before the ledger saw anything).
      const result = await throughTheRunner(() => runPlaybook(playbook, { projectRoot }));
      expect(result.passed).toBe(false);
      expect(result.steps.map((s) => s.name)).toEqual(["setup: write the setup files"]);
      expect(result.steps[0]!.passed).toBe(false);
      expect(result.steps[0]!.details[0]).toContain("setup_file not-a-folder/x.txt");
      // The first failure is the message of the result; the daemon was closed and nothing of it says otherwise.
      expect(result.failureMessage).toBe(result.steps[0]!.details[0]);
      expect(ledger.survivors).toEqual([]);
    } finally {
      putBack("HOME", homeOfTheRun);
    }
  }, 120_000);
});

describe("#506: the runner keeps the folder of a run over a daemon that is still there", () => {
  test("C-4: `finishRun` removes the folder of the run when the daemon is gone and the socket was the sweep's; keeps it when the harness says the daemon is still there, and always when the caller gave the socket", async () => {
    const socketOf = (name: string): string => join(folderOf(name), "s");
    // Gone: removed, and nothing is said.
    const gone = socketOf("f-gone");
    expect(await finishRun(gone, true, Either.right<unknown, TmaxUseError>(undefined))).toBeUndefined();
    expect(existsSync(dirname(gone))).toBe(false);
    // Still there: kept, and nothing is said about a removal that was not tried.
    const stillThere = socketOf("f-there");
    expect(await finishRun(stillThere, true, Either.left<TmaxUseError, unknown>(ErrorOf.daemonLeftBehind(stillThere)))).toBeUndefined();
    expect(existsSync(dirname(stillThere))).toBe(true);
    // Another failure of the teardown (not a daemon still there): the folder goes.
    const otherFailure = socketOf("f-other");
    await finishRun(otherFailure, true, Either.left<TmaxUseError, unknown>(ErrorOf.daemonNotResponsive(otherFailure, "a folder is left behind")));
    expect(existsSync(dirname(otherFailure))).toBe(false);
    // The caller's socket: never removed, whatever the harness answered.
    const callers = socketOf("f-caller");
    await finishRun(callers, false, Either.right<unknown, TmaxUseError>(undefined));
    expect(existsSync(dirname(callers))).toBe(true);
    await finishRun(callers, false, Either.left<TmaxUseError, unknown>(ErrorOf.daemonLeftBehind(callers)));
    expect(existsSync(dirname(callers))).toBe(true);
    // Round 3, F-28: a folder of the run that CANNOT be removed is said, with its path — the
    // runner never reports a clean end over a folder that stayed. (A folder nobody may write in
    // holds the run folder: its parent denies the removal.) Not under root, who may remove anything.
    if (process.getuid?.() !== 0) {
      const parent = folderOf("f-stuck-parent");
      const stuckRun = join(parent, "run", "s");
      mkdirSync(join(parent, "run"), { recursive: true });
      chmodSync(parent, 0o500);
      try {
        const said = await finishRun(stuckRun, true, Either.right<unknown, TmaxUseError>(undefined));
        chmodSync(parent, 0o700);
        expect(said).toContain("the folder of the run could not be removed");
        expect(said).toContain(join(parent, "run"));
        expect(existsSync(join(parent, "run"))).toBe(true);
        // The step the runner adds for it is a failed one, named for what it is.
        expect(runFolderStepOf(said!).name).toBe("the folder of the run could not be removed");
        expect(runFolderStepOf(said!).passed).toBe(false);
      } finally {
        chmodSync(parent, 0o700);
      }
    }
  }, 30_000);

  test("C-4: every place of the runner that decides the folder of a run goes through `finishRun` (the two failed launches through one `failedLaunch`); the embedded instance is as it was; the real spawn composes the environment in one line", () => {
    const source = (path: string): string => readFileSync(join(import.meta.dir, "..", "..", path), "utf8");
    const runner = source("tmax-use/test/runner.ts");
    // Round 4, F-63: three places — the failed launches (both entry points, through `failedLaunch`),
    // the playbook, the TypeScript tests.
    expect(runner.split("await finishRun(").length - 1).toBe(3);
    expect([...runner.matchAll(/(?:await|return) failedLaunch\(/g)].length).toBe(2);
    expect(runner.split("await removeRunFolder(").length - 1).toBe(1); // inside `finishRun` only
    const embedded = source("tmax-use/src/embedded-instance.ts");
    expect(embedded).toContain('"HOME=${sh(home)} TMAX_SOCKET=${sh(socketPath)} bun ${sh(EMBEDDED_ENTRY)} ${sh(ed.file)}"');
    expect(embedded).toMatch(/const socketPath = join\(home, 'editor\.sock'\)/);
    // The environment of the daemon: what the harness process holds, the socket, and what `launch` hands.
    // Round 3, F-42: the socket of the daemon is the one the launch owns — it wins over any TMAX_SOCKET.
    expect(source("tmax-use/src/instance.ts")).toContain("env: { ...process.env, ...spec.env, TMAX_SOCKET: spec.socketPath },");
  });
});

describe("#506: what the rows trust", () => {
  test("C-2: a call that failed on its way is no evidence of isolation: the two negative proofs refuse a transport failure", () => {
    const noConnection = 'ERROR: {"_tag":"SubprocessFailed","message":"tmaxclient --eval (file-exists-p \\"~/sweep-506-marker.txt\\") exited 1: connect ENOENT /x/s","command":"tmaxclient"}';
    expect(notFoundThroughHome(noConnection)).toBe(false);
    expect(notFoundThroughHome("true")).toBe(false);
    expect(notFoundThroughHome("false")).toBe(true);
    expect(initDidNotRun(noConnection)).toBe(false);
    expect(initDidNotRun(`ERROR: {"_tag":"SubprocessFailed","message":"tmaxclient --eval (x) exited 1: Error evaluating code: -32010: Undefined symbol: some-other-name"}`)).toBe(false);
    expect(initDidNotRun(`ERROR: {"_tag":"SubprocessFailed","message":"tmaxclient --eval (${FROM_INIT}) exited 1: Error evaluating code: -32010: Undefined symbol: ${FROM_INIT}"}`)).toBe(true);
    expect(initDidNotRun("42")).toBe(false);
  });

  test("C-2: the snapshot of the stand-in sees a change of content at the same size and the same time, and a folder that appears", () => {
    const folder = folderOf("snapshot");
    const file = join(folder, "same-size.txt");
    writeFileSync(file, "one\n");
    const before = tree(folder);
    writeFileSync(file, "two\n");
    const st = statSync(file);
    utimesSync(file, st.atime, Number(before[0]!.split("\t").at(-1)) / 1000);
    const afterSameTime = tree(folder);
    expect(afterSameTime.length).toBe(before.length);
    expect(afterSameTime[0]!.split("\t").slice(0, 4)).not.toEqual(before[0]!.split("\t").slice(0, 4));
    mkdirSync(join(folder, "new-folder"));
    expect(tree(folder).length).toBe(before.length + 1);
  });
});
describe("#506, round 4: one identity for the socket", () => {
  /** What a daemon would find if IT resolved a relative socket against ITS working directory: a
   *  home with a stale init file and a marker, beside that relative name. */
  const staleHomeBeside = (daemonCwd: string, relativeSocket: string): string => {
    const home = resolve(daemonCwd, `${relativeSocket}-env`, "home");
    mkdirSync(join(home, ".config", "tmax"), { recursive: true });
    writeFileSync(join(home, ".config", "tmax", "init.tlisp"), "(defun sweep-506-stale-init () 1)\n");
    writeFileSync(join(home, "sweep-506-stale.txt"), "a stale home\n");
    return home;
  };

  test("C-1: a RELATIVE socket has ONE identity (round 4, F-58): the harness anchors it to ITS working directory before it is guarded; the spawn, the client and both folders of the instance are given that absolute name; the same relative name resolved in the working directory of the DAEMON is another folder, and it is neither used nor removed — on a launch that succeeds and on one that fails", async () => {
    // The daemon's working directory is DEEPER than the working directory of the harness: the
    // relative name, resolved there, is another path altogether.
    const daemonCwd = folderOf("f58-cwd/a/b/c/d/e/f/g/h");
    const staleBy: string[] = [];
    const cleanups: (() => void)[] = [];
    try {
      for (const ready of ["2", "nope"]) {
        const absolute = inTheRun(ready === "2" ? "f58" : "f58-fails");
        const relativeSocket = relative(process.cwd(), absolute);
        expect(isAbsolute(relativeSocket)).toBe(false);
        expect(resolve(relativeSocket)).toBe(absolute); // the harness resolves it to THIS
        staleBy.push(staleHomeBeside(daemonCwd, relativeSocket));
        const stale = staleBy.at(-1)!;
        expect(stale).not.toBe(`${absolute}-env/home`);
        const before = tree(daemonCwd);
        const seen: { socketPath?: string; home?: string; tmpdir?: string; client?: ClientOptions; harnessHomeAtTheSpawn?: boolean } = {};
        const launched = await TmaxInstance.launch(
          { socketPath: relativeSocket, cwd: daemonCwd },
          {
            spawnDaemon: (spec) => {
              seen.socketPath = spec.socketPath;
              seen.home = spec.env.HOME;
              seen.tmpdir = spec.env.TMPDIR;
              seen.harnessHomeAtTheSpawn = existsSync(`${absolute}-env/home`);
              mkdirSync(`${absolute}-ws`, { recursive: true });
              writeFileSync(absolute, "");
              return TaskEither.right(childDouble("exits-on-kill", [], absolute));
            },
            makeClient: (options) => { seen.client = options; return clientSaying(ready); },
            readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
          },
        ).run();
        // ONE socket, ONE name: the relative one is resolved at the door, and everything of the
        // instance is derived from that name (round 5, F-58 and F-103: the lexical destination).
        expect(seen.socketPath).toBe(absolute);
        expect(seen.home).toBe(`${absolute}-env/home`);
        expect(seen.tmpdir).toBe(`${absolute}-env`);
        expect(seen.client?.socketPath).toBe(seen.socketPath);
        expect(seen.client?.clientHomeFolder).toBe(seen.tmpdir);
        // The harness made ITS folder (the home of the daemon) BEFORE the spawn, and not the one
        // beside the relative name in the working directory of the daemon (read at the spawn: a
        // launch that failed has unwound its own by the time the row reads again).
        expect(seen.harnessHomeAtTheSpawn).toBe(true);
        expect(existsSync(join(stale, "sweep-506-stale.txt"))).toBe(true);
        cleanups.push(() => { rmSync(absolute, { force: true }); rmSync(`${absolute}-env`, { recursive: true, force: true }); rmSync(`${absolute}-ws`, { recursive: true, force: true }); });
        if (ready === "2") {
          expect(Either.isRight(launched)).toBe(true);
          if (Either.isLeft(launched)) throw new Error(JSON.stringify(launched.left));
          expect(launched.right.socketPath).toBe(absolute);
          expect(stoppedByTheKill(await launched.right.close().run())).toBe(true); // round 6: a double, so the quit is said failed, typed
        } else {
          expect(Either.isLeft(launched)).toBe(true);
        }
        // Both folders of the instance are gone; the folder beside the relative name in the
        // working directory of the daemon is as it was.
        expect(existsSync(`${absolute}-env`)).toBe(false);
        expect(existsSync(`${absolute}-ws`)).toBe(false);
        expect(tree(daemonCwd)).toEqual(before);
      }
    } finally {
      for (const undo of cleanups.reverse()) undo();
    }
  }, 30_000);

  test("C-1, C-4: through the REAL spawn, a relative socket and a deeper working directory for the daemon: the daemon's HOME is the home the HARNESS made (its `~` finds a marker there, and not the stale one beside the same relative name in its own working directory, whose init file does not run); readiness and the quit reach that daemon; nothing is left in the daemon's working directory. `connect` with the same relative name checks, dials and hands that absolute socket (round 4, F-58, F-66, F-67)", async () => {
    const absolute = inTheRun("f58-real");
    const relativeSocket = relative(process.cwd(), absolute);
    const daemonCwd = folderOf("f58-real-cwd/a/b/c/d/e/f/g/h");
    const stale = staleHomeBeside(daemonCwd, relativeSocket);
    const before = tree(daemonCwd);
    const homeOfTheRun = process.env.HOME;
    let instance: TmaxInstance | undefined;
    // Round 6 (F-106, F-132): the exit of the child the launch starts is WATCHED from the spawn on.
    // A close that answers Right and folders that are gone do not say that the quit reached the
    // daemon: a failed quit followed by a `SIGKILL` gave the same. The exit does.
    const exit: { code: number | null; signal: string | null }[] = [];
    try {
      process.env.HOME = account;
      instance = await launchReal(absolute, { socketPath: relativeSocket, cwd: daemonCwd }, {
        readiness: { socketAttempts: 60, evalAttempts: 10, stepMs: 100 },
        spawnDaemon: spawnWatched((child) => child.once("exit", (code, signal) => exit.push({ code, signal }))),
      });
      const ask = answerOf(instance);
      // The stale home beside the relative name, as the daemon would resolve it: not its HOME.
      expect(await ask("(file-exists-p \"~/sweep-506-stale.txt\")")).toBe("false");
      expect(await ask("(sweep-506-stale-init)")).toContain("Undefined symbol: sweep-506-stale-init");
      // The home the HARNESS made is its HOME.
      writeFileSync(join(`${absolute}-env/home`, MARKER), "the private home\n");
      expect(await ask(NOT_THERE)).toBe("true");
      expect(initDidNotRun(await ask(`(${FROM_INIT})`))).toBe(true);
      // `connect` from another working directory, through the REAL client: the same absolute socket.
      const seenClient: ClientOptions[] = [];
      const attached = await TmaxInstance.connect({ socketPath: relativeSocket, cwd: folderOf("f58-another-cwd") }, { makeClient: (options) => { seenClient.push(options); return createRealClient(options); } }).run();
      expect(seenClient.map((options) => [options.socketPath, options.clientHomeFolder])).toEqual([[absolute, `${absolute}-env`]]);
      expect(Either.isRight(attached)).toBe(true);
      if (Either.isLeft(attached)) throw new Error(JSON.stringify(attached.left));
      expect(attached.right.socketPath).toBe(absolute);
      // An attached handle owns nothing: its close stops nobody.
      expect(Either.isRight(await attached.right.close().run())).toBe(true);
      expect(await ask(NOT_THERE)).toBe("true"); // the daemon of the row is still there
      // The quit reaches that daemon, and the folders of the instance go.
      const closed = await closeReal(instance);
      instance = undefined;
      expect(closed !== undefined && Either.isRight(closed)).toBe(true);
      // …and it ENDED BY THE QUIT (round 6, F-132): one exit, code 0, no signal — not a kill.
      expect(endedByTheQuit(exit)).toBe(true);
      expect(existsSync(absolute)).toBe(false);
      expect(existsSync(`${absolute}-env`)).toBe(false);
      // The daemon ran with its working directory `daemonCwd`: the stale home there is as it was.
      expect(tree(daemonCwd)).toEqual(before);
    } finally {
      putBack("HOME", homeOfTheRun);
      await closeReal(instance);
    }
  }, 120_000);

  test("C-1, C-4: an EMPTY socket path is REFUSED before any probe, any file operation and any client (round 4, F-68): `launch` and `connect` answer a typed refusal, and no dependency is called", async () => {
    const calls = { attempts: 0, stop: 0, client: 0 };
    const deps: InstanceDeps = {
      spawnDaemon: cannotSpawn(calls),
      stopDaemon: () => { calls.stop += 1; return TaskEither.right(undefined); },
      makeClient: () => { calls.client += 1; return clientSaying("2"); },
    };
    for (const socketPath of ["", "   "]) {
      for (const answer of [await TmaxInstance.launch({ socketPath }, deps).run(), await TmaxInstance.connect({ socketPath }, deps).run()]) {
        expect(Either.isLeft(answer)).toBe(true);
        if (Either.isRight(answer)) throw new Error("unreachable");
        expect(answer.left._tag).toBe("DaemonNotResponsive");
        expect(answer.left.message).toContain("socket path is empty");
      }
    }
    expect(calls).toEqual({ attempts: 0, stop: 0, client: 0 });
    // Nothing was made beside an empty name in the working directory of the harness.
    expect(existsSync("-env")).toBe(false);
    expect(existsSync("-ws")).toBe(false);
  }, 30_000);

  test("C-1: a handle whose child is ALIVE owns the path (round 4): it stops its OWN daemon and releases — the proof that nobody listens is asked only of a handle whose child is GONE", async () => {
    const socketPath = inTheRun("alive-owns");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    const stopped: unknown[] = [];
    try {
      const launched = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            mkdirSync(workspaceFolder, { recursive: true });
            mkdirSync(join(privateFolder, "home"), { recursive: true });
            writeFileSync(socketPath, "");
            return TaskEither.right(childDouble("exits-on-kill", [privateFolder, workspaceFolder]));
          },
          stopDaemon: (child) => {
            if (child === null) return TaskEither.right(undefined);
            stopped.push(child);
            return TaskEither.right(undefined);
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      rmSync(socketPath, { force: true });
      const silent = createServer((peer) => { peer.on("error", () => undefined); });
      await new Promise<void>((ready) => silent.listen(socketPath, () => ready()));
      // The child is ALIVE: the path is not asked for a proof (a silent listener sits there, and
      // would have made the close refuse); the daemon of the handle is stopped, and released.
      const closed = await launched.right.close().run();
      silent.close();
      expect(Either.isRight(closed)).toBe(true);
      expect(stopped).toHaveLength(1);
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
    } finally {
      rmSync(socketPath, { force: true });
      rmSync(privateFolder, { recursive: true, force: true });
      rmSync(workspaceFolder, { recursive: true, force: true });
    }
  }, 30_000);
});

describe("#506, round 4: one teardown, every cause kept", () => {
  /** A launch whose daemon does not answer, with the stop of the ACQUIRED child given by the row.
   *  Both folders are seeded on the spawn, as a daemon makes them (round 3, F-37). `insteadOfTheSocket`
   *  is what the daemon leaves at the path of its socket INSTEAD of a socket file. */
  const launchThatDoesNotAnswer = (socketPath: string, ready: string, stopDaemon: InstanceDeps["stopDaemon"], insteadOfTheSocket: () => void = () => writeFileSync(socketPath, "")) => {
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    return TmaxInstance.launch(
      { socketPath },
      {
        spawnDaemon: () => {
          mkdirSync(join(privateFolder, "home"), { recursive: true });
          mkdirSync(workspaceFolder, { recursive: true });
          insteadOfTheSocket();
          return TaskEither.right(childDouble("already-exited"));
        },
        stopDaemon,
        makeClient: () => clientSaying(ready),
        readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
      },
    ).run();
  };
  const ordinary = ErrorOf.daemonNotResponsive("x", "a folder it could not remove");

  test("C-1: two closes that START together share one teardown (round 4, F-59): the stop runs ONCE and both answer the same — on success, on an ordinary failure and on a daemon still there", async () => {
    const ways = [
      ["success", (): TaskEither<TmaxUseError, void> => TaskEither.right(undefined)],
      ["an ordinary failure", (): TaskEither<TmaxUseError, void> => TaskEither.left<TmaxUseError, void>(ErrorOf.daemonNotResponsive("x", "a folder it could not remove"))],
      ["a daemon still there", (): TaskEither<TmaxUseError, void> => TaskEither.left<TmaxUseError, void>(ErrorOf.daemonLeftBehind("x", "it did not exit"))],
    ] as const;
    for (const [way, answer] of ways) {
      const socketPath = inTheRun(`f59-${way === "success" ? "ok" : way === "an ordinary failure" ? "left" : "kept"}`);
      const privateFolder = `${socketPath}-env`;
      const workspaceFolder = `${socketPath}-ws`;
      let stops = 0;
      try {
        const launched = await TmaxInstance.launch(
          { socketPath },
          {
            spawnDaemon: () => {
              mkdirSync(workspaceFolder, { recursive: true });
              writeFileSync(socketPath, "");
              return TaskEither.right(childDouble("exits-on-kill", [], socketPath));
            },
            // The stop of the acquired child answers a moment later: the second close starts
            // while the first is on its way.
            stopDaemon: (child) => {
              if (child === null) return TaskEither.right(undefined);
              stops += 1;
              return TaskEither.from(async () => { await sleep(60); return answer().run(); });
            },
            makeClient: () => clientSaying("2"),
          },
        ).run();
        if (Either.isLeft(launched)) throw new Error(`${way}: the launch did not answer: ${JSON.stringify(launched.left)}`);
        const first = launched.right.close();
        const second = launched.right.close();
        const [a, b] = await Promise.all([first.run(), second.run()]);
        expect(stops).toBe(1);
        expect(b).toEqual(a);
        // A task that ran answers it again, and a third call answers it too.
        expect(await first.run()).toEqual(a);
        expect(await launched.right.close().run()).toEqual(a);
        expect(stops).toBe(1);
      } finally {
        rmSync(socketPath, { force: true });
        rmSync(privateFolder, { recursive: true, force: true });
        rmSync(workspaceFolder, { recursive: true, force: true });
      }
    }
  }, 30_000);

  test("C-1: the rollback of a failed launch keeps EVERY cause beside the first error (round 4, F-60, F-69, F-86): a stop that says the daemon is still there, a stop that throws and one that rejects keep their own cause and the readiness error, with the mark; an ordinary stop and a release that fails keep both; a folder keeps the cause of its removal", async () => {
    // (1) The daemon did not answer, and its stop could not get it gone: the readiness error AND
    //     the stop's cause, the mark, and everything kept.
    const stopThatLeftIt = (socketPath: string, cause: string, how: "answered" | "threw" | "rejected"): InstanceDeps["stopDaemon"] => {
      const stop = (child: ChildProcessWithoutNullStreams | null): TaskEither<TmaxUseError, void> => {
        if (child === null) return TaskEither.right(undefined);
        if (how === "threw") throw new Error(cause);
        if (how === "rejected") return TaskEither.from(async (): Promise<Either<TmaxUseError, void>> => Promise.reject(new Error(cause)));
        return TaskEither.left<TmaxUseError, void>(ErrorOf.daemonLeftBehind(socketPath, cause));
      };
      return stop;
    };
    for (const [how, cause] of [["answered", "it did not exit after SIGKILL"], ["threw", "the stop cannot be built"], ["rejected", "the stop rejected"]] as const) {
      const socketPath = inTheRun(`f60-${how}`);
      const privateFolder = `${socketPath}-env`;
      const workspaceFolder = `${socketPath}-ws`;
      try {
        const launched = await launchThatDoesNotAnswer(socketPath, "nope", stopThatLeftIt(socketPath, cause, how));
        expect(Either.isLeft(launched)).toBe(true);
        if (Either.isRight(launched)) throw new Error("unreachable");
        const failures: readonly TeardownFailure[] = launched.left.leftBehind ?? [];
        expect(failures?.map((failure) => failure.kind)).toEqual(["daemonStillThere"]);
        expect(failures![0]!.kind === "daemonStillThere" ? failures[0]!.why : "").toContain(cause);
        // The first error is the readiness error, kept as itself.
        expect(launched.left.first?.message).toContain("(+ 1 1) returned");
        expect(isDaemonStillThere(launched.left)).toBe(true);
        expect(launched.left.message).toContain("(+ 1 1) returned");
        expect(launched.left.message).toContain(cause);
        // Nothing is released after an exit nobody established.
        expect(existsSync(privateFolder)).toBe(true);
        expect(existsSync(workspaceFolder)).toBe(true);
      } finally {
        rmSync(socketPath, { force: true });
        rmSync(privateFolder, { recursive: true, force: true });
        rmSync(workspaceFolder, { recursive: true, force: true });
      }
    }
    // (2) An ordinary stop, then a release that fails: BOTH causes, typed, in order — and no
    //     mark: the daemon is gone, so the folders of the instance go.
    const atTheSocket = inTheRun("f60-release");
    const privateFolder = `${atTheSocket}-env`;
    const workspaceFolder = `${atTheSocket}-ws`;
    try {
      const launched = await launchThatDoesNotAnswer(atTheSocket, "nope", (child) => (child === null ? TaskEither.right(undefined) : TaskEither.left<TmaxUseError, void>(ordinary)), () => mkdirSync(atTheSocket));
      expect(Either.isLeft(launched)).toBe(true);
      if (Either.isRight(launched)) throw new Error("unreachable");
      expect(launched.left.leftBehind?.map((failure) => failure.kind)).toEqual(["stopFailed", "leftBehind"]);
      expect(launched.left.leftBehind?.[1]?.kind === "leftBehind" ? launched.left.leftBehind[1].path : "").toContain("the socket file");
      expect(launched.left.first?.message).toContain("(+ 1 1) returned");
      expect(isDaemonStillThere(launched.left)).toBe(false);
      expect(launched.left._tag).toBe("DaemonNotResponsive"); // the first error keeps its tag
      for (const said of ["(+ 1 1) returned", "a folder it could not remove", "left behind after the daemon was gone: the socket file"]) {
        expect(launched.left.message).toContain(said);
      }
      expect(existsSync(privateFolder)).toBe(false);
      expect(existsSync(workspaceFolder)).toBe(false);
      expect(statSync(atTheSocket).isDirectory()).toBe(true); // said, and left
    } finally {
      rmSync(atTheSocket, { recursive: true, force: true });
    }
    // (3) Two folders that cannot be removed keep each its OWN cause (round 4, F-69). Not under
    //     root, who may remove anything.
    if (process.getuid?.() !== 0) {
      const bothStuck = inTheRun("f60-two-stuck");
      const privateFolder = `${bothStuck}-env`;
      const workspaceFolder = `${bothStuck}-ws`;
      const stuckFolder = join(workspaceFolder, "stuck");
      try {
        const launched = await launchThatDoesNotAnswer(bothStuck, "nope", () => TaskEither.right(undefined), () => {
          mkdirSync(stuckFolder, { recursive: true });
          writeFileSync(join(stuckFolder, "x"), "x\n");
          chmodSync(workspaceFolder, 0o500);
          chmodSync(privateFolder, 0o500);
          writeFileSync(bothStuck, "");
        });
        expect(Either.isLeft(launched)).toBe(true);
        if (Either.isRight(launched)) throw new Error("unreachable");
        const left = launched.left.leftBehind ?? [];
        expect(left.map((failure) => failure.kind === "leftBehind" ? failure.path : failure.kind)).toEqual([workspaceFolder, privateFolder]);
        for (const failure of left) {
          // The cause of EACH: what the system said when it tried to remove that folder.
          if (failure.kind === "leftBehind") expect(failure.why).toMatch(/^E[A-Z]+: .*rm /);
        }
        for (const said of [workspaceFolder, privateFolder, "(+ 1 1) returned"]) expect(launched.left.message).toContain(said);
        expect(existsSync(privateFolder)).toBe(true);
        expect(existsSync(workspaceFolder)).toBe(true);
      } finally {
        chmodSync(workspaceFolder, 0o700);
        chmodSync(privateFolder, 0o700);
        rmSync(bothStuck, { force: true });
        rmSync(privateFolder, { recursive: true, force: true });
        rmSync(workspaceFolder, { recursive: true, force: true });
      }
    }
  }, 60_000);
});

describe("#506, round 4: one boundary, one release; the fixtures and their owners", () => {
  /** A child whose exit cannot even be listened for: registering the listener throws. */
  const childNobodyCanWatch = (): ChildProcessWithoutNullStreams => ({
    exitCode: null,
    signalCode: null,
    kill: () => true,
    on: () => undefined,
    once: (): never => { throw new Error("the exit-listener cannot be registered"); },
  } as unknown as ChildProcessWithoutNullStreams);

  test("C-1: an ownership check that THROWS settles inside the boundary (round 4, F-70, F-85): in a close and in a failed readiness the answer is a resolved Left with the mark and the cause of the check; the error of the readiness is kept; nothing is released; nothing rejects", async () => {
    const probeCause = "the exit-listener cannot be registered";
    // (1) The close of a handle whose child cannot be watched.
    const closedPath = inTheRun("f70-close");
    const privateFolder = `${closedPath}-env`;
    const workspaceFolder = `${closedPath}-ws`;
    try {
      const launched = await TmaxInstance.launch(
        { socketPath: closedPath },
        {
          spawnDaemon: () => {
            mkdirSync(workspaceFolder, { recursive: true });
            writeFileSync(closedPath, "");
            return TaskEither.right(childNobodyCanWatch());
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      const closed = await launched.right.close().run(); // rejects before the fix
      expect(Either.isLeft(closed)).toBe(true);
      if (Either.isRight(closed)) throw new Error("unreachable");
      expect(isDaemonStillThere(closed.left)).toBe(true);
      expect(closed.left.message).toContain(probeCause);
      expect(existsSync(privateFolder)).toBe(true);
      expect(existsSync(workspaceFolder)).toBe(true);
      expect(existsSync(closedPath)).toBe(true);
    } finally {
      rmSync(closedPath, { force: true });
      rmSync(privateFolder, { recursive: true, force: true });
      rmSync(workspaceFolder, { recursive: true, force: true });
    }
    // (2) A launch whose daemon does not answer, and whose child cannot be watched.
    const failedPath = inTheRun("f70-launch");
    const failedPrivate = `${failedPath}-env`;
    const failedWorkspace = `${failedPath}-ws`;
    try {
      const launched = await TmaxInstance.launch(
        { socketPath: failedPath },
        {
          spawnDaemon: () => {
            mkdirSync(failedWorkspace, { recursive: true });
            writeFileSync(failedPath, "");
            return TaskEither.right(childNobodyCanWatch());
          },
          makeClient: () => clientSaying("nope"),
          readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
        },
      ).run(); // rejects before the fix
      expect(Either.isLeft(launched)).toBe(true);
      if (Either.isRight(launched)) throw new Error("unreachable");
      expect(isDaemonStillThere(launched.left)).toBe(true);
      for (const said of ["(+ 1 1) returned", probeCause]) expect(launched.left.message).toContain(said);
      expect(launched.left.first?.message).toContain("(+ 1 1) returned");
      expect(launched.left.leftBehind?.map((failure) => failure.kind)).toEqual(["daemonStillThere"]);
      expect(existsSync(failedPrivate)).toBe(true);
      expect(existsSync(failedWorkspace)).toBe(true);
    } finally {
      rmSync(failedPath, { force: true });
      rmSync(failedPrivate, { recursive: true, force: true });
      rmSync(failedWorkspace, { recursive: true, force: true });
    }
  }, 30_000);

  test("C-1: one completed lifecycle, ONE release of the path after the acquisition (round 4, F-71): with the real teardown and with an injected stop, a close and the rollback of a failed launch remove each folder of the instance exactly once after the confirmed exit", async () => {
    const realRm = fsPromises.rm;
    const removed: string[] = [];
    let acquired = false; // the sweep-up of the launch releases both folders before anything is acquired
    fsPromises.rm = ((path: string | Buffer | URL, options?: Parameters<typeof fsPromises.rm>[1]) => {
      if (acquired) removed.push(String(path));
      return realRm(path, options);
    }) as typeof fsPromises.rm;
    try {
      for (const stop of ["the real teardown", "an injected stop", "a close"]) {
        const socketPath = inTheRun(`f71-${stop === "a close" ? "close" : stop === "the real teardown" ? "real" : "injected"}`);
        const privateFolder = `${socketPath}-env`;
        const workspaceFolder = `${socketPath}-ws`;
        removed.length = 0;
        acquired = false;
        try {
          const launched = await TmaxInstance.launch(
            { socketPath },
            {
              spawnDaemon: () => {
                acquired = true;
                mkdirSync(workspaceFolder, { recursive: true });
                writeFileSync(socketPath, "");
                return TaskEither.right(childDouble("already-exited", [], socketPath));
              },
              ...(stop === "an injected stop" ? { stopDaemon: (): TaskEither<TmaxUseError, void> => TaskEither.right(undefined) } : {}),
              makeClient: () => clientSaying(stop === "a close" ? "2" : "nope"),
              readiness: { socketAttempts: 4, evalAttempts: 3, stepMs: 20 },
            },
          ).run();
          if (stop === "a close") {
            if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
            expect(Either.isRight(await launched.right.close().run())).toBe(true);
          } else {
            expect(Either.isLeft(launched)).toBe(true);
          }
          // The counter SEES (a row that counts proves that first): then exactly one removal by folder.
          expect(removed.length).toBeGreaterThan(0);
          expect(removed).toEqual([workspaceFolder, privateFolder]);
          expect(existsSync(privateFolder)).toBe(false);
          expect(existsSync(workspaceFolder)).toBe(false);
        } finally {
          rmSync(socketPath, { force: true });
          rmSync(privateFolder, { recursive: true, force: true });
          rmSync(workspaceFolder, { recursive: true, force: true });
        }
      }
    } finally {
      fsPromises.rm = realRm;
    }
  }, 30_000);

  test("C-1: the fixtures of a real daemon decide a removal on the ANSWER of the lifecycle (round 4, F-61, F-72, F-73): a launch or a close that carries the mark, or that rejects, puts its socket on the ledger before the row is told; a close that failed otherwise is written down; the end of the file removes nothing over a survivor", async () => {
    const where = newLedger();
    const socket = join(folderOf("f61"), "s");
    // A launch that answers with the mark: on the ledger BEFORE the row is told it did not start.
    await settled(socket, "launch", () => Promise.resolve(Either.left<TmaxUseError, unknown>(ErrorOf.daemonLeftBehind(socket, "a successor"))), where);
    expect(where.survivors).toEqual([socket]);
    expect(where.failures).toEqual([]);
    // An ordinary failure of a LAUNCH: not a survivor, and not written down — the row is told.
    await settled(socket, "launch", () => Promise.resolve(Either.left<TmaxUseError, unknown>(ErrorOf.subprocessFailed("the spawn failed"))), where);
    expect(where.survivors).toEqual([socket]);
    expect(where.failures).toEqual([]);
    // A close that answers an ordinary Left: written down.
    await settled(socket, "close", () => Promise.resolve(Either.left<TmaxUseError, unknown>(ordinaryLeft(socket))), where);
    expect(where.failures).toHaveLength(1);
    expect(where.failures[0]).toContain("left behind after the daemon was gone: a folder");
    // A close that THROWS, and one that REJECTS: exits nobody confirmed — survivors.
    await settled(socket, "close", (): Promise<Answer> => { throw new Error("the close threw"); }, where);
    await settled(socket, "close", () => Promise.reject(new Error("the close rejected")), where);
    expect(where.survivors).toEqual([socket, socket, socket]);
    expect(where.failures).toHaveLength(3);
    expect(where.failures[1]).toContain("the close threw");
    expect(where.failures[2]).toContain("the close rejected");
    // A success and a plain answer: nothing on the ledger.
    await settled(socket, "close", () => Promise.resolve(Either.right<unknown, TmaxUseError>(undefined)), where);
    expect(where.survivors).toHaveLength(3);
    expect(where.failures).toHaveLength(3);
    // The end of the file over survivors: said, and NOTHING removed.
    const removed: string[] = [];
    expect(() => endOfFile(where, root, (theRoot) => removed.push(theRoot))).toThrow(/may still be running.*f61/);
    expect(removed).toEqual([]);
    // The same with a launch REAL, on a socket a wedged listener holds: the launch refuses with
    // the mark, the row is told it did not start, and the socket is on the ledger.
    const wedged = inTheRun("f61-wedged");
    const silent = createServer((peer) => { peer.on("error", () => undefined); });
    await new Promise<void>((ready) => silent.listen(wedged, () => ready()));
    const spawn = { attempts: 0 };
    try {
      await expect(launchReal(wedged, { socketPath: wedged }, { spawnDaemon: cannotSpawn(spawn) }, where)).rejects.toThrow(/did not start/);
      expect(spawn.attempts).toBe(0);
    } finally {
      silent.close();
    }
    expect(where.survivors).toEqual([socket, socket, socket, wedged]);
    // With no survivor: the root goes, and a failure no row judged fails the file.
    const failed = newLedger();
    failed.failures.push("a failure");
    removed.length = 0;
    expect(() => endOfFile(failed, root, (theRoot) => removed.push(theRoot))).toThrow("a failure");
    expect(removed).toEqual([root]);
    removed.length = 0;
    endOfFile(newLedger(), root, (theRoot) => removed.push(theRoot));
    expect(removed).toEqual([root]);
  }, 30_000);

  test("C-1: the end of a holder of a stale socket WAITS for its confirmed exit (round 4, F-74): one that exits after a delayed kill is awaited; one that never exits keeps its socket on the ledger", async () => {
    const bus = new EventEmitter();
    const delayed = { killed: false, kill: (): boolean => { delayed.killed = true; setTimeout(() => bus.emit("exit"), 80); return true; } };
    const exited = new Promise<void>((done) => bus.once("exit", () => done()));
    const retained: string[] = [];
    let waited = false;
    exited.then(() => { waited = true; });
    expect(await stopHolder(delayed, exited, "/x/delayed", (socket) => retained.push(socket))).toBe(true);
    expect(waited).toBe(true);
    expect(retained).toEqual([]);
    // A holder that never exits: said after the limit, and nothing of it is removed by the caller.
    const never = { kill: (): boolean => true };
    const stillRunning = await stopHolder(never, new Promise<void>(() => undefined), "/x/never", (socket) => retained.push(socket), 150);
    expect(stillRunning).toBe(false);
    expect(retained).toEqual(["/x/never"]);
    // A kill that throws is not an exit either: the wait decides.
    const refusing = { kill: (): never => { throw new Error("not ours to ask"); } };
    expect(await stopHolder(refusing, new Promise<void>(() => undefined), "/x/refusing", (socket) => retained.push(socket), 100)).toBe(false);
    expect(retained).toEqual(["/x/never", "/x/refusing"]);
  }, 30_000);

  test("C-1, C-4: the owner of the temp folder never removes the folders of a daemon that was KEPT (round 4, F-75): a claim is read before every recursive disposal — a claimed run directory and the seeds under it stay, an unclaimed sibling goes, a released claim lets it go; this file claims its run directory before it acquires anything", () => {
    // Under the wrapper of the unit suite the run directory of THIS file is claimed, and will be
    // released at the end only if nothing survived.
    const runDir = runDirOfTheWrapper();
    if (runDir !== undefined) expect(isRetained(runDir)).toBe(true);
    const batch = folderOf("f75");
    const claimedDir = join(batch, "tmax-ur-1-claimed");
    const sibling = join(batch, "tmax-ur-2-plain");
    const seed = (dir: string): string => {
      mkdirSync(join(dir, "seed", "home"), { recursive: true });
      const workspace = join(dir, "seed", "home", "default.json");
      writeFileSync(workspace, "the workspace of a living daemon\n");
      return workspace;
    };
    const keptWorkspace = seed(claimedDir);
    seed(sibling);
    claimRetention(claimedDir, "a daemon on /x/s");
    expect(isRetained(claimedDir)).toBe(true);
    expect(readFileSync(retentionFileOf(claimedDir), "utf8")).toContain("a daemon on /x/s");
    expect(removeOwnedDir(claimedDir)).toBe("kept");
    expect(readFileSync(keptWorkspace, "utf8")).toBe("the workspace of a living daemon\n");
    expect(removeOwnedDir(sibling)).toBe("removed");
    expect(existsSync(sibling)).toBe(false);
    // The claim released: the directory goes.
    releaseRetention(claimedDir);
    expect(isRetained(claimedDir)).toBe(false);
    expect(removeOwnedDir(claimedDir)).toBe("removed");
    expect(existsSync(claimedDir)).toBe(false);
    // A FOLDER of that name is no claim.
    mkdirSync(join(claimedDir, "plain"), { recursive: true });
    mkdirSync(retentionFileOf(claimedDir));
    expect(isRetained(claimedDir)).toBe(false);
    expect(removeOwnedDir(claimedDir)).toBe("removed");
  }, 30_000);
});

/** An ordinary failure of a close: the daemon is gone, something of its path stayed. */
const ordinaryLeft = (socketPath: string): TmaxUseError => ErrorOf.daemonNotResponsive(socketPath, "left behind after the daemon was gone: a folder");

describe("#506, round 4: the callers act on what the harness typed", () => {
  /** A double of a launched instance for the rows of the runner: what its client answers to a form
   *  (a form that begins with `(throw` throws), what its `close` answers, and how many times it was
   *  asked to close. `frameThrows`: its frame cannot be made. */
  function instanceDouble(socketPath: string, answers: Record<string, string>, closeAnswer: () => Promise<Answer>, frameThrows = false): { readonly instance: TmaxInstance; readonly closes: () => number } {
    let closes = 0;
    const client = {
      eval: (expr: string): TaskEither<TmaxUseError, string> => {
        if (expr.startsWith("(throw")) throw new Error(`the form threw: ${expr}`);
        const answer = answers[expr];
        return answer === undefined
          ? TaskEither.left<TmaxUseError, string>(ErrorOf.evalError(`unexpected form: ${expr}`))
          : TaskEither.right<string, TmaxUseError>(answer);
      },
      open: (): TaskEither<TmaxUseError, string> => TaskEither.right<string, TmaxUseError>(""),
      request: (): TaskEither<TmaxUseError, unknown> => TaskEither.left<TmaxUseError, unknown>(ErrorOf.captureFailed("no capture from a double")),
    } as unknown as TmaxClient;
    const made = {
      socketPath,
      client,
      frame: (): Frame => new Frame(client, "double", { width: 80, height: 24 }),
      close: (): TaskEither<TmaxUseError, void> => TaskEither.from(async (): Promise<Either<TmaxUseError, void>> => { closes += 1; return (await closeAnswer()) as Either<TmaxUseError, void>; }),
    };
    const instance = (frameThrows ? { ...made, frame: (): never => { throw new Error("the frame cannot be made"); } } : made) as unknown as TmaxInstance;
    return { instance, closes: () => closes };
  }
  const stillThere = (socketPath: string): Answer => Either.left<TmaxUseError, unknown>(ErrorOf.daemonLeftBehind(socketPath, "it did not exit after SIGKILL"));
  const closedCleanly = (): Promise<Answer> => Promise.resolve(Either.right<void, TmaxUseError>(undefined));
  const { runPlaybookOn, runRegisteredTests } = __runnerInternals;

  test("C-4: a daemon that could NOT be launched is a FAILED RESULT with its steps, through both entry points of the runner (round 4, F-63): an ordinary failure names the launch and each path that stayed; a daemon still there is its own step, beside the launch's; the three reporters carry them", async () => {
    const projectRoot = folderOf("r63");
    const playbook = join(projectRoot, "p.yaml");
    writeFileSync(playbook, ["name: never-launched", "steps:", "  - name: never reached", "    eval: '(+ 1 1)'", "    expect:", '      result_contains: "2"', ""].join("\n"));
    const testFile = join(projectRoot, "t.tmax-use.ts");
    const registered = (file: string): string => `import { test } from ${JSON.stringify(join(import.meta.dir, "..", "..", "tmax-use", "test", "index.ts"))};\ntest("never reached", async () => { throw new Error("a test ran without its daemon"); });\n`;
    writeFileSync(testFile, registered(testFile));
    // MEASURED (Bun 1.4.5): a test file imported a second time in one process registers no test
    // (the query of the runner does not make Bun evaluate it twice) — a second file for part (2).
    const testFileAgain = join(projectRoot, "t2.tmax-use.ts");
    writeFileSync(testFileAgain, registered(testFileAgain));
    const entryPoints = [
      ["a playbook", (socketPath: string, testFileOfThePart: string) => throughTheRunner(() => runPlaybook(playbook, { socketPath, projectRoot }))],
      ["a TypeScript test file", (socketPath: string, testFileOfThePart: string) => throughTheRunner(() => runTestFile(testFileOfThePart, { socketPath, projectRoot, outputDir: root }))],
    ] as const;
    const say = (result: { readonly steps: readonly { readonly name: string }[] }): string => result.steps.map((step) => step.name).join(" | ");

    // (1) An ordinary failure: the path of the socket runs through a regular FILE — nothing
    //     listens there (the proof lets the launch go on), and nothing of the path can be released.
    const underAFile = join(join(root, "a-file-63"), "s");
    writeFileSync(join(root, "a-file-63"), "a file where the folder of a socket should be\n");
    for (const [what, run] of entryPoints) {
      const result = await run(underAFile, testFile);
      expect(result.passed).toBe(false);
      expect(result.steps[0]?.name).toBe("launch: start the daemon");
      expect(result.steps[0]?.passed).toBe(false);
      expect(result.steps[0]?.details[0]).toContain("could not be released");
      // Every path that stayed is its own step, named for what it is, with its cause.
      expect(result.steps.length).toBeGreaterThan(1);
      expect(result.steps.slice(1).every((step) => step.name === "the teardown of the daemon failed" && step.passed === false)).toBe(true);
      expect(say(result)).not.toContain("did not exit");
      expect(result.steps.slice(1).some((step) => step.details[0]?.includes("the socket file"))).toBe(true);
      // The FIRST failure is the message of the result.
      expect(result.failureMessage).toBe(result.steps[0]?.details[0]);
    }
    // (2) A daemon still there: a listener that accepts and says nothing holds the socket.
    const wedged = inTheRun("r63-wedged");
    const silent = createServer((peer) => { peer.on("error", () => undefined); });
    await new Promise<void>((ready) => silent.listen(wedged, () => ready()));
    try {
      for (const [what, run] of entryPoints) {
        const result = await run(wedged, testFileAgain);
        expect(result.passed).toBe(false);
        expect(say(result)).toBe("launch: start the daemon | the daemon did not exit");
        expect(result.steps[1]?.details[0]).toContain("nothing proves that nobody listens");
        expect(result.steps[1]?.details[0]).toContain("are kept");
        expect(result.failureMessage).toContain("nothing proves");
        // The three reporters carry both steps: terminal, HTML, JUnit.
        const suite = { results: [result], passed: 0, failed: 1, durationMs: 0 };
        const terminal = renderInTerminal(result).join("\n");
        expect(terminal).toContain("launch: start the daemon");
        expect(terminal).toContain("the daemon did not exit");
        expect(renderHtmlReport(suite)).toContain("the daemon did not exit");
        expect(renderHtmlReport(suite)).toContain("launch: start the daemon");
        const junit = renderJUnit(suite);
        expect(junit).toContain("the daemon did not exit");
        expect(junit).toContain("launch: start the daemon");
        void what;
      }
    } finally {
      silent.close();
      // Round 6: the listener was THIS row's, and it is gone now. What the recorder planted for it
      // — a daemon of the real runner, "which did not exit" — is released with it.
      dropWhere(ledger.survivors, (entry) => entry.includes(wedged));
    }
    // (3) The typed failures of a launch, with a folder of the run that stayed: the steps, in order.
    const typed = ErrorOf.daemonLeftBehind("x", "it did not answer (not ready); the daemon did not exit (it did not exit after SIGKILL)");
    const steps = __runnerInternals.failedLaunchStepsOf({ ...typed, first: ErrorOf.daemonNotResponsive("x", "it did not answer (not ready)"), leftBehind: [{ kind: "daemonStillThere", why: "it did not exit after SIGKILL" }] }, "the folder of the run could not be removed (EACCES): /x/run");
    expect(steps.map((step) => step.name)).toEqual(["launch: start the daemon", "the daemon did not exit", "the folder of the run could not be removed"]);
    expect(steps[0]?.details[0]).toBe("daemon not responsive on x: it did not answer (not ready)");
    expect(steps[2]?.details[0]).toContain("/x/run");
  }, 120_000);

  test("C-4: every failure on the way of a playbook is a named failed STEP, and an exception escapes nothing (round 4, F-81, F-82, F-84): a wrong major mode, a frame that cannot be made, a form that throws; what the preliminary teardown failed to do is said beside; the daemon is closed ONCE and its folder decided on every path", async () => {
    const socket = inTheRun("r82");
    const clean = { "(kill-buffer)": "t" };
    // (1) A wrong major mode: a failed step; the steps that depended on it are not run.
    const modeDouble = instanceDouble(socket, { ...clean, "(major-mode-get)": "text-mode" }, closedCleanly);
    const wrongMode = await runPlaybookOn(
      { name: "wrong-mode", mode: "fundamental-mode", steps: [{ name: "never reached", eval: "(+ 1 1)" }] } as unknown as Parameters<typeof runPlaybookOn>[0],
      "wrong-mode.yaml", { socketPath: socket, projectRoot: root }, modeDouble.instance, socket, Date.now(),
    );
    expect(wrongMode.steps.map((step) => step.name)).toEqual(["setup: check the major mode"]);
    expect(wrongMode.steps[0]?.details[0]).toContain("fundamental-mode");
    expect(modeDouble.closes()).toBe(1);
    // (2) A frame that cannot be made: one failed step, and the daemon is closed all the same.
    const frameDouble = instanceDouble(socket, clean, closedCleanly, true);
    const noFrame = await runPlaybookOn(
      { name: "no-frame", steps: [{ name: "never reached", eval: "(+ 1 1)" }] } as unknown as Parameters<typeof runPlaybookOn>[0],
      "no-frame.yaml", { socketPath: socket, projectRoot: root }, frameDouble.instance, socket, Date.now(),
    );
    expect(noFrame.steps.map((step) => step.name)).toEqual(["the playbook threw"]);
    expect(noFrame.steps[0]?.details[0]).toContain("the frame cannot be made");
    expect(frameDouble.closes()).toBe(1);
    expect(noFrame.passed).toBe(false);
    // (3) A form that throws inside a step, and a close that says the daemon is still there: both
    //     are failed steps, the close ran once, and the FOLDER OF THE RUN is kept (it was the sweep's own).
    const runFolder = folderOf("r82-run");
    const socketOfTheRun = join(runFolder, "server");
    const keptDouble = instanceDouble(socketOfTheRun, clean, async () => stillThere(socketOfTheRun));
    const threw = await runPlaybookOn(
      { name: "a-form-throws", steps: [{ name: "the step with the form", eval: "(throwing)" }] } as unknown as Parameters<typeof runPlaybookOn>[0],
      "a-form-throws.yaml", { projectRoot: root }, keptDouble.instance, socketOfTheRun, Date.now(),
    );
    expect(threw.steps.map((step) => step.name)).toEqual(["the playbook threw", "the daemon did not exit"]);
    expect(threw.steps[0]?.details[0]).toContain("the form threw");
    expect(threw.steps[1]?.details[0]).toContain("it did not exit after SIGKILL");
    expect(threw.failureMessage).toBe(threw.steps[0]?.details[0]); // the failure of the test is not displaced
    expect(keptDouble.closes()).toBe(1);
    expect(existsSync(runFolder)).toBe(true);
    // (4) What the preliminary teardown failed to do is SAID (round 4, F-84): a buffer that could
    //     not be killed, with its cause — and the close still runs once. (The temporary file of the
    //     failed setup write was never made: nothing stayed, nothing is said.) Not under root.
    if (process.getuid?.() !== 0) {
      const projectRoot = folderOf("r82-locked");
      mkdirSync(join(projectRoot, "locked"), { recursive: true });
      writeFileSync(join(projectRoot, "locked", "there.txt"), "there\n");
      chmodSync(join(projectRoot, "locked"), 0o500);
      const teardownDouble = instanceDouble(socket, {}, closedCleanly);
      try {
        const locked = await runPlaybookOn(
          { name: "locked", setup: [{ action: "setup_file", name: "locked/x.txt", content: "x" }], steps: [{ name: "never reached", eval: "(+ 1 1)" }] } as unknown as Parameters<typeof runPlaybookOn>[0],
          "locked.yaml", { socketPath: socket, projectRoot }, teardownDouble.instance, socket, Date.now(),
        );
        expect(locked.steps.map((step) => step.name)).toEqual(["setup: write the setup files", "the teardown of the playbook failed"]);
        expect(locked.steps[1]?.details[0]).toMatch(/the buffer of the playbook could not be killed/);
        expect(locked.failureMessage).toContain("setup_file locked/x.txt");
      } finally {
        chmodSync(join(projectRoot, "locked"), 0o700);
      }
      expect(teardownDouble.closes()).toBe(1);
    }
  }, 60_000);

  test("C-4: the preliminary teardown answers what it could not do and throws nothing (round 4, F-84): a buffer that cannot be killed and a temporary file that stays are said, each with its cause; a file that is not there stays nowhere; an eval that throws is caught", async () => {
    if (process.getuid?.() === 0) return; // root removes anything: the case cannot be made
    const locked = folderOf("r84-locked");
    const stuck = join(locked, "there.txt");
    writeFileSync(stuck, "there\n");
    chmodSync(locked, 0o500);
    type Context = Parameters<typeof __runnerInternals.preliminaryTeardown>[0];
    const contextOf = (evalAnswer: () => TaskEither<TmaxUseError, string>, tempFiles: readonly string[]): Context => ({ frame: { eval: evalAnswer }, tempFiles }) as unknown as Context;
    try {
      // (1) All is well: nothing is said.
      expect(await __runnerInternals.preliminaryTeardown(contextOf(() => TaskEither.right<string, TmaxUseError>("t"), []))).toEqual([]);
      // (2) A buffer that cannot be killed, and a temporary file that stays: said, each with its
      //     cause; a file that is not there (never written, or gone) stays nowhere: nothing is said.
      const said = await __runnerInternals.preliminaryTeardown(contextOf(() => TaskEither.left<TmaxUseError, string>(ErrorOf.evalError("no buffer")), [stuck, join(locked, "never-written.txt")]));
      expect(said).toHaveLength(2);
      expect(said[0]).toBe("the buffer of the playbook could not be killed: eval failed: no buffer");
      expect(said[1]).toMatch(/^the temporary file .*there\.txt could not be removed: E[A-Z]+: /);
      // (2b) Under a folder nobody may SEARCH the file is very much there (round 5, F-98):
      //      `existsSync` says false there; the error of the unlink does not.
      const dark = folderOf("r84-dark");
      writeFileSync(join(dark, "there.txt"), "there\n");
      chmodSync(dark, 0o000);
      try {
        const unsaid = await __runnerInternals.preliminaryTeardown(contextOf(() => TaskEither.right<string, TmaxUseError>("t"), [join(dark, "there.txt")]));
        expect(unsaid).toHaveLength(1);
        expect(unsaid[0]).toMatch(/^the temporary file .*dark\/there\.txt could not be removed: E[A-Z]+: /);
      } finally {
        chmodSync(dark, 0o700);
      }
      expect(readFileSync(join(dark, "there.txt"), "utf8")).toBe("there\n"); // the file is very much there
      // (3) An eval that throws is caught and said — the daemon is closed all the same after it.
      const thrown = await __runnerInternals.preliminaryTeardown(contextOf((): never => { throw new Error("the client broke"); }, []));
      expect(thrown).toEqual(["the buffer of the playbook could not be killed: eval failed: the client broke"]);
    } finally {
      chmodSync(locked, 0o700);
    }
  }, 30_000);

  test("C-4: the TypeScript runner makes a failed STEP of a frame and of folders it could not make, and runs no test after either (round 4, F-83); a failure of a test stays the first failure; the daemon is closed ONCE", async () => {
    const socket = inTheRun("r83");
    const ran: string[] = [];
    const tests = [{ name: "a test", fn: async (): Promise<void> => { ran.push("a test"); } }];
    // (1) The folder of the output is a regular FILE: both folders of the run cannot be made.
    const outputDir = join(root, "a-file-83");
    writeFileSync(outputDir, "a file where a folder should be\n");
    const noFolders = instanceDouble(socket, {}, closedCleanly);
    const filed = await runRegisteredTests(tests, "t.tmax-use.ts", { socketPath: socket, projectRoot: root, outputDir }, noFolders.instance, socket, Date.now());
    expect(filed.passed).toBe(false);
    expect(filed.steps.map((step) => step.name)).toEqual(["setup: make the folders of the run", "setup: make the folders of the run"]);
    expect(filed.steps[0]?.details[0]).toContain("could not be made");
    expect(ran).toEqual([]);
    expect(noFolders.closes()).toBe(1);
    // (2) A frame that cannot be made: no test runs.
    const noFrame = instanceDouble(socket, {}, closedCleanly, true);
    const unframed = await runRegisteredTests(tests, "t.tmax-use.ts", { socketPath: socket, projectRoot: root, outputDir: root }, noFrame.instance, socket, Date.now());
    expect(unframed.steps.map((step) => step.name)).toEqual(["setup: make the frame of the run"]);
    expect(unframed.steps[0]?.details[0]).toContain("the frame cannot be made");
    expect(ran).toEqual([]);
    expect(noFrame.closes()).toBe(1);
    // (3) A test that throws, then a close that says the daemon is still there: the failure of the
    //     test is the first; the survival is its own step.
    const failing = [{ name: "a test that throws", fn: async (): Promise<void> => { throw new Error("the test failed"); } }];
    const keptDouble = instanceDouble(socket, {}, async () => stillThere(socket));
    const both = await runRegisteredTests(failing, "t.tmax-use.ts", { socketPath: socket, projectRoot: root, outputDir: root }, keptDouble.instance, socket, Date.now());
    expect(both.steps.map((step) => step.name)).toEqual(["a test that throws", "the daemon did not exit"]);
    expect(both.failureMessage).toBe("the test failed");
    expect(keptDouble.closes()).toBe(1);
    // (4) All is well: one step by test, passed.
    const ok = instanceDouble(socket, {}, closedCleanly);
    const passed = await runRegisteredTests([...tests, ...tests.map((t) => ({ ...t, name: "another test" }))], "t.tmax-use.ts", { socketPath: socket, projectRoot: root, outputDir: root }, ok.instance, socket, Date.now());
    expect(passed.steps.map((step) => step.name)).toEqual(["a test", "another test"]);
    expect(passed.passed).toBe(true);
    expect(ran).toEqual(["a test", "a test"]);
    expect(ok.closes()).toBe(1);
  }, 60_000);

  test("C-4: the benchmark reads EVERY answer of its lifecycle and returns no result over a failed finalization (round 4, F-62, F-80): a launch, a measure, a close and the folder of the run — each cause is kept, in order; a daemon still there keeps the folder of the run and is told the same whoever failed", async () => {
    const bench = folderOf("bench-r4");
    const result = { name: "e2e", size: "small", opsPerSec: 1, bytesPerOp: 1, wallMs: 1, floorMs: 1, passed: true } as unknown as Awaited<ReturnType<typeof runE2EBenchThrough>>;
    const runOf = (name: string): { readonly socket: string; readonly ownDir: string } => {
      const ownDir = join(bench, name);
      mkdirSync(ownDir, { recursive: true });
      return { socket: join(ownDir, "server"), ownDir };
    };
    const launchThat = <I,>(answer: Answer | (() => Promise<never>)): (() => Promise<Answer>) => (typeof answer === "function" ? (answer as () => Promise<never>) : () => Promise.resolve(answer));
    // (1) All is well: the result, and the folder of the run goes.
    const fine = runOf("fine");
    const got = await runE2EBenchThrough<{ readonly n: number }>(fine.socket, fine.ownDir, {
      launch: () => Promise.resolve(Either.right<{ readonly n: number }, TmaxUseError>({ n: 1 })),
      measure: async () => result,
      close: async () => Either.right<void, TmaxUseError>(undefined),
    });
    expect(got).toBe(result);
    expect(existsSync(fine.ownDir)).toBe(false);
    // (2) A launch that says the daemon is still there: no measure, no close; the benchmark
    //     FAILS; the folder of the run stays; every folder that is kept is named.
    const launchKept = runOf("launch-kept");
    const keptSocket = ErrorOf.daemonLeftBehind(launchKept.socket, "it did not exit after SIGKILL");
    const failure = await runE2EBenchThrough<never>(launchKept.socket, launchKept.ownDir, { launch: () => Promise.resolve(Either.left(keptSocket)), measure: async () => { throw new Error("measured without a daemon"); }, close: async () => { throw new Error("closed without a daemon"); } }).catch((error: unknown) => whyText(error));
    expect(failure).toContain("it did not exit after SIGKILL");
    for (const kept of [`${launchKept.socket}-env`, `${launchKept.socket}-ws`, launchKept.ownDir]) expect(failure).toContain(kept);
    expect(existsSync(launchKept.ownDir)).toBe(true);
    // (3) A measure that throws AND a close that says the daemon is still there: both causes.
    const both = runOf("both");
    let closed = 0;
    const said = await runE2EBenchThrough<{ readonly n: number }>(both.socket, both.ownDir, {
      launch: () => Promise.resolve(Either.right<{ readonly n: number }, TmaxUseError>({ n: 1 })),
      measure: async () => { throw new Error("the keys did not arrive"); },
      close: async () => { closed += 1; return Either.left<TmaxUseError, void>(ErrorOf.daemonLeftBehind(both.socket, "it did not exit after SIGKILL")); },
    }).catch((error: unknown) => whyText(error));
    expect(said).toContain("the keys did not arrive");
    expect(said).toContain("it did not exit after SIGKILL");
    expect(said).toContain(both.ownDir);
    expect(closed).toBe(1);
    expect(existsSync(both.ownDir)).toBe(true);
    // (4) A close that THROWS: the same words — kept — and the folder of the run stays.
    const thrown = runOf("close-threw");
    const saidOfTheThrow = await runE2EBenchThrough<undefined>(thrown.socket, thrown.ownDir, {
      launch: () => Promise.resolve(Either.right<undefined, TmaxUseError>(undefined)),
      measure: async () => result,
      close: (): Promise<never> => { throw new Error("the close threw"); },
    }).catch((error: unknown) => whyText(error));
    expect(saidOfTheThrow).toContain("the close threw");
    expect(saidOfTheThrow).toContain(`kept: ${thrown.socket}-env`);
    expect(existsSync(thrown.ownDir)).toBe(true);
    // (5) A launch that REJECTS: the same — never a result over it.
    const rejected = runOf("launch-rejected");
    const saidOfTheRejection = await runE2EBenchThrough<undefined>(rejected.socket, rejected.ownDir, {
      launch: () => Promise.reject(new Error("the launch rejected")),
      measure: async () => result,
      close: async () => Either.right<void, TmaxUseError>(undefined),
    }).catch((error: unknown) => whyText(error));
    expect(saidOfTheRejection).toContain("the launch rejected");
    expect(existsSync(rejected.ownDir)).toBe(true);
    // (6) An ordinary failure of the close: said; the daemon is gone, so the folder of the run goes.
    const ordinaryRun = runOf("ordinary");
    const saidOfTheOrdinary = await runE2EBenchThrough<undefined>(ordinaryRun.socket, ordinaryRun.ownDir, {
      launch: () => Promise.resolve(Either.right<undefined, TmaxUseError>(undefined)),
      measure: async () => result,
      close: async () => Either.left<TmaxUseError, void>(ordinaryLeft(ordinaryRun.socket)),
    }).catch((error: unknown) => whyText(error));
    expect(saidOfTheOrdinary).toContain("the teardown of the daemon failed");
    expect(saidOfTheOrdinary).toContain("left behind after the daemon was gone: a folder");
    expect(existsSync(ordinaryRun.ownDir)).toBe(false);
    // (7) A folder of the run that CANNOT be removed (its parent denies the removal): said, with
    //     its path. Not under root, who may remove anything.
    if (process.getuid?.() !== 0) {
      const denied = join(bench, "denied");
      mkdirSync(join(denied, "run"), { recursive: true });
      chmodSync(denied, 0o500);
      try {
        const saidOfTheFolder = await finalizeE2E(join(denied, "run", "server"), join(denied, "run"), [], Either.right<void, TmaxUseError>(undefined));
        chmodSync(denied, 0o700);
        expect(saidOfTheFolder).toHaveLength(1);
        expect(saidOfTheFolder[0]).toContain("the folder of the run could not be removed");
        expect(saidOfTheFolder[0]).toContain(join(denied, "run"));
      } finally {
        chmodSync(denied, 0o700);
      }
    }
    // (8) `finalizeE2E` keeps the causes it is handed FIRST, in order, and adds its own after.
    const ordered = runOf("ordered");
    const inOrder = await finalizeE2E(ordered.socket, ordered.ownDir, ["the launch failed: X", "the benchmark failed: Y"], Either.left<TmaxUseError, void>(ordinaryLeft(ordered.socket)));
    expect(inOrder.slice(0, 2)).toEqual(["the launch failed: X", "the benchmark failed: Y"]);
    expect(inOrder[2]).toContain("the teardown of the daemon failed");
  }, 60_000);
});
describe("#506, round 5: one folder by a batch; the socket as it was given; nothing invented", () => {
  test("C-1, C-4: the wrapper of the unit suite has ONE folder by a batch (round 5, F-92): the private socket of a batch is made INSIDE its run directory, which the claim covers — through the REAL wrapper, a test file that claims keeps its run directory (with the folder the socket lives in), and one that does not loses it", async () => {
    // No TMAX_SOCKET is given to the wrapper: it makes a private one for the batch. Everything the
    // wrapper makes is under a folder of this row (its TMPDIR), which goes with the root of the file.
    const batch = folderOf("r5-wrapper");
    // Round 6 (the coach, MEMBER-9): a space in the name of the temp folder — a name a match on
    // "anything but a space" used to cut, and the evidence of the row with it. Round 7: a SHORT
    // private folder of the row — MEASURED on 2026-12-19: the runner puts the folder of a run
    // beside the socket of the batch only while that name stays under 100 bytes, and under the
    // wrapper of the unit suite the folder of this file is too long for it. Under its own folder
    // the first three runs are the same in the suite and alone.
    const temp = shortPrivateFolder("/tmp/tmax-506 wrapper with a space-");
    // Round 8 (F-156): the folder of the row goes on EVERY path, a failed assertion among them —
    // no daemon is ever started in this row, and a run directory it kept on purpose goes with it.
    try {
      const repo = join(import.meta.dir, "..", "..");
      const fixture = (name: string, claims: boolean): string => {
        const file = join(batch, name);
        writeFileSync(file, [
          'import { afterAll, test } from "bun:test";',
          'import { expect } from "bun:test";',
          'import { join } from "node:path";',
          `import { claimRetention, runDirOfTheWrapper } from ${JSON.stringify(join(repo, "scripts", "run-unit-tests-retention.ts"))};`,
          `import { isolatedSocketPath, removeRunFolder } from ${JSON.stringify(join(repo, "tmax-use", "test", "runner.ts"))};`,
          "test(\"the batch\", async () => {",
          "  const runDir = runDirOfTheWrapper();",
          // The record of the child, as one JSON value: the row reads exact paths, never a cut of a line.
          "  console.log(`WRAP ${JSON.stringify({ runDir, socket: process.env.TMAX_SOCKET })}`);",
          // Round 7: where the RUNNER would put the folder of a run under this batch (its own question,
          // `socketRoot`), read and given back at once: no daemon is started for it.
          "  const runSocket = isolatedSocketPath();",
          "  console.log(`WRAP-RUN ${JSON.stringify({ runSocket })}`);",
          // The removal is AWAITED (round 8): it is asynchronous, and a test that ends before it is
        // done leaves the folder under /tmp when its process exits — a race the row lost twice.
        "  await removeRunFolder(runSocket);",
          "  expect(runDir).toBeDefined();",
          "  expect(process.env.TMPDIR).toBe(runDir);",
          "  // The socket of the batch is INSIDE its run directory: what a claim covers.",
          "  expect(process.env.TMAX_SOCKET).toBe(join(runDir!, \"s\"));",
          "});",
          claims ? "afterAll(() => { claimRetention(runDirOfTheWrapper()!, \"a daemon the fixture keeps\"); });" : "",
          "",
        ].join("\n"));
        return file;
      };
      // Round 6 (F-134): the wrapper runs under the binary that runs THIS file (`process.execPath`),
      // and its batch finds that same binary first on the PATH — never a path typed for one account.
      const run = (file: string, socket: string | undefined = undefined, tempOfTheRun: string = temp): { stdout: string; record: { runDir: string; socket: string }; runSocket: string } => {
        // The default socket of the wrapper is that of a uid that has NO account (#380): on a tree
        // where an empty setting reaches a child, that child names a socket that is nobody's.
        const env: Record<string, string | undefined> = { ...process.env, TMPDIR: tempOfTheRun, PATH: `${dirname(process.execPath)}:${process.env.PATH ?? ""}`, SUDO_UID: "4294967294" };
        delete env.TMAX_SOCKET;
        delete env.TMAX_UNIT_RUN_DIR;
        if (socket !== undefined) env.TMAX_SOCKET = socket;
        const child = Bun.spawnSync([process.execPath, "scripts/run-unit-tests.ts", file], { cwd: repo, env, stdout: "pipe", stderr: "pipe" });
        const stdout = new TextDecoder().decode(child.stdout);
        // The wrapper streams the STDERR of the batch to its own stderr: bun prints its summary there.
        const all = `${stdout}${new TextDecoder().decode(child.stderr)}`;
        const record = /WRAP (\{.*\})/.exec(stdout)?.[1];
        const runnerRecord = /WRAP-RUN (\{.*\})/.exec(stdout)?.[1];
        if (record === undefined || runnerRecord === undefined) throw new Error(`the wrapper did not run the batch as expected:\n${all.slice(-1500)}`);
        return { stdout: all, record: JSON.parse(record) as { runDir: string; socket: string }, runSocket: (JSON.parse(runnerRecord) as { runSocket: string }).runSocket };
      };
      // (1) A file that claims: the run directory is KEPT — the folder of the socket with it.
      const kept = run(fixture("claims.test.ts", true));
      const keptDir = kept.record.runDir;
      expect(keptDir.startsWith(temp + "/")).toBe(true); // everything under the folder of the row
      expect(kept.record.socket).toBe(join(keptDir, "s"));
      expect(kept.stdout).toMatch(/1 pass/);
      expect(kept.stdout).toContain(`is KEPT: ${keptDir} carries DAEMON-KEPT`);
      expect(existsSync(keptDir)).toBe(true);
      expect(existsSync(join(keptDir, "s"))).toBe(false); // no daemon was started: the socket file was never bound
      // The claim was the fixture's: released here, and the folder goes with the root of the file.
      releaseRetention(keptDir);
      expect(removeOwnedDir(keptDir)).toBe("removed");
      // (2) A file that does not claim: the run directory goes, as before.
      const plain = run(fixture("plain.test.ts", false));
      expect(plain.record.socket).toBe(join(plain.record.runDir, "s"));
      expect(plain.stdout).toMatch(/1 pass/);
      expect(plain.stdout).toContain("in its run directory (removed)");
      expect(plain.stdout).not.toContain("is KEPT");
      expect(existsSync(plain.record.runDir)).toBe(false);
      // (3) Round 6 (F-128): an EMPTY `TMAX_SOCKET` is a setting that names no socket. The wrapper
      //     gives the batch its private one, as when none was set — never the empty value, which
      //     every child would trade for the default socket of the account (`defaultSocketPath`).
      const empty = run(fixture("empty.test.ts", false), "");
      expect(empty.record.socket).toBe(join(empty.record.runDir, "s"));
      expect(empty.stdout).toMatch(/1 pass/);
      expect(existsSync(empty.record.runDir)).toBe(false);
      // No folder of the wrapper's own for a socket is left under the temp folder of the row.
      expect(readdirSync(temp).some((name) => name.includes("-socket-"))).toBe(false);
      // (4) Round 7 (a LOW finding of the verdict of 9): WHERE the runner puts the folder of a run.
      //     While the name fits (under 100 bytes, `socketRoot`), it is BESIDE the socket of the batch,
      //     inside its run directory — the folder a claim covers. That is what the three runs above
      //     made: read it in each of their records.
      for (const made of [kept, plain, empty]) expect(dirname(made.runSocket).startsWith(`${made.record.runDir}/`), "inside the run directory of the batch, beside its socket").toBe(true);
      //     Under a temp folder too long for that name, the runner falls back: the temp folder of the
      //     child, then `/tmp`. The folder of the run is then OUTSIDE the run directory of the batch,
      //     and a claim of the wrapper does not cover it. Nothing removes it from under a daemon (the
      //     harness keeps what a survivor owns, wherever it stands), and main fell back the same way;
      //     the row pins what holds so that the sentence of the wrapper says no more than it.
      const long = join(batch, "a temp folder with a name long enough for no socket");
      mkdirSync(long, { recursive: true });
      const far = run(fixture("far.test.ts", false), undefined, long);
      expect(far.stdout).toMatch(/1 pass/);
      expect(dirname(far.runSocket).startsWith(`${far.record.runDir}/`)).toBe(false);
      expect(["/tmp", long]).toContain(dirname(dirname(far.runSocket))); // the root the runner chose: /tmp, or the long temp folder of the child
      expect(existsSync(dirname(far.runSocket))).toBe(false); // the fixture gave the folder back
    } finally {
      removeShortPrivateFolder(temp, "/tmp/tmax-506 wrapper with a space-");
    }
  }, 180_000);

  test("C-4: the runner hands the socket of the caller over AS IT WAS GIVEN (round 5, F-93): a relative one reaches the instance, which anchors it; an EMPTY one is not replaced by an automatic socket — the instance refuses it, and no daemon starts", async () => {
    const projectRoot = folderOf("r5-given");
    const playbook = join(projectRoot, "p.yaml");
    writeFileSync(playbook, ["name: never-launched", "steps:", "  - name: never reached", "    eval: '(+ 1 1)'", ""].join("\n"));
    // MEASURED (round 4): a test file imported a second time in one process registers no test —
    // one file by run of the TypeScript entry point.
    let files = 0;
    const testFile = (): string => {
      const file = join(projectRoot, `t${++files}.tmax-use.ts`);
      writeFileSync(file, `import { test } from ${JSON.stringify(join(import.meta.dir, "..", "..", "tmax-use", "test", "index.ts"))};\ntest("never reached", async () => { throw new Error("a test ran without its daemon"); });\n`);
      return file;
    };
    const entryPoints = [
      ["a playbook", (socketPath: string) => throughTheRunner(() => runPlaybook(playbook, { socketPath, projectRoot }))],
      ["a TypeScript test file", (socketPath: string) => throughTheRunner(() => runTestFile(testFile(), { socketPath, projectRoot, outputDir: root }))],
    ] as const;
    writeFileSync(join(root, "a-file-r5"), "a file where the folder of a socket should be\n");
    const absolute = join(join(root, "a-file-r5"), "s");
    const relativeSocket = relative(process.cwd(), absolute);
    expect(isAbsolute(relativeSocket)).toBe(false);
    // (1a) The runner hands the RELATIVE socket over AS WRITTEN — pinned on the one line that makes
    //      the options of a launch: it resolves nothing (round 4 put a `pathResolve` there, which
    //      folded `<a link>/../s` to another path before the instance guarded it). The INSTANCE
    //      resolves it once: what stayed is named by the absolute name, and by no other spelling.
    const runnerSource = readFileSync(join(import.meta.dir, "..", "..", "tmax-use", "test", "runner.ts"), "utf8");
    // Round 6 (F-133): the same line, written on ONE predicate — the question "did the caller give
    // the socket?" is asked of the options at the acquisition only (here and in `launchSettled`),
    // and the answer travels on the launch. The finalizations never read the options again.
    expect(runnerSource).toContain("const socketIsTheCallers = (opts: RunnerOptions): boolean => opts.socketPath !== undefined;");
    expect(runnerSource).toContain("return socketIsTheCallers(opts) ? { socketPath: opts.socketPath } : { socketPath: isolatedSocketPath() };");
    expect(runnerSource).not.toContain("opts.socketPath === undefined"); // the old read, at the end of a run
    expect(runnerSource).toContain("const own = !socketIsTheCallers(opts);");
    expect(runnerSource).not.toContain("pathResolve(opts.socketPath)");
    expect(runnerSource).not.toContain("!opts.socketPath"); // "was a socket given" is never a falsy test
    for (const [what, run] of entryPoints) {
      const result = await run(relativeSocket);
      expect(result.passed).toBe(false);
      expect(result.steps[0]?.name).toBe("launch: start the daemon");
      expect(result.steps.slice(1).some((step) => step.details[0]?.includes(`the socket file ${absolute}`))).toBe(true);
      void what;
    }
    // (1b) The ABSOLUTE socket: the same, by its own name.
    for (const [what, run] of entryPoints) {
      const result = await run(absolute);
      expect(result.passed).toBe(false);
      expect(result.steps[0]?.name).toBe("launch: start the daemon");
      expect(result.steps.length).toBeGreaterThan(1);
      expect(result.steps.slice(1).every((step) => step.name === "the teardown of the daemon failed")).toBe(true);
      expect(result.steps.slice(1).some((step) => step.details[0]?.includes(`the socket file ${absolute}`))).toBe(true);
      void what;
    }
    // (2) An EMPTY socket: refused by the instance; the runner puts no automatic socket in its
    //     place, and decides no folder of a run for it. (Before round 5 this path removed the
    //     WORKING DIRECTORY of the test: see the row of the guard, after this one.) THE GUARD IS
    //     PINNED BEFORE this part runs (above): without it, these calls remove the working directory.
    expect(runnerSource).toContain("names no folder of a run"); // the refusal of `removeRunFolder`
    for (const [what, run] of entryPoints) {
      const result = await run("");
      expect(result.passed).toBe(false);
      expect(result.steps.map((step) => step.name)).toEqual(["launch: start the daemon"]);
      expect(result.steps[0]?.details[0]).toContain("socket path is empty");
      expect(result.failureMessage).toBe(result.steps[0]?.details[0]);
      void what;
    }
    // Nothing was made beside an empty name in the working directory of the harness, and the
    // working directory is whole.
    expect(existsSync("-env")).toBe(false);
    expect(existsSync("-ws")).toBe(false);
    expect(existsSync("package.json")).toBe(true);
  }, 120_000);

  test("C-4: a failed launch whose rollback was CLEAN has ONE step (round 5, F-96): through both entry points, a launch that cannot make the home of its daemon says the launch and nothing else; the mark alone is the step of a daemon still there; the options of a launch that cannot be made are a failed result too, not a rejection (F-95)", async () => {
    if (process.getuid?.() === 0) return; // root may write anywhere: the locked folder cannot be made
    const projectRoot = folderOf("r5-clean");
    const playbook = join(projectRoot, "p.yaml");
    writeFileSync(playbook, ["name: never-launched", "steps:", "  - name: never reached", "    eval: '(+ 1 1)'", ""].join("\n"));
    let files = 0;
    const testFile = (): string => {
      const file = join(projectRoot, `t${++files}.tmax-use.ts`);
      writeFileSync(file, `import { test } from ${JSON.stringify(join(import.meta.dir, "..", "..", "tmax-use", "test", "index.ts"))};\ntest("never reached", async () => { throw new Error("a test ran without its daemon"); });\n`);
      return file;
    };
    const entryPoints = [
      ["a playbook", (socketPath: string) => throughTheRunner(() => runPlaybook(playbook, { socketPath, projectRoot }))],
      ["a TypeScript test file", (socketPath: string) => throughTheRunner(() => runTestFile(testFile(), { socketPath, projectRoot, outputDir: root }))],
    ] as const;
    // The folder of the socket is there and can be swept (nothing is in it), and nobody may write
    // in it: the home of the daemon cannot be made — AFTER the sweep-up succeeded. The rollback
    // then releases a path that holds nothing: clean.
    const locked = folderOf("r5-clean-locked");
    chmodSync(locked, 0o500);
    try {
      for (const [what, run] of entryPoints) {
        const result = await run(join(locked, "s"));
        expect(result.passed).toBe(false);
        expect(result.steps.map((step) => step.name)).toEqual(["launch: start the daemon"]);
        expect(result.steps[0]?.details[0]).toContain("could not be made ready");
        expect(result.failureMessage).toBe(result.steps[0]?.details[0]);
        void what;
      }
      expect(readdirSync(locked)).toEqual([]); // nothing was left behind in it
    } finally {
      chmodSync(locked, 0o700);
    }
    // The builder itself: an ordinary failure without typed failures is ONE step; the mark alone
    // (a sweep-up that refused) is a daemon still there; typed failures are one step each.
    const plain = __runnerInternals.failedLaunchStepsOf(ErrorOf.daemonNotResponsive("x", "spawn failed"), undefined);
    expect(plain.map((step) => step.name)).toEqual(["launch: start the daemon"]);
    expect(plain[0]?.details[0]).toBe("daemon not responsive on x: spawn failed");
    const marked = __runnerInternals.failedLaunchStepsOf(ErrorOf.daemonLeftBehind("x", "nothing proves that nobody listens"), undefined);
    expect(marked.map((step) => step.name)).toEqual(["launch: start the daemon", "the daemon did not exit"]);
    const typed = __runnerInternals.failedLaunchStepsOf({ ...ErrorOf.daemonLeftBehind("x", "wrapped"), first: ErrorOf.subprocessFailed("the spawn failed"), leftBehind: [{ kind: "stopFailed", error: ordinaryLeft("x") }] }, undefined);
    // Round 8 (F-153): this row used to expect the steps of the list alone here — the mark read
    // apart from its list. A marked answer whose list holds no survival gets its step FIRST.
    expect(typed.map((step) => step.name)).toEqual(["launch: start the daemon", "the daemon did not exit", "the teardown of the daemon failed"]);
    expect(typed[0]?.details[0]).toBe("the spawn failed");
    // (F-95) The OPTIONS of a launch that cannot be made: settled, with no socket, and the failed
    // result says it — never a rejection past the runner.
    const attempt = await __runnerInternals.launchSettled({ projectRoot }, (): InstanceOptions => { throw new Error("no folder was found for a socket"); });
    expect(attempt.socketPath).toBeUndefined();
    expect(Either.isLeft(attempt.answer)).toBe(true);
    const notMade = __runnerInternals.failedLaunchStepsOf((attempt.answer as { left: TmaxUseError }).left, undefined);
    expect(notMade.map((step) => step.name)).toEqual(["launch: start the daemon"]);
    expect(notMade[0]?.details[0]).toContain("the socket of the run could not be made: no folder was found for a socket");
  }, 60_000);

  test("C-1: the REAL stop keeps the causes of its own way (round 5, F-97): a quit that did not go through and a SIGKILL that was not delivered are SAID beside the fact that the daemon did not exit — not only the generic sentence", async () => {
    const socketPath = inTheRun("r5-stop-causes");
    const privateFolder = `${socketPath}-env`;
    const workspaceFolder = `${socketPath}-ws`;
    // A child that cannot be killed: `kill()` says so, and it never exits. No daemon answers on the
    // socket (there is none): the quit does not go through.
    const immortal = {
      exitCode: null,
      signalCode: null as string | null,
      kill: (): boolean => false,
      on: () => undefined,
      once: () => undefined,
    } as unknown as ChildProcessWithoutNullStreams;
    try {
      const launched = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            mkdirSync(workspaceFolder, { recursive: true });
            writeFileSync(socketPath, "");
            return TaskEither.right(immortal);
          },
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      rmSync(socketPath, { force: true }); // the daemon closed its socket and is on its way out — but it does not exit
      const closed = await launched.right.close().run();
      expect(Either.isLeft(closed)).toBe(true);
      if (Either.isRight(closed)) throw new Error("unreachable");
      expect(isDaemonStillThere(closed.left)).toBe(true);
      expect(closed.left.message).toContain("it did not exit after SIGKILL");
      expect(closed.left.message).toContain("SIGKILL was not delivered");
      expect(closed.left.message).toContain("the quit did not go through");
      // Round 6 (F-130): the diagnostic of the client itself is kept, not the text of an object.
      expect(closed.left.message).toContain("Error connecting to tmax server");
      expect(closed.left.message).not.toContain("[object Object]");
      // Round 8 (F-153): the daemon still there is a failure of the TYPED list too, once, first — a
      // caller that reads the kinds, never a message, sees that it did not exit.
      expect(closed.left.leftBehind?.map((failure) => failure.kind)).toEqual(["daemonStillThere", "stopFailed", "stopFailed"]);
      // Nothing is released over it.
      expect(existsSync(privateFolder)).toBe(true);
      expect(existsSync(workspaceFolder)).toBe(true);
    } finally {
      rmSync(socketPath, { force: true });
      rmSync(privateFolder, { recursive: true, force: true });
      rmSync(workspaceFolder, { recursive: true, force: true });
    }
  }, 30_000);
});
describe("#506, round 5: the members of the coach, in the code the piece owns", () => {
  // THIS ROW WAS SEEN RED ONCE, BY ACCIDENT, on 2026-12-19 at 04:03: on the tree without the guard
  // `removeRunFolder("")` removed `.` — the working directory of the test, the worktree of the tab,
  // with the evidence of five rounds in it. It is never run on a tree without the guard, and the
  // file of the piece is run from a disposable copy of the tree (docs/learnings.md).
  test("C-4: the folder of a run is removed only for a socket that NAMES one (round 5, the incident): an empty path, `.`, a relative path, a socket at the root — each is refused and said, and the working directory loses nothing", async () => {
    const before = readdirSync(".").sort();
    for (const socketPath of ["", ".", "relative/s", "/s", "/"]) {
      const said = await removeRunFolder(socketPath);
      expect(said).toMatch(/names no folder of a run/);
    }
    // `finishRun` hands the refusal on, whatever the caller decided.
    expect(await finishRun("", true, Either.right<unknown, TmaxUseError>(undefined))).toContain("names no folder of a run");
    expect(await finishRun(".", true, Either.right<unknown, TmaxUseError>(undefined))).toContain("names no folder of a run");
    // The working directory is whole.
    expect(readdirSync(".").sort()).toEqual(before);
    expect(existsSync("package.json")).toBe(true);
  }, 30_000);

  test("C-1: a relative socket is RESOLVED ONCE at the door, on the written characters, and that one name is the whole instance (round 5, F-103 — the policy, decided on a measure): a relative `link/../s` names the LEXICAL destination for the spawn, the client, both folders and the release; the physical destination (what the kernel reads: the link first) is never touched", async () => {
    if (process.getuid?.() === 0) return;
    const here = folderOf("f103");
    const target = join(here, "target", "deep");
    mkdirSync(target, { recursive: true });
    symlinkSync(target, join(here, "linkdir"));
    // The two destinations: what the written characters name (`linkdir/..` is `here`) …
    const lexical = join(here, "s");
    // … and what the kernel names when it reads the path as written (the link first: `target/deep/..` is `target`).
    const up = Array(process.cwd().split("/").filter(Boolean).length).fill("..").join("/");
    const relativeSocket = `${up}/${here.slice(1)}/linkdir/../s`;
    expect(isAbsolute(relativeSocket)).toBe(false);
    // The setup is what it claims: here the kernel and the written characters disagree.
    writeFileSync(join(here, "target", "probe"), "");
    expect(existsSync(`${here}/linkdir/../probe`)).toBe(true);
    expect(existsSync(join(here, "probe"))).toBe(false);
    // What stands at the PHYSICAL destination is somebody else's: a stale home.
    mkdirSync(join(here, "target", "s-env", "home"), { recursive: true });
    writeFileSync(join(here, "target", "s-env", "home", "stale.txt"), "somebody else's\n");
    const seen: { socketPath?: string; home?: string } = {};
    const launched = await TmaxInstance.launch(
      { socketPath: relativeSocket },
      {
        spawnDaemon: (spec) => {
          seen.socketPath = spec.socketPath;
          seen.home = spec.env.HOME;
          mkdirSync(`${lexical}-ws`, { recursive: true });
          writeFileSync(spec.socketPath, "");
          return TaskEither.right(childDouble("exits-on-kill", [], spec.socketPath));
        },
        makeClient: () => clientSaying("2"),
      },
    ).run();
    if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
    // ONE name: resolved, absolute, the lexical destination — for the spawn and its home.
    expect(seen.socketPath).toBe(lexical);
    expect(seen.home).toBe(`${lexical}-env/home`);
    expect(launched.right.socketPath).toBe(lexical);
    // The harness made its folders at the lexical place.
    expect(existsSync(`${lexical}-env/home`)).toBe(true);
    expect(stoppedByTheKill(await launched.right.close().run())).toBe(true); // round 6: a double, so the quit is said failed, typed
    expect(existsSync(`${lexical}-env`)).toBe(false);
    expect(existsSync(`${lexical}-ws`)).toBe(false);
    // The physical destination was never touched: what stood there still stands.
    expect(readFileSync(join(here, "target", "s-env", "home", "stale.txt"), "utf8")).toBe("somebody else's\n");
    expect(existsSync(join(here, "target", "probe"))).toBe(true);
  }, 30_000);

  test("C-1: a probe that is no proof says HOW it ended (round 5, F-113): a connect that could not look (a folder nobody may search) and a connection that was accepted are named in the refusal; neither reaches a spawn", async () => {
    if (process.getuid?.() === 0) return; // root searches anywhere
    const dark = folderOf("f113-dark");
    chmodSync(dark, 0o000);
    const spawn = { attempts: 0 };
    try {
      const unsearchable = await TmaxInstance.launch({ socketPath: join(dark, "s") }, { spawnDaemon: cannotSpawn(spawn), makeClient: () => clientSaying("2") }).run();
      expect(Either.isLeft(unsearchable)).toBe(true);
      if (Either.isRight(unsearchable)) throw new Error("unreachable");
      expect(isDaemonStillThere(unsearchable.left)).toBe(true);
      // Round 6 and 7: what the witnesses said follows the code inside the same words.
      expect(unsearchable.left.message).toMatch(/nothing proves that nobody listens on the socket \(the connect ended with E[A-Z]+[,)]/);
      expect(existsSync(dark)).toBe(true);
    } finally {
      chmodSync(dark, 0o700);
    }
    // A connection that is accepted is named as what it is.
    const wedged = inTheRun("f113-accepted");
    const silent = createServer((peer) => { peer.on("error", () => undefined); });
    await new Promise<void>((ready) => silent.listen(wedged, () => ready()));
    try {
      const accepted = await TmaxInstance.launch({ socketPath: wedged }, { spawnDaemon: cannotSpawn(spawn), makeClient: () => clientSaying("2") }).run();
      expect(Either.isLeft(accepted)).toBe(true);
      if (Either.isRight(accepted)) throw new Error("unreachable");
      expect(accepted.left.message).toContain("nothing proves that nobody listens on the socket (a connection was accepted)");
    } finally {
      silent.close();
    }
    expect(spawn.attempts).toBe(0);
  }, 30_000);

  test("C-1: a stop that answers typed failures of its own keeps them as they are (round 5, F-114): two failures stay two, in order — not one generic failure of a stop", async () => {
    const socketPath = inTheRun("f114");
    const workspaceFolder = `${socketPath}-ws`;
    const typed: TmaxUseError = {
      ...ErrorOf.daemonNotResponsive(socketPath, "the stop failed on its way"),
      first: ErrorOf.subprocessFailed("the first"),
      leftBehind: [
        { kind: "stopFailed", error: ErrorOf.subprocessFailed("the quit did not go through") },
        { kind: "leftBehind", path: "/a/folder/of/nobody", why: "EACCES: permission denied" },
      ],
    };
    try {
      const launched = await TmaxInstance.launch(
        { socketPath },
        {
          spawnDaemon: () => {
            mkdirSync(workspaceFolder, { recursive: true });
            writeFileSync(socketPath, "");
            return TaskEither.right(childDouble("already-exited"));
          },
          stopDaemon: (child) => (child === null ? TaskEither.right(undefined) : TaskEither.left(typed)),
          makeClient: () => clientSaying("2"),
        },
      ).run();
      if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
      rmSync(socketPath, { force: true });
      const closed = await launched.right.close().run();
      expect(Either.isLeft(closed)).toBe(true);
      if (Either.isRight(closed)) throw new Error("unreachable");
      expect(closed.left.leftBehind?.map((failure) => (failure.kind === "leftBehind" ? `${failure.kind}:${failure.path}` : failure.kind))).toEqual(["stopFailed", "leftBehind:/a/folder/of/nobody"]);
      expect(closed.left.message).toContain("the quit did not go through");
      expect(closed.left.message).toContain("/a/folder/of/nobody");
      expect(existsSync(workspaceFolder)).toBe(false); // the daemon is gone: the release ran
    } finally {
      rmSync(socketPath, { force: true });
      rmSync(workspaceFolder, { recursive: true, force: true });
    }
  }, 30_000);

  test("C-4: a test file that cannot be imported, or that registers no test, is a named failed STEP (round 5, F-109): one step by failure, the first failure for the message; no daemon is launched for either", async () => {
    const projectRoot = folderOf("f109");
    const throwing = join(projectRoot, "throws.tmax-use.ts");
    writeFileSync(throwing, 'throw new Error("the import failed");\n');
    const notImported = await throughTheRunner(() => runTestFile(throwing, { socketPath: inTheRun("f109-unused-a"), projectRoot, outputDir: root }));
    expect(notImported.passed).toBe(false);
    expect(notImported.steps.map((step) => step.name)).toEqual(["setup: import the test file"]);
    expect(notImported.steps[0]?.details[0] ?? "").toContain("the import failed");
    expect(notImported.failureMessage).toBe(notImported.steps[0]?.details[0] ?? "");
    const empty = join(projectRoot, "empty.tmax-use.ts");
    writeFileSync(empty, "export {};\n");
    const none = await throughTheRunner(() => runTestFile(empty, { socketPath: inTheRun("f109-unused-b"), projectRoot, outputDir: root }));
    expect(none.steps.map((step) => step.name)).toEqual(["setup: register the tests"]);
    expect(none.failureMessage).toBe(none.steps[0]?.details[0] ?? "");
    // The sockets were never used: no daemon was launched on them.
    expect(existsSync(inTheRun("f109-unused-a"))).toBe(false);
    expect(existsSync(inTheRun("f109-unused-b"))).toBe(false);
  }, 30_000);

  test("C-1, C-4: a claim that cannot be INSPECTED is no absence of a claim; a removal or a release that fails is not a success (round 5, F-120, F-121)", () => {
    if (process.getuid?.() === 0) return; // root may search anywhere
    // A claim in a folder nobody may search: the look cannot be made, so nothing is removed.
    const dark = folderOf("f120-dark");
    writeFileSync(retentionFileOf(dark), "a daemon\n");
    chmodSync(dark, 0o000);
    try {
      expect(isRetained(dark)).toBe(true);
      expect(removeOwnedDir(dark)).toBe("kept");
    } finally {
      chmodSync(dark, 0o700);
    }
    expect(readFileSync(retentionFileOf(dark), "utf8")).toBe("a daemon\n");
    // No claim at all: absence, and a release that finds nothing to release went well.
    const empty = folderOf("f120-empty");
    expect(isRetained(empty)).toBe(false);
    expect(releaseRetention(empty)).toBe(true);
    expect(removeOwnedDir(empty)).toBe("removed");
    // A removal that FAILS is said, with its path and cause — never "removed".
    const stuck = folderOf("f121-stuck");
    mkdirSync(join(stuck, "child"), { recursive: true });
    writeFileSync(join(stuck, "child", "x"), "x\n");
    chmodSync(join(stuck, "child"), 0o500);
    const failed = removeOwnedDir(stuck);
    expect(typeof failed === "object" ? failed.failed : String(failed)).toMatch(new RegExp(`^${stuck.replaceAll(".", "\\.")} could not be removed: E[A-Z]+: `));
    expect(readFileSync(join(stuck, "child", "x"), "utf8")).toBe("x\n");
    chmodSync(join(stuck, "child"), 0o700);
    // A release that FAILS is not a success: the claim still stands.
    const held = folderOf("f121-held");
    writeFileSync(retentionFileOf(held), "a daemon\n");
    chmodSync(held, 0o500);
    try {
      expect(releaseRetention(held)).toBe(false);
      expect(isRetained(held)).toBe(true);
    } finally {
      chmodSync(held, 0o700);
    }
  }, 30_000);

  test("C-4: the benchmark FINALIZES a launch that failed too (round 5, F-112): the folder of the run goes when nothing is kept, is said when it cannot go, and is nobody's when the caller gave the socket; no measure, no close", async () => {
    const bench = folderOf("bench-r5");
    const never = async (): Promise<never> => { throw new Error("called without a daemon"); };
    const said = (promise: Promise<unknown>): Promise<string> => promise.then(() => "RESOLVED", (error: unknown) => whyText(error));
    // (1) An ordinary failure: the cause of the launch, and the folder of the run goes.
    const own = join(bench, "own");
    mkdirSync(own, { recursive: true });
    const socketOfOwn = join(own, "server");
    const failure = await said(runE2EBenchThrough<undefined>(socketOfOwn, own, { launch: () => Promise.resolve(Either.left<TmaxUseError, undefined>(ErrorOf.daemonNotResponsive(socketOfOwn, "spawn failed"))), measure: never, close: never }));
    expect(failure).toBe("bench e2e: TmaxInstance.launch failed: daemon not responsive on " + socketOfOwn + ": spawn failed");
    expect(existsSync(own)).toBe(false);
    // (2) A folder of the run that cannot be removed: said after the launch, with its path.
    if (process.getuid?.() !== 0) {
      const denied = join(bench, "denied");
      mkdirSync(join(denied, "run"), { recursive: true });
      chmodSync(denied, 0o500);
      try {
        const socketOfRun = join(denied, "run", "server");
        const both = await said(runE2EBenchThrough<undefined>(socketOfRun, join(denied, "run"), { launch: () => Promise.resolve(Either.left<TmaxUseError, undefined>(ErrorOf.daemonNotResponsive(socketOfRun, "spawn failed"))), measure: never, close: never }));
        chmodSync(denied, 0o700);
        expect(both.startsWith("bench e2e: TmaxInstance.launch failed: ")).toBe(true);
        expect(both).toContain("; the folder of the run could not be removed");
        expect(both).toContain(join(denied, "run"));
      } finally {
        chmodSync(denied, 0o700);
      }
    }
    // (3) The socket of the caller: no folder of the benchmark's, nothing to decide.
    const callers = join(bench, "caller-owned");
    mkdirSync(callers, { recursive: true });
    const socketOfTheCaller = join(callers, "server");
    const failureOfTheCaller = await said(runE2EBenchThrough<undefined>(socketOfTheCaller, null, { launch: () => Promise.resolve(Either.left<TmaxUseError, undefined>(ErrorOf.daemonNotResponsive(socketOfTheCaller, "spawn failed"))), measure: never, close: never }));
    expect(failureOfTheCaller).toBe("bench e2e: TmaxInstance.launch failed: daemon not responsive on " + socketOfTheCaller + ": spawn failed");
    expect(existsSync(callers)).toBe(true);
  }, 30_000);

  test("C-1: the end of the file says the survivors AND what else it saw (round 5, F-116): a survivor hides no failure, and nothing is removed then", () => {
    const where = newLedger();
    where.survivors.push("/x/a-daemon");
    where.failures.push("a failure seen beside it");
    const removed: string[] = [];
    let said = "";
    try {
      endOfFile(where, root, (theRoot) => removed.push(theRoot));
    } catch (error) {
      said = whyText(error);
    }
    expect(said).toContain("/x/a-daemon");
    expect(said).toContain("a failure seen beside it");
    expect(removed).toEqual([]);
  });
});

/** A double of a launched daemon for the rows of the runner of rounds 6 and 8 (the one of round 4
 *  stands inside its own block). `whenFramed` runs each time the runner asks for its frame:
 *  a row makes the CALLER change its options there, while the run is in flight. */
function doubleOf(socketPath: string, closeAnswer: () => Promise<Answer> = () => Promise.resolve(Either.right<void, TmaxUseError>(undefined)), whenFramed: () => void = () => undefined): { readonly instance: TmaxInstance; readonly closes: () => number } {
  let closes = 0;
  const client = { eval: (): TaskEither<TmaxUseError, string> => TaskEither.right<string, TmaxUseError>("") } as unknown as TmaxClient;
  const made = {
    socketPath,
    client,
    frame: (): Frame => { whenFramed(); return new Frame(client, "double", { width: 80, height: 24 }); },
    close: (): TaskEither<TmaxUseError, void> => TaskEither.from(async () => { closes += 1; return (await closeAnswer()) as Either<TmaxUseError, void>; }),
  };
  return { instance: made as unknown as TmaxInstance, closes: () => closes };
}
const nothing = (): void => undefined;

describe("#506, round 6: a refusal is no proof; what the stop could not do; who owns a folder; what the ledger knows", () => {
  const { runPlaybookOn, runRegisteredTests } = __runnerInternals;

  test("C-1: a REFUSED connect is no proof while a holder is there (round 6, F-129): a live listener whose accept queue is full refuses the next connection (MEASURED by #380) — the sweep-up keeps its socket and both of its folders, starts nothing and says why; a handle whose child is gone touches nothing of it either; once that listener is gone, its stale socket is swept as before", async () => {
    // Round 7: a SHORT private folder of the row. MEASURED on 2026-12-19: this machine binds socket
    // names of 200 bytes and more, but lsof reads at most 103 — and under the wrapper of the unit
    // suite — under a temp folder of about 60 bytes or more, as it gives one (that of the tab: 82
    // bytes) — every socket of this file is past that line. Under the folder of the file this row could
    // not be made there; under its own folder it is the same row in the suite and alone.
    const folder = shortPrivateFolder("/tmp/tmax-506-refusal-");
    try {
      const full = join(folder, "full");
      const wedged = join(folder, "late");
      // lsof reads at most 103 bytes of the name of a socket (#380): past that it is not asked, and
      // a listener that wrote no lock is not seen. The row needs the state it can see.
      expect(lsofReadsName(full)).toBe(true);
      let saturated: SaturatedListener | undefined;
      let late: SaturatedListener | undefined;
      try {
        saturated = await saturatedHolder(full, "f129-listener.ts");
        // Only macOS is known to refuse the next connection. "refused" is the state this row needs:
        // a timeout or another error is NOT that state.
        expect(saturated.outcome).toBe("refused");
        mkdirSync(`${full}-env/home`, { recursive: true });
        writeFileSync(`${full}-env/home/kept.txt`, "the home of a living daemon\n");
        writeFileSync(`${full}-ws`, "what a living daemon keeps in its workspace\n");
        const attempts = { attempts: 0 };
        const swept = await TmaxInstance.launch({ socketPath: full }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn(attempts) }).run();
        // Refused, with the mark: nothing was started, and what the living listener had is byte for byte there.
        expect(Either.isLeft(swept)).toBe(true);
        if (Either.isLeft(swept)) {
          expect(isDaemonStillThere(swept.left)).toBe(true);
          expect(swept.left.message).toContain("ECONNREFUSED");
          expect(swept.left.message).toContain("holds the socket");
        }
        expect(attempts.attempts).toBe(0);
        expect(existsSync(full)).toBe(true);
        expect(readFileSync(`${full}-env/home/kept.txt`, "utf8")).toBe("the home of a living daemon\n");
        expect(readFileSync(`${full}-ws`, "utf8")).toBe("what a living daemon keeps in its workspace\n");
        // A handle whose child is GONE and a listener that took the path: the late close sends it
        // no quit and touches nothing of the path — refused or not.
        const launched = await TmaxInstance.launch({ socketPath: wedged }, {
          // A daemon that was started, answered, and is over by the time its handle is closed.
          spawnDaemon: () => { writeFileSync(wedged, ""); return TaskEither.right<ChildProcessWithoutNullStreams, TmaxUseError>(childDouble("already-exited")); },
          makeClient: () => clientSaying("2"),
        }).run();
        if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
        rmSync(wedged); // a listener binds a path where no file stands
        late = await saturatedHolder(wedged, "f129-late-listener.ts");
        expect(late.outcome).toBe("refused");
        const closed = await launched.right.close().run();
        expect(Either.isLeft(closed)).toBe(true);
        if (Either.isRight(closed)) throw new Error("unreachable");
        expect(isDaemonStillThere(closed.left)).toBe(true);
        expect(existsSync(wedged)).toBe(true);
      } finally {
        // The listeners are this row's: stopped by the helper, and their exits are waited for.
        if (late !== undefined) await endSaturated(late);
        if (saturated !== undefined) await endSaturated(saturated);
      }
      // The control: the listener is gone and its socket file stayed behind (it was killed): the
      // refused connect is a proof now — lsof sees nobody holding the socket — and the stale path is swept.
      expect(existsSync(full)).toBe(true);
      const control = await TmaxInstance.launch({ socketPath: full }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn({ attempts: 0 }) }).run();
      expect(Either.isLeft(control)).toBe(true);
      if (Either.isLeft(control)) expect(control.left.message).toContain("was to be refused before any spawn");
      expect(existsSync(full)).toBe(false);
      expect(existsSync(`${full}-env`)).toBe(false);
    } finally {
      removeShortPrivateFolder(folder, "/tmp/tmax-506-refusal-");
    }
  }, 90_000);

  test("C-1: the REAL stop keeps what it could not do, typed and with the diagnostic of the client, when the daemon exits all the same (round 6, F-130): a quit that did not go through, then a kill that ended the daemon", async () => {
    const socketPath = inTheRun("f130-quit");
    const launched = await TmaxInstance.launch({ socketPath }, {
      // The socket file is there and nobody listens on it (a daemon that lost its listener): the
      // real client of the quit cannot connect.
      spawnDaemon: () => { writeFileSync(socketPath, ""); return TaskEither.right<ChildProcessWithoutNullStreams, TmaxUseError>(childDouble("exits-on-kill", [], socketPath)); },
      makeClient: () => clientSaying("2"),
    }).run();
    if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
    const closed = await launched.right.close().run();
    expect(Either.isLeft(closed)).toBe(true);
    if (Either.isRight(closed)) throw new Error("unreachable");
    // The daemon is GONE: no mark, the folders went with it.
    expect(isDaemonStillThere(closed.left)).toBe(false);
    expect(existsSync(`${socketPath}-env`)).toBe(false);
    expect(existsSync(`${socketPath}-ws`)).toBe(false);
    // What the stop could not do is kept TYPED, with what the client said — not a text of an object.
    expect(closed.left.leftBehind?.map((failure) => failure.kind)).toEqual(["stopFailed"]);
    const said = closed.left.leftBehind!.map(errorsOf.describeTeardownFailure).join(" ");
    expect(said).toContain("the quit did not go through");
    expect(said).toContain("Error connecting to tmax server");
    expect(said).not.toContain("[object Object]");
    // Round 7 (a LOW finding of the verdict of 9): the FIRST error says what happened — the daemon
    // was stopped, not as it should have been. It used to say "the path of the instance could not be
    // released", which was false: the path was released.
    expect(closed.left.message).toContain("the daemon was stopped, but not as it should have been");
    expect(closed.left.message).not.toContain("could not be released");
  }, 30_000);

  test("C-1, C-4: the mark survives the composition of a rollback (round 6, the coach, MEMBER-6): a stop that answers the mark with a typed list of its own — the launch answers the mark AND every cause, and the folder of the run stays", async () => {
    const socketPath = inTheRun("f-mark-composed");
    const quitFailure = ErrorOf.subprocessFailed("the quit did not go through (Error connecting to tmax server)", "tmaxclient");
    const marked = { ...ErrorOf.daemonLeftBehind(socketPath, "it did not exit after SIGKILL"), leftBehind: [{ kind: "stopFailed", error: quitFailure }] } as TmaxUseError;
    const launched = await TmaxInstance.launch({ socketPath }, {
      spawnDaemon: () => { writeFileSync(socketPath, ""); return TaskEither.right<ChildProcessWithoutNullStreams, TmaxUseError>(childDouble("never")); },
      // The sweep-up (a child of nobody) is free; the rollback is answered by a stop that carries the mark and a cause.
      stopDaemon: (child) => child === null ? TaskEither.right<void, TmaxUseError>(undefined) : TaskEither.left<TmaxUseError, void>(marked),
      makeClient: () => clientSaying("no"),
    }).run();
    expect(Either.isLeft(launched)).toBe(true);
    if (Either.isRight(launched)) throw new Error("unreachable");
    expect(isDaemonStillThere(launched.left)).toBe(true);
    expect([...(launched.left.leftBehind ?? [])].map((failure) => failure.kind).sort()).toEqual(["daemonStillThere", "stopFailed"]);
    expect(launched.left.leftBehind!.map(errorsOf.describeTeardownFailure).join(" ")).toContain("Error connecting to tmax server");
    // And so the runner keeps the folder of the run.
    const runFolder = folderOf("f-mark-composed-run");
    const sentinel = join(runFolder, "the-run.txt");
    writeFileSync(sentinel, "the run\n");
    const socketOfTheRun = join(runFolder, "server");
    const composed = { ...launched.left, socketPath: socketOfTheRun } as TmaxUseError;
    expect(await finishRun(socketOfTheRun, true, Either.left<TmaxUseError, unknown>(composed))).toBeUndefined();
    expect(existsSync(sentinel)).toBe(true);
  }, 30_000);

  test("C-4: WHO OWNS the socket is decided ONCE, at the acquisition (round 6, F-133): a caller that clears its own option while the run is in flight does not turn its socket into the sweep's — the folder of the caller stays, in both bodies of the runner", async () => {
    for (const entry of ["a playbook", "a TypeScript test file"] as const) {
      // (1) The caller's socket: the caller clears the property when the runner asks for its frame.
      const parent = folderOf(`f133-${entry === "a playbook" ? "playbook" : "tests"}`);
      const socketPath = join(parent, "s");
      const sentinel = join(parent, "the-caller-s.txt");
      writeFileSync(sentinel, "the caller's\n");
      const opts: RunnerOptions & { socketPath?: string } = { socketPath, projectRoot: root, outputDir: root };
      const double = doubleOf(socketPath, undefined, () => { delete opts.socketPath; });
      const result = entry === "a playbook"
        ? await runPlaybookOn({ name: "f133", steps: [] } as unknown as Parameters<typeof runPlaybookOn>[0], "f133.yaml", opts, double.instance, socketPath, Date.now(), false)
        : await runRegisteredTests([], "t.tmax-use.ts", opts, double.instance, socketPath, Date.now(), false);
      expect(result.passed, entry).toBe(true);
      expect(existsSync(sentinel), entry).toBe(true);
      expect(double.closes(), entry).toBe(1);
      // (2) The sweep's own socket: the folder of the run goes, as before.
      const own = folderOf(`f133-own-${entry === "a playbook" ? "playbook" : "tests"}`);
      const socketOfTheRun = join(own, "server");
      const ownDouble = doubleOf(socketOfTheRun);
      const ownOpts: RunnerOptions = { projectRoot: root, outputDir: root };
      const ownResult = entry === "a playbook"
        ? await runPlaybookOn({ name: "f133", steps: [] } as unknown as Parameters<typeof runPlaybookOn>[0], "f133.yaml", ownOpts, ownDouble.instance, socketOfTheRun, Date.now(), true)
        : await runRegisteredTests([], "t.tmax-use.ts", ownOpts, ownDouble.instance, socketOfTheRun, Date.now(), true);
      expect(ownResult.passed, entry).toBe(true);
      expect(existsSync(own), entry).toBe(false);
    }
  }, 30_000);

  test("C-4: through the REAL entry points, the folder of a socket the CALLER gave is never removed (round 6, F-133): the caller's option is cleared after the launch selected its socket, in a playbook and in a file of tests with one failing test", async () => {
    const projectRoot = folderOf("f133-real");
    const playbook = join(projectRoot, "p.yaml");
    writeFileSync(playbook, ["name: f133", "steps:", "  - name: a step", "    eval: '(+ 1 1)'", "    expect:", '      result_contains: "2"', ""].join("\n"));
    // A file that registers one failing test: the daemon is LAUNCHED, the test fails, and the run
    // ends in a failed step — the finalization decides the folder of the run on that path too. (A
    // file that cannot be imported, or that registers nothing, is answered BEFORE any launch:
    // there would be no premise to clear.)
    const broken = join(projectRoot, "failing.tmax-use.ts");
    writeFileSync(broken, `import { test } from ${JSON.stringify(join(import.meta.dir, "..", "..", "tmax-use", "test", "index.ts"))};\ntest("a test that fails", async () => { throw new Error("the test failed"); });\n`);
    for (const entry of ["a playbook", "a TypeScript test file"] as const) {
      const parent = folderOf(`f133-real-${entry === "a playbook" ? "playbook" : "tests"}`);
      const socketPath = join(parent, "s");
      const sentinel = join(parent, "the-caller-s.txt");
      writeFileSync(sentinel, "the caller's\n");
      const opts: RunnerOptions & { socketPath?: string } = { socketPath, projectRoot, outputDir: root };
      // The private folder of the instance appears when the launch has its socket and made the home
      // of its daemon: the selection is over. The caller clears its property then, while the daemon starts.
      const watch = setInterval(() => { if (existsSync(`${socketPath}-env`)) delete opts.socketPath; }, 20);
      try {
        const result = await throughTheRunner(() => entry === "a playbook" ? runPlaybook(playbook, opts) : runTestFile(broken, opts));
        expect(result.steps.map((step) => step.name).some((name) => /folder of the run/.test(name)), entry).toBe(false);
        if (entry === "a playbook") expect(result.passed).toBe(true);
        else expect(result.steps.map((step) => step.name)).toEqual(["a test that fails"]);
      } finally {
        clearInterval(watch);
      }
      expect(opts.socketPath, `${entry}: the premise of the row`).toBeUndefined();
      expect(existsSync(sentinel), entry).toBe(true);
      expect(existsSync(`${socketPath}-env`), entry).toBe(false); // what was the instance's went with its daemon
      expect(existsSync(`${socketPath}-ws`), entry).toBe(false);
    }
  }, 180_000);

  test("C-4: a headed session that BELONGS TO THE CALLER is never taken for the runner's (round 6, the coach, MEMBER-7): the wait for the attachment throws after the session was acquired — the cleanup takes the window the runner made and leaves the session", async () => {
    const socket = inTheRun("f-headed");
    const double = doubleOf(socket);
    headedSeen.cleaned.length = 0;
    headedSeen.started.length = 0;
    headedSeen.attach = () => Promise.reject(new Error("the wait for the attachment threw"));
    const result = await runPlaybookOn(
      { name: "f-headed", steps: [] } as unknown as Parameters<typeof runPlaybookOn>[0],
      "f-headed.yaml", { socketPath: socket, projectRoot: root, headed: true, session: "the-session-of-the-caller" }, double.instance, socket, Date.now(), false,
    );
    expect(headedSeen.started).toEqual(["the-session-of-the-caller"]);
    expect(result.steps.map((step) => step.name)).toEqual(["the playbook threw"]);
    expect(double.closes()).toBe(1);
    // The cleanup was told whose session it is: only the window of the runner goes.
    expect(headedSeen.cleaned).toEqual([{ session: "the-session-of-the-caller", ofTheCaller: true }]);
    headedSeen.attach = () => Promise.resolve(Either.right<void, TmaxUseError>(undefined));
  }, 30_000);

  test("C-4: the benchmark removes the folder IT OWNS, never the folder of the socket (round 6, the coach, MEMBER-8): two different folders — the one of the caller stays, and the mismatch is said", async () => {
    const own = folderOf("f-own-dir");
    const elsewhere = folderOf("f-other-dir");
    const sentinel = join(elsewhere, "the-caller.txt");
    writeFileSync(sentinel, "the caller's\n");
    const causes = await finalizeE2E(join(elsewhere, "s"), own, [], Either.right<void, TmaxUseError>(undefined));
    expect(existsSync(sentinel)).toBe(true);
    expect(causes.length).toBe(1);
    expect(causes[0]).toContain("the folder of the run was not removed");
    expect(causes[0]).toContain(own);
    // The same folder for both: it goes, and nothing is said.
    const same = folderOf("f-same-dir");
    expect(await finalizeE2E(join(same, "s"), same, [], Either.right<void, TmaxUseError>(undefined))).toEqual([]);
    expect(existsSync(same)).toBe(false);
  }, 30_000);

  test("C-1: what the LEDGER knows before an answer settles (round 6, F-131; the coach, MEMBER-1, MEMBER-2, MEMBER-3): a launch or a close in flight, a handle nobody closed, a holder before its exit, a run of the real runner — each is on it, and the end of the file removes nothing and releases no claim while one is", async () => {
    // (1) A launch in flight: on the ledger before the call, gone when it settles.
    const inFlight = newLedger();
    let release: (answer: Answer) => void = nothing as unknown as (answer: Answer) => void;
    const pending = settled("/x/pending", "launch", () => new Promise<Answer>((done) => { release = done; }), inFlight);
    expect(inFlight.unresolved).toEqual(["the launch on /x/pending, still in flight"]);
    release(Either.right<unknown, TmaxUseError>({}));
    await pending;
    expect(inFlight.unresolved).toEqual([]);
    // (2) A handle acquired and never closed: on the ledger until the answer of its close settles.
    const held = newLedger();
    held.unresolved.push(handleOf("/x/held"));
    const fake = { socketPath: "/x/held", close: () => TaskEither.right<void, TmaxUseError>(undefined) } as unknown as TmaxInstance;
    await closeReal(fake, held);
    expect(held.unresolved).toEqual([]);
    // (3) A marked close: what it said is kept beside its socket, for a row that never reads it.
    const marked = newLedger();
    await settled("/x/marked", "close", async () => Either.left<TmaxUseError, unknown>(ErrorOf.daemonLeftBehind("/x/marked", "it did not exit after SIGKILL; the quit did not go through (x)")), marked);
    expect(marked.survivors).toEqual(["/x/marked"]);
    expect(marked.said.join(" ")).toContain("the quit did not go through (x)");
    // (4) A holder: on the ledger from before it is spawned, until its exit is confirmed.
    const holders = newLedger();
    const path = join(folderOf("f131-holder"), "s");
    const holder = staleSocketHolder(path, holders);
    expect(holders.unresolved).toEqual([`the holder of the socket ${path}`]); // before it bound anything
    holder.child.kill("SIGKILL");
    await holder.exited;
    expect(holders.unresolved).toEqual([]);
    // (5) The end of the file, with any one of them on the ledger: nothing is removed, no claim is released.
    const rootOfTheEnd = folderOf("f131-end");
    const claimed = join(rootOfTheEnd, "run-dir");
    mkdirSync(claimed);
    claimRetention(claimed, "a row of the ledger");
    const removed: string[] = [];
    for (const entry of ["the launch on /x/s, still in flight", "the close on /x/s, still in flight", handleOf("/x/s"), "the holder of the socket /x/s", "a run of the real runner (its socket is the runner's own)"]) {
      const where = newLedger();
      where.unresolved.push(entry);
      let said = "";
      try { endOfFile(where, rootOfTheEnd, (theRoot) => removed.push(theRoot), claimed); } catch (error) { said = whyText(error); }
      expect(said, entry).toContain(entry);
    }
    expect(removed).toEqual([]);
    expect(isRetained(claimed)).toBe(true);
    expect(releaseRetention(claimed)).toBe(true);
    // (6) A claim that cannot be released is said — beside an older failure of the ledger, not instead of it. Not under root.
    if (process.getuid?.() !== 0) {
      // The claim sits in a folder nobody may write in: its file cannot be unlinked.
      const denied = folderOf("f-release-denied/run");
      claimRetention(denied, "a row of the ledger");
      const where = newLedger();
      where.failures.push("an older failure, seen by no row");
      chmodSync(denied, 0o500);
      let said = "";
      try { endOfFile(where, folderOf("f-release-denied-root"), nothing, denied); } catch (error) { said = whyText(error); } finally { chmodSync(denied, 0o700); }
      expect(said).toContain("the claim of retention could not be released");
      expect(said).toContain("an older failure, seen by no row");
      expect(isRetained(denied)).toBe(true);
    }
  }, 30_000);

  test("C-1: a run through the real runner is on the ledger before it begins; a survival goes on it from the steps, a rejection leaves it there (round 6, F-127, MEMBER-1); one exit by the quit (F-132)", async () => {
    const survivorsBefore = ledger.survivors.length;
    const failuresBefore = ledger.failures.length;
    const withASurvival = await throughTheRunner(async () => ({ name: "x", source: "x", passed: false, failureMessage: "it", durationMs: 0, steps: [{ name: "setup: write the setup files", passed: false, details: ["the setup write failed"], durationMs: 0 }, { name: "the daemon did not exit", passed: false, details: ["it did not exit after SIGKILL"], durationMs: 0 }] }));
    expect(withASurvival.passed).toBe(false);
    expect(ledger.survivors.length).toBe(survivorsBefore + 1);
    expect(ledger.survivors.at(-1)).toContain("it did not exit after SIGKILL");
    drop(ledger.survivors, ledger.survivors.at(-1)!); // the entry was this row's to plant
    const entry = "a run of the real runner (its socket is the runner's own)";
    await expect(throughTheRunner(async (): Promise<{ name: string; source: string; passed: boolean; failureMessage?: string; durationMs: number; steps: [] }> => { throw new Error("the runner rejected"); })).rejects.toThrow("the runner rejected");
    expect(ledger.unresolved).toContain(entry);
    drop(ledger.unresolved, entry);
    expect(ledger.failures.at(-1)).toContain("the run of the real runner rejected");
    ledger.failures.length = failuresBefore; // the entries were this row's to plant
    // MEASURED on 2026-12-19: code 0 and no signal is the exit of a daemon that was asked to quit.
    expect(endedByTheQuit([{ code: 0, signal: null }])).toBe(true);
    expect(endedByTheQuit([{ code: null, signal: "SIGKILL" }])).toBe(false);
    expect(endedByTheQuit([{ code: 0, signal: null }, { code: null, signal: "SIGKILL" }])).toBe(false);
    expect(endedByTheQuit([])).toBe(false);
  }, 30_000);
});

describe("#506, round 7: the second witness, and what the wrapper covers", () => {
  test("C-1: under a LONG name a path through a regular file is swept as it is under a short one (round 7): the connect answers EINVAL there, and the proof asks the two witnesses as it does after a refusal — the launch goes past its sweep-up and fails where it should, on no survivor", async () => {
    // MEASURED on 2026-12-19 (`GRADE/guard2/506/files/measures-round-7/codes-long-short.ts`): through
    // the real client, a connect THROUGH A REGULAR FILE answers ECONNREFUSED under a short name and
    // EINVAL under one of 104 bytes or more. On no list of proofs, EINVAL refused the launch with the
    // mark. Under a temp folder of about 60 bytes or more, as the wrapper of the unit suite gives
    // one (that of the tab: 82 bytes), the sockets of a test file are that long: the file of this piece,
    // green from a short folder in six rounds, was red there (60 pass, 5 fail).
    const name = "x".repeat(Math.max(8, 104 - Buffer.byteLength(root) - "/through-a-file/s".length));
    const socketPath = join(folderOf(name), "through-a-file", "s");
    expect(Buffer.byteLength(socketPath)).toBeGreaterThanOrEqual(104);
    writeFileSync(dirname(socketPath), "a regular file where the folder of the socket should be\n");
    const swept = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn({ attempts: 0 }) }).run();
    expect(Either.isLeft(swept)).toBe(true);
    if (Either.isLeft(swept)) {
      // No mark: the sweep-up went past the path on a proof (the witnesses: nobody holds it), and
      // the launch failed where a path through a file makes it fail — as under a short name.
      expect(isDaemonStillThere(swept.left)).toBe(false);
      expect(swept.left.message).toMatch(/could not be (removed|made ready)|left behind/);
    }
  }, 30_000);

  test("C-1: the SECOND witness — on a socket whose name lsof cannot read, the lock beside it decides (round 7): a live pid in it keeps a refused path whole; a dead pid is no holder, and the stale path is swept", async () => {
    // MEASURED on 2026-12-19 (macOS, Bun 1.4.5; `/tmp/g2d1/kt/long-socket.ts`): lsof answers the
    // pid for a name of 103 bytes and NOTHING (exit 1, not a word — the answer that means "nobody")
    // for one of 104 bytes; and a name of 104 bytes, and of 200, still binds and takes connections.
    // So past 103 bytes lsof is not asked (`witnessDepsOf`), and the lock a tmax daemon writes
    // beside its socket before it listens is the only witness: a live pid keeps, anything else
    // does not. Neither branch had a row.
    const folder = shortPrivateFolder("/tmp/tmax-506-lock-");
    try {
      const pad = "l".repeat(104 - Buffer.byteLength(folder) - 3);
      const socketPath = join(folder, pad, "s");
      mkdirSync(join(folder, pad));
      expect(Buffer.byteLength(socketPath)).toBe(104);
      expect(lsofReadsName(socketPath)).toBe(false);
      // (1) A LIVE pid in the lock: whatever refuses on that path is kept — lsof was not asked.
      writeFileSync(`${socketPath}.lock`, JSON.stringify({ pid: process.pid, socketPath }));
      const held = await saturatedHolder(socketPath, "lock-live.ts");
      try {
        expect(held.outcome).toBe("refused");
        writeFileSync(`${socketPath}-ws`, "what a living daemon keeps\n");
        const refused = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn({ attempts: 0 }) }).run();
        expect(Either.isLeft(refused)).toBe(true);
        if (Either.isLeft(refused)) {
          expect(isDaemonStillThere(refused.left)).toBe(true);
          expect(refused.left.message).toContain("ECONNREFUSED");
          expect(refused.left.message).toContain("lock");
        }
        expect(existsSync(socketPath)).toBe(true);
        expect(readFileSync(`${socketPath}-ws`, "utf8")).toBe("what a living daemon keeps\n");
      } finally {
        await endSaturated(held);
      }
      // (2) A DEAD pid in the lock — the daemon that wrote it is gone: no holder, and the refused
      //     connect is a proof. (The limit of the second witness: a listener that is alive, wrote no
      //     lock, and sits on a name lsof cannot read is not seen.) The killed listener left its
      //     socket file behind: the stale path is swept.
      const gone = spawnSync(process.execPath, ["-e", ""]);
      writeFileSync(`${socketPath}.lock`, JSON.stringify({ pid: gone.pid, socketPath }));
      expect(existsSync(socketPath)).toBe(true);
      const swept = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn({ attempts: 0 }) }).run();
      expect(Either.isLeft(swept)).toBe(true);
      if (Either.isLeft(swept)) expect(swept.left.message).toContain("was to be refused before any spawn");
      expect(existsSync(socketPath)).toBe(false);
      expect(existsSync(`${socketPath}-ws`)).toBe(false);
    } finally {
      removeShortPrivateFolder(folder, "/tmp/tmax-506-lock-");
    }
  }, 90_000);

  test("C-1: a lock that is THERE and cannot be READ is not the absence of one (round 7): under a name lsof cannot read, a refused connect on a socket whose lock nobody may read keeps the path whole", async () => {
    if (process.getuid?.() === 0) return; // root reads anything: the case cannot be made
    // Found in round 7 under the long temp folder of the wrapper (the row of F-113 was red there):
    // lsof is not asked under a long name, and a witness that answers "nobody" for a lock it could
    // not read made a folder nobody may search into a proof.
    const folder = shortPrivateFolder("/tmp/tmax-506-lock-");
    try {
      const pad = "l".repeat(104 - Buffer.byteLength(folder) - 3);
      const socketPath = join(folder, pad, "s");
      mkdirSync(join(folder, pad));
      expect(Buffer.byteLength(socketPath)).toBe(104);
      expect(lsofReadsName(socketPath)).toBe(false);
      writeFileSync(`${socketPath}.lock`, JSON.stringify({ pid: 4194304, socketPath }));
      chmodSync(`${socketPath}.lock`, 0o000);
      const hidden = await saturatedHolder(socketPath, "lock-hidden.ts");
      try {
        expect(hidden.outcome).toBe("refused");
        const kept = await TmaxInstance.launch({ socketPath }, { makeClient: () => clientSaying("2"), spawnDaemon: cannotSpawn({ attempts: 0 }) }).run();
        expect(Either.isLeft(kept)).toBe(true);
        if (Either.isLeft(kept)) {
          expect(isDaemonStillThere(kept.left)).toBe(true);
          expect(kept.left.message).toContain("cannot be inspected");
          expect(kept.left.message).toContain("EACCES");
        }
        expect(existsSync(socketPath)).toBe(true);
      } finally {
        chmodSync(`${socketPath}.lock`, 0o600);
        await endSaturated(hidden);
      }
    } finally {
      removeShortPrivateFolder(folder, "/tmp/tmax-506-lock-");
    }
  }, 90_000);

  test("C-1: a saturated listener is on the ledger before it is made and until its exit is confirmed (round 7): what `saturatedHolder` writes, and what `endSaturated` clears", async () => {
    const where = newLedger();
    const socketPath = join(folderOf("ledger-saturated"), "s");
    const full = await saturatedHolder(socketPath, "ledger-saturated.ts", where);
    try {
      expect(where.unresolved).toEqual([`the saturated listener on the socket ${socketPath}`]);
    } finally {
      await endSaturated(full);
    }
    expect(where.unresolved).toEqual([]);
  }, 60_000);
});

describe("#506, round 8: the mark and its typed list say one thing", () => {
  const { runPlaybookOn, runRegisteredTests } = __runnerInternals;

  test("C-1, C-4: a daemon still there after a failed quit is a survival in the typed list on the way of a CLOSE (round 8, F-153): through both bodies of the runner, a close that answers the mark with a list of its own makes the step \"the daemon did not exit\" beside the others, keeps the folder of the run, and puts the survivor on the ledger", async () => {
    for (const entry of ["a playbook", "a TypeScript test file"] as const) {
      const runFolder = folderOf(`f153-${entry === "a playbook" ? "playbook" : "tests"}`);
      const socketPath = join(runFolder, "server");
      // What the REAL stop answers when the quit did not go through and the daemon survives SIGKILL
      // (round 5, F-97): the mark, and a typed list of what it could not do.
      const quitFailure = ErrorOf.subprocessFailed("the quit did not go through (Error connecting to tmax server)", "tmaxclient");
      const marked = { ...ErrorOf.daemonLeftBehind(socketPath, "it did not exit after SIGKILL"), leftBehind: [{ kind: "stopFailed", error: quitFailure }] } as TmaxUseError;
      const double = doubleOf(socketPath, async () => Either.left<TmaxUseError, void>(marked));
      const survivorsBefore = ledger.survivors.length;
      try {
        const result = await throughTheRunner(() => entry === "a playbook"
          ? runPlaybookOn({ name: "f153", steps: [] } as unknown as Parameters<typeof runPlaybookOn>[0], "f153.yaml", { projectRoot: root }, double.instance, socketPath, Date.now(), true)
          : runRegisteredTests([], "t.tmax-use.ts", { projectRoot: root, outputDir: root }, double.instance, socketPath, Date.now(), true));
        // The survival is a step of its own, FIRST — every reporter carries it — and what the stop
        // could not do is said beside it.
        expect(result.passed, entry).toBe(false);
        expect(result.steps.map((step) => step.name), entry).toEqual(["the daemon did not exit", "the teardown of the daemon failed"]);
        expect(result.steps.every((step) => !step.passed), entry).toBe(true);
        expect(existsSync(runFolder), entry).toBe(true); // the folder of the run stays: the daemon may be there
        expect(double.closes(), entry).toBe(1);
        // And the recorder of the real runner reads the survival by its step: it is on the ledger.
        expect(ledger.survivors.length, `${entry}: the survivor on the ledger`).toBe(survivorsBefore + 1);
      } finally {
        ledger.survivors.length = survivorsBefore; // the "daemon" was a double: nothing is there; the entries were this row's to plant
      }
    }
  }, 30_000);

  test("C-1: the other way round (round 8, the coach, MEMBER-1): a stop that answers WITHOUT the mark but WITH a survival in its typed list is a daemon still there — the close answers the mark, releases nothing, and the runner keeps the folder of the run", async () => {
    const socketPath = inTheRun("f153-the-other-way");
    const folders = [`${socketPath}-ws`, `${socketPath}-env`];
    const unmarked = {
      ...ErrorOf.daemonNotResponsive(socketPath, "the stop failed on its way"),
      leftBehind: [
        { kind: "stopFailed", error: ErrorOf.subprocessFailed("a quit that did not go through", "tmaxclient") },
        { kind: "daemonStillThere", why: "it did not exit after SIGKILL" },
      ],
    } as TmaxUseError;
    const launched = await TmaxInstance.launch({ socketPath }, {
      spawnDaemon: () => { for (const folder of folders) mkdirSync(folder, { recursive: true }); writeFileSync(socketPath, ""); return TaskEither.right<ChildProcessWithoutNullStreams, TmaxUseError>(childDouble("never")); },
      makeClient: () => clientSaying("2"),
      stopDaemon: (child) => child === null ? TaskEither.right<void, TmaxUseError>(undefined) : TaskEither.left<TmaxUseError, void>(unmarked),
    }).run();
    if (Either.isLeft(launched)) throw new Error(`the launch did not answer: ${JSON.stringify(launched.left)}`);
    const closed = await launched.right.close().run();
    expect(Either.isLeft(closed)).toBe(true);
    if (Either.isRight(closed)) throw new Error("unreachable");
    // The mark and the list agree: the survival is the mark, and it is one failure of the list, once, first.
    expect(isDaemonStillThere(closed.left)).toBe(true);
    expect(closed.left.leftBehind?.map((failure) => failure.kind)).toEqual(["daemonStillThere", "stopFailed"]);
    expect(existsSync(socketPath)).toBe(true);
    for (const folder of folders) expect(existsSync(folder)).toBe(true);
    // And so the runner keeps the folder of the run.
    const runFolder = folderOf("f153-the-other-way-run");
    writeFileSync(join(runFolder, "the-run.txt"), "the run\n");
    const asTheRunnerSeesIt = { ...closed.left, socketPath: join(runFolder, "server") } as TmaxUseError;
    expect(await finishRun(join(runFolder, "server"), true, Either.left<TmaxUseError, unknown>(asTheRunnerSeesIt))).toBeUndefined();
    expect(existsSync(join(runFolder, "the-run.txt"))).toBe(true);
  }, 30_000);
});
