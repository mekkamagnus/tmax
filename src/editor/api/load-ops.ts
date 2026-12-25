/**
 * @file load-ops.ts
 * @description Minimal raw T-Lisp file loading APIs
 *
 * - (load FILE) - Load a T-Lisp file
 * - (load-path-add DIR) - Add a directory to the load path
 * - (load-path-list) - List current load paths
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createNil, createString, createList } from "../../tlisp/values.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import { createValidationError, AppError } from "../../error/types.ts";
import { existsSync, readFileSync, realpathSync } from "fs";
import { isAbsolute, join, resolve, sep } from "path";
import { expandHomePath } from "../../core/file-text.ts";
import { runModel, readModelField, setModelField, type EditorModelAccess } from "./state-context.ts";
import type { EditorModel } from "../functional/model.ts";

export function createRawLoadOps(
  access: EditorModelAccess,
  evalTlisp: (expr: string, filename?: string) => Either<any, any>,
  _loadFile: (path: string) => Promise<boolean>,
): Map<string, TLispFunctionImpl> {
  // CHORE-39 Phase 4: load-paths read flows through the State monad against
  // EditorModel (loadPaths now lives on the model).
  const getLoadPaths = (): string[] => [...(runModel(access, readModelField("loadPaths")) ?? [])];
  const api = new Map<string, TLispFunctionImpl>();

  /**
   * The path a candidate names, made absolute (a relative one counts from the folder of the process). A name is
   * read as it is written: `~` is not the home folder for `load`. The folder of the load path brings its own
   * (`denotedFolder` keeps it expanded). The path is kept as spelled: its `..` is the system's to read (a link
   * is followed before `..`, as on main), never a lexical fold. Whatever branch finds the file, the path handed
   * on is this one.
   * @param candidate - A path as the name and the folder of the load path spell it
   * @returns The path of the file
   */
  const denoted = (candidate: string): string => (isAbsolute(candidate) ? candidate : `${process.cwd()}${sep}${candidate}`);

  /**
   * The path a folder of the load path names: what it denotes (its real path when it is there), so that
   * a folder given twice under two spellings (a trailing slash, `..`, a link) is one in the list; `~` is
   * the home folder.
   * @param dir - A folder as given
   * @returns The path of the folder
   */
  const denotedFolder = (dir: string): string => {
    const absolute = resolve(expandHomePath(dir));
    try {
      return realpathSync.native(absolute);
    } catch {
      return absolute;
    }
  };

  const resolveCandidate = (file: string): string | undefined => {
    const names = file.endsWith(".tlisp") ? [file] : [file, `${file}.tlisp`];
    for (const name of names) {
      const direct = denoted(name);
      if (existsSync(direct)) return direct;
      for (const dir of getLoadPaths()) {
        for (const candidate of [join(dir, name), join(dir, "modes", name), join(dir, "commands", name)]) {
          const path = denoted(candidate);
          if (existsSync(path)) return path;
        }
      }
    }
    return undefined;
  };

  const evalFile = (file: string): Either<AppError, TLispValue> => {
    const resolved = resolveCandidate(file);
    if (!resolved) {
      return Either.left(createValidationError(
        "ConstraintViolation",
        `load: file not found '${file}'`,
        "file",
        file,
        "existing T-Lisp file on load path"
      ));
    }

    try {
      const content = readFileSync(resolved, "utf8");
      // under the path the file was found at: the diagnostic of an error names it, and so does the place of a definition
      const result = evalTlisp(content, resolved);
      if (Either.isLeft(result)) {
        return Either.left(result.left);
      }
      return Either.right(createString(resolved));
    } catch (error) {
      return Either.left(createValidationError(
        "ConstraintViolation",
        `load: failed to read '${resolved}': ${error instanceof Error ? error.message : String(error)}`,
        "file",
        resolved,
        "readable T-Lisp file"
      ));
    }
  };

  // (load FILE)
  api.set("load", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "load");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const fileArg = args[0]!
    const typeValidation = validateArgType(fileArg, "string", 0, "load");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const file = fileArg.value as string;
    const result = evalFile(file);

    return Either.isLeft(result) ? result : Either.right(createNil());
  });

  // (load-path-add DIR)
  api.set("load-path-add", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "load-path-add");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const dirArg = args[0]!
    const typeValidation = validateArgType(dirArg, "string", 0, "load-path-add");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const dir = dirArg.value as string;
    // the folder by what it denotes: one given again under another spelling is already in the list
    const named = denotedFolder(dir);
    const paths = getLoadPaths();
    if (!paths.includes(named)) {
      // the list read is a copy: the model holds the load path, and it is what is written
      paths.push(named);
      runModel(access, setModelField<EditorModel, "loadPaths">("loadPaths", paths));
    }

    return Either.right(createNil());
  });

  // (load-path-list)
  api.set("load-path-list", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 0, "load-path-list");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    return Either.right(createList(getLoadPaths().map((p) => createString(p))));
  });

  return api;
}
