// r164 measurement (SCRATCH — copied into a tree's test/unit as
// zz-r164-measure.test.ts, run, and deleted; never committed).
// Times the two things the r162 review measured: the per-batch log walk
// (fikra-thought-rebuild-line-ids — every rebuild, every rendered batch)
// and the whole-log replay, on synthetic logs of N lines.
import { test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;
const e = (editor: Editor, expr: string) => executeTlisp(editor, expr);

// A log with the shape of a real one: twelve lines per turn.
function logLines(n: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = String(Math.floor(i / 12) + 1);
    switch (i % 12) {
      case 0: out.push(JSON.stringify({ kind: "turn-start", turn: t, backend: "ollama", mode: "" })); break;
      case 1: out.push(JSON.stringify({ kind: "text-delta", speaker: "user", text: `question ${t} about the thing, with some words in it` })); break;
      case 2: out.push(JSON.stringify({ kind: "checkpoint-ready", ref: `refs/fikra/main/${t}-baseline`, sha: "c8b60a2804e48692137584c40b6275047e6ac955" })); break;
      case 3: out.push(JSON.stringify({ kind: "tool-call", tool: "buffer-edit", summary: `file${i}.txt @24`, act: `${t}-1`, preview: "+ added line\n- removed line\n" })); break;
      case 4: out.push(JSON.stringify({ kind: "checkpoint-ready", ref: `refs/fikra/main/${t}-a2`, sha: "3c9330447237c5c3f7c0671eb9c9f20375f30abb", act: `${t}-1` })); break;
      case 5: out.push(JSON.stringify({ kind: "tool-result", ok: true, summary: `wrote file${i}.txt` })); break;
      case 6: out.push(JSON.stringify({ kind: "tool-call", tool: "bash", summary: `echo command number ${i} with a longer command line`, act: `${t}-2` })); break;
      case 7: out.push(JSON.stringify({ kind: "checkpoint-ready", ref: `refs/fikra/main/${t}-a4`, sha: "dd9fb30a0e2a26d66ed85e5a43419ef503274fa2", act: `${t}-2` })); break;
      case 8: out.push(JSON.stringify({ kind: "tool-result", ok: true, summary: `output of command ${i}\nsecond line of output` })); break;
      case 9: out.push(JSON.stringify({ kind: "text-delta", speaker: "assistant", text: `Here is what I did for turn ${t}: ` })); break;
      case 10: out.push(JSON.stringify({ kind: "text-delta", speaker: "assistant", text: `the command printed ${i} and the file was written.` })); break;
      default: out.push(JSON.stringify({ kind: "turn-end", status: "completed", turn: t })); break;
    }
  }
  return out;
}

for (const n of [1000, 6000]) {
  test(`MEASURE n=${n}`, async () => {
    const dir = mkdtempSync(join(tmpdir(), "r164-measure-"));
    mkdirSync(join(dir, ".tmax/fikra/threads/main"), { recursive: true });
    const log = join(dir, ".tmax/fikra/threads/main/events.jsonl");
    writeFileSync(log, logLines(n).join("\n") + "\n");
    const ed = await createStartedEditor("");
    e(ed, "(require-module fikra/event)");
    e(ed, '(require-module "fikra/thread")');
    e(ed, `(shell-command "cd ${dir}")`);
    e(ed, `(fikra/event/fikra-event-log-set "${log}")`);
    const time = (expr: string): number => {
      const t0 = performance.now();
      e(ed, expr);
      return performance.now() - t0;
    };
    const best = (expr: string): number => Math.min(time(expr), time(expr), time(expr));
    const walk = best("(fikra/event/fikra-thought-rebuild-line-ids)");
    const replay = best("(fikra/event/fikra-event-replay)");
    console.log(`R164-MEASURE lines=${n} walk(min of 3)=${walk.toFixed(0)}ms replay(min of 3)=${replay.toFixed(0)}ms`);
    rmSync(dir, { recursive: true, force: true });
  }, 300000);
}
