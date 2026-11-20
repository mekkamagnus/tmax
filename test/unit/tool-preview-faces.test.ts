import { describe, test, expect, beforeEach } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp, bufferText } from "../helpers/editor-fixture.ts";
import { editorStateToJson, jsonToEditorState } from "../../src/server/serialize.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";

/**
 * @file tool-preview-faces.test.ts
 * @description #302 — the permanent regression for the tool-call preview
 * faces. The issue's triage protocol ran hop-by-hop (replay render →
 * *Fikra* buffer → daemon wire → client render): NO hop loses the
 * green/red evidence coloring on current main — the defect is not
 * reproducible (stale-binary class or pre-fixed). This test pins the
 * full chain so a future layer that strips the faces turns CI red with
 * the hop named, and guards the NON-preview faces (tool row, turn
 * header) against regression.
 */

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;
const e = (editor: Editor, expr: string) => executeTlisp(editor, expr);

const GREEN = "\u001b[32m";
const RED = "\u001b[31m";

describe("#302 — tool-call preview faces survive every hop", () => {
  let editor: Editor;
  let dir: string;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "i302-"));
    const log = join(dir, "events.jsonl");
    writeFileSync(log, [
      JSON.stringify({ kind: "turn-start", turn: "1", backend: "claude", mode: "" }),
      JSON.stringify({ kind: "tool-call", tool: "Edit", id: "abc", summary: "/x/a.ts", preview: "- old line\n+ new line" }),
      JSON.stringify({ kind: "tool-end", ok: "t", id: "abc", summary: "ok" }),
      JSON.stringify({ kind: "turn-end", turn: "1", status: "completed" }),
    ].join("\n") + "\n");
    editor = await createStartedEditor("");
    e(editor, "(require-module fikra/event)");
    e(editor, `(fikra/event/fikra-event-log-set "${log}")`);
  });

  test("HOP 1-2: the replay render and the *Fikra* buffer carry green/red", () => {
    const replay = String(e(editor, "(fikra/event/fikra-event-replay)").value);
    expect(replay).toContain(GREEN);
    expect(replay).toContain(RED);
    e(editor, "(fikra/event/fikra-event-rebuild-fikra-buffer)");
    const buf = bufferText(editor);
    // ESCAPE-ADJACENT-TO-TEXT (gate r1): a bare GREEN check could pass on
    // any other green element — pin the face ON the preview line itself.
    expect(buf).toContain(GREEN + "    + new line");
    expect(buf).toContain(RED + "    - old line");
  });

  test("HOP 3-4: the daemon wire round-trip and the client-side render keep the faces", () => {
    e(editor, "(fikra/event/fikra-event-rebuild-fikra-buffer)");
    // The daemon-side frame (what --capture renders).
    const daemonFrame = captureFrame(editor.getEditorState(), 100, 30).join("\n");
    expect(daemonFrame).toContain(GREEN);
    expect(daemonFrame).toContain(RED);
    // The wire + client pipeline (what the TUI renders): serialize →
    // deserialize → the client's own captureFrame.
    const wire = editorStateToJson(editor.getEditorState(), 22, 100);
    const vis = (wire.visibleLines as string[]).join("\n");
    expect(vis).toContain(GREEN);
    const clientFrame = captureFrame(jsonToEditorState(wire), 100, 24).join("\n");
    expect(clientFrame).toContain(GREEN + "    + new line");
    expect(clientFrame).toContain(RED + "    - old line");
  });

  test("non-preview faces: the tool row and the turn header keep their styling", () => {
    const replay = String(e(editor, "(fikra/event/fikra-event-replay)").value);
    // Turn header: the bold-cyan face ADJACENT to its text.
    expect(replay).toContain("\u001b[1;36m── turn 1");
    // Tool row: a styled face directly before the tool name (gate r1:
    // tightened from the loose any-face-then-Edit regex).
    const toolRowIdx = replay.indexOf("Edit");
    expect(toolRowIdx).toBeGreaterThan(0);
    const before = replay.slice(Math.max(0, toolRowIdx - 12), toolRowIdx);
    expect(before).toMatch(/\u001b\[[0-9;]*m[^\u001b]*$/);
  });
});
