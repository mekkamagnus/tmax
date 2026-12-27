import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * @file binary-info-332.test.ts
 * @description #332 valve r1 — the compiled-binary regression gate:
 * rebuild dist/tmax and run the issue's repro under an ISOLATED
 * socket. Deleting either embedded .info manual from the --asset
 * list fails here (the unit tests cover path resolution only).
 */

describe("#332 — the binary Info repro (integration)", () => {
  // A UNIQUE per-run socket dir (valve r2: a fixed name can reuse a
  // stale daemon — a false pass — or stop another concurrent run).
  const socketDir = mkdtempSync(join(tmpdir(), "i332-gate-"));
  const socket = join(socketDir, "s.sock");
  // #502: a daemon call is asked for a private HOME and TMPDIR besides its socket: this
  // test carries the three itself, whatever the environment of the run.
  const home = join(socketDir, "home");
  mkdirSync(home);
  const privateEnv = (socketPath: string): Record<string, string> => ({ ...process.env, TMAX_SOCKET: socketPath, HOME: home, TMPDIR: socketDir });
  let bin: string;

  beforeAll(() => {
    const out = execFileSync("bun", ["run", "build:tmax"], { cwd: process.cwd(), timeout: 120_000 }).toString();
    void out;
    bin = join(process.cwd(), "dist/tmax");
    expect(existsSync(bin)).toBe(true);
  });

  test("tmax -e '(progn (info) (buffer-current))' returns *Info*", () => {
    // A FRESH socket: never reuse a stale daemon (BUG-61's lesson —
    // a lingering daemon would answer with ITS binary's behavior).
    const r = spawnSync(bin, ["-e", "(progn (info) (buffer-current))"], {
      env: privateEnv(socket),
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(r.stdout.trim().split("\n").pop()).toBe("*Info*");
  });

  test("BOTH manuals are embedded (tlisp.info too — the claim held only for tmax)", () => {
    const r = spawnSync(bin, ["-e", '(file-exists-p (concat (helpgrep-docs-dir) "/tlisp.info"))'], {
      env: privateEnv(socket),
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(r.stdout.trim().split("\n").pop()?.toLowerCase()).toBe("true");
  });

  // #502, the compiled binary itself: the guard is in it, and the flag reaches the daemon
  // it starts (the compiled binary starts a daemon by running `tmax --daemon`, a guarded verb).
  test("#502: a bare call is refused by the compiled binary; --not-private admits it, and the daemon it starts carries the flag", () => {
    // A bare call with a private HOME and TMPDIR, and the default socket of a uid that has no
    // account (SUDO_UID: the stand-in of #380): refused by the launcher, nothing starts.
    // The environment is built here word by word: NO TMAX_SOCKET (the environment of the run
    // carries one, private: spread here it would make the call a private one).
    const bare = spawnSync(bin, ["-e", "(+ 1 2)"], {
      env: { PATH: process.env.PATH ?? "", HOME: home, TMPDIR: socketDir, SUDO_UID: "4294967000" },
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(bare.status).toBe(1);
    expect(bare.stdout).toBe("");
    expect(bare.stderr).toContain("tmax: refused");
    expect(bare.stderr).toContain("TMAX_SOCKET is not set");
    expect(existsSync("/tmp/tmax-4294967000")).toBe(false);
    // With the flag, on a socket of this test, nobody listening: the compiled binary starts its daemon.
    const flaggedSocket = join(socketDir, "flagged.sock");
    const flagged = spawnSync(bin, ["--not-private", "-e", "(+ 1 2)"], {
      env: privateEnv(flaggedSocket),
      encoding: "utf8",
      timeout: 30_000,
    });
    expect(flagged.status).toBe(0);
    expect(flagged.stdout.trim()).toBe("3");
    const lock = JSON.parse(readFileSync(`${flaggedSocket}.lock`, "utf8")) as { pid?: unknown };
    expect(typeof lock.pid).toBe("number");
    const command = spawnSync("/bin/ps", ["-o", "command=", "-p", String(lock.pid)], { encoding: "utf8" }).stdout;
    expect(command).toContain("dist/tmax");
    expect(command).toContain("--not-private");
    spawnSync(bin, ["--stop"], { env: privateEnv(flaggedSocket), timeout: 10_000 });
  });

  // The hook script and the extension of pi are assets of the binary (the agents report themselves by a hook, pi
  // by an extension): a compiled tmax answers their places beside the cache of the binary, and the files there hold
  // the assets. An asset is embedded under its BASENAME. Deleting one from the --asset list fails here.
  for (const [agent, file] of [["", "agent-report.sh"], ['"pi"', "pi-agent-report.ts"]] as [string, string][]) {
    test(`(tmax-agent-hook-path ${agent}) answers ${file} beside the cache of the binary, and that file holds hooks/${file}`, () => {
      // the cache is made by the call, under the private HOME of this test (never the HOME of the account)
      const r = spawnSync(bin, ["-e", `(tmax-agent-hook-path ${agent})`], {
        env: privateEnv(socket),
        encoding: "utf8",
        timeout: 30_000,
      });
      const out = r.stdout.trim().split("\n").pop() ?? "";
      expect(r.stderr).toBe("");
      expect(out).toBe(join(home, ".cache", "tmax", file));
      expect(existsSync(out)).toBe(true);
      expect(readFileSync(out, "utf8")).toBe(readFileSync(join(process.cwd(), "hooks", file), "utf8"));
    });
  }

  afterAll(() => {
    try {
      spawnSync(bin, ["--stop"], { env: privateEnv(socket), timeout: 10_000 });
    } catch { /* the daemon may already be gone */ }
    try { rmSync(socketDir, { recursive: true, force: true }); } catch { /* best effort */ }
  });
});
