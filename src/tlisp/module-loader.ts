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
import type { PackageRegistry } from "./package-registry.ts";
import { TLispParser } from "./parser.ts";

export interface ModuleLoaderOptions {
  cwd?: string;
  tlispPath?: string;
  embeddedModules?: Record<string, string>;
  coreRoot?: string;
  packageRoots?: string[];
  userRoots?: string[];
  /** tlpa package registry (#279): resolves `pkg/mod` names for INSTALLED packages. */
  packageRegistry?: PackageRegistry;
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

/**
 * Every (defmodule <name>) declaration in a source — the nested-module
 * guard's input. Walks the PARSED forms (never a regex): strings and
 * comments can neither hide a real definition nor fake one (codex r1).
 * A source that does not parse yields no names — the load itself will
 * surface the parse error.
 */
const findAllDeclaredModuleNames = (source: string): string[] => {
  const parsed = new TLispParser().parseProgram(source);
  if (Either.isLeft(parsed)) return [];
  const names: string[] = [];
  const walk = (value: TLispValue): void => {
    if (value.type !== "list") return;
    const items = value.value as TLispValue[];
    const head = items[0];
    if (head !== undefined && head.type === "symbol" && head.value === "defmodule") {
      const name = items[1];
      if (name !== undefined && (name.type === "symbol" || name.type === "string")) {
        names.push(String(name.value));
      }
    }
    for (const item of items) walk(item);
  };
  for (const form of parsed.right) walk(form.value);
  return names;
};

/**
 * tlpa resolution (#279): `pkg/mod` where `pkg` names an INSTALLED package.
 * Returns:
 *  - Right(path) — a registered package's module file (packages win for
 *    their own names, ahead of the generic search roots).
 *  - Left(named error) — a REGISTERED package's contract violation
 *    (undeclared module, escape).
 *  - { deferred } — the package is not registered (or the scan is
 *    pending/failed): the named error is DEFERRED — the generic search
 *    roots get their chance first (the mapping applies to installed
 *    packages only); only when they also miss does the deferred named
 *    error surface (`package scan pending` / `unknown package` /
 *    `package scan failed`).
 */
type PackageResolution =
  | { kind: "path"; path: string }
  | { kind: "error"; error: EvalError }
  | { kind: "deferred"; error: EvalError };

const resolvePackageModule = (
  registry: PackageRegistry,
  moduleName: string,
): PackageResolution | null => {
  const separator = moduleName.indexOf("/");
  if (separator === -1) return null; // bare names are never package requires
  const packageName = moduleName.slice(0, separator);
  const lookup = registry.lookup(packageName);
  if (!lookup.found) {
    // SCAN-STATE errors are GLOBAL facts, not name-specific ones: a pending
    // or failed scan makes every slash-name's package status unknowable, so
    // the named error returns IMMEDIATELY — a cwd-relative file must not
    // silently bypass it (codex r1).
    if (lookup.reason === "pending") {
      return { kind: "error", error: runtimeError(`package scan pending: '${packageName}' is not a built-in and the tlpa scan has not completed`, { moduleName, packageName }) };
    }
    if (lookup.reason === "failed-scan") {
      return { kind: "error", error: runtimeError(`package scan failed: ${lookup.detail ?? "unknown error"}`, { moduleName, packageName }) };
    }
    // A package-ERROR is an INSTALLED package's named failure — installed
    // names are not shadowable by generic-root files either (codex r2);
    // only post-scan UNKNOWN-ness defers ("the mapping applies to
    // installed packages only").
    if (lookup.reason === "package-error") {
      return { kind: "error", error: runtimeError(lookup.detail ?? "tlpa package error", { moduleName, packageName }) };
    }
    return { kind: "deferred", error: runtimeError(`unknown package '${packageName}'`, { moduleName, packageName }) };
  }
  const manifest = lookup.manifest;
  const relative = moduleName.slice(separator + 1);
  if (relative.length === 0) {
    return { kind: "error", error: runtimeError(`package '${packageName}' is a package, not a module — require one of its modules`, { moduleName, packageName }) };
  }
  if (!manifest.modules.includes(relative)) {
    return { kind: "error", error: runtimeError(`module '${relative}' is not declared by tlpa package '${packageName}' (manifest is the contract)`, { moduleName, packageName }) };
  }
  const candidate = safeResolve(manifest.directory, relative);
  if (candidate === null) {
    return { kind: "error", error: runtimeError(`module path '${relative}' escapes the tlpa package directory`, { moduleName, packageName }) };
  }
  return { kind: "path", path: candidate };
};

export function createModuleLoader(
  interpreter: TLispInterpreterImpl,
  options: ModuleLoaderOptions = {},
): ModuleLoader {
  const cwd = options.cwd ?? process.cwd();
  const coreRoot = options.coreRoot ?? "src/tlisp/core";
  const embeddedModules = options.embeddedModules ?? STANDALONE_STDLIB_MODULES;
  const pathEntries = (options.tlispPath ?? process.env.TLISP_PATH ?? "")
    .split(":")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  const searchRoots = [
    cwd,
    ...pathEntries,
    ...(options.packageRoots ?? []),
    ...(options.userRoots ?? []),
  ];

  const loadSource = (moduleName: string, source: string, sourcePath: string): Either<EvalError, TLispValue> => {
    const result = interpreter.execute(source);
    if (Either.isLeft(result)) return result;

    interpreter.moduleRegistry.setSourcePath(moduleName, sourcePath);
    const declaredName = findDeclaredModuleName(source);
    if (declaredName && declaredName !== moduleName) {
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
      return loadSource(moduleName, embedded, `<embedded:${moduleName}>`);
    }

    const searched: string[] = [];
    for (const coreCandidate of coreModulePaths(coreRoot, moduleName)) {
      searched.push(coreCandidate);
      if (existsSync(coreCandidate)) {
        try {
          return loadSource(moduleName, readFileSync(coreCandidate, "utf8"), coreCandidate);
        } catch (error) {
          return Either.left(runtimeError(`Failed to load module '${moduleName}'`, {
            moduleName,
            path: coreCandidate,
            error: error instanceof Error ? error.message : String(error),
          }));
        }
      }
    }

    // tlpa packages (#279): built-ins (embedded + core) resolved ABOVE —
    // packages are their own namespace and never shadow them. A REGISTERED
    // package's contract violations error immediately; an UNREGISTERED
    // name defers its named error — the generic search roots keep their
    // pre-tlpa behavior (the mapping applies to installed packages only).
    let deferredPackageError: EvalError | null = null;
    if (options.packageRegistry !== undefined && moduleName.includes("/")) {
      const resolved = resolvePackageModule(options.packageRegistry, moduleName);
      if (resolved !== null) {
        if (resolved.kind === "error") return Either.left(resolved.error);
        if (resolved.kind === "deferred") deferredPackageError = resolved.error;
        if (resolved.kind === "path") {
          const candidate = resolved.path;
          if (!existsSync(candidate)) {
            return Either.left(runtimeError(`tlpa package module '${moduleName}' is declared but missing on disk`, { moduleName, path: candidate }));
          }
          try {
            const source = readFileSync(candidate, "utf8");
            // Nested-module contract: every (defmodule ...) in a package file
            // must be the module itself or another DECLARED module of the
            // package — the manifest is the contract.
            const packageName = moduleName.slice(0, moduleName.indexOf("/"));
            const declared = new Set(options.packageRegistry.listPackages()
              .filter((manifest) => manifest.name === packageName)
              .flatMap((manifest) => manifest.modules.map((module) => `${packageName}/${module}`)));
            for (const declaredName of findAllDeclaredModuleNames(source)) {
              if (!declared.has(declaredName)) {
                return Either.left(runtimeError(
                  `tlpa package '${packageName}' file declares module '${declaredName}' which the manifest does not declare — package load refused`,
                  { moduleName, declaredName },
                ));
              }
            }
            return loadSource(moduleName, source, candidate);
          } catch (error) {
            return Either.left(runtimeError(`Failed to load module '${moduleName}'`, {
              moduleName,
              path: candidate,
              error: error instanceof Error ? error.message : String(error),
            }));
          }
        }
      }
    }

    for (const root of searchRoots) {
      if (!isAbsolute(root) && root.includes("..")) continue;
      const candidate = safeResolve(root, moduleName);
      if (!candidate) continue;
      searched.push(candidate);
      if (existsSync(candidate)) {
        try {
          return loadSource(moduleName, readFileSync(candidate, "utf8"), candidate);
        } catch (error) {
          return Either.left(runtimeError(`Failed to load module '${moduleName}'`, {
            moduleName,
            path: candidate,
            error: error instanceof Error ? error.message : String(error),
          }));
        }
      }

      const pluginCandidate = safeResolve(root, join(moduleName, "plugin"));
      if (pluginCandidate) {
        searched.push(pluginCandidate);
        if (existsSync(pluginCandidate)) {
          try {
            return loadSource(moduleName, readFileSync(pluginCandidate, "utf8"), pluginCandidate);
          } catch (error) {
            return Either.left(runtimeError(`Failed to load module '${moduleName}'`, {
              moduleName,
              path: pluginCandidate,
              error: error instanceof Error ? error.message : String(error),
            }));
          }
        }
      }
    }

    // The generic roots missed: a deferred tlpa named error (pending /
    // unknown / failed-scan) is the honest reason — surface it instead of
    // the generic not-found.
    if (deferredPackageError !== null) {
      return Either.left(deferredPackageError);
    }
    return Either.left(runtimeError(`Module '${moduleName}' not found`, { moduleName, searched }));
  };
}
