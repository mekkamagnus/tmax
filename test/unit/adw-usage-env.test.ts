/**
 * @file adw-usage-env.test.ts
 * @description RFC-056 — the usage of a job reaches the ledger. The wrapper of a job (`adw-gate child`) gives
 * the command it runs the name of the file of its usage through the environment: it sets ADW_TASK_USAGE in its
 * own environment, then starts the command. The command must SEE that variable.
 *
 * The witness (2026-12-14): a child started without an explicit environment does not see a variable its parent
 * set after the parent began, on some runtimes — Bun 1.3.9 (the `bun` of /usr/local/bin on this machine) for
 * `child_process.spawnSync`, and every Bun for `Bun.spawnSync`. The command then reported no usage: every
 * receipt of the real run ebd9055c/229880c5 said "tokens not reported", and the ledger charged the reservation
 * (the estimate) in the place of what the provider used. On Bun 1.4.5 the default environment is read at the
 * call, so this row passes there with or without the fix: it is a witness on the runtime that has the defect.
 */

import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BUNDLE = join(import.meta.dir, "../../adws/engine/bundle/adw-gate.js");

describe("RFC-056: the usage of a job reaches the ledger", () => {
  test("the command the wrapper runs sees ADW_TASK_USAGE: its usage is in the receipt", () => {
    const dir = mkdtempSync(join(tmpdir(), "adw-usage-env-"));
    try {
      const receipt = join(dir, "build.1.json");
      const log = join(dir, "build.1.log");
      const usage = join(dir, "build.1.usage.json");
      const pid = join(dir, "build.1.pid");
      // the command does what a stage does: it writes its usage where the variable names
      const command = '[ -n "${ADW_TASK_USAGE:-}" ] && printf \'{"inputTokens":120,"outputTokens":30,"cachedTokens":10,"model":"m-usage-env"}\' > "$ADW_TASK_USAGE"';
      const run = Bun.spawnSync([process.execPath, BUNDLE, "child", "--receipt", receipt, "--log", log, "--usage", usage, "--pid", pid, "--", "sh", "-c", command], { stdout: "pipe", stderr: "pipe", env: { ...process.env } });
      // (the command exits 1 when it does not see the variable: its test `[ -n … ]` fails)
      expect({ exit: run.exitCode, err: run.stderr.toString() }).toEqual({ exit: 0, err: "" });
      const got = JSON.parse(readFileSync(receipt, "utf8")) as { pid: number; exitCode: number; tokens: number; cached: number; model: string };
      // 120 + 30 tokens, 10 of them cached, and the model the command named: what the stage reported, not the estimate
      expect({ exitCode: got.exitCode, tokens: got.tokens, cached: got.cached, model: got.model, pid: typeof got.pid }).toEqual({ exitCode: 0, tokens: 150, cached: 10, model: "m-usage-env", pid: "number" });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("a command that reports no usage gives a receipt that says so (unknown tokens), never a number of its own", () => {
    const dir = mkdtempSync(join(tmpdir(), "adw-usage-env-"));
    try {
      const receipt = join(dir, "build.9.json");
      const run = Bun.spawnSync([process.execPath, BUNDLE, "child", "--receipt", receipt, "--log", join(dir, "build.9.log"), "--usage", join(dir, "build.9.usage.json"), "--", "sh", "-c", "exit 0"], { stdout: "pipe", stderr: "pipe", env: { ...process.env } });
      expect(run.exitCode).toBe(0);
      // the receipt then carries the four fields of the run alone: no count, no model, no source of a cost
      const got = JSON.parse(readFileSync(receipt, "utf8")) as Record<string, unknown>;
      expect({ keys: Object.keys(got).sort(), exitCode: got.exitCode }).toEqual({ keys: ["endedAt", "exitCode", "pid", "startedAt"], exitCode: 0 });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
