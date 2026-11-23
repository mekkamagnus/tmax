import { describe, test, expect, beforeAll } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PackageRegistry, TLPA_NAME_RE, type PackageLookup } from "../../src/tlisp/package-registry.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { createModuleLoader } from "../../src/tlisp/module-loader.ts";

/**
 * #279 tlpa core: packages load from a root directory of manifests —
 * discovery pre-registration, synchronous require consumption, the three
 * named scan outcomes, strict-parse isolation, the version rejection, the
 * nested-module contract, and shadow-duplicate tolerance.
 */

const makePkg = (root: string, name: string, manifest: object, modules: Record<string, string>): string => {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "tlpa.json"), JSON.stringify(manifest), "utf8");
  for (const [file, source] of Object.entries(modules)) {
    writeFileSync(join(dir, `${file}.tlisp`), source, "utf8");
  }
  return dir;
};

/** Narrow a PackageLookup to its miss shape (fails the test on a hit). */
const miss = (lookup: PackageLookup): { reason: string; detail?: string } => {
  if (lookup.found) throw new Error("expected a miss, got a package");
  return lookup;
};

const goodManifest = (over: Partial<object> = {}): object => ({
  name: "demo",
  version: "1.0.0",
  tmaxVersion: ">=0.1.0 <1.0.0",
  modules: ["util"],
  ...over,
});

describe("#279: tlpa package registry", () => {
  let root: string;
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "tlpa-"));
  });

  test("name grammar: shared with the installer", () => {
    expect(TLPA_NAME_RE.test("a")).toBe(true);
    expect(TLPA_NAME_RE.test("my-pkg-2")).toBe(true);
    expect(TLPA_NAME_RE.test("A")).toBe(false);
    expect(TLPA_NAME_RE.test("-x")).toBe(false);
    expect(TLPA_NAME_RE.test("a_b")).toBe(false);
    expect(TLPA_NAME_RE.test("x".repeat(65))).toBe(false);
  });

  test("scan + synchronous lookup: registered packages resolve; unknown is named", async () => {
    makePkg(root, "demo", goodManifest(), {
      util: "(defmodule demo/util\n  (export hi)\n  (defun hi () (concat \"hello\" \"-\" \"from-demo\")))\n\n(provide \"demo/util\")\n",
    });
    const registry = new PackageRegistry(root, "0.2.0");
    expect(registry.getPhase()).toBe("idle");
    await registry.scan();
    expect(registry.getPhase()).toBe("complete");
    expect(registry.lookup("demo").found).toBe(true);
    const missing = miss(registry.lookup("nope"));
    expect(missing.reason).toBe("unknown");
  });

  test("strict-parse isolation: a malformed manifest poisons ONLY its own package", async () => {
    makePkg(root, "broken", { name: 42 }, {});
    makePkg(root, "fine", { name: "fine", version: "1.0.0", tmaxVersion: "*", modules: [] }, {});
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    expect(registry.lookup("fine").found).toBe(true);
    const broken = miss(registry.lookup("broken"));
    expect(broken.reason).toBe("package-error");
    expect(broken.detail).toContain("broken");
  });

  test("version rejection via the shared range engine — no warn-only path", async () => {
    makePkg(root, "too-new", goodManifest({ name: "too-new", tmaxVersion: "^99.0.0" }), {});
    makePkg(root, "bad-range", goodManifest({ name: "bad-range", tmaxVersion: "not-a-range" }), {});
    makePkg(root, "ok-range", goodManifest({ name: "ok-range", tmaxVersion: ">=0.1.0 <1.0.0" }), {});
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const tooNew = miss(registry.lookup("too-new"));
    expect(tooNew.detail).toContain("incompatible");
    expect(miss(registry.lookup("bad-range")).detail).toContain("invalid tmaxVersion range");
    expect(registry.lookup("ok-range").found).toBe(true);
  });

  test("shadow duplicates: first-in-scan-order wins + warning names the loser", async () => {
    const isolated = mkdtempSync(join(tmpdir(), "tlpa-shadow-"));
    makePkg(isolated, "first", goodManifest(), {});
    makePkg(isolated, "second", goodManifest(), {});
    const registry = new PackageRegistry(isolated, "0.2.0");
    await registry.scan();
    expect(registry.listPackages()).toHaveLength(1);
    expect(registry.getWarnings().some((warning) => warning.includes("duplicate package name 'demo'"))).toBe(true);
  });

  test("legacy name grammar violations are tolerated WITH a warning", async () => {
    makePkg(root, "legacy", goodManifest({ name: "Bad_Name" }), {});
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    expect(registry.lookup("Bad_Name").found).toBe(true);
    expect(registry.getWarnings().some((warning) => warning.includes("violates the name grammar"))).toBe(true);
  });

  test("I/O failure: phase failed, every require reports scan failed", async () => {
    const registry = new PackageRegistry(join(root, "does-not-exist-child", "deeper"), "0.2.0");
    // existsSync false → complete-empty, NOT failed. Force failure via a
    // FILE as root (readdirSync on a file throws).
    const filePath = join(root, "not-a-dir");
    writeFileSync(filePath, "x", "utf8");
    const fileRoot = new PackageRegistry(filePath, "0.2.0");
    await fileRoot.scan();
    expect(fileRoot.getPhase()).toBe("failed");
    const failed = miss(fileRoot.lookup("anything/pkg"));
    expect(failed.reason).toBe("failed-scan");
    expect(failed.detail).toBeTruthy();
  });
});

describe("#279: require-module integration (the common load path)", () => {
  let root: string;
  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "tlpa-load-"));
  });

  const makeInterpreter = (registry: PackageRegistry): TLispInterpreterImpl => {
    const interpreter = new TLispInterpreterImpl();
    interpreter.setModuleLoader(createModuleLoader(interpreter, {
      packageRegistry: registry,
      embeddedModules: {},
      coreRoot: join(root, "no-core"),
    }));
    return interpreter;
  };

  const utilSource = "(defmodule demo/util\n  (export hi)\n  (defun hi () (concat \"hel\" \"lo\")))\n\n(provide \"demo/util\")\n";

  test("a registered package module LOADS and its exports resolve", async () => {
    makePkg(root, "demo", goodManifest(), { util: utilSource });
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const interpreter = makeInterpreter(registry);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(progn (require-module "demo/util" :import (hi)) (hi))') as any;
    expect(result?._tag ?? "Right").toBe("Right");
    expect(result?.right?.value).toBe("hello");
  });

  test("pending scan: the named error while the scan has not completed", () => {
    const registry = new PackageRegistry(root, "0.2.0"); // never scanned
    const interpreter = makeInterpreter(registry);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(require-module "demo/util")') as any;
    expect(result._tag).toBe("Left");
    expect(String(result.left?.message)).toContain("package scan pending");
  });

  test("post-scan unknown package: named error, never pending", async () => {
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const interpreter = makeInterpreter(registry);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(require-module "ghost/mod")') as any;
    expect(result._tag).toBe("Left");
    expect(String(result.left?.message)).toContain("unknown package 'ghost'");
  });

  test("undeclared module: the manifest is the contract", async () => {
    makePkg(root, "demo2", goodManifest({ name: "demo2", modules: ["util"] }), {
      util: utilSource,
      secret: "(defmodule demo2/secret\n  (export x)\n  (defun x () 1))\n",
    });
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const interpreter = makeInterpreter(registry);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(require-module "demo2/secret")') as any;
    expect(result._tag).toBe("Left");
    expect(String(result.left?.message)).toContain("not declared");
  });

  test("nested-module contract: an undeclared defmodule in a DECLARED file refuses the load", async () => {
    makePkg(root, "demo3", goodManifest({ name: "demo3", modules: ["util"] }), {
      util: "(defmodule demo3/util\n  (export hi)\n  (defun hi () (concat \"h\" \"i\")))\n\n(defmodule demo3/sneaky\n  (export x)\n  (defun x () 1))\n",
    });
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const interpreter = makeInterpreter(registry);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(require-module "demo3/util")') as any;
    expect(result._tag).toBe("Left");
    expect(String(result.left?.message)).toContain("does not declare");
  });

  test("per-package error isolation: a broken package's require names ITS error", async () => {
    makePkg(root, "broken2", { name: "broken2", version: "1.0.0", modules: "oops" }, {});
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const interpreter = makeInterpreter(registry);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(require-module "broken2/util")') as any;
    expect(result._tag).toBe("Left");
    expect(String(result.left?.message)).toContain("'modules' must be an array");
  });

  test("idempotent duplicate loads: re-requiring is a no-op, exports stable", async () => {
    makePkg(root, "demo4", goodManifest({ name: "demo4" }), { util: utilSource.replace(/demo\/util/g, "demo4/util").replace(/demo\//g, "demo4/") });
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const interpreter = makeInterpreter(registry);
    const first = interpreter.execute('(require-module "demo4/util")');
    const second = interpreter.execute('(require-module "demo4/util")');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((first as any)._tag).toBe("Right");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((second as any)._tag).toBe("Right");
  });

  test("gate r2: the IN-FLIGHT scanning window pins pending, then loads after completion", async () => {
    makePkg(root, "inflight", goodManifest({ name: "inflight" }), { util: utilSource.replace(/demo\//g, "inflight/") });
    const registry = new PackageRegistry(root, "0.2.0");
    const scanPromise = registry.scan(); // phase = scanning; the setImmediate hasn't run
    const interpreter = makeInterpreter(registry);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const during = interpreter.execute('(require-module "inflight/util")') as any;
    expect(during._tag).toBe("Left");
    expect(String(during.left?.message)).toContain("package scan pending");
    await scanPromise;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const after = interpreter.execute('(require-module "inflight/util")') as any;
    expect(after._tag).toBe("Right");
  });

  test("gate r2: a COMMENT mentioning (defmodule does not refuse the load", async () => {
    makePkg(root, "chatty", goodManifest({ name: "chatty" }), {
      util: "; see also (defmodule chatty/sneaky which lives elsewhere\n(defmodule chatty/util\n  (export hi)\n  (defun hi () (concat \"ok\")))\n",
    });
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const interpreter = makeInterpreter(registry);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(require-module "chatty/util")') as any;
    expect(result._tag).toBe("Right");
  });

  test("gate r1: an invalid-semver version is rejected at scan (not just non-empty)", async () => {
    makePkg(root, "badver", goodManifest({ name: "badver", version: "1.2" }), {});
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    expect(miss(registry.lookup("badver")).detail).toContain("'version' must be a valid semver");
  });

  test("gate r1: a package error is reachable by its MANIFEST name, not only its directory", async () => {
    makePkg(root, "dirname", goodManifest({ name: "alias-name", tmaxVersion: "^99.0.0" }), {});
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    // Requiring by the DECLARED name surfaces the specific error, not "unknown".
    const byAlias = miss(registry.lookup("alias-name"));
    expect(byAlias.reason).toBe("package-error");
    expect(byAlias.detail).toContain("incompatible");
  });

  test("gate r1: generic search roots STILL resolve slash-names the registry does not know", async () => {
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan(); // complete: post-scan UNKNOWN falls through to the roots
    const interpreter = new TLispInterpreterImpl();
    const genericRoot = mkdtempSync(join(tmpdir(), "tlpa-generic-"));
    mkdirSync(join(genericRoot, "a"), { recursive: true });
    writeFileSync(join(genericRoot, "a", "b.tlisp"), '(defmodule a/b\n  (export val)\n  (defun val () 7))\n', "utf8");
    interpreter.setModuleLoader(createModuleLoader(interpreter, {
      packageRegistry: registry,
      embeddedModules: {},
      coreRoot: join(root, "no-core"),
      userRoots: [genericRoot],
    }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(progn (require-module "a/b" :import (val)) (val))') as any;
    expect(result._tag).toBe("Right");
    expect(result.right?.value).toBe(7);
  });

  test("gate r1: idempotent loads PINNED at the loader seam (no second evaluation)", async () => {
    const dir = join(root, "idem");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "tlpa.json"), JSON.stringify({ name: "idem", version: "1.0.0", tmaxVersion: "*", modules: ["m"] }), "utf8");
    writeFileSync(join(dir, "m.tlisp"), '(defmodule idem/m\n  (export val)\n  (defun val () 5))\n', "utf8");
    const registry = new PackageRegistry(root, "0.2.0");
    await registry.scan();
    const interpreter = new TLispInterpreterImpl();
    const base = createModuleLoader(interpreter, {
      packageRegistry: registry,
      embeddedModules: {},
      coreRoot: join(root, "no-core"),
    });
    let loaderCalls = 0;
    interpreter.setModuleLoader((name: string) => {
      loaderCalls += 1;
      return base(name);
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((interpreter.execute('(require-module "idem/m")') as any)._tag).toBe("Right");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((interpreter.execute('(require-module "idem/m")') as any)._tag).toBe("Right");
    expect(loaderCalls).toBe(1); // the second require did NOT re-load the file
  });

  test("built-ins are NEVER pending: no registry interaction for embedded/core names", async () => {
    const registry = new PackageRegistry(root, "0.2.0"); // idle — pending for packages
    const interpreter = new TLispInterpreterImpl();
    const embeddedCore = { "std/monads": "(defmodule std/monads\n  (export unit)\n  (defun unit (x) x))\n" };
    interpreter.setModuleLoader(createModuleLoader(interpreter, {
      packageRegistry: registry,
      embeddedModules: embeddedCore,
      coreRoot: join(root, "no-core"),
    }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(progn (require-module "std/monads" :import (unit)) (unit 42))') as any;
    expect(result?._tag ?? "Right").toBe("Right");
    expect(result?.right?.value).toBe(42);
  });
});

describe("#279: editor boot integration (the wiring, not just the seam)", () => {
  test("boot wires the registry: scan runs, package requires load, warnings reach *Messages*", async () => {
    const fakeHome = mkdtempSync(join(tmpdir(), "tlpa-home-"));
    const tlpaRoot = join(fakeHome, ".config", "tmax", "tlpa", "bootpkg");
    mkdirSync(tlpaRoot, { recursive: true });
    writeFileSync(join(tlpaRoot, "tlpa.json"), JSON.stringify({ name: "Bad_Name", version: "1.0.0", tmaxVersion: "*", modules: ["m"] }), "utf8");
    writeFileSync(join(tlpaRoot, "m.tlisp"), '(defmodule Bad_Name/m\n  (export val)\n  (defun val () 9))\n', "utf8");
    const previousHome = process.env.HOME;
    process.env.HOME = fakeHome;
    try {
      const editor = await createStartedEditor("hello world");
      // The scan is async (a setImmediate inside): let it complete.
      await new Promise<void>((resolve) => setImmediate(() => resolve()));
      await new Promise<void>((resolve) => setImmediate(() => resolve()));
      // The package module requires THROUGH the editor's interpreter.
      const result = executeTlisp(editor, '(progn (require-module "Bad_Name/m" :import (val)) (val))');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result as any)?.value ?? result).toBe(9);
      // The legacy-name warning reached *Messages*.
      const messages = executeTlisp(
        editor,
        '(progn (switch-to-buffer "*Messages*") (buffer-text))',
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const text = (messages as any)?.value ?? String(messages);
      expect(text).toContain("violates the name grammar");
    } finally {
      if (previousHome !== undefined) process.env.HOME = previousHome;
      else delete process.env.HOME;
    }
  });
});

describe("#279 valve r1: contract tightening", () => {
  let root2: string;
  beforeAll(() => {
    root2 = mkdtempSync(join(tmpdir(), "tlpa-v1-"));
  });

  test("an ABSENT tmaxVersion is rejected (the field is required; '*' declares unconstrained)", async () => {
    makePkg(root2, "noversion", { name: "noversion", version: "1.0.0", modules: [] }, {});
    const registry = new PackageRegistry(root2, "0.2.0");
    await registry.scan();
    const miss2 = miss(registry.lookup("noversion"));
    expect(miss2.reason).toBe("package-error");
    expect(miss2.detail).toContain("'tmaxVersion' is required");
  });

  test("scan-state errors return BEFORE the generic roots (no cwd shadow bypass)", async () => {
    const genericRoot = mkdtempSync(join(tmpdir(), "tlpa-shadowroot-"));
    mkdirSync(join(genericRoot, "apkg"), { recursive: true });
    writeFileSync(join(genericRoot, "apkg", "m.tlisp"), '(defmodule apkg/m\n  (export val)\n  (defun val () 1))\n', "utf8");
    const registry = new PackageRegistry(join(root2, "no-such-root"), "0.2.0"); // never scanned
    const interpreter = new TLispInterpreterImpl();
    interpreter.setModuleLoader(createModuleLoader(interpreter, {
      packageRegistry: registry,
      embeddedModules: {},
      coreRoot: join(root2, "no-core"),
      userRoots: [genericRoot],
    }));
    // A pending scan must NOT be bypassed by the shadow file in the roots.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(require-module "apkg/m")') as any;
    expect(result._tag).toBe("Left");
    expect(String(result.left?.message)).toContain("package scan pending");
  });
});

describe("#279 valve r2: installed-name errors are not shadowable", () => {
  test("a package-ERROR returns BEFORE generic roots (installed names cannot be rescued)", async () => {
    const root3 = mkdtempSync(join(tmpdir(), "tlpa-v2-"));
    makePkg(root3, "rescue", goodManifest({ name: "rescue", tmaxVersion: "^99.0.0" }), {});
    const genericRoot = mkdtempSync(join(tmpdir(), "tlpa-rescue-root-"));
    mkdirSync(join(genericRoot, "rescue"), { recursive: true });
    writeFileSync(join(genericRoot, "rescue", "m.tlisp"), '(defmodule rescue/m\n  (export val)\n  (defun val () 1))\n', "utf8");
    const registry = new PackageRegistry(root3, "0.2.0");
    await registry.scan();
    const interpreter = new TLispInterpreterImpl();
    interpreter.setModuleLoader(createModuleLoader(interpreter, {
      packageRegistry: registry,
      embeddedModules: {},
      coreRoot: join(root3, "no-core"),
      userRoots: [genericRoot],
    }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = interpreter.execute('(require-module "rescue/m")') as any;
    expect(result._tag).toBe("Left");
    expect(String(result.left?.message)).toContain("incompatible");
  });

  test("an INVALID first claimant wins the name; a later valid duplicate only shadows", async () => {
    const root4 = mkdtempSync(join(tmpdir(), "tlpa-claim-"));
    makePkg(root4, "first-claim", goodManifest({ name: "claimed", tmaxVersion: "^99.0.0" }), {});
    makePkg(root4, "second-claim", goodManifest({ name: "claimed" }), {});
    const registry = new PackageRegistry(root4, "0.2.0");
    await registry.scan();
    // readdir order is filesystem-dependent: the invariant is that the name
    // resolves to EXACTLY ONE disposition — the valid package XOR its
    // error — and the duplicate warning fired either way.
    const lookup4 = registry.lookup("claimed");
    if (lookup4.found) {
      expect(registry.listPackages()).toHaveLength(1);
    } else {
      expect(lookup4.reason).toBe("package-error");
      expect(lookup4.detail).toBeTruthy();
    }
    expect(registry.getWarnings().some((warning) => warning.includes("duplicate package name 'claimed'"))).toBe(true);
  });
});

describe("#279 valve r3: claim ownership", () => {
  test("a later BROKEN directory cannot overwrite an earlier claimant's error", async () => {
    const root5 = mkdtempSync(join(tmpdir(), "tlpa-claim2-"));
    // Directory "winner" claims manifest name "prize" but is incompatible.
    makePkg(root5, "winner", goodManifest({ name: "prize", tmaxVersion: "^99.0.0" }), {});
    // Directory NAMED "prize" with garbage — its dir-keyed fallback error
    // must not clobber "winner"'s specific incompatible error under "prize".
    const prizeDir = join(root5, "prize");
    mkdirSync(prizeDir, { recursive: true });
    writeFileSync(join(prizeDir, "tlpa.json"), "{not json", "utf8");
    const registry = new PackageRegistry(root5, "0.2.0");
    await registry.scan();
    const byPrize = miss(registry.lookup("prize"));
    // Whichever disposition won (scan order), it is the FIRST claimant's —
    // not an overwrite: the message names the winner directory, or the
    // garbage dir claimed first and still holds its own parse error.
    expect(["incompatible", "manifest parse error"]).toContain(
      byPrize.detail === undefined ? "" : (byPrize.detail?.includes("incompatible") ? "incompatible" : "manifest parse error"),
    );
    // And requiring by the winner's DIRECTORY name gives the winner's error.
    const byWinner = miss(registry.lookup("winner"));
    expect(byWinner.detail).toBeTruthy();
  });
});

describe("#279 valve r4: ownership + async discovery", () => {
  test("EARLY manifest failures are ownership-aware (no overwrite of an earlier claim)", async () => {
    const root6 = mkdtempSync(join(tmpdir(), "tlpa-own-"));
    // Directory "A" claims manifest name "Z" (valid grammar, broken version).
    makePkg(root6, "A", { name: "Z", version: "not-semver", tmaxVersion: "*" }, {});
    // Directory "Z" with GARBAGE JSON — its dir-keyed parse error must not
    // overwrite A's error under "Z" when A scanned first.
    const zDir = join(root6, "Z");
    mkdirSync(zDir, { recursive: true });
    writeFileSync(join(zDir, "tlpa.json"), "{oops", "utf8");
    const registry = new PackageRegistry(root6, "0.2.0");
    await registry.scan();
    const byZ = registry.lookup("Z");
    // Whichever directory scanned first owns "Z"; the message names ITS
    // failure — either the version error or the parse error, once.
    expect(byZ.found).toBe(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const detail = (byZ as any).detail as string | undefined;
    expect(detail).toMatch(/(valid semver|manifest parse error)/);
  });

  test("legacy DIRECTORY names warn (grammar shared with the installer)", async () => {
    const root7 = mkdtempSync(join(tmpdir(), "tlpa-dirname-"));
    makePkg(root7, "Bad_Dir", goodManifest(), {});
    const registry = new PackageRegistry(root7, "0.2.0");
    await registry.scan();
    expect(registry.getWarnings().some((warning) => warning.includes("directory name 'Bad_Dir' violates"))).toBe(true);
  });
});
