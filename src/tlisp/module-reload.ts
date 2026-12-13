/**
 * @file module-reload.ts
 * @description A module loaded again into the running interpreter (#406).
 */

import type { EvalError } from "../error/types.ts";
import { Either } from "../utils/task-either.ts";
import { TLispEnvironmentImpl } from "./environment.ts";
import type { ModuleReloadStage, ModuleRegistry } from "./module-registry.ts";
import type { SourceRevision } from "./source-identity.ts";
import type { TLispInterpreterImpl } from "./interpreter.ts";

/** A module loaded again: its name and the file that was loaded. */
export interface ModuleReloaded {
  moduleName: string;
  path: string;
}

/**
 * Load SOURCE into the module NAME again, from the revision it was read under.
 *
 * The reload is STAGED. The body of the file is evaluated in a child of the environment of the
 * module that begins with a copy of every binding of the module: a form of the body reads what
 * the module had until the file defines it again, and nothing it writes reaches the module that
 * lives. `defmodule` evaluates its body there and registers nothing (`evalDefmoduleForm`).
 *
 * When the whole text is read, the staging is FOLDED into the environment of the module: every
 * binding goes into its table, and the staging is emptied. So every closure of the module, from
 * whichever load it is, reads and writes ONE table: a function value held from before the reload
 * (a hook) calls the new definition of a sibling and sees the same variables. A name the new file
 * no longer defines stays bound. The imports and the docstrings of the variables are those of the
 * new file. The record is registered again: the generation of the registry moves.
 *
 * When a form of the body fails, the error is answered and the staging is dropped: the module
 * keeps its definitions, its exports, its path and its text of before.
 *
 * @param interpreter - The interpreter
 * @param moduleName - The name of the module, which is in the registry
 * @param source - The text of the file, which declares the module
 * @param revision - The revision of the text
 * @returns The module and the path that was loaded, or the error of a form of the body
 */
export function reloadModuleSource(
  interpreter: TLispInterpreterImpl,
  moduleName: string,
  source: string,
  revision: SourceRevision,
): Either<EvalError, ModuleReloaded> {
  const registry: ModuleRegistry = interpreter.moduleRegistry;
  const live = registry.resolve(moduleName)!.env;

  const staging = new TLispEnvironmentImpl(live);
  staging.bindings = new Map(live.bindings);
  if (live.variableDocstrings) staging.variableDocstrings = new Map(live.variableDocstrings);
  staging.moduleImports = new Map();

  const stage: ModuleReloadStage = { moduleName, env: staging, exports: new Set(), done: false };
  const enclosing = interpreter.moduleReload;
  interpreter.stageModuleReload(stage);
  let result: Either<EvalError, unknown>;
  try {
    result = interpreter.execute(source, undefined, revision);
  } finally {
    interpreter.stageModuleReload(enclosing);
  }
  // A reload that fails drops the staging. A function VALUE of the body that went into the editor
  // before the failing form (a hook, a timer, a process filter) holds the staging: it is emptied here
  // too, so that value reads the table of the module and calls the definitions of before — as such a
  // value does after a first load that fails.
  const drop = (): void => {
    staging.bindings.clear();
    staging.moduleImports = undefined;
    staging.variableDocstrings = undefined;
  };
  if (Either.isLeft(result)) {
    drop();
    return result;
  }

  if (!stage.done) {
    drop();
    return Either.left({
      type: "EvalError",
      variant: "RuntimeError",
      message: `The file '${revision.identity.location}' does not declare the module '${moduleName}' at its top level: nothing was loaded`,
      details: { moduleName, path: revision.identity.location },
    });
  }

  for (const [name, value] of staging.bindings) live.bindings.set(name, value);
  staging.bindings.clear();
  live.moduleImports = staging.moduleImports;
  staging.moduleImports = undefined;
  live.variableDocstrings = staging.variableDocstrings;
  staging.variableDocstrings = undefined;

  registry.register(moduleName, live, stage.exports, revision.identity.location);
  registry.setRevision(moduleName, revision);
  return Either.right({ moduleName, path: revision.identity.location });
}
