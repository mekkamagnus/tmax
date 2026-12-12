// adw-replay-bundle.test.ts — the committed bundle of the read-only replay
// (RFC-056 phase 1), run as a user runs it: `bun adws/engine/bundle/adw-replay.js`.
//
// It starts no worker and sends nothing: the bundle reads one file and prints.
// The recordings written here go into a private folder that the file removes.
// The functional tests of the rules are the PureScript tests: `sh adws/engine/test.sh`.
import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const BUNDLE = join(ROOT, "adws", "engine", "bundle", "adw-replay.js");
const FIXTURE = join(ROOT, "adws", "engine", "fixtures", "issue-452.json");

type Entry = Record<string, unknown>;
type Recording = { basis: string; run: string; entries: Entry[] };

type Run = { code: number | null; out: string; err: string };

const privateFolders: string[] = [];

function replay(path: string, ...flags: string[]): Run {
  const result = Bun.spawnSync(["bun", BUNDLE, path, ...flags], { stdout: "pipe", stderr: "pipe" });
  return {
    code: result.exitCode,
    out: result.stdout.toString(),
    err: result.stderr.toString(),
  };
}

/** The record of #452 with one change, written into a private folder. */
function changed(name: string, change: (recording: Recording) => void): string {
  const recording = JSON.parse(readFileSync(FIXTURE, "utf8")) as Recording;
  change(recording);
  const folder = mkdtempSync(join(tmpdir(), "adw-replay-test."));
  privateFolders.push(folder);
  const path = join(folder, name);
  writeFileSync(path, JSON.stringify(recording));
  return path;
}

function entryOf(recording: Recording, kind: string): Entry | undefined {
  return recording.entries.find((entry) => entry.kind === kind);
}

afterAll(() => {
  for (const folder of privateFolders) rmSync(folder, { recursive: true, force: true });
});

describe("adw-replay: the committed bundle", () => {
  test("replays the record of #452: exit 0, read-only, observed, and the head that was graded", () => {
    const run = replay(FIXTURE);
    expect(run.code).toBe(0);
    expect(run.err).toBe("");
    const lines = run.out.split("\n");
    expect(lines[0]).toContain("READ-ONLY REPLAY");
    expect(lines[1]).toBe("Nothing here happened: no worker was started, and nothing was allowed, denied or held in fact.");
    expect(lines[2]).toContain("basis: OBSERVED");
    expect(run.out).toContain("accepted candidate: d2932a41 (round 6");
    expect(run.out).toContain("They are NOT a saving.");
  });

  test("--json prints JSON that names the tool, the schema, the basis and that it is read-only", () => {
    const run = replay(FIXTURE, "--json");
    expect(run.code).toBe(0);
    const report = JSON.parse(run.out) as Record<string, unknown>;
    expect(report.tool).toBe("adw-replay");
    expect(report.schema).toBe(1);
    expect(report.basis).toBe("observed");
    expect(report.readOnly).toBe(true);
    expect(report.violation).toBeNull();
  });

  test("a check-started entry there twice is refused with exit 2: the history of a request is not merged", () => {
    const path = changed("twice-started.json", (recording) => {
      const started = entryOf(recording, "check-started");
      if (!started) throw new Error("the fixture has no check-started entry");
      const first = recording.entries.indexOf(started);
      recording.entries.splice(first + 1, 0, started);
    });
    const run = replay(path);
    expect(run.code).toBe(2);
    expect(run.out).toBe("");
    expect(run.err).toContain("the recording is refused");
    expect(run.err).toContain("is started twice");
  });

  test("a run-started entry that names another run than the header is refused with exit 2", () => {
    const path = changed("other-run.json", (recording) => {
      recording.entries[0]!.run = "wrong";
    });
    const run = replay(path);
    expect(run.code).toBe(2);
    expect(run.out).toBe("");
    expect(run.err).toContain("names another run than the header of the recording");
  });

  test("a request asked for twice is refused with exit 2", () => {
    const path = changed("twice-requested.json", (recording) => {
      const requested = entryOf(recording, "check-requested");
      if (!requested) throw new Error("the fixture has no check-requested entry");
      const first = recording.entries.indexOf(requested);
      recording.entries.splice(first + 1, 0, requested);
    });
    const run = replay(path);
    expect(run.code).toBe(2);
    expect(run.err).toContain("is asked for twice");
  });

  test("an observation that cannot stand in the run stops the replay with exit 3", () => {
    const path = changed("bad-round.json", (recording) => {
      const grades = recording.entries.filter((entry) => entry.kind === "grade-recorded");
      const last = grades.at(-1);
      if (!last) throw new Error("the fixture has no grade");
      last.round = 1;
    });
    const run = replay(path);
    expect(run.code).toBe(3);
    expect(run.out).toContain("VIOLATION at observation");
    expect(run.out).toContain("its round is not after the last round on record");
  });

  test("no argument: the usage, and exit 2", () => {
    const result = Bun.spawnSync(["bun", BUNDLE], { stdout: "pipe", stderr: "pipe" });
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain("usage: bun adws/engine/bundle/adw-replay.js");
  });

  test("a file that cannot be read, and a file that is not JSON: exit 2", () => {
    const folder = mkdtempSync(join(tmpdir(), "adw-replay-test."));
    privateFolders.push(folder);
    const notJson = join(folder, "not-json.txt");
    writeFileSync(notJson, "not json");
    expect(replay(join(folder, "no-such-file.json")).code).toBe(2);
    const run = replay(notJson);
    expect(run.code).toBe(2);
    expect(run.err).toContain("the recording is refused");
  });

  test("the bundle names the compiler and the package set that made it, and holds no path of a machine", () => {
    const text = readFileSync(BUNDLE, "utf8");
    expect(text.split("\n")[1]).toContain("with purs 0.15.16 and package set 82.0.1");
    expect(text).not.toContain("/Users/");
    expect(text).not.toContain("tmax.wt-adw-056");
  });
});
