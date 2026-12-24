// adw-forward.ts — THE SWITCH AT THE DOOR OF THE TYPESCRIPT RUNNER (RFC-056, section 6; SPEC-885).
//
// It is the first import of each entry script of the old runner (adws/adw-launch.ts, the three orchestrators,
// the five stages). Since SPEC-885 the default of the pipeline is the ENGINE: `bun adws/engine/bundle/adw-gate.js
// launch`, which package.json and the skills `/adw-plan` and `/adw-implement` name. A person or an agent that
// types an old command (`bun adws/adw-launch.ts "…"`) reaches the engine the same way:
//
//   ADW_RUNNER unset, empty or `engine`   the words are handed to `launch` (four scripts), or the command is
//                                         refused with the way back named (seven the engine has no equivalent for)
//   ADW_RUNNER=typescript                 the script runs as it did before the default switched: the way back.
//                                         Nothing here reads another flag or changes another word.
//   any other value                       the words go to `launch`, which refuses the value and names the two.
//
// This file decides nothing else: what a caller gets and what is refused is the door's (ADW.Launch). It is the
// shim the RFC-056 asks for during a migration ("retained forwarding entry points"), and it goes with the old
// runner in its own piece (step 11). The switch is read by the engine itself (ADW.Launch) and by this file.
import { basename } from "node:path";
import { join } from "node:path";

/** What each entry script of the old runner is at the door of the engine: the flags `launch` begins with. */
const HANDS_OVER: Readonly<Record<string, readonly string[]>> = {
  "adw-launch.ts": [],
  "adw-plan-review-build-patch.ts": [],
  "adw-plan-reviewspec.ts": ["--plan"],
  "adw-plan.ts": ["--plan"],
};

/** The entry scripts the engine has no equivalent for: refused here, each with what stands in its place. */
const NO_EQUIVALENT: Readonly<Record<string, string>> = {
  "adw-plan-reviewspec-build.ts": "the engine has no recipe that plans, reviews and builds with no check and no review. `launch --plan \"<a description>\"` plans and reviews; `launch <specification>` builds on a specification",
  "adw-spec-review.ts": "the engine has no step that reviews a specification alone: its review of one is the second step of a planning (`launch --plan \"<a description>\"`)",
  "adw-build.ts": "a build is a step of a recipe of the engine, never a command alone (`launch <specification>`)",
  "adw-test.ts": "the tests are the check of a round and the final checks of a graded run of the engine (`launch <specification>`)",
  "adw-patch-review.ts": "the review is a step of every recipe of the engine that changes something, and its verdict is read by the loop (`launch <specification>`)",
  "adw-status.ts": "the engine's is `bun adws/engine/bundle/adw-gate.js flow status --id <workspace>` (eight hexadecimal characters)",
  "adw-watchdog.ts": "the engine has no watchdog: a run that stalls is HELD or BLOCKED on record, and `flow resume --id <workspace> --retry` goes on",
};

/** The flags of the old runner that the engine does not read. The engine's door refuses them too; they are
 *  refused here first, where the words of the way back are the right ones. */
const OLD_ONLY = ["--remote", "--watchdog", "--feature", "--bug", "--chore", "--model", "--max-retries", "--max-resumes", "--from-stage", "--setup-only", "--goal", "--full-gate", "--description"];

const WAY_BACK = "The old runner takes it: set ADW_RUNNER=typescript before the command (the way back, RFC-056, section 6). Nothing was started.";

/** Says why on the error output, names the way back, and exits 2. Nothing was started. */
function refuse(script: string, why: string): never {
  process.stderr.write(`adw-forward: ${script}: ${why} ${why.endsWith(".") ? "" : "."} ${WAY_BACK}\n`);
  process.exit(2);
}

/** The launcher's own flags, as `launch` reads them; `--no-watchdog` (the default of both) and `--` are dropped. */
function translated(script: string, words: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i]!;
    const value = (): string => {
      const v = words[++i];
      if (v === undefined) refuse(script, `\`${w}\` needs a value`);
      return v;
    };
    if (OLD_ONLY.includes(w)) refuse(script, `\`${w}\` is a flag of the TypeScript runner; the engine does not read it`);
    else if (w === "--id") refuse(script, "`--id` names a workspace of the old runner: it is resumed by the old runner alone");
    else if (w === "-f" || w === "--foreground") out.push("--foreground");
    else if (w === "-s" || w === "--session") out.push("--session", value());
    else if (w === "-w" || w === "--window") out.push("--window", value());
    else if (w === "--resume") out.push("--resume", value());
    else if (w === "-h" || w === "--help") out.push("--help");
    else if (w === "--dry-run") out.push("--dry-run");
    else if (w === "--no-watchdog" || w === "--") continue;
    else if (w === "-t" || w === "--script") {
      const target = value();
      const prefix = HANDS_OVER[target];
      if (prefix === undefined) {
        if (NO_EQUIVALENT[target] !== undefined) refuse(script, `\`--script ${target}\`: ${NO_EQUIVALENT[target]}`);
        refuse(script, `\`--script ${target}\` is not a script of the pipeline`);
      }
      out.push(...prefix);
    } else if (w.startsWith("-") && w.length > 1 && !w.startsWith("--")) refuse(script, `\`${w}\` is a flag of the TypeScript runner; the engine does not read it`);
    else out.push(w);
  }
  return out;
}

// Only when Bun runs one of the entry scripts of the old runner: a test that imports one reads this module
// with the test file as ITS entry, and nothing happens here.
const entry = basename(Bun.main ?? "");
const runner = process.env.ADW_RUNNER ?? "";
if (runner !== "typescript" && (Object.hasOwn(HANDS_OVER, entry) || Object.hasOwn(NO_EQUIVALENT, entry))) {
  if (Object.hasOwn(NO_EQUIVALENT, entry)) {
    refuse(entry, `the engine has no equivalent for it: ${NO_EQUIVALENT[entry]}`);
  }
  const prefix = HANDS_OVER[entry]!;
  // The launcher reads its own flags; the orchestrators pass every word on.
  const words = entry === "adw-launch.ts" ? translated(entry, process.argv.slice(2)) : process.argv.slice(2);
  process.stderr.write(`adw-forward: ${entry} hands its words to the engine, the default since SPEC-885 (ADW_RUNNER is not set to \`typescript\`).\n`);
  const child = Bun.spawnSync({
    cmd: [process.execPath, join(import.meta.dir, "engine", "bundle", "adw-gate.js"), "launch", ...prefix, ...words],
    cwd: process.cwd(),
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
    env: { ...process.env },
  });
  process.exit(child.exitCode ?? 1);
}

export { translated, HANDS_OVER, NO_EQUIVALENT, OLD_ONLY };
