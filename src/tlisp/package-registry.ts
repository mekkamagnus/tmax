/**
 * @file package-registry.ts
 * @description tlpa package registry (#279 core): the boot-scan discovery
 * that PRE-REGISTERS installed packages' manifests, and the synchronous
 * resolution `require-module` consumes. ONE registry instance serves both
 * (the common load path); the scan only fills it.
 *
 * Root: ~/.config/tmax/tlpa/<pkg>/tlpa.json (manifest format: SPEC-279).
 */

import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { Either } from "../utils/task-either.ts";
import { parseSemver, versionSatisfiesRange } from "../utils/semver-range.ts";

/** Fallback only — the editor passes package.json's version (single source of truth). */
export const TMAX_VERSION = "0.2.0";

/**
 * The tlpa root: $HOME-respecting (Bun's os.homedir() ignores $HOME on
 * macOS, which would make the root untestable and un-overridable there —
 * $HOME is the conventional control surface for exactly this).
 */
export const defaultTlpaRoot = (): string =>
  join(process.env.HOME && process.env.HOME.length > 0 ? process.env.HOME : homedir(), ".config", "tmax", "tlpa");

/** Package-name grammar, shared with #280's installer (install refuses; the loader warns). */
export const TLPA_NAME_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

export interface PackageManifest {
  /** Declared name (validated against the grammar — legacy names tolerated with a warning). */
  name: string;
  version: string;
  /** Range the running tmax must satisfy — REQUIRED (use "*" for unconstrained). */
  tmaxVersion: string;
  /** Declared module basenames — the manifest is the contract (nested-module guard). */
  modules: string[];
  /** The package's install directory (absolute). */
  directory: string;
}

export type ScanPhase = "idle" | "scanning" | "complete" | "failed";

export type PackageLookup =
  | { found: true; manifest: PackageManifest }
  | { found: false; reason: "pending" | "failed-scan" | "unknown" | "package-error"; detail?: string };

export class PackageRegistry {
  private packages = new Map<string, PackageManifest>();
  private packageErrors = new Map<string, string>();
  /** Names CLAIMED by a manifest (valid or not) — name → the OWNING
   * directory. First scan order wins; a later directory's fallback error
   * can never overwrite the owner's disposition (codex r3). */
  private claimedNames = new Map<string, string>();
  private shadowed: string[] = [];
  private phase: ScanPhase = "idle";
  private scanError = "";

  constructor(
    private readonly root: string = defaultTlpaRoot(),
    private readonly tmaxVersion: string = TMAX_VERSION,
  ) {}

  getPhase(): ScanPhase {
    return this.phase;
  }

  getScanError(): string {
    return this.scanError;
  }

  /** Warnings accumulated by the scan (shadowed duplicates, legacy names, stray dirs). */
  getWarnings(): string[] {
    return [...this.shadowed];
  }

  listPackages(): PackageManifest[] {
    return Array.from(this.packages.values());
  }

  /**
   * The discovery scan. Fills the registry; never throws (an I/O failure
   * moves the phase to "failed" with the error recorded — every later
   * require of an installed package reports `package scan failed: <err>`).
   * Awaits a macrotask FIRST so the pending window has real width (an
   * editor constructed this frame can still observe `package scan
   * pending`) and the I/O never runs on the constructor's critical path.
   */
  async scan(): Promise<void> {
    this.phase = "scanning";
    await new Promise<void>((resolve) => setImmediate(resolve));
    try {
      if (existsSync(this.root)) {
        // ASYNC discovery (codex r4): directory + manifest reads never
        // block the event loop. Scan order = readdir order; the FIRST
        // directory claiming a name wins, later ones are shadowed with a
        // warning (load-time tolerance; install-time prevention is
        // #280's rule).
        const entries = await readdir(this.root, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isDirectory()) continue;
          const directory = join(this.root, entry.name);
          const manifestPath = join(directory, "tlpa.json");
          if (!existsSync(manifestPath)) {
            this.shadowed.push(`tlpa: directory '${entry.name}' has no tlpa.json — skipped`);
            continue;
          }
          // Legacy DIRECTORY names warn too (grammar shared with #280).
          if (!TLPA_NAME_RE.test(entry.name)) {
            this.shadowed.push(`tlpa: directory name '${entry.name}' violates the name grammar — tolerated with warning`);
          }
          const manifestSource = await readFile(manifestPath, "utf8");
          this.registerFromManifest(directory, manifestSource, entry.name);
        }
      }
      this.phase = "complete";
    } catch (error) {
      this.phase = "failed";
      this.scanError = error instanceof Error ? error.message : String(error);
    }
  }

  /**
   * Record a package error under BOTH keys a require could reach it by:
   * the directory name and (when the manifest parsed far enough to know
   * it) the declared manifest name.
   */
  private recordError(dirName: string, manifestName: string | undefined, message: string): void {
    // The DIRECTORY key is a fallback identity for requires by directory
    // name — but it must not collide with a DIFFERENT directory's claimed
    // manifest name (codex r3): a later broken directory cannot overwrite
    // an earlier claimant's error.
    const dirKeyOwner = this.claimedNames.get(dirName);
    if (dirKeyOwner === undefined || dirKeyOwner === dirName) {
      this.packageErrors.set(dirName, message);
    }
    if (manifestName !== undefined && this.claimedNames.get(manifestName) === dirName) {
      this.packageErrors.set(manifestName, message);
    }
  }

  /** Directory-keyed fallback error, ownership-aware: a later broken
   * directory cannot overwrite an earlier claimant's disposition. */
  private setDirError(dirName: string, message: string): void {
    const owner = this.claimedNames.get(dirName);
    if (owner === undefined || owner === dirName) {
      this.packageErrors.set(dirName, message);
    }
  }

  /** Parse + validate one manifest; records the package or its named error. */
  private registerFromManifest(directory: string, manifestSource: string, dirName: string): void {
    const identity = `tlpa package '${dirName}'`;
    let raw: unknown;
    try {
      raw = JSON.parse(manifestSource);
    } catch (error) {
      this.setDirError(dirName, `${identity}: manifest parse error: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    if (typeof raw !== "object" || raw === null) {
      this.setDirError(dirName, `${identity}: manifest must be a JSON object`);
      return;
    }
    const manifest = raw as Record<string, unknown>;
    const name = manifest["name"];
    const version = manifest["version"];
    const modules = manifest["modules"];
    const tmaxVersion = manifest["tmaxVersion"];
    if (typeof name !== "string" || name.length === 0) {
      this.setDirError(dirName, `${identity}: 'name' must be a non-empty string`);
      return;
    }
    const nameKey = (): string | undefined => (typeof name === "string" ? name : undefined);
    // CLAIM the name the moment the manifest parses one — before any other
    // validation: first-in-scan-order wins EVEN WHEN the first claimant is
    // invalid (a later duplicate shadows with a warning, it cannot rescue
    // the name — codex r2).
    const owner = this.claimedNames.get(name);
    if (owner === undefined) {
      // Identity = the directory BASENAME (the same key recordError uses).
      this.claimedNames.set(name, dirName);
    } else {
      this.shadowed.push(`tlpa: duplicate package name '${name}' — '${directory}' shadowed by the first claimant in scan order`);
      return;
    }
    if (!TLPA_NAME_RE.test(name)) {
      // Legacy/invalid name: the loader tolerates-with-warning (installs
      // refuse — #280's rule).
      this.shadowed.push(`tlpa: package name '${name}' violates the name grammar — tolerated with warning`);
    }
    if (typeof version !== "string" || Either.isLeft(parseSemver(version))) {
      this.recordError(dirName, nameKey(), `${identity}: 'version' must be a valid semver string`);
      return;
    }
    if (!Array.isArray(modules) || modules.some((module) => typeof module !== "string")) {
      this.recordError(dirName, nameKey(), `${identity}: 'modules' must be an array of strings`);
      return;
    }
    if (typeof tmaxVersion !== "string" || tmaxVersion.length === 0) {
      // The manifest format types tmaxVersion <range> — REQUIRED (codex r1:
      // an absent constraint is an unclaimed compatibility surface; "*"
      // states unconstrained intent explicitly).
      this.recordError(dirName, nameKey(), `${identity}: 'tmaxVersion' is required (use "*" for unconstrained)`);
      return;
    }
    {
      // Checked-and-rejected via the SHARED range engine — no warn-only path.
      const verdict = versionSatisfiesRange(this.tmaxVersion, tmaxVersion);
      if (Either.isLeft(verdict)) {
        this.recordError(dirName, nameKey(), `${identity}: invalid tmaxVersion range '${tmaxVersion}': ${verdict.left}`);
        return;
      }
      if (verdict.right !== true) {
        this.recordError(dirName, nameKey(), `${identity}: tmaxVersion '${tmaxVersion}' incompatible with tmax ${this.tmaxVersion} — package rejected`);
        return;
      }
    }
    this.packages.set(name, {
      name,
      version,
      tmaxVersion,
      modules: modules as string[],
      directory,
    });
  }

  /**
   * Synchronous resolution for `require-module`. The three named scan
   * outcomes (pending / failed / unknown) plus per-package errors.
   */
  lookup(packageName: string): PackageLookup {
    if (this.phase === "idle" || this.phase === "scanning") {
      return { found: false, reason: "pending" };
    }
    if (this.phase === "failed") {
      return { found: false, reason: "failed-scan", detail: this.scanError };
    }
    const manifest = this.packages.get(packageName);
    if (manifest !== undefined) return { found: true, manifest };
    const packageError = this.packageErrors.get(packageName);
    if (packageError !== undefined) {
      return { found: false, reason: "package-error", detail: packageError };
    }
    return { found: false, reason: "unknown" };
  }

  /** Error text for a package whose SCAN recorded a failure (keyed by directory name). */
  packageErrorFor(packageName: string): string | undefined {
    return this.packageErrors.get(packageName);
  }
}
