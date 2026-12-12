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

// A file for its owner alone: read and written by nobody else.
export const makePrivate = (path) => () => {
  fs.chmodSync(path, 0o600);
};

// One variable of the environment of this process, in the shape PureScript reads
// (`Just`/`Nothing` of its own Data.Maybe); `Nothing` when it is not set.
export const getEnv = (name) => () => {
  const value = process.env[name];
  return typeof value === "string" ? new Just(value) : Nothing;
};

// Runs a command to its end: its input is given, its output and its error output
// go to two files, and a deadline (in milliseconds; 0 for none) ends it. The
// exit code: 124 when the deadline ended it, 127 when the command cannot be
// found, 126 when it could not start otherwise, 129 when a signal ended it.
// A process it started itself may outlive it: the deadline ends the command, not its tree.
// The two files are PRIVATE FROM THEIR CREATION: each is opened FRESH and EXCLUSIVE
// (`wx`: it fails when the name is taken, so nothing that is there is overwritten)
// for the owner alone (0600), BEFORE the command starts. A folder this has to make
// is made for the owner alone (0700); the permissions of a folder that is there
// already are not touched (the stage refuses a folder of a job that is there
// already: ADW.GLM). So the raw output of the command is readable by nobody else
// while the command runs, and a command the deadline ends (the `finally` closes
// what was opened) leaves it so.
export const runPrivate = (outPath) => (errPath) => (input) => (command) => (args) => (cwd) => (deadlineMs) => () => {
  fs.mkdirSync(dirname(outPath), { recursive: true, mode: 0o700 });
  const out = fs.openSync(outPath, "wx", 0o600);
  let err;
  try {
    err = fs.openSync(errPath, "wx", 0o600);
    const result = spawnSync(command, args, {
      cwd,
      input,
      stdio: ["pipe", out, err],
      env: { ...process.env },
      timeout: deadlineMs > 0 ? deadlineMs : undefined,
    });
    if (result.error) {
      if (result.error.code === "ETIMEDOUT") return 124;
      if (result.error.code === "ENOENT") return 127;
      return 126;
    }
    return result.status ?? 129;
  } finally {
    fs.closeSync(out);
    if (err !== undefined) fs.closeSync(err);
  }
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

// The path with every link and `..` of it resolved.
export const realPath = (path) => () => fs.realpathSync(path);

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
export const runLogged = (logPath) => (command) => (args) => () => {
  fs.mkdirSync(dirname(logPath), { recursive: true });
  const fd = fs.openSync(logPath, "a");
  try {
    const result = spawnSync(command, args, { stdio: ["ignore", fd, fd] });
    return result.status ?? -1;
  } finally {
    fs.closeSync(fd);
  }
};
