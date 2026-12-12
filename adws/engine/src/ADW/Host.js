// ADW/Host.js — the host primitives of the gate stage (RFC-056, phase 2).
// Each function does one thing on the file system, the clock, the process table
// or Bun's spawn. No decision lives here: what runs, when and why is decided in
// PureScript (ADW.Gate.Plan, ADW.Gate.Run).
//
// Shape: a function that PureScript types as `a -> b -> Effect c` is written
// here as (a) => (b) => () => c: the last call is the effect. It is run when
// the PureScript code runs it, never before.
import { spawnSync } from "node:child_process";
import { dirname } from "node:path";
import * as fs from "node:fs";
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
