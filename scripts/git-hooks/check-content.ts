#!/usr/bin/env bun
/**
 * check-content.ts — the check behind the pre-commit hook AND the CI job.
 *
 * One command, two places (RFC-057; the `correct` skill: "Run the same command
 * locally and in CI"). It rejects content that known agent mistakes put into
 * commits:
 *
 *   1. conflict markers in a text file: the lines `<<<<<<<` and `>>>>>>>` that
 *      start and end a hunk, and the line `=======` between them (it counts as a
 *      divider only when the file has a start or an end line: alone it is the
 *      underline of a heading in Markdown);
 *   2. a RAW NUL byte in a text file (learnings: "emitting \0 in Edit/Write tool
 *      calls can write a RAW byte into the file"; rg then skips the file as
 *      binary). A file of a binary type is not text: it is not read.
 *
 * Usage:
 *   bun scripts/git-hooks/check-content.ts --staged                  the files in the git index (the hook)
 *   bun scripts/git-hooks/check-content.ts --from <rev> --to <rev>   the files two commits differ in (CI)
 *   bun scripts/git-hooks/check-content.ts <file> [<file>...]        the named files
 *
 * Exit 0 when nothing is wrong; exit 1 with one line a problem, each naming
 * the fix; exit 2 when the check itself could not run.
 *
 * WHAT IS READ. When git names the files, their content is read from git, not
 * from the disk: `--staged` reads the index (what the commit will hold), a range
 * reads the commit `--to` names. A file repaired or removed on the disk after
 * `git add` does not hide what is staged, and a file changed on the disk alone
 * does not refuse a clean commit (both measured 2026-12-16). A file that cannot
 * be read is an error of the check (exit 2), never a silent pass.
 *
 * `--from` may be a revision this checkout does not know (CI gives the zero SHA
 * for a new branch): the tip commit alone is checked then, a merge commit against
 * its first parent.
 *
 * EXCEPTIONS (the `correct` skill: "Exceptions go on the offending line with a
 * reason, an expiry date, and a human's approval"). A conflict marker cannot
 * carry a comment, so an exception is one line of `exceptions.txt` beside this
 * file, reviewed with the change that adds it:
 *
 *   <path prefix> | until YYYY-MM-DD | <reason>
 *
 * A file whose path starts with the prefix may hold conflict markers until the
 * date. An expired exception is itself a problem, so a stale one gets removed.
 * There is no exception for a raw NUL byte.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/* ------------------------------------------------------------------ */
/* Either (the shape of src/utils/task-either.ts)                     */
/* ------------------------------------------------------------------ */

/** Success (Right) or failure (Left). */
type Either<L, R> = Left<L> | Right<R>;
/** The failure case. */
interface Left<L> { readonly _tag: "Left"; readonly left: L }
/** The success case. */
interface Right<R> { readonly _tag: "Right"; readonly right: R }

/** Build a Right. */
const right = <R, L = never>(value: R): Either<L, R> => ({ _tag: "Right", right: value });
/** Build a Left. */
const left = <L, R = never>(value: L): Either<L, R> => ({ _tag: "Left", left: value });
/** Is this a Right? */
const isRight = <L, R>(e: Either<L, R>): e is Right<R> => e._tag === "Right";
/** Map the value of a Right; a Left passes through. */
const map = <L, R, R2>(e: Either<L, R>, f: (value: R) => R2): Either<L, R2> => (isRight(e) ? right(f(e.right)) : e);
/** Run a computation that may throw and capture the failure as a Left. */
const tryCatch = <R>(f: () => R, onError: (error: unknown) => string): Either<string, R> => {
  try { return right(f()); } catch (error) { return left(onError(error)); }
};

/* ------------------------------------------------------------------ */
/* The rules                                                           */
/* ------------------------------------------------------------------ */

/** A line that starts a conflict hunk or ends one. */
const CONFLICT_EDGE = /^(<{7}|>{7})( |$)/;
/** The divider between the two sides of a conflict hunk. */
const CONFLICT_DIVIDER = /^={7}( |$)/;
/** The message of one conflict marker. */
const markerProblem = (path: string, line: number): Problem => ({
  path, line,
  text: `${path}:${line}: conflict marker committed. Fix: resolve the conflict and stage the file again. If the markers are intentional (a test fixture), add a line to scripts/git-hooks/exceptions.txt: "<path prefix> | until YYYY-MM-DD | <reason>".`,
});

/** Extensions of files that are not source text: never read as text. */
const BINARY_EXTENSIONS: ReadonlySet<string> = new Set([
  ".bin", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".icns", ".pdf",
  ".woff", ".woff2", ".ttf", ".otf", ".eot", ".zip", ".gz", ".tgz", ".tar",
  ".jar", ".class", ".so", ".dylib", ".dll", ".exe", ".lockb", ".mp3", ".mp4", ".wav",
  // A GNU info file made by makeinfo separates its nodes with a NUL byte on purpose.
  ".info",
]);

/** One thing wrong in one file. */
export interface Problem { readonly path: string; readonly line: number | null; readonly text: string }
/** One line of exceptions.txt: `until` as written, and `end` the first instant after that day (UTC milliseconds). */
export interface ExceptionRule { readonly prefix: string; readonly until: string; readonly end: number; readonly reason: string }

/** The file the exceptions are read from: beside this script, so it is versioned with it. */
export const EXCEPTIONS_FILE = join(import.meta.dir, "exceptions.txt");

/** The extension of a path, lower-case, with its dot ("" when there is none). Pure. */
const extensionOf = (path: string): string => {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot).toLowerCase();
};

/** Is this a file of a binary type (not read as text)? Pure. */
export const isBinaryPath = (path: string): boolean => BINARY_EXTENSIONS.has(extensionOf(path));

/** Scan the bytes of one text file for a raw NUL byte and for conflict markers. Pure. */
export const scanText = (bytes: Uint8Array, path: string): readonly Problem[] => {
  if (bytes.includes(0)) {
    return [{
      path, line: null,
      text: `${path}: contains a RAW NUL byte. Fix: write it as an escape (String.fromCharCode(0), or "\\0" in a string), not as the byte itself; rg skips such a file as binary. If the file is a binary type (an image, an archive), its extension belongs in the list BINARY_EXTENSIONS of scripts/git-hooks/check-content.ts.`,
    }];
  }
  const lines = new TextDecoder().decode(bytes).split("\n");
  // A line of seven equals is also the underline of a heading in Markdown. It is a
  // divider of a conflict only when the file has the start or the end of a hunk.
  const hasAnEdge = lines.some((line) => CONFLICT_EDGE.test(line));
  return lines.flatMap((line, index): readonly Problem[] => {
    const marker = CONFLICT_EDGE.test(line) || (hasAnEdge && CONFLICT_DIVIDER.test(line));
    return marker ? [markerProblem(path, index + 1)] : [];
  });
};

/** Scan one file on the disk, by the name it was given with (a file of a binary type is not read). */
const scanDiskFile = (path: string): Either<string, readonly Problem[]> => isBinaryPath(path)
  ? right([])
  : map(tryCatch(() => readFileSync(path), (error) => `cannot read "${path}": ${String(error)}`), (bytes) => scanText(bytes, path));

/**
 * Read many files as git holds them, in ONE call: `git cat-file --batch` takes a line
 * `<revision>:<path>` and answers the header `<sha> <type> <size>`, the content, a newline.
 * A line that ends in "missing" (a submodule has no content of its own here) gives null.
 */
const readFromGit = (specs: readonly string[]): Either<string, readonly (Uint8Array | null)[]> => {
  if (specs.length === 0) return right([]);
  const run = tryCatch(
    () => spawnSync("git", ["cat-file", "--batch"], { input: specs.join("\n") + "\n", maxBuffer: 1024 * 1024 * 1024 }),
    (error) => `git cat-file --batch: ${String(error)}`,
  );
  if (!isRight(run)) return left(run.left);
  if (run.right.status !== 0) return left((run.right.stderr ?? "").toString().trim());
  const out = run.right.stdout;
  const contents: (Uint8Array | null)[] = [];
  let at = 0;
  for (const spec of specs) {
    const end = out.indexOf(0x0a, at);
    if (end < 0) return left(`git cat-file --batch: no answer for "${spec}"`);
    const header = out.subarray(at, end).toString("utf8");
    at = end + 1;
    if (header.endsWith(" missing")) { contents.push(null); continue; }
    const size = Number(header.split(" ")[2]);
    if (!header.includes(" blob ") || !Number.isSafeInteger(size) || at + size > out.length) {
      return left(`git cat-file --batch: an answer this check cannot read for "${spec}": ${header}`);
    }
    contents.push(out.subarray(at, at + size));
    at += size + 1;
  }
  return right(contents);
};

/** The problems of the files git names, read from `revision` (the index for `--staged`, a commit for a range). */
const scanGitPaths = (paths: readonly string[], revision: string): Either<string, readonly Problem[]> => {
  // The protocol takes one path a line: a path with a newline would shift every answer after it.
  const unreadable = paths.find((path) => path.includes("\n"));
  if (unreadable !== undefined) return left(`cannot read a path with a newline in its name: ${JSON.stringify(unreadable)}`);
  const text = paths.filter((path) => !isBinaryPath(path));
  const contents = readFromGit(text.map((path) => `${revision}:${path}`));
  if (!isRight(contents)) return left(contents.left);
  const problems: Problem[] = [];
  contents.right.forEach((bytes, index) => { if (bytes !== null) problems.push(...scanText(bytes, text[index] ?? "")); });
  return right(problems);
};

/** Parse a day written YYYY-MM-DD. Pure. */
const parseDay = (text: string): Either<string, readonly [year: number, month: number, day: number]> => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  return m === null ? left("not a day") : right([Number(m[1]), Number(m[2]), Number(m[3])]);
};

/** The first instant after a day, in UTC: an exception holds through its whole last day, wherever the machine is. Pure. */
const endOfTheDay = (day: string): Either<string, number> => {
  const parts = parseDay(day);
  if (!isRight(parts)) return left("not a day");
  const [year, month, date] = parts.right;
  const start = new Date(Date.UTC(year, month - 1, date));
  // A date such as 2027-02-30 folds into March: it is not a day of the calendar.
  const real = start.getUTCFullYear() === year && start.getUTCMonth() === month - 1 && start.getUTCDate() === date;
  return real ? right(start.getTime() + 24 * 60 * 60 * 1000) : left("no such day");
};

/** Parse exceptions.txt. A line that cannot be read is an error: a rule nobody can read protects nothing. Pure. */
export const parseExceptions = (text: string): Either<string, readonly ExceptionRule[]> => {
  const rules: ExceptionRule[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.length === 0 || line.startsWith("#")) continue;
    const [prefix, until, ...rest] = line.split("|").map((part) => part.trim());
    const reason = rest.join("|");
    // An empty prefix would cover every file, so it is an error like a missing one.
    if (prefix === undefined || prefix.length === 0 || until === undefined || reason.length === 0) {
      return left(`scripts/git-hooks/exceptions.txt: cannot read this line (it must be "<path prefix> | until YYYY-MM-DD | <reason>"): ${line}`);
    }
    // The day stands behind the word "until": "<path prefix> | until YYYY-MM-DD | <reason>".
    const day = until.replace(/^until\s+/i, "");
    const end = endOfTheDay(day);
    if (!isRight(end)) {
      return left(`scripts/git-hooks/exceptions.txt: the date is not a day written "until YYYY-MM-DD" in this line: ${line}`);
    }
    rules.push({ prefix, until: day, end: end.right, reason });
  }
  return right(rules);
};

/** Does this rule cover that marker problem at this instant? Pure. */
const covers = (rule: ExceptionRule, problem: Problem, now: number): boolean =>
  problem.line !== null
  && rule.end > now
  && (problem.path === rule.prefix || problem.path.startsWith(rule.prefix));

/** Keep the problems no active exception covers, and report every expired exception. Pure given the instant. */
export const applyExceptions = (problems: readonly Problem[], rules: readonly ExceptionRule[], now: number): readonly Problem[] => [
  ...rules
    .filter((rule) => rule.end <= now)
    .map((rule): Problem => ({
      path: "scripts/git-hooks/exceptions.txt", line: null,
      text: `scripts/git-hooks/exceptions.txt: the exception "${rule.prefix}" ended on ${rule.until}. Fix: remove the line, and the markers it covered if any are left.`,
    })),
  ...problems.filter((problem) => !rules.some((rule) => covers(rule, problem, now))),
];

/* ------------------------------------------------------------------ */
/* The file lists git gives                                           */
/* ------------------------------------------------------------------ */

/** Run git and take its standard output; any failure is a Left with git's own message. */
const git = (args: readonly string[]): Either<string, string> => {
  const run = tryCatch(() => spawnSync("git", args, { encoding: "utf8" }), (error) => `git ${args.join(" ")}: ${String(error)}`);
  if (!isRight(run)) return left(run.left);
  if (run.right.status !== 0) return left((run.right.stderr ?? run.right.stdout ?? "").trim());
  return right(run.right.stdout ?? "");
};

/** Split the output of a `-z` file list. Pure. */
const splitZ = (out: string): readonly string[] => out.split("\0").filter((name) => name.length > 0);

/** Does git know this revision as a commit? */
const revExists = (rev: string): boolean => isRight(git(["rev-parse", "--verify", "--quiet", `${rev}^{commit}`]));

/** A revision that names nothing: absent, or the zeros git gives for a new branch. Pure. */
const isNoRev = (rev: string | undefined): boolean => rev === undefined || /^0*$/.test(rev);

/** The files added, copied, modified or renamed in the git index. */
const listStaged = (): Either<string, readonly string[]> =>
  map(git(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]), splitZ);

/**
 * The files two commits differ in; when `from` names nothing, the files of the tip commit alone.
 * A merge commit is read against its first parent: that is what it brings in (on CI a pull
 * request is checked out as a merge commit, and `diff-tree` names no file of a merge by itself).
 */
const listRange = (from: string | undefined, to: string): Either<string, readonly string[]> => {
  const start = from !== undefined && !isNoRev(from) && revExists(from)
    ? from
    : revExists(`${to}^2`) ? `${to}^1` : undefined;
  const args = start === undefined
    ? ["diff-tree", "--root", "--no-commit-id", "--name-only", "--diff-filter=ACMR", "-z", "-r", to]
    : ["diff", "--name-only", "--diff-filter=ACMR", "-z", start, to];
  return map(git(args), splitZ);
};

/* ------------------------------------------------------------------ */
/* The command                                                        */
/* ------------------------------------------------------------------ */

/** What was asked: the index (the hook), a range (CI), or files by name. */
type Request =
  | { readonly kind: "staged"; readonly paths: readonly string[] }
  | { readonly kind: "range"; readonly paths: readonly string[]; readonly to: string }
  | { readonly kind: "files"; readonly paths: readonly string[] };

/** The value after a flag, or undefined when the flag is absent or has no value. Pure. */
const option = (argv: readonly string[], flag: string): string | undefined => {
  const at = argv.indexOf(flag);
  const value = at < 0 ? undefined : argv[at + 1];
  return value === undefined || value.startsWith("--") ? undefined : value;
};

/** What the arguments ask for, with the files of it. */
const requestOf = (argv: readonly string[]): Either<string, Request> => {
  if (argv.includes("--staged")) return map(listStaged(), (paths): Request => ({ kind: "staged", paths }));
  const to = option(argv, "--to") ?? "HEAD";
  if (argv.includes("--from") || argv.includes("--to")) return map(listRange(option(argv, "--from"), to), (paths): Request => ({ kind: "range", paths, to }));
  return right<Request, string>({ kind: "files", paths: argv });
};

/** The problems of the files given by name, read on the disk; the first one that cannot be read stops the check. */
const scanNamed = (paths: readonly string[]): Either<string, readonly Problem[]> => {
  const problems: Problem[] = [];
  for (const path of paths) {
    const found = scanDiskFile(path);
    if (!isRight(found)) return left(found.left);
    problems.push(...found.right);
  }
  return right(problems);
};

/** The problems of the request, the exceptions applied. */
const find = (request: Request): Either<string, readonly Problem[]> => {
  const problems = request.kind === "files" ? scanNamed(request.paths) : scanGitPaths(request.paths, request.kind === "staged" ? "" : request.to);
  if (!isRight(problems)) return left(problems.left);
  const text = tryCatch(() => readFileSync(EXCEPTIONS_FILE, "utf8"), (error) => `cannot read ${EXCEPTIONS_FILE}: ${String(error)}`);
  if (!isRight(text)) return left(text.left);
  const rules = parseExceptions(text.right);
  return isRight(rules) ? right(applyExceptions(problems.right, rules.right, Date.now())) : left(rules.left);
};

/** The usage text. */
const USAGE = [
  "Usage:",
  "  bun scripts/git-hooks/check-content.ts --staged",
  "  bun scripts/git-hooks/check-content.ts --from <rev> --to <rev>",
  "  bun scripts/git-hooks/check-content.ts <file> [<file>...]",
].join("\n");

/** Print the problems and give the exit code: 0 clean, 1 problems found, 2 the check could not run. */
export const report = (problems: readonly Problem[]): number => {
  if (problems.length === 0) return 0;
  console.error("CHECK FAILED: the content carries a known mistake class:\n");
  for (const problem of problems) console.error("  " + problem.text);
  console.error("\nThe typecheck is not run here: CI keeps that gate. This check is only what is fast and final.");
  return 1;
};

/** The command line. */
export const main = async (argv: readonly string[]): Promise<number> => {
  const request = requestOf(argv);
  if (!isRight(request)) { console.error(`CHECK COULD NOT RUN: ${request.left}\n${USAGE}`); return 2; }
  const from = option(argv, "--from");
  if (from !== undefined && isNoRev(from)) console.error(`Note: the revision "${from}" names nothing here; the tip commit alone is checked (a merge commit: against its first parent).`);
  const found = find(request.right);
  if (!isRight(found)) { console.error(`CHECK COULD NOT RUN: ${found.left}`); return 2; }
  return report(found.right);
};

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
