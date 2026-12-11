/**
 * @file module-loader.ts
 * @description Shared module resolution and loading for T-Lisp profiles.
 */

import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, normalize, resolve } from "node:path";
import type { EvalError } from "../error/types.ts";
import { Either } from "../utils/task-either.ts";
import type { TLispValue } from "./types.ts";
import { STANDALONE_STDLIB_MODULES } from "./stdlib-assets.ts";
import type { TLispInterpreterImpl } from "./interpreter.ts";
import { createSourceRevision, type SourceOrigin } from "./source-identity.ts";
import { reloadModuleSource, type ModuleReloaded } from "./module-reload.ts";

export interface ModuleLoaderOptions {
  cwd?: string;
  /** The folder of the script that runs (SPEC-439): searched before `cwd` and the other roots. The editor gives none. */
  scriptDir?: string;
  tlispPath?: string;
  embeddedModules?: Record<string, string>;
  coreRoot?: string;
  packageRoots?: string[];
  userRoots?: string[];
}

export type ModuleLoader = (name: string) => Either<EvalError, TLispValue> | null;

const runtimeError = (message: string, details?: Record<string, unknown>): EvalError => ({
  type: "EvalError",
  variant: "RuntimeError",
  message,
  details,
});

export const isSafeModuleName = (moduleName: string): boolean => {
  if (moduleName.trim() === "") return false;
  if (moduleName.includes("\0")) return false;
  if (moduleName.startsWith("/") || /^[A-Za-z]:[\\/]/.test(moduleName)) return false;
  return moduleName.split(/[\\/]/).every((part) => part !== "" && part !== "." && part !== "..");
};

const moduleFileName = (moduleName: string): string =>
  moduleName.endsWith(".tlisp") ? moduleName : `${moduleName}.tlisp`;

const safeResolve = (base: string, moduleName: string): string | null => {
  const normalizedBase = resolve(base);
  const candidate = resolve(normalizedBase, moduleFileName(moduleName));
  if (!candidate.startsWith(`${normalizedBase}/`) && candidate !== normalizedBase) {
    return null;
  }
  return normalize(candidate);
};

const coreModulePaths = (coreRoot: string, moduleName: string): string[] => {
  // `editor/` modules resolve under coreRoot (e.g. editor/commands/buffers →
  // core/commands/buffers.tlisp). `std/` modules resolve the same way so a
  // single physical file (e.g. core/monads.tlisp) is the source of truth for
  // both the editor and standalone profiles when run from source.
  // `fikra/` and `stagehand/` modules resolve as subdirectories of
  // coreRoot (#158, #286) — the prefix is NOT stripped (unlike editor/)
  // because the path IS the dir name.
  if (moduleName.startsWith("fikra/") || moduleName.startsWith("stagehand/")) {
    return [moduleName]
      .map((candidate) => safeResolve(coreRoot, candidate))
      .filter((candidate): candidate is string => candidate !== null);
  }
  const prefix = moduleName.startsWith("editor/")
    ? "editor/"
    : moduleName.startsWith("std/")
      ? "std/"
      : null;
  if (!prefix) return [];
  const relativeName = moduleName.slice(prefix.length);
  const candidates = [relativeName];
  if (!relativeName.includes("/")) {
    candidates.push(`${relativeName}/${relativeName}`);
  }
  if (relativeName.startsWith("modes/") && !relativeName.endsWith("-mode")) {
    candidates.push(`${relativeName}-mode`);
  }
  return candidates
    .map((candidate) => safeResolve(coreRoot, candidate))
    .filter((candidate): candidate is string => candidate !== null);
};

const findDeclaredModuleName = (source: string): string | undefined => {
  const match = source.match(/\(\s*defmodule\s+([^\s()]+)/);
  return match?.[1];
};

/** What a module is looked for with, once the options are read (#406: the loader and the reload of a module share it). */
interface ResolvedLoaderOptions {
  coreRoot: string;
  searchRoots: string[];
}

const resolveModuleLoaderOptions = (options: ModuleLoaderOptions = {}): ResolvedLoaderOptions => {
  const cwd = options.cwd ?? process.cwd();
  const coreRoot = options.coreRoot ?? "src/tlisp/core";
  const pathEntries = (options.tlispPath ?? process.env.TLISP_PATH ?? "")
    .split(":")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  return {
    coreRoot,
    searchRoots: [
      // SPEC-439: the folder of the script comes first among the roots. The embedded modules and the
      // core path come before every root, as they did.
      ...(options.scriptDir === undefined ? [] : [options.scriptDir]),
      cwd,
      ...pathEntries,
      ...(options.packageRoots ?? []),
      ...(options.userRoots ?? []),
    ],
  };
};

/** Where a file of a module was found. */
export interface ModuleCandidate {
  path: string;
  origin: "core" | "user";
}

/**
 * Every file the loader reads a module from, in its order: the files of the core root, then those
 * of the search roots (the working folder, `TLISP_PATH`, the roots of packages and of the user),
 * where `<name>/plugin` follows `<name>`. A file that does not exist is listed too: the loader
 * takes the first one that does, and a module that was not found says where it looked.
 */
function* moduleCandidates(resolved: ResolvedLoaderOptions, moduleName: string): Generator<ModuleCandidate> {
  for (const coreCandidate of coreModulePaths(resolved.coreRoot, moduleName)) {
    yield { path: coreCandidate, origin: "core" };
  }
  for (const root of resolved.searchRoots) {
    if (!isAbsolute(root) && root.includes("..")) continue;
    const candidate = safeResolve(root, moduleName);
    if (!candidate) continue;
    yield { path: candidate, origin: "user" };
    const pluginCandidate = safeResolve(root, join(moduleName, "plugin"));
    if (pluginCandidate) yield { path: pluginCandidate, origin: "user" };
  }
}

/** The origin of a load, as the loader names it: `core` under the core root, `user` elsewhere. */
const originOf = (path: string, coreRoot: string): "core" | "user" =>
  path.startsWith(`${coreRoot}/`) ? "core" : "user";

/** Is a path one the loader can read again from the disk? Not the embedded text of the editor, and not the virtual root of a binary. */
export const isFileOnDisk = (location: string): boolean =>
  !location.startsWith("<embedded:") && !location.startsWith("/$bunfs") && existsSync(location);

/**
 * Load a module that is in the registry again, from a file (#406).
 *
 * The text is PATH when it is given. Else the file the module was loaded from, when that is a file
 * on the disk. Else the first file of the module that the loader's own search finds on the disk.
 * The file must declare the module: with NAME given, the name it declares; without, any module of
 * the registry. The reload itself is staged by the interpreter (`reloadModuleSource`): a file that
 * fails leaves the module as it was.
 *
 * @param interpreter - The interpreter
 * @param options - The options of the loader of the same interpreter
 * @returns A function of the module name and an optional path: the module and the path that were loaded, or the error
 */
export function createModuleReloader(
  interpreter: TLispInterpreterImpl,
  options: ModuleLoaderOptions = {},
): (moduleName: string | undefined, path?: string) => Either<EvalError, ModuleReloaded> {
  const resolved = resolveModuleLoaderOptions(options);

  return (moduleName: string | undefined, path?: string): Either<EvalError, ModuleReloaded> => {
    const registry = interpreter.moduleRegistry;
    /** Why a module cannot be loaded again now, or undefined: it is at its first load, or a reload of it is being staged (its own body asked). */
    const underway = (name: string): string | undefined => {
      if (registry.resolve(name)?.state === "loading") return "is being loaded";
      if (interpreter.moduleReload?.moduleName === name) return "is being loaded again";
      return undefined;
    };
    if (moduleName !== undefined && !isSafeModuleName(moduleName)) {
      return Either.left(runtimeError(`Invalid module name '${moduleName}'`, { moduleName }));
    }
    if (moduleName !== undefined) {
      const record = registry.resolve(moduleName);
      if (!record) {
        return Either.left(runtimeError(`Module '${moduleName}' is not loaded: require-module loads a module the first time`, { moduleName }));
      }
      const why = underway(moduleName);
      if (why) return Either.left(runtimeError(`Module '${moduleName}' ${why}`, { moduleName }));
    }

    let sourcePath: string;
    let origin: "core" | "user";
    if (path !== undefined) {
      sourcePath = path;
      origin = originOf(sourcePath, resolved.coreRoot);
    } else {
      // moduleName is given here: a module is found by its name
      const name = moduleName as string;
      const loadedFrom = registry.resolve(name)!.sourcePath;
      if (isFileOnDisk(loadedFrom)) {
        sourcePath = loadedFrom;
        origin = originOf(loadedFrom, resolved.coreRoot);
      } else {
        const searched: string[] = [];
        let found: ModuleCandidate | undefined;
        for (const candidate of moduleCandidates(resolved, name)) {
          searched.push(candidate.path);
          if (found === undefined && existsSync(candidate.path)) found = candidate;
        }
        if (!found) {
          return Either.left(runtimeError(`No file of module '${name}' is on the disk: it was loaded from ${loadedFrom || "< nowhere>"}. Looked in: ${searched.join(", ") || "nowhere"}`, { moduleName: name, loadedFrom, searched }));
        }
        sourcePath = found.path;
        origin = found.origin;
      }
    }

    let source: string;
    try {
      source = readFileSync(sourcePath, "utf8");
    } catch (error) {
      return Either.left(runtimeError(`Cannot read '${sourcePath}'`, {
        moduleName, path: sourcePath,
        error: error instanceof Error ? error.message : String(error),
      }));
    }

    const declaredName = findDeclaredModuleName(source);
    if (!declaredName) {
      return Either.left(runtimeError(`The file '${sourcePath}' declares no module`, { path: sourcePath }));
    }
    if (moduleName !== undefined && declaredName !== moduleName) {
      return Either.left(runtimeError(`The file '${sourcePath}' declares the module '${declaredName}', not '${moduleName}': nothing was loaded`, { moduleName, declaredName, path: sourcePath }));
    }
    if (!registry.resolve(declaredName)) {
      return Either.left(runtimeError(`Module '${declaredName}' is not loaded: require-module loads a module the first time`, { moduleName: declaredName }));
    }
    const why = underway(declaredName);
    if (why) return Either.left(runtimeError(`Module '${declaredName}' ${why}`, { moduleName: declaredName }));

    const revision = createSourceRevision({ module: declaredName, origin, location: sourcePath }, source);
    const reloaded = reloadModuleSource(interpreter, declaredName, source, revision);
    // A form of the body failed: the error names the module it belongs to
    return Either.isLeft(reloaded) && reloaded.left.details?.moduleName === undefined
      ? Either.left({ ...reloaded.left, details: { ...reloaded.left.details, moduleName: declaredName } })
      : reloaded;
  };
}

export function createModuleLoader(
  interpreter: TLispInterpreterImpl,
  options: ModuleLoaderOptions = {},
): ModuleLoader {
  const resolved = resolveModuleLoaderOptions(options);
  const embeddedModules = options.embeddedModules ?? STANDALONE_STDLIB_MODULES;

  /**
   * Load the text of a module.
   * RFC-043, Phase 1: the source has an identity (the module, the origin of
   * the load, the path), and the exact text that was loaded is kept as its
   * revision.
   * @param moduleName - The module name
   * @param source - The text of the module
   * @param sourcePath - Where the text came from: a path, or `<embedded:name>`
   * @param origin - The origin of the load
   * @returns The result of the evaluation of the module
   */
  const loadSource = (moduleName: string, source: string, sourcePath: string, origin: SourceOrigin): Either<EvalError, TLispValue> => {
    const revision = createSourceRevision({ module: moduleName, origin, location: sourcePath }, source);
    const result = interpreter.execute(source, undefined, revision);
    // The revision is kept from here on, also when the module did not load:
    // a report of a read error refers to it.
    interpreter.moduleRegistry.setRevision(moduleName, revision);

    interpreter.moduleRegistry.setSourcePath(moduleName, sourcePath);
    const declaredName = findDeclaredModuleName(source);
    if (declaredName && declaredName !== moduleName) {
      interpreter.moduleRegistry.setRevision(declaredName, revision);
      interpreter.moduleRegistry.setSourcePath(declaredName, sourcePath);
    }

    return result;
  };

  return (moduleName: string): Either<EvalError, TLispValue> | null => {
    if (!isSafeModuleName(moduleName)) {
      return Either.left(runtimeError(`Invalid module name '${moduleName}'`, { moduleName }));
    }

    const embedded = embeddedModules[moduleName];
    if (embedded !== undefined) {
      return loadSource(moduleName, embedded, `<embedded:${moduleName}>`, "embedded");
    }

    const searched: string[] = [];
    for (const { path, origin } of moduleCandidates(resolved, moduleName)) {
      searched.push(path);
      if (!existsSync(path)) continue;
      try {
        return loadSource(moduleName, readFileSync(path, "utf8"), path, origin);
      } catch (error) {
        return Either.left(runtimeError(`Failed to load module '${moduleName}'`, {
          moduleName,
          path,
          error: error instanceof Error ? error.message : String(error),
        }));
      }
    }

    return Either.left(runtimeError(`Module '${moduleName}' not found`, { moduleName, searched }));
  };
}
