// ADW/Host.js — the host primitives of the gate stage (RFC-056, phase 2).
// Each function does one thing on the file system, the clock, the process table
// or Bun's spawn. No decision lives here: what runs, when and why is decided in
// PureScript (ADW.Gate.Plan, ADW.Gate.Run).
//
// Shape: a function that PureScript types as `a -> b -> Effect c` is written
// here as (a) => (b) => () => c: the last call is the effect. It is run when
// the PureScript code runs it, never before.
import { spawn, spawnSync } from "node:child_process";
import { dirname } from "node:path";
import * as fs from "node:fs";
import { randomBytes } from "node:crypto";
import { Just, Nothing } from "../Data.Maybe/index.js";

export const nowMs = () => Date.now();
export const thisPid = () => process.pid;
// The absolute path of the script that runs: the controller starts the child wrapper with it.
export const thisScript = () => Bun.main;
// The Bun that runs this script: the controller starts the child wrapper with that one,
// not with whatever `bun` is first on a PATH.
export const thisExec = () => process.execPath;
export const thisCwd = () => process.cwd();
// One variable of the environment of this process, which its children inherit.
export const putEnv = (name) => (value) => () => {
  process.env[name] = value;
};

// A process that ended and was not waited for by its controller is a zombie:
// the signal-0 probe succeeds on it, and it is gone all the same. `ps` tells the two apart.
export const pidAlive = (pid) => () => {
  try {
    process.kill(pid, 0);
  } catch (e) {
    return e.code === "EPERM";
  }
  const state = Bun.spawnSync(["ps", "-o", "stat=", "-p", String(pid)]);
  if (state.exitCode !== 0) return false;
  const stat = state.stdout.toString().trim();
  return stat !== "" && !stat.startsWith("Z");
};

export const sleepMs = (ms) => () => Bun.sleepSync(ms);

export const pathExists = (path) => () => fs.existsSync(path);
export const readText = (path) => () => fs.readFileSync(path, "utf8");
// The names in a folder, sorted; an empty array when the folder is not there.
// The names in a folder, sorted; an empty array when the folder is not there. A file still being
// written beside its name (`.tmp-`) is not listed: it is not a record yet.
export const listDir = (path) => () => (fs.existsSync(path) ? fs.readdirSync(path).filter((name) => !name.includes(".tmp-")).sort() : []);

export const appendLine = (path) => (line) => () => {
  fs.mkdirSync(dirname(path), { recursive: true });
  fs.appendFileSync(path, line);
};

// A file replaced whole: written beside its target, then renamed over it.
export const writeAtomic = (path) => (text) => () => {
  fs.mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, path);
};

// The one call that makes a lease, or a record, exclusive: the file appears
// complete, or it does not appear. It is written beside its name and linked
// onto it: a link fails when the name is taken, and a reader never sees a
// file that is still empty. False when the name is taken.
let exclusiveCount = 0;
export const createExclusive = (path) => (text) => () => {
  fs.mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}-${exclusiveCount++}`;
  fs.writeFileSync(tmp, text);
  try {
    fs.linkSync(tmp, path);
    return true;
  } catch (e) {
    if (e.code === "EEXIST") return false;
    throw e;
  } finally {
    fs.unlinkSync(tmp);
  }
};

// A child that outlives its controller. It is not waited on: its result is
// read from the receipt it writes.
export const spawnDetached = (command) => (args) => (cwd) => () => {
  const child = Bun.spawn({ cmd: [command, ...args], cwd, stdin: "ignore", stdout: "ignore", stderr: "ignore" });
  child.unref();
  return child.pid;
};

// A command run for its exit code alone, nothing shown and nothing kept (the door of a caller asks tmux
// whether a session is there: SPEC-885). -1 when it could not be started.
export const runStatus = (command) => (args) => () => {
  const r = spawnSync(command, args, { stdio: "ignore" });
  return r.status ?? -1;
};

// A command run in the place of the one that started it: the caller sees its output and gives it its exit code (the
// hand-over to the other runner: SPEC-885). -1 when it could not be started.
export const runInherit = (command) => (args) => () => {
  const r = spawnSync(command, args, { stdio: "inherit", env: { ...process.env } });
  return r.status ?? -1;
};

// A file for its owner alone: read and written by nobody else.
export const makePrivate = (path) => () => {
  fs.chmodSync(path, 0o600);
};

// One variable of the environment of this process, in the shape PureScript reads
// (`Just`/`Nothing` of its own Data.Maybe); `Nothing` when it is not set.
export const getEnv = (name) => () => {
  const value = process.env[name];
  // `Nothing` is the constructor of this runtime: the VALUE of its own Data.Maybe is `Nothing.value`
  // (the constructor was returned before: an unset variable crashed the first reader of it).
  return typeof value === "string" ? new Just(value) : Nothing.value;
};

// The same run, observed while it goes (RFC-056, the live report of a job): the two
// files, the deadline and the exit codes are those of `runPrivate`, but nothing blocks.
// While the command runs `observe` is called at each tick with what the host can SEE —
// the pid of the command, whether it ended, the sizes of its two files and, when EVENTS
// is true, the lines its standard output gained since the tick before — and `done` once,
// with the exit code. Nothing is kept here, and nothing is decided: what is made of an
// observation is the caller's. A line is given at most 200 to a tick, each cut at 2 kB:
// what is not given is lost on purpose (an output that floods is not a report).
// The lines are read through a descriptor of the caller's own: the one the command
// writes with is left where it is.
//
// ENV is the environment of the command, WHOLE and EXPLICIT, as a JSON object (RFC-056 §3: a worker
// receives only what its role needs; ADW.Private names what). Before 2026-12-23 the command was given a
// copy of the whole environment of the engine; a model started from a tab of an agent got that tab's
// token, its route, its session and its pane.
//
// LIMITTOKENS (0: none) meters the provider while it runs and ends it at its limit. The
// CLI of the provider in the format `stream-json --include-partial-messages` writes one
// JSON object a line. The usage of a call of the model comes when the call ENDS, in the
// raw event of the API named `message_delta` (measured 2026-12-16: three calls, three
// such lines, their sum the total of the final `result`; the object `message_start` and
// the summarized line `assistant` of the same message both say 0). Of such a line the
// host keeps THREE NUMBERS AND AN ID, nothing else: the id of the message (`api_message_id`
// on a raw event, `message.id` on a summarized line: one id a message, counted once,
// the most its lines ever said), and the counts of its `usage` object — found as the
// LAST `"usage":{` of the line and read as a small object of its own, so a line of any
// length is metered without being kept. A line of the assistant type whose usage cannot
// be read is counted as unmetered: the tokens said are then a lower bound. The tokens
// said are the sum over the messages counted of input, cache creation, cache read and
// output tokens. When they reach LIMITTOKENS the command is told to end (SIGTERM,
// SIGKILL five seconds later) and the exit code is 125. What the provider reports of its
// usage WHILE it runs is its own saying: the answer at its end stays the authority on
// the usage of the whole job.
export const runObserved = (outPath) => (errPath) => (input) => (command) => (args) => (cwd) => (env) => (deadlineMs) => (events) => (limitTokens) => (everyMs) => (observe) => (done) => () => {
  // The environment of the command, as it was given: a text that is not an object gives an empty one (a
  // worker with nothing is refused by its CLI, never handed more than it was given).
  let workerEnv = {};
  try {
    const parsed = JSON.parse(env);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) workerEnv = parsed;
  } catch (e) {
    workerEnv = {};
  }
  fs.mkdirSync(dirname(outPath), { recursive: true, mode: 0o700 });
  const out = fs.openSync(outPath, "wx", 0o600);
  let err;
  let reader;
  try {
    err = fs.openSync(errPath, "wx", 0o600);
    reader = fs.openSync(outPath, "r");
  } catch (e) {
    fs.closeSync(out);
    throw e;
  }
  const close = () => {
    fs.closeSync(out);
    fs.closeSync(err);
    fs.closeSync(reader);
  };
  let child;
  try {
    child = spawn(command, args, { cwd, stdio: ["pipe", out, err], env: workerEnv });
  } catch (e) {
    close();
    done(e.code === "ENOENT" ? 127 : 126)();
    return;
  }
  const pid = child.pid ?? 0;
  const started = Date.now();
  let ended = null; // the exit code once the command ended; null while it runs
  let signal = "";
  let notStarted = null; // the exit code of a command that could not start
  let byDeadline = false;
  let offset = 0; // what was read of the standard output so far
  let partial = "";
  let over = false;
  let stoppedBy = ""; // "" | token-limit
  let grace = null; // the five seconds given to a command stopped at the limit
  let tokens = 0; // what the provider reported of its usage while it runs
  let outputTokens = 0; // the output tokens among them
  let cacheRead = 0; // the cached tokens among them (read from the cache; created ones are input)
  let messages = 0; // the messages counted
  let unmetered = 0; // the lines without the id of a message whose usage could not be read
  const counted = new Map(); // the messages counted: their id and the most their lines said of their usage
  const unreadable = new Set(); // the ids of the messages whose usage no line let read

  // The usage object of one line of the stream: the last `"usage":{` of the line, read as
  // an object of its own (at most 2 kB), when it holds the counts; null otherwise.
  const usageOf = (line) => {
    const at = line.lastIndexOf('"usage":{');
    if (at < 0) return null;
    const from = at + '"usage":'.length;
    let depth = 0;
    let inString = false;
    for (let i = from; i < line.length && i < from + 2048; i++) {
      const c = line[i];
      if (inString) {
        if (c === "\\") i++;
        else if (c === '"') inString = false;
      } else if (c === '"') inString = true;
      else if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          try {
            const u = JSON.parse(line.slice(from, i + 1));
            return typeof u.input_tokens === "number" ? u : null;
          } catch (e) {
            return null;
          }
        }
      }
    }
    return null;
  };

  // One line of the stream metered. ID is the id of its message (`api_message_id` on the raw
  // event `message_delta`, `message.id` on a summarized line of the assistant): a message is
  // counted ONCE, and what is kept of it is the MOST its lines said (the usage of a call comes
  // in its `message_delta`; the lines of the same message that say 0 take nothing from it).
  const meter = (id, line) => {
    const u = usageOf(line);
    if (!id) {
      if (!u) unmetered++;
      return;
    }
    const before = counted.get(id);
    if (!u) {
      if (!before) unreadable.add(id);
      return;
    }
    const said = {
      tokens: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0),
      output: u.output_tokens || 0,
      cacheRead: u.cache_read_input_tokens || 0,
    };
    if (before && said.tokens <= before.tokens) return;
    if (before) {
      tokens -= before.tokens;
      outputTokens -= before.output;
      cacheRead -= before.cacheRead;
    } else {
      messages++;
      unreadable.delete(id);
    }
    counted.set(id, said);
    tokens += said.tokens;
    outputTokens += said.output;
    cacheRead += said.cacheRead;
  };

  // Reads what the standard output gained and meters it. Called at each tick, and — when a
  // limit is to be held — ten times as often: a usage that reaches the limit between two
  // reports is not left to the next one (a job of a second would pass its limit whole).
  // The lines read by the ticks of the meter, kept for the next look (which reports the
  // events): bounded, and never the text of a line beyond 2 kB.
  const held = [];
  const read = () => {
    const lines = [];
    try {
      const outBytes = fs.fstatSync(out).size;
      if ((events || limitTokens > 0) && outBytes > offset) {
        const take = Math.min(outBytes - offset, limitTokens > 0 ? 4194304 : 262144);
        const buf = Buffer.alloc(take);
        const n = fs.readSync(reader, buf, 0, take, offset);
        offset += n;
        if (partial.length > 65536 && limitTokens <= 0) partial = ""; // a line without an end that grows: not kept
        partial += buf.toString("utf8", 0, n);
        const pieces = partial.split("\n");
        partial = pieces.pop();
        if (partial.length > 8388608) {
          // a line without an end that grows past what is held (8 MB): it is not metered
          partial = "";
          if (limitTokens > 0) unmetered++;
        }
        for (const piece of pieces) {
          if (lines.length < 200) lines.push(piece.slice(0, 2048));
          if (events && held.length < 2000) held.push(piece.slice(0, 2048));
          if (limitTokens > 0) {
            if (piece.startsWith('{"type":"assistant"')) meter(/"id":"([^"]{1,200})"/.exec(piece.slice(0, 4096))?.[1], piece);
            else if (piece.startsWith('{"type":"stream_event","event":{"type":"message_delta"')) meter(/"api_message_id":"([^"]{1,200})"/.exec(piece)?.[1], piece);
          }
        }
      }
    } catch (e) {
      // a file that cannot be looked at now is looked at at the next tick
    }
    return lines;
  };

  // The limit of tokens ends the command as the deadline does: it is told to end, and made to
  // five seconds later if it does not.
  const stopAtLimit = () => {
    if (limitTokens <= 0 || over || stoppedBy !== "" || notStarted !== null || ended !== null) return;
    if (tokens < limitTokens) return;
    stoppedBy = "token-limit";
    child.kill("SIGTERM");
    // Five seconds of grace; the timer holds nobody here once the command ended.
    grace = setTimeout(() => { if (!over && ended === null) child.kill("SIGKILL"); }, 5000);
    if (grace.unref) grace.unref();
  };

  const look = () => {
    read();
    // What the ticks of the meter read since the look before is reported with this one.
    const lines = held.splice(0, held.length);
    let outBytes = 0;
    let errBytes = 0;
    try {
      outBytes = fs.fstatSync(out).size;
      errBytes = fs.fstatSync(err).size;
    } catch (e) {
      // a file that cannot be looked at now is looked at at the next tick
    }
    const running = notStarted === null && ended === null;
    observe({ at: Date.now(), pid, running, exitCode: running ? -1 : (ended ?? notStarted ?? 129), signal, byDeadline, stoppedBy, tokens, outputTokens, cacheRead, messages, unmetered: unmetered + unreadable.size, outBytes, errBytes, lines })();
    stopAtLimit();
  };

  const finish = (code) => {
    if (over) return;
    over = true;
    clearInterval(timer);
    if (meterTick) clearInterval(meterTick);
    if (grace) clearTimeout(grace);
    clearTimeout(killer);
    look();
    close();
    done(stoppedBy === "token-limit" ? 125 : code)();
  };
  // The deadline ends the command, not its tree: it is told to end, and waited for as any other end.
  const killer = deadlineMs > 0 ? setTimeout(() => { byDeadline = true; child.kill("SIGTERM"); }, deadlineMs) : null;
  const timer = setInterval(() => { if (!over) look(); }, everyMs);
  // The meter runs on its own, ten times a second, when a limit is held: a look a second
  // is a report, not a guard.
  // With a limit held, every look is a tenth of a second: the report of the job then says its
  // usage as it grows (ADW.Job.Live writes the file again only when what it says changed).
  const meterTick = limitTokens > 0 && everyMs > 100 ? setInterval(() => { if (!over) look(); }, 100) : null;
  child.stdin.on("error", () => {});
  child.stdin.end(input);
  child.on("error", (e) => {
    notStarted = e.code === "ENOENT" ? 127 : 126;
    // The error is the whole story of a command that never ran: nothing else will come.
    setTimeout(() => finish(notStarted), 0);
  });
  child.on("exit", (code, sig) => {
    ended = code === null ? 129 : code;
    signal = sig ?? "";
  });
  child.on("close", () => finish(byDeadline ? 124 : (ended ?? notStarted ?? 129)));
  look();
};

// `n` random bytes, as lowercase hex: from the cryptographic source of the runtime.
// The only other source is a TEST HOOK, off unless a test turns it on: with
// ADW_TEST_HOOKS=1 the ids are taken, in order, from ADW_TEST_IDS (comma-separated; each
// call takes the first and drops it). What a hook hands out is never trusted: ADW.Workspace
// checks that an id is eight lowercase hex characters before any path is made of it.
export const randomHex = (n) => () => {
  if (process.env.ADW_TEST_HOOKS === "1") {
    const given = process.env.ADW_TEST_IDS;
    if (given) {
      const ids = given.split(",");
      const first = ids.shift();
      if (first) {
        process.env.ADW_TEST_IDS = ids.join(",");
        return first;
      }
    }
  }
  return randomBytes(n).toString("hex");
};

// Makes a folder and the folders above it that are not there yet.
export const makeDirs = (path) => () => {
  fs.mkdirSync(path, { recursive: true });
};

// The temp folder of the ACCOUNT (RFC-056 §3: a worker receives a scratch directory of its own). Where
// the system puts it, whatever HOME and TMPDIR this process was given: on macOS that is what the system
// answers to `getconf DARWIN_USER_TEMP_DIR` (measured 2026-12-23: the same path under a private HOME
// and a private TMPDIR), without its last slash. On another system it is the temp folder of the process.
// A private pair is made THERE and not under a TMPDIR given to the engine: the pair must be short (the
// rows of the unit suite refuse a socket path over 100 bytes, and the wrapper of the suite adds 38 to
// TMPDIR), and a starter may have given a long one. When the system does not answer, `""` (the caller refuses).
export const accountTempDir = () => {
  try {
    if (process.platform === "darwin") {
      const r = Bun.spawnSync(["/usr/bin/getconf", "DARWIN_USER_TEMP_DIR"]);
      const out = r.exitCode === 0 ? r.stdout.toString().trim() : "";
      return out.startsWith("/") ? out.replace(/\/+$/, "") : "";
    }
    const out = (process.env.TMPDIR || "/tmp").trim();
    return out.startsWith("/") ? out.replace(/\/+$/, "") : "";
  } catch (e) {
    return "";
  }
};

// Makes a folder that is not there, for its owner alone from its creation (0700): the half of a
// private pair. False when the name is taken.
export const makePrivateDir = (path) => () => {
  try {
    fs.mkdirSync(path, { mode: 0o700 });
    return true;
  } catch (e) {
    if (e.code === "EEXIST") return false;
    throw e;
  }
};

// Removes a folder ONLY when it holds nothing. What it answers says what became of it:
//   removed      it was there and empty, and is gone
//   absent       there was no such folder
//   in-use       it holds something: nothing is removed from under what a command left
//   not-removed  the system did not let it be removed (never forced)
export const removeDirIfEmpty = (path) => () => {
  try {
    fs.rmdirSync(path);
    return "removed";
  } catch (e) {
    if (e.code === "ENOENT") return "absent";
    if (e.code === "ENOTEMPTY" || e.code === "EEXIST") return "in-use";
    return "not-removed";
  }
};

// The names of the variables of the environment of this process, sorted.
export const envNames = () => Object.keys(process.env).sort();

// The variables named, with their values, as one object in JSON: only those that are set. Nothing is
// read here but what the caller names (which names reach a worker is decided in PureScript).
export const envValues = (names) => () => {
  const out = {};
  for (const name of names) {
    const value = process.env[name];
    if (typeof value === "string") out[name] = value;
  }
  return JSON.stringify(out);
};

// Makes a folder that is not there, under a folder that is: false when the name is taken
// (an existing folder or file), never over anything. The one call that makes a workspace,
// a run or an attempt exclusive.
export const makeDirExclusive = (path) => () => {
  try {
    fs.mkdirSync(path);
    return true;
  } catch (e) {
    if (e.code === "EEXIST") return false;
    throw e;
  }
};

// Removes a folder ONLY when it holds exactly the files named, and nothing else (a folder
// this worker made a moment ago and did not use). False when anything else is in it.
export const removeDirWithOnly = (path) => (names) => () => {
  let entries;
  try {
    entries = fs.readdirSync(path).sort();
  } catch (e) {
    return false;
  }
  const wanted = [...names].sort();
  if (entries.length !== wanted.length || entries.some((name, i) => name !== wanted[i])) return false;
  fs.rmSync(path, { recursive: true });
  return true;
};

// The files a git repository does not track yet, under one folder of it (how the
// documents a job of the workflow made are found): `git ls-files --others`. The exit code
// is git's own: anything but 0 says the folder is not a repository git can read.
export const listUntracked = (repo) => (folder) => () => {
  const r = spawnSync("git", ["-C", repo, "ls-files", "--others", "--exclude-standard", "--", folder], { encoding: "utf8" });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};

// The files a git repository knows under one folder of it (in its index: staged or
// committed): `git ls-files`. The exit code is git's own.
export const listTracked = (repo) => (folder) => () => {
  const r = spawnSync("git", ["-C", repo, "ls-files", "--", folder], { encoding: "utf8" });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};

// Writes a file that is NOT THERE yet, for the owner alone from its creation (0600, an
// exclusive create: a name that is taken is never overwritten). False when it is taken. A
// folder this has to make is 0700. For a prompt, a record of a flow: private by rule.
export const writePrivateExclusive = (path) => (text) => () => {
  fs.mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  try {
    fs.writeFileSync(path, text, { mode: 0o600, flag: "wx" });
    return true;
  } catch (e) {
    if (e.code === "EEXIST") return false;
    throw e;
  }
};

// Copies one file, bytes as they are (an index of Git is not text).
export const copyFile = (from) => (to) => () => fs.copyFileSync(from, to);

// Removes one file, if it is there (a lock a writer held).
export const removeFile = (path) => () => {
  fs.rmSync(path, { force: true });
};

// The exit code the process will end with: what a command set, or 0.
export const exitCodeIs = () => process.exitCode ?? 0;

// One command of git in a repository. The arguments are given by the caller (what is asked
// of git is decided in PureScript); the output and git's own exit code are returned.
export const gitIn = (repo) => (args) => () => {
  const r = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8" });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};

// One command of git in a repository with ANOTHER index: the file the caller names (a
// private, temporary one), so that the tree of a checkout can be read without touching
// its own index. The path is decided by the caller; nothing is kept here.
export const gitWithIndex = (repo) => (index) => (args) => () => {
  const r = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8", env: { ...process.env, GIT_INDEX_FILE: index } });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};

// Makes ONE commit of a tree, with another commit for its parent, in a repository: the commit
// the frozen checkout of a round stands on (ADW.Flow.Frozen). The identity of the commit is the
// runner's own, pinned here: an engine started under a private HOME has no gitconfig of an
// account to take a name from, and the commit is bookkeeping of the runner — it lives as long
// as the frozen checkout does, and nothing of it is pushed.
export const gitCommitTree = (repo) => (tree) => (parent) => () => {
  const r = spawnSync(
    "git",
    ["-C", repo, "commit-tree", tree, "-p", parent, "-m", "the frozen checkout of a round of this run: the tree that was reviewed, over the commit the run started from"],
    { encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "adw-frozen", GIT_AUTHOR_EMAIL: "adw-frozen@invalid", GIT_COMMITTER_NAME: "adw-frozen", GIT_COMMITTER_EMAIL: "adw-frozen@invalid", GIT_CONFIG_NOSYSTEM: "1" } },
  );
  return { code: r.status ?? 1, out: r.stdout.toString() };
};

// The id Git gives to a TEXT (`git hash-object --stdin --no-filters`): forty hexadecimal signs, of the
// content alone — the same text gives the same id in every folder and under any configuration
// (measured 2026-12-24 from three folders, with core.autocrlf and a filter set). Nothing is written:
// `-w` is what stores the object, and it is not given. A run alone is named by the id of what it runs (#881).
export const hashText = (text) => () => {
  const r = spawnSync("git", ["hash-object", "--stdin", "--no-filters"], { input: text, encoding: "utf8" });
  return { code: r.status ?? 1, out: r.stdout.toString() };
};

// The path with every link and `..` of it resolved.
export const realPath = (path) => () => fs.realpathSync(path);

// Reads the quota of the GLM plan (docs/glm-usage.md, section 10.2): ONE request that calls no model.
// The key is read from the settings of the CLI (`env.ANTHROPIC_AUTH_TOKEN` of a JSON file) and is
// sent to the address alone: it is never returned, printed or kept. Of the answer FOUR fields are
// kept and nothing else: whether it could be read (`ok`), why not (`why`: a reason, never the body),
// the percentage of the window of five hours that is used (`TOKENS_LIMIT`, unit 3: an integer from
// 0 to 100), and when that window resets (`resetAt`, in milliseconds; below 0 when not said).
export const readQuota = (url) => (settingsPath) => (timeoutMs) => (done) => () => {
  try {
    const settings = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    const key = settings?.env?.ANTHROPIC_AUTH_TOKEN;
    if (typeof key !== "string" || key === "") {
      done({ ok: false, why: "no key in the settings file", percent: -1, resetAt: -1.0 })();
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const answer = (r) => () => {
      clearTimeout(timer);
      done(r)();
    };
    fetch(url, { headers: { Authorization: `Bearer ${key}` }, signal: controller.signal })
      .then((res) => res.json())
      .then((body) => {
        const limits = body?.data?.limits;
        const five = Array.isArray(limits) ? limits.find((l) => l && l.unit === 3) : null;
        if (body?.code !== 200 || !five || typeof five.percentage !== "number") {
          answer({ ok: false, why: `the quota did not answer as expected (code ${body?.code ?? "none"})`, percent: -1, resetAt: -1.0 })();
          return;
        }
        answer({ ok: true, why: "", percent: five.percentage, resetAt: typeof five.nextResetTime === "number" ? five.nextResetTime : -1.0 })();
      })
      .catch((e) => answer({ ok: false, why: `the quota could not be reached (${e?.name ?? "error"})`, percent: -1, resetAt: -1.0 })());
  } catch (e) {
    done({ ok: false, why: "the settings file cannot be read", percent: -1, resetAt: -1.0 })();
  }
};

// Asks a server that speaks JSON-RPC on its input and output, and gives what it wrote to
// `k`. Lean: the output pipe is read line by line as it comes (no file, no loop that waits);
// `hello` is written at once and `rest` only after the server's first reply (a server that
// gets the rest before it answered drops it); the input is left OPEN (a server that sees its
// input closed drops what it has not read); the server is ended when the replies wanted are
// in, or at the deadline. No decision lives here: what is asked and which ids are waited
// for are given.
//   0 every reply wanted is in; 1 the server ended before; 2 the deadline passed;
//   3 the server could not start. `text` is everything the server wrote.
export const askServer = (command) => (args) => (hello) => (rest) => (ids) => (deadlineMs) => (k) => () => {
  let child;
  try {
    child = spawn(command, args, { stdio: ["pipe", "pipe", "ignore"] });
  } catch (e) {
    k({ text: "", code: 3 })();
    return;
  }
  let text = "";
  let pending = "";
  let greeted = false;
  let ended = false;
  const wanted = new Set(ids);
  const finish = (code) => {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    child.kill();
    k({ text, code })();
  };
  const timer = setTimeout(() => finish(2), deadlineMs);
  child.stdin.on("error", () => {});
  child.stdout.on("data", (chunk) => {
    const piece = chunk.toString();
    text += piece;
    pending += piece;
    let cut = pending.indexOf("\n");
    while (cut >= 0) {
      const line = pending.slice(0, cut);
      pending = pending.slice(cut + 1);
      cut = pending.indexOf("\n");
      let reply;
      try {
        reply = JSON.parse(line);
      } catch (e) {
        continue;
      }
      if (!reply || typeof reply.id !== "number" || "method" in reply) continue;
      if (!greeted) {
        greeted = true;
        child.stdin.write(rest);
      }
      wanted.delete(reply.id);
      if (wanted.size === 0) finish(0);
    }
  });
  child.on("exit", () => finish(1));
  child.on("error", () => finish(3));
  child.stdin.write(hello);
};

// Runs a command to the end with its output in a log file. The exit code, or
// -1 when a signal ended it.
// The environment is given EXPLICITLY, as a copy of the environment of this process at the call: a child
// started without one does not see a variable set after its parent began, on some runtimes (Bun 1.3.9 with
// `child_process.spawnSync`; every Bun with `Bun.spawnSync`). The wrapper of a job sets ADW_TASK_USAGE that way,
// and the command it runs must see it (2026-12-14: every receipt of a real run said "tokens not reported").
export const runLogged = (logPath) => (command) => (args) => () => {
  fs.mkdirSync(dirname(logPath), { recursive: true });
  const fd = fs.openSync(logPath, "a");
  try {
    const result = spawnSync(command, args, { stdio: ["ignore", fd, fd], env: { ...process.env } });
    return result.status ?? -1;
  } finally {
    fs.closeSync(fd);
  }
};
