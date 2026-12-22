/**
 * @file io-ops.ts
 * @description Standalone T-Lisp I/O primitives: the standard output, the files (`read-file`,
 *   `write-file`, `append-file`, `for-each-line`, `load`) and the folders. `load` is defined by
 *   `registerLoadPrimitive`: it needs the interpreter's class, not its interface.
 */

import { appendFileSync, closeSync, existsSync, openSync, readFileSync, readdirSync, readSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AppError, EvalError } from "../error/types.ts";
import { Either } from "../utils/task-either.ts";
import { defineDocumentedBuiltin } from "./documented-builtin.ts";
import type { TLispInterpreterImpl } from "./interpreter.ts";
import type { ParsedForm } from "./parser.ts";
import { createSourceRevision, type SourceRevision } from "./source-identity.ts";
import type { TLispFunction, TLispInterpreter, TLispValue } from "./types.ts";
import { createBoolean, createList, createNil, createString, valueToString } from "./values.ts";

export interface StandaloneIOOptions {
  stdout?: Pick<NodeJS.WriteStream, "write">;
  stderr?: Pick<NodeJS.WriteStream, "write">;
  stdin?: NodeJS.ReadStream;
  allowFilesystem?: boolean;
}

const evalError = (message: string, details?: Record<string, unknown>): AppError => ({
  type: "EvalError",
  variant: "RuntimeError",
  message,
  details,
});

const typeError = (message: string, details?: Record<string, unknown>): AppError => ({
  type: "EvalError",
  variant: "TypeError",
  message,
  details,
});

const expectString = (value: TLispValue | undefined, name: string): Either<AppError, string> => {
  if (!value) return Either.left(evalError(`${name} missing argument`));
  if (value.type !== "string") {
    return Either.left(typeError(`${name} requires a string argument`, { actual: value.type }));
  }
  return Either.right(value.value as string);
};

const ensureFilesystem = (name: string, allowFilesystem: boolean): Either<AppError, null> => {
  if (!allowFilesystem) {
    return Either.left(evalError(`${name} filesystem access is disabled`));
  }
  return Either.right(null);
};

const exactly = (name: string, args: TLispValue[], count: number): Either<AppError, null> =>
  args.length === count
    ? Either.right(null)
    : Either.left(evalError(`${name} requires exactly ${count} argument${count === 1 ? "" : "s"}`, { actual: args.length }));

export const FILE_EXISTS_P_DOCSTRING = "Give t when the file PATH is there, and false when it is not (the Boolean false, which prints as nil). A link is followed: a link that leads nowhere is not there, and a folder is. PATH is taken as it is written: ~ is not the home folder. It takes exactly one argument, a string. The errors are met in this order: another number of arguments (`file-exists-p requires exactly 1 argument`); a file system that is disabled (`file-exists-p filesystem access is disabled`); an argument that is not a string (`file-exists-p requires a string argument`). In the standalone runtime profile file-exists? is another name of this operation: the two give the same answers, and each has its own name in the message of its errors (file-exists? has no docstring). Available in the standalone runtime profile.";

/** The message of a failure of the file system: what the system says, or what the error says. */
const systemMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** The code the system gave a failure of the file system, when it gave one. */
const systemCode = (error: unknown): string | undefined => (error instanceof Error ? (error as NodeJS.ErrnoException).code : undefined);

/** The error of a primitive NAME that could not read or write PATH. */
const ioFailure = (name: string, path: string, error: unknown): AppError =>
  evalError(`${name} failed`, { path, error: systemMessage(error) });

export const APPEND_FILE_DOCSTRING = "Add CONTENT, a string, at the end of the file PATH and give nil. The file is made when it is not there; the folder of PATH must be there. The write is complete when the call returns: the next read of the file gives the text. Nothing else is written: no new line comes before or after CONTENT. PATH is taken as it is written: a tilde is not the home folder, as for write-file. It takes two arguments exactly. An argument that is not a string makes an error. A file that cannot be written makes an error whose message is append-file failed and whose details hold PATH and the message of the system. When the file system is disabled the call makes an error and writes nothing.";

/** The number of bytes of one piece that `for-each-line` reads. */
const LINE_PIECE_BYTES = 64 * 1024;

export const FOR_EACH_LINE_DOCSTRING = "Call FUNCTION with each line of the file FILE, a string, from the first to the last, and give nil, whatever FUNCTION gives. A line ends at a new line; a return before that new line is part of the line. The last line gives its text when the file does not end with a new line. An empty file calls FUNCTION with no line; a file of one new line calls it with one empty line. The lines are those of the text read-file gives for FILE: bytes that are not a well-formed character read as the replacement character, and a mark of byte order at the start of the file is a character of the first line. The file is read in pieces of 65,536 bytes: a line is given to FUNCTION when the piece that holds its end has been read, and the last line of a file that does not end with a new line when the end of the file has been read. A file no longer than one piece is read whole; one line is held whole, however long it is, so a file of one line is held whole. Reading stops at the first read that brings no bytes: what is appended to FILE before that read is read, and what the function appends after it is not. A function that appends to FILE a line for each line it is given keeps the call running without end when the file ends with a new line; that is built and not decided. FUNCTION is a function, or a symbol or a string that names a function of the global scope. FUNCTION is looked up once, before the file is read: a function defined again under that name during the reading does not get the lines after. It takes two arguments exactly. An error made by FUNCTION stops the reading and is the error of the call: the lines before it were given to FUNCTION and the lines after it are not, though the rest of the piece read last was read from the file. What FUNCTION throws goes on as it is. An error is the only way for FUNCTION to stop the reading before the end: a return-from written in a lambda given as FUNCTION exits the lambda, and the reading goes on. A file that cannot be read makes an error whose message is for-each-line failed and whose details hold FILE and the message of the system; for a file that cannot be opened, FUNCTION is not called. When the file system is disabled the call makes an error and FUNCTION is not called.";

export const LOAD_DOCSTRING = "Read the file FILE and evaluate each of its forms in the global scope, from the first to the last, as the top level of a script does; give t. The value of the last form is not given. FILE is a path as it is written: a relative path is beside the working folder of the process. When the system says that no file has that name and FILE does not end in .tlisp, the name with .tlisp appended is read; the error and the diagnostic of that file name FILE as it was given. No other folder is searched. A function the file defines, a variable made at its top level and a module it loads are seen by the code after the load; the forms of the file see what was defined before the load. The file is read whole before any form is evaluated. An error made by a form stops the load: the forms after it are not evaluated and the definitions before it stay. A form that does not read stops the load before any form is evaluated. The error of a form says the file, a line and the message of the error: load: FILE:LINE: MESSAGE; when no line is known, the file and the message: load: FILE: MESSAGE. A handler of condition-case receives the message, a string, and nothing else of the error. The line is that of the expression that failed when the error places it in the file. An error that places no expression, a return-from, and a failure in another source, a function of a module or of the script or a file the file loaded, give the line where the form of the file that was running begins. A form that does not read gives the line where the reader located its error. A file that loads itself at its top level, or at its top level loads a file that loads it, is loaded again at each load, and the forms before each load act again, until the limit of the stack of the evaluator stops it; that is built and not decided. A shebang at the start of the file is not taken away: its line reads as symbols, and, when the rest of the file reads, the evaluation fails at line 1. A file that is not there makes the error load: file not found 'FILE'; a file that cannot be read, a folder among them, makes load: cannot read 'FILE': MESSAGE. It takes one argument, a string, exactly. Each call reads the text of the file again. When the file system is disabled the call makes an error and no form is evaluated.";

/** Open PATH for reading: its descriptor, or the error of a file that cannot be opened. */
function openForRead(name: string, path: string): Either<AppError, number> {
  try {
    return Either.right(openSync(path, "r"));
  } catch (error) {
    return Either.left(ioFailure(name, path, error));
  }
}

/** Read the next piece of the file of DESCRIPTOR into PIECE: the number of bytes, 0 at the end; or the error of a read that failed. */
function readPiece(name: string, path: string, descriptor: number, piece: Buffer): Either<AppError, number> {
  try {
    return Either.right(readSync(descriptor, piece, 0, piece.length, null));
  } catch (error) {
    return Either.left(ioFailure(name, path, error));
  }
}

/**
 * Read PATH in pieces and call VISIT with each line, a string, as it is read. A line ends at a new
 * line. After the last new line, the text that is left is a line too; nothing is left, no line is.
 * The text is decoded as `readFileSync` with UTF-8 decodes it (what `read-file` gives): a mark of
 * byte order is kept, a byte that is not part of a well-formed character is the replacement character.
 * Only the calls of the file system are guarded: a Left of VISIT is the answer, what VISIT throws
 * goes on as it is, and the descriptor is closed on every way out. A close that fails does not
 * change the answer: this call only read, and what it read is what it answers.
 * @param path - The file
 * @param visit - What is done with a line: a Left stops the reading and is the answer
 * @returns nil, or the error of VISIT, or the error of a file that cannot be read
 */
function forEachLine(path: string, visit: (line: string) => Either<AppError, TLispValue>): Either<AppError, TLispValue> {
  const opened = openForRead("for-each-line", path);
  if (Either.isLeft(opened)) return opened;
  const descriptor = opened.right;
  try {
    const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
    const piece = Buffer.alloc(LINE_PIECE_BYTES);
    let rest = "";
    for (;;) {
      const count = readPiece("for-each-line", path, descriptor, piece);
      if (Either.isLeft(count)) return count;
      if (count.right === 0) break;
      rest += decoder.decode(piece.subarray(0, count.right), { stream: true });
      let start = 0;
      let end = rest.indexOf("\n", start);
      while (end !== -1) {
        const visited = visit(rest.slice(start, end));
        if (Either.isLeft(visited)) return visited;
        start = end + 1;
        end = rest.indexOf("\n", start);
      }
      rest = rest.slice(start);
    }
    const tail = rest + decoder.decode();
    if (tail.length !== 0) {
      const visited = visit(tail);
      if (Either.isLeft(visited)) return visited;
    }
    return Either.right(createNil());
  } finally {
    try {
      closeSync(descriptor);
    } catch {
      // a close that fails does not change the answer of the call: it only read
    }
  }
}

/** The text of PATH. A Left holds what the system said, and whether no file has that name. */
function readOrWhy(path: string): Either<{ notFound: boolean; message: string }, string> {
  try {
    return Either.right(readFileSync(path, "utf8"));
  } catch (error) {
    return Either.left({ notFound: systemCode(error) === "ENOENT", message: systemMessage(error) });
  }
}

/**
 * Read the file of a `load`: FILE as it is written; when no file has that name, FILE does not end in
 * `.tlisp` and a file has the name with `.tlisp` appended, that one.
 * @param file - The name as it was given
 * @returns The text, or the error of a file that is not there or that cannot be read
 */
function readForLoad(file: string): Either<AppError, string> {
  const first = readOrWhy(file);
  if (Either.isRight(first)) return first;
  // a name that ends in .tlisp names one file; another name may name the file with .tlisp appended
  const tried = first.left.notFound && !file.endsWith(".tlisp") ? readOrWhy(`${file}.tlisp`) : first;
  if (Either.isRight(tried)) return tried;
  const reason = tried.left;
  return Either.left(reason.notFound
    ? evalError(`load: file not found '${file}'`, { path: file })
    : evalError(`load: cannot read '${file}': ${reason.message}`, { path: file, error: reason.message }));
}

/**
 * Whether two revisions are one source: the same object, or the same name at the same place with the
 * same text. The parse cache hands the forms of an earlier parse of a text to a later evaluation of
 * that text, and the places of those forms name the revision of the earlier evaluation.
 * @param a - A revision, when the place names one
 * @param b - The other revision
 * @returns Whether they are one source
 */
const sameRevision = (a: SourceRevision | undefined, b: SourceRevision): boolean =>
  a === b || (a?.identity.location === b.identity.location && a.identity.module === b.identity.module && a.text === b.text);

/**
 * The error `load` answers when the evaluation of a file failed: the same error, whose message says
 * the file, the line and the message of the failure. The diagnostic of the error is kept, with that
 * message and the file as its source; when the failure is not in the file, the place of the
 * diagnostic is that of the form of the file that was running, so that the diagnostic does not put a
 * line of another source under the name of the file.
 * The line is that of the expression that failed when the error places it in the file; else that of
 * the form of the file that was running: the error places no expression (a `return-from`), or the
 * failure is in another source (a module, the script, a file the file loaded), and a tail call may
 * have taken the frame of the caller off the stack, so the stack of the error does not always hold
 * the call.
 * @param error - The error of the evaluation
 * @param file - The name of the file as it was given
 * @param revision - The revision that was evaluated
 * @param running - The form of the file that was running when the error was made, when one was. Its
 *   place is the field `span` of the parsed form: since #393 the parser gives each top-level form its
 *   own span, from its first token to its last
 * @returns The error
 */
function loadFailure(error: EvalError, file: string, revision: SourceRevision, running: ParsedForm | undefined): EvalError {
  const failure = error.snapshot?.failure;
  // the failure is located in the file when its place is in the revision of the file; a cached parse
  // names the revision of an earlier load of the same text, so the revisions are compared by what they are
  const located = failure && sameRevision(failure.source, revision) ? failure : undefined;
  const inFile = located !== undefined;
  const form = running?.span;
  const line = inFile ? located.line : form?.start.line;
  const message = `load: ${file}${line === undefined ? "" : `:${line + 1}`}: ${error.message}`;
  const diagnostic = error.diagnostic;
  return {
    ...error,
    message,
    ...(diagnostic
      ? { diagnostic: { ...diagnostic, message, source: { kind: "user", name: file, uri: file }, ...(inFile || form === undefined ? {} : { primarySpan: form }) } }
      : {}),
  };
}

/**
 * Define `load` in the environment of the builtins of the STANDALONE interpreter, with its docstring
 * and its one parameter (SPEC-439). The name is the one of Common Lisp. The editor has a `load` of its
 * own (`src/editor/api/load-ops.ts`), which gives nil and searches a load path: this one is never
 * bound there.
 * `load` is a primitive over `executeEach`: the file is read, then evaluated as a script is, in the
 * global environment, with a revision that names the file; each form of the file is handed to `load`
 * before it runs, so that `load` knows the form that was running when an error stopped the load.
 * @param interpreter - The interpreter of the standalone profile
 * @param options - The options of the standalone profile (the file system can be disabled)
 */
export function registerLoadPrimitive(interpreter: TLispInterpreterImpl, options: StandaloneIOOptions = {}): void {
  const allowFilesystem = options.allowFilesystem ?? true;
  defineDocumentedBuiltin(
    interpreter,
    "load",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const count = exactly("load", args, 1);
      if (Either.isLeft(count)) return count;
      const allowed = ensureFilesystem("load", allowFilesystem);
      if (Either.isLeft(allowed)) return allowed;
      const pathResult = expectString(args[0], "load");
      if (Either.isLeft(pathResult)) return pathResult;
      const file = pathResult.right;
      const read = readForLoad(file);
      if (Either.isLeft(read)) return read;
      const revision = createSourceRevision({ module: file, origin: "user", location: file }, read.right);
      let running: ParsedForm | undefined;
      const result = interpreter.executeEach(read.right, interpreter.globalEnv, revision, undefined, (form) => { running = form; });
      if (Either.isRight(result)) return Either.right(createBoolean(true));
      return Either.left(loadFailure(result.left, file, revision, running));
    },
    LOAD_DOCSTRING,
    ["file"],
  );
}

export function registerIOPrimitives(interpreter: TLispInterpreter, options: StandaloneIOOptions = {}): void {
  const stdout = options.stdout ?? process.stdout;
  const allowFilesystem = options.allowFilesystem ?? true;

  interpreter.defineBuiltin("print", (args: TLispValue[]) => {
    const text = args.map(valueToString).join(" ");
    stdout.write(`${text}\n`);
    return Either.right(createNil());
  });

  interpreter.defineBuiltin("princ", (args: TLispValue[]) => {
    const text = args.map((arg) => arg.type === "string" ? arg.value as string : valueToString(arg)).join("");
    stdout.write(text);
    return Either.right(createNil());
  });

  interpreter.defineBuiltin("read-line", () => {
    try {
      const input = readFileSync(0, "utf8");
      return Either.right(createString(input.split(/\r?\n/, 1)[0] ?? ""));
    } catch (error) {
      return Either.left(evalError("read-line failed", { error: error instanceof Error ? error.message : String(error) }));
    }
  });

  interpreter.defineBuiltin("read-file", (args: TLispValue[]) => {
    if (args.length !== 1) return Either.left(evalError("read-file requires exactly 1 argument", { actual: args.length }));
    const allowed = ensureFilesystem("read-file", allowFilesystem);
    if (Either.isLeft(allowed)) return allowed;
    const pathResult = expectString(args[0], "read-file");
    if (Either.isLeft(pathResult)) return pathResult;
    try {
      return Either.right(createString(readFileSync(pathResult.right, "utf8")));
    } catch (error) {
      return Either.left(evalError("read-file failed", { path: pathResult.right, error: error instanceof Error ? error.message : String(error) }));
    }
  });

  interpreter.defineBuiltin("write-file", (args: TLispValue[]) => {
    if (args.length !== 2) return Either.left(evalError("write-file requires exactly 2 arguments", { actual: args.length }));
    const allowed = ensureFilesystem("write-file", allowFilesystem);
    if (Either.isLeft(allowed)) return allowed;
    const pathResult = expectString(args[0], "write-file");
    if (Either.isLeft(pathResult)) return pathResult;
    const contentResult = expectString(args[1], "write-file");
    if (Either.isLeft(contentResult)) return contentResult;
    try {
      writeFileSync(pathResult.right, contentResult.right, "utf8");
      return Either.right(createNil());
    } catch (error) {
      return Either.left(evalError("write-file failed", { path: pathResult.right, error: error instanceof Error ? error.message : String(error) }));
    }
  });

  // SPEC-439 (#439): the name of the editor's append-file (src/editor/api/file-ops.ts), bound by the
  // standalone profile only. The append is on disk when the call returns.
  defineDocumentedBuiltin(
    interpreter,
    "append-file",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const count = exactly("append-file", args, 2);
      if (Either.isLeft(count)) return count;
      const allowed = ensureFilesystem("append-file", allowFilesystem);
      if (Either.isLeft(allowed)) return allowed;
      const pathResult = expectString(args[0], "append-file");
      if (Either.isLeft(pathResult)) return pathResult;
      const contentResult = expectString(args[1], "append-file");
      if (Either.isLeft(contentResult)) return contentResult;
      try {
        appendFileSync(pathResult.right, contentResult.right, "utf8");
        return Either.right(createNil());
      } catch (error) {
        return Either.left(ioFailure("append-file", pathResult.right, error));
      }
    },
    APPEND_FILE_DOCSTRING,
    ["path", "content"],
  );

  // SPEC-439 (#439): a file read line by line. The name is a proposal: Common Lisp has no function for it.
  defineDocumentedBuiltin(
    interpreter,
    "for-each-line",
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const count = exactly("for-each-line", args, 2);
      if (Either.isLeft(count)) return count;
      const allowed = ensureFilesystem("for-each-line", allowFilesystem);
      if (Either.isLeft(allowed)) return allowed;
      // a symbol or a string names a function of the GLOBAL scope (a call can also reach a lexical binding; this cannot)
      const named = args[0]!.type === "symbol" || args[0]!.type === "string"
        ? interpreter.globalEnv.lookup(args[0]!.value as string)
        : args[0]!;
      if (named?.type !== "function") {
        return Either.left(typeError("for-each-line requires a function", { actual: args[0]!.type }));
      }
      const functionValue = named as TLispFunction;
      const pathResult = expectString(args[1], "for-each-line");
      if (Either.isLeft(pathResult)) return pathResult;
      return forEachLine(pathResult.right, (line) => functionValue.value([createString(line)]));
    },
    FOR_EACH_LINE_DOCSTRING,
    ["function", "file"],
  );

  // #440: file-exists-p is the name the editor binds; file-exists? is the name the standalone had.
  // Two names of one implementation: each has its own name in the message of its errors.
  const fileExists = (name: string) => (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 1) return Either.left(evalError(`${name} requires exactly 1 argument`, { actual: args.length }));
    const allowed = ensureFilesystem(name, allowFilesystem);
    if (Either.isLeft(allowed)) return allowed;
    const pathResult = expectString(args[0], name);
    if (Either.isLeft(pathResult)) return pathResult;
    return Either.right(createBoolean(existsSync(pathResult.right)));
  };
  interpreter.defineBuiltin("file-exists?", fileExists("file-exists?"));
  defineDocumentedBuiltin(interpreter, "file-exists-p", fileExists("file-exists-p"), FILE_EXISTS_P_DOCSTRING, ["path"]);

  interpreter.defineBuiltin("directory-files", (args: TLispValue[]) => {
    if (args.length !== 1) return Either.left(evalError("directory-files requires exactly 1 argument", { actual: args.length }));
    const allowed = ensureFilesystem("directory-files", allowFilesystem);
    if (Either.isLeft(allowed)) return allowed;
    const pathResult = expectString(args[0], "directory-files");
    if (Either.isLeft(pathResult)) return pathResult;
    try {
      const entries = readdirSync(pathResult.right)
        .map((entry) => {
          const entryPath = join(pathResult.right, entry);
          const suffix = statSync(entryPath).isDirectory() ? "/" : "";
          return createString(`${entry}${suffix}`);
        });
      return Either.right(createList(entries));
    } catch (error) {
      return Either.left(evalError("directory-files failed", { path: pathResult.right, error: error instanceof Error ? error.message : String(error) }));
    }
  });
}
