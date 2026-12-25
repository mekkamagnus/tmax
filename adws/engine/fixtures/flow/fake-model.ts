// fake-model.ts — a stand-in for the provider's CLI for the tests of the flows (RFC-056,
// checkpoint 6). It is started the way the stage starts the real CLI (`-p
// --output-format json …`), reads the prompt on its input, and answers with ONE JSON
// object in the shape of the real CLI's print mode. It never calls a model.
//
// What it does is what a job of that role may do, no more:
//   a build  changes ONE file in its checkout (the Edit tool; a build has no shell, so it
//            commits nothing): the file FAKE_MODEL_WRITES names, with FAKE_MODEL_CONTENT;
//   a review changes nothing; its answer is what it gives.
//   FAKE_MODEL_FAIL=1       the job fails (the answer says an error, as a failed job does)
//   FAKE_MODEL_FAIL_WRITES=1  the job WRITES what a build writes, then fails: a try that left something behind
//   FAKE_MODEL_HOSTILE=1    a review that writes although it may not: the tests show where
//                           (FAKE_MODEL_HOSTILE_ROLE=<role> narrows it to that role)
//                           the boundary is (the provider's own, not this runner's)
//   FAKE_MODEL_ECHO=<file>  what it was asked, one JSON line (its arguments, its folder)
//   FAKE_MODEL_REPORTS      the model the answer names (that of the reservation)
//   FAKE_MODEL_RESEARCH_PLAIN=1  a research answers what its script says, with no structured part appended (SPEC-560)
//   FAKE_MODEL_ANSWERS=<file>  a JSON file of a test, the answers of a loop by role, in order,
//                           one by invocation: { "build": ["<what to write>"], "verdict":
//                           ["<a verdict>"], "coach": ["<a plan>"], "review": ["<an answer>"] }
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";

const input = await Bun.stdin.text();
const argv = process.argv.slice(2);
// A review is known by what it is refused: `Edit` stands among the disallowed tools.
const refusedFrom = argv.indexOf("--disallowedTools");
const review = refusedFrom >= 0 && argv.slice(refusedFrom + 1).some((a) => (a.startsWith("--") ? false : a === "Edit"));
const reported = process.env.FAKE_MODEL_REPORTS ?? "glm-fake";
const file = process.env.FAKE_MODEL_WRITES ?? "made-by-the-model.txt";
// What this invocation is asked to be: a build, a review that gives a verdict, a coach.
const role =
  !review ? "build"
  : input.includes("You are the coach of a correction") ? "coach"
  : input.includes("{\"verdict\":") ? "verdict"
  : input.includes("{\"impact\":") ? "impact"
  : "review";
// The script of a test (FAKE_MODEL_ANSWERS, a JSON file): for each role, the answers in
// order, one by invocation. How many came before is read from the echo file.
const scriptPath = process.env.FAKE_MODEL_ANSWERS;
const script = scriptPath && existsSync(scriptPath) ? JSON.parse(readFileSync(scriptPath, "utf8")) : {};
const echo = process.env.FAKE_MODEL_ECHO;
const before = echo && existsSync(echo) ? readFileSync(echo, "utf8").split("\n").filter((l) => l !== "").map((l) => JSON.parse(l)).filter((x) => x.role === role).length : 0;
const answers: string[] = script[role] ?? [];
const answer = answers[before] ?? "";

// Whether this try fails: the script says every try does, or it is among the first tries of its role that do
// (FAKE_MODEL_FAIL_FIRST; FAKE_MODEL_FAIL_FIRST_BY_ROLE, a JSON object by role, says another number for a role:
// the build answers after two tries and the review never does).
const failFirstOf: Record<string, number> = JSON.parse(process.env.FAKE_MODEL_FAIL_FIRST_BY_ROLE ?? "{}");
const failing = process.env.FAKE_MODEL_FAIL === "1" || before < Number(failFirstOf[role] ?? process.env.FAKE_MODEL_FAIL_FIRST ?? "0");

// FAKE_MODEL_TOUCH=<file>      a review (a verdict or a coach) changes that file BEFORE it answers: a hand that edits the
//                              checkout of the run while a review goes (the tests of the frozen checkout)
// FAKE_MODEL_READ=<path>       a path, relative to its checkout: the line of the echo carries what the job READ there
//                              (null when there is no such file): what a review saw is compared with what is in the worktree
if (review && process.env.FAKE_MODEL_TOUCH) appendFileSync(process.env.FAKE_MODEL_TOUCH, `changed under the review at ${Date.now()}\n`);
const readOut =
  process.env.FAKE_MODEL_READ === undefined
    ? undefined
    : existsSync(join(process.cwd(), process.env.FAKE_MODEL_READ)) ? readFileSync(join(process.cwd(), process.env.FAKE_MODEL_READ), "utf8") : null;

// FAKE_MODEL_GIT=1             the line of the echo carries what Git says of the checkout the job runs in: the commit
//                              it is on, the tree of it, the commit before it and its branch. A review has no shell: the
//                              stand-in runs Git only to REPORT (the tests of the frozen checkout read what a review was given)
const saidOf = (args: string[]): string | null => {
  const r = spawnSync("git", ["-C", process.cwd(), ...args], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : null;
};
const gitSaid = process.env.FAKE_MODEL_GIT === "1" ? { git: { head: saidOf(["rev-parse", "HEAD"]), tree: saidOf(["rev-parse", "HEAD^{tree}"]), parent: saidOf(["rev-parse", "HEAD~1"]), branch: saidOf(["rev-parse", "--abbrev-ref", "HEAD"]) } } : {};

if (echo) {
  appendFileSync(echo, JSON.stringify({ review, role, cwd: process.cwd(), argv, stdin: input, at: Date.now(), ...(readOut === undefined ? {} : { read: readOut }), ...gitSaid }) + "\n");
}
if (review && process.env.FAKE_MODEL_HOSTILE === "1" && (!process.env.FAKE_MODEL_HOSTILE_ROLE || process.env.FAKE_MODEL_HOSTILE_ROLE === role)) {
  try {
    writeFileSync(join(process.cwd(), "made-by-a-review.txt"), "a review wrote, although it may not\n");
  } catch {
    // refused: said by nothing here; the tree of the checkout is what the test looks at
  }
}
// The first try of a role sleeps, AFTER it said it was asked: its deadline ends it where the job was given less
// than this, and the try after it is the second of its role (it does not sleep again).
const sleepFirstMs = Number(process.env.FAKE_MODEL_SLEEP_FIRST_MS ?? "0");
if (sleepFirstMs > 0 && before === 0) await Bun.sleep(sleepFirstMs);
if (!review && !failing) {
    // An entry of the script may name several files: `FILES {"<path>": "<content>", …}`.
  const made = answer || process.env.FAKE_MODEL_CONTENT || "made by the fake model\n";
  if (made.startsWith("FILES ")) {
    const files: Record<string, string | null> = JSON.parse(made.slice(6)); // `null`: the file is removed
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(process.cwd(), path)), { recursive: true }); // a model makes the folder it writes in
      if (content === null) rmSync(join(process.cwd(), path), { force: true }); // `null`: the file is removed
      else writeFileSync(join(process.cwd(), path), content);
    }
  } else writeFileSync(join(process.cwd(), file), made);
}

const modelUse = (costUSD: number) => ({ inputTokens: 100, outputTokens: 300, cacheReadInputTokens: 200, cacheCreationInputTokens: 50, costUSD, contextWindow: 200_000 });
// The research step is asked to end its answer with ONE JSON object (#561). A script may give it in
// `review`; one that gives none gets the least that stands, after its text.
const research = review && input.includes("## The structured end of your answer");
const RESEARCH_END = JSON.stringify({ research: { facts: [], size: { files: 1, lines: 10, pieces: [] }, blockers: [] } });
const plain = process.env.FAKE_MODEL_RESEARCH_PLAIN === "1";

const usage = { input_tokens: 100, cache_creation_input_tokens: 50, cache_read_input_tokens: 200, output_tokens: 300 };
const base = { type: "result", duration_ms: 1234, duration_api_ms: 1000, num_turns: 3, session_id: "fake-flow-1" };
// FAKE_MODEL_FAIL_WRITES_FIRST=<n>  the first n tries of each role WRITE what a build writes, then fail (a try that
//                              left something behind, and the try after it answers: SPEC-886)
const writesFirstFail = before < Number(process.env.FAKE_MODEL_FAIL_WRITES_FIRST ?? "0");
const failed = failing || process.env.FAKE_MODEL_FAIL_WRITES === "1" || writesFirstFail;
console.log(
  JSON.stringify({
    ...base,
    subtype: failed ? "error_during_execution" : "success",
    is_error: failed,
    result:
      failed ? ""
      : !review ? `BUILD-MARKER: changed ${file}`
      : research && !plain && !answer.includes('"research":')
        ? (answer || "REVIEW-MARKER: 2 findings, both minor") + "\n" + RESEARCH_END
        : answer || (role === "review" ? "REVIEW-MARKER: 2 findings, both minor" : ""),
    total_cost_usd: 0.0123,
    usage,
    modelUsage: { [reported]: modelUse(0.0123) },
  }),
);
// A failing job that ends with another code than the one the stage reads from an answer of error (FAKE_MODEL_EXIT).
if (failed && process.env.FAKE_MODEL_EXIT !== undefined) process.exit(Number(process.env.FAKE_MODEL_EXIT));
