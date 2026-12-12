/**
 * @file module-ops.ts
 * @description T-Lisp module introspection builtins
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createBoolean, createHashmap, createList, createString, createNil } from "../../tlisp/values.ts";
import { Either } from "../../utils/task-either.ts";
import type { AppError, EvalError } from "../../error/types.ts";
import { diagnosticOf } from "./eval-ops.ts";
import type { ModuleReloaded } from "../../tlisp/module-reload.ts";
import type { ModuleRegistry } from "../../tlisp/module-registry.ts";
import { runModel, readModelField, type EditorModelAccess } from "./state-context.ts";

/** The reload of a module, as {@link EditorAPIContext.reloadModule} gives it (#406). */
export type ModuleReloader = (moduleName: string | undefined, path?: string) => Either<EvalError, ModuleReloaded>;

export function createModuleOps(
  access: EditorModelAccess,
  getRegistry: () => ModuleRegistry,
  reloadModule?: ModuleReloader,
): Map<string, TLispFunctionImpl> {
  // CHORE-39 Phase 4: current-module-name read flows through the State monad
  // against EditorModel (currentModuleName now lives on the model).
  const getCurrentModuleName = (): string | undefined => runModel(access, readModelField("currentModuleName"));
  const api = new Map<string, TLispFunctionImpl>();

  // (module-loaded? "editor/motions")
  api.set("module-loaded?", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 1 || args[0]?.type !== "string") {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: "module-loaded? requires a string module name", details: {} });
    }
    const name = args[0].value as string;
    return Either.right(createBoolean(getRegistry().isLoaded(name)));
  });

  // (module-exports "editor/motions")
  api.set("module-exports", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 1 || args[0]?.type !== "string") {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: "module-exports requires a string module name", details: {} });
    }
    const name = args[0].value as string;
    const record = getRegistry().resolve(name);
    if (!record) return Either.right(createList([]));
    return Either.right(createList(Array.from(record.exports).map(s => createString(s))));
  });

  // (module-list)
  api.set("module-list", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 0) {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: "module-list takes no arguments", details: {} });
    }
    const modules = getRegistry().listModules();
    return Either.right(createList(modules.map(m => createString(m.name))));
  });

  // (module-lookup "editor/motions" "paragraph-next")
  api.set("module-lookup", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 2 || args[0]?.type !== "string" || args[1]?.type !== "string") {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: "module-lookup requires module name and symbol name strings", details: {} });
    }
    const moduleName = args[0].value as string;
    const symName = args[1].value as string;
    const record = getRegistry().resolve(moduleName);
    if (!record || record.state !== "loaded") {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: `Module '${moduleName}' not loaded`, details: {} });
    }
    if (!record.exports.has(symName)) {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: `Symbol '${symName}' is not exported from module '${moduleName}'`, details: {} });
    }
    const value = record.env.lookup(symName);
    if (value === undefined) {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: `Symbol '${symName}' not found in module '${moduleName}'`, details: {} });
    }
    return Either.right(value);
  });

  // (describe-module "editor/motions")
  api.set("describe-module", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 1 || args[0]?.type !== "string") {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: "describe-module requires a string module name", details: {} });
    }
    const name = args[0].value as string;
    const record = getRegistry().resolve(name);
    if (!record) {
      return Either.right(createNil());
    }
    return Either.right(createList([
      createString(record.name),
      createString(record.state),
      createString(record.sourcePath || "unknown"),
      createList(Array.from(record.exports).map(s => createString(s))),
    ]));
  });

  // (module-reload NAME [PATH]) → hashmap { ok t name path } | { ok nil name error diagnostic }
  //
  // #406. Loads a module that is in the registry again from a file. NAME given: that module, and
  // the file must declare it; nil: the module the file declares. PATH is the file; without it the
  // file the module was loaded from, else the first that the loader's search finds on the disk.
  // Always Either.right (a hashmap): a refusal and an error of a form of the body are answers of
  // the hashmap, and the module is as it was. Only a wrong shape of the arguments is Either.left.
  api.set("module-reload", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const wrongShape = args.length < 1 || args.length > 2
      || (args[0]?.type !== "string" && args[0]?.type !== "nil")
      || (args.length === 2 && args[1]?.type !== "string" && args[1]?.type !== "nil");
    if (wrongShape) {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: "module-reload requires a module name (or nil) and an optional path", details: {} });
    }
    const asked = args[0]?.type === "string" ? args[0].value as string : undefined;
    const path = args[1]?.type === "string" ? args[1].value as string : undefined;
    const answer = (ok: boolean, name: string | undefined, rest: [string, TLispValue][]) => Either.right(createHashmap([
      ["ok", createBoolean(ok)], ["name", name === undefined ? createNil() : createString(name)], ...rest,
    ]));
    if (!reloadModule) {
      return answer(false, asked, [["path", createNil()], ["error", createString("module-reload: this editor has no loader of modules")], ["diagnostic", createNil()]]);
    }
    const result = reloadModule(asked, path);
    if (Either.isRight(result)) {
      const { moduleName, path: loaded } = result.right;
      return answer(true, moduleName, [["path", createString(loaded)]]);
    }
    const error = result.left;
    // Without a name asked for, the module is the one the file declared (a form of its body failed)
    const declared = typeof error.details?.moduleName === "string" ? error.details.moduleName : undefined;
    return answer(false, asked ?? declared, [
      ["path", createNil()],
      ["error", createString(error.message || "The module was not loaded again")],
      ["diagnostic", diagnosticOf(error, path)],
    ]);
  });

  // (current-module)
  api.set("current-module", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 0) {
      return Either.left({ type: 'EvalError', variant: 'RuntimeError', message: "current-module takes no arguments", details: {} });
    }
    const name = getCurrentModuleName();
    return Either.right(name ? createString(name) : createNil());
  });

  return api;
}
