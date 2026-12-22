import { describe, test, expect } from "bun:test";
import { shouldRepaint, repaintSnapshot, spinnerRowReserved, type RepaintSnapshot } from "../../src/client/repaint-decision.ts";

/**
 * @file repaint-decision.test.ts
 * @description #318 (codex r2 catch 2): the poll's repaint decision is
 * PURE and pinned — the transient-only case (spinner ticks with the
 * buffer revision FIXED) must repaint; an unchanged snapshot pair must
 * not. `bufferRevision` on the wire is a fresh Date.now() per response,
 * so without this pin a broken transient compare hides behind it.
 */

const base: RepaintSnapshot = {
  bufferRevision: 100,
  transientRevision: 5,
  mode: "normal",
  viewportTop: 0,
  statusMessage: "",
  cursorLine: 0,
  cursorColumn: 0,
  flashJson: "undefined",
  faceJson: "undefined", // SPEC-423: the spans of the faces
  ghostText: undefined,
  selectionJson: undefined, // SPEC-421: the selection of the visual mode
  searchJson: undefined, // SPEC-422: the matches of the search
  languageJson: undefined, // SPEC-423, piece 2: the tokens of the lines a buffer declares in a language
  transientSegment: undefined,
  popupJson: "null", // #807 piece 2: the popup at a point, compared by value
  terminalViewVersion: undefined, // #681: the version of the terminal whose view is shown
};
const snap = (over: Partial<RepaintSnapshot> = {}): RepaintSnapshot => ({ ...base, ...over });

describe("#318 — the pure repaint decision", () => {
  test("TRANSIENT-ONLY change repaints: 5→6 with bufferRevision FIXED (the #318 contract)", () => {
    expect(shouldRepaint(snap({ transientRevision: 5 }), snap({ transientRevision: 6 }))).toBe(true);
  });

  test("identical snapshots do NOT repaint (the O(1) no-op)", () => {
    expect(shouldRepaint(snap(), snap())).toBe(false);
  });

  test("each independent field still drives a repaint on its own", () => {
    expect(shouldRepaint(snap(), snap({ bufferRevision: 101 }))).toBe(true);
    expect(shouldRepaint(snap(), snap({ mode: "insert" }))).toBe(true);
    expect(shouldRepaint(snap(), snap({ viewportTop: 4 }))).toBe(true);
    expect(shouldRepaint(snap(), snap({ statusMessage: "saved" }))).toBe(true);
    expect(shouldRepaint(snap(), snap({ cursorLine: 2 }))).toBe(true);
    expect(shouldRepaint(snap(), snap({ cursorColumn: 7 }))).toBe(true);
    // #231: flash onset (undefined → spans) and supersede (yy → y) both repaint.
    expect(shouldRepaint(snap(), snap({ flashJson: '[{"start":0}]' }))).toBe(true);
    expect(shouldRepaint(snap({ flashJson: '"yy"' }), snap({ flashJson: '"y"' }))).toBe(true);
    // §8.8: ghost onset.
    expect(shouldRepaint(snap(), snap({ ghostText: "suggestion" }))).toBe(true);
    // #319 (codex r2): frozen-segment ONSET, CLEAR, and change repaint even
    // with the counter pair fixed — a frame the client never displays must
    // not slip through.
    expect(shouldRepaint(snap(), snap({ transientSegment: "✓ reading · 4 chunks · 1s" }))).toBe(true);
    expect(shouldRepaint(snap({ transientSegment: "✓ reading · 4 chunks · 1s" }), snap())).toBe(true);
    expect(shouldRepaint(snap({ transientSegment: "✓ reading · 4 chunks · 1s" }), snap({ transientSegment: "✓ editing · 4 chunks · 1s" }))).toBe(true);
    // #681: the terminal of the view shown wrote (its colours can change while its text does not): onset and change.
    expect(shouldRepaint(snap(), snap({ terminalViewVersion: 1 }))).toBe(true);
    expect(shouldRepaint(snap({ terminalViewVersion: 1 }), snap({ terminalViewVersion: 2 }))).toBe(true);
    // #807 piece 2: a popup at a point appears or closes with NO key in flight: onset and clear repaint on the poll.
    expect(shouldRepaint(snap(), snap({ popupJson: '{"rows":1}' }))).toBe(true);
    expect(shouldRepaint(snap({ popupJson: '{"rows":1}' }), snap())).toBe(true);
    expect(shouldRepaint(snap({ popupJson: '{"rows":1}' }), snap({ popupJson: '{"rows":2}' }))).toBe(true);
  });

  test("repaintSnapshot maps the state + BOTH counters (the poll's inputs)", () => {
    const state = {
      mode: "normal",
      viewportTop: 3,
      statusMessage: "msg",
      cursorPosition: { line: 1, column: 2 },
      flashSpans: undefined,
      ghostText: undefined,
    } as Parameters<typeof repaintSnapshot>[0];
    const s = repaintSnapshot(state, 42, 7);
    expect(s.bufferRevision).toBe(42);
    expect(s.transientRevision).toBe(7);
    expect(s.viewportTop).toBe(3);
    expect(s.cursorLine).toBe(1);
    expect(s.cursorColumn).toBe(2);
    expect(s.statusMessage).toBe("msg");
  });

  test("#807 piece 2: the snapshot holds the popup at a point of the model BY VALUE, and a state without one gives the same text every time", () => {
    const state = (atPointPopup: unknown) => ({
      mode: "insert", viewportTop: 0, statusMessage: "", cursorPosition: { line: 0, column: 0 },
      flashSpans: undefined, ghostText: undefined, atPointPopup,
    }) as unknown as Parameters<typeof repaintSnapshot>[0];
    expect(repaintSnapshot(state(undefined), 1, 1).popupJson).toBe("null");
    expect(repaintSnapshot(state(undefined), 9, 9).popupJson).toBe("null");
    const popup = { line: 1, column: 4, rows: [{ text: "buffer-line" }], current: 0, keys: [["C-n", "(x 0)"]] };
    expect(repaintSnapshot(state(popup), 1, 1).popupJson).toBe(JSON.stringify(popup));
    // the popup appears, the selection moves, the popup closes: each repaints although no counter moved and no cursor did
    expect(shouldRepaint(repaintSnapshot(state(undefined), 1, 1), repaintSnapshot(state(popup), 1, 1))).toBe(true);
    expect(shouldRepaint(repaintSnapshot(state(popup), 1, 1), repaintSnapshot(state({ ...popup, current: 1 }), 1, 1))).toBe(true);
    expect(shouldRepaint(repaintSnapshot(state({ ...popup, current: 1 }), 1, 1), repaintSnapshot(state(undefined), 1, 1))).toBe(true);
    expect(shouldRepaint(repaintSnapshot(state(popup), 1, 1), repaintSnapshot(state({ ...popup }), 1, 1))).toBe(false);
  });
});

describe("#318 — the reserved spinner row (codex r3: the buffer keeps its last line)", () => {
  const st = (over: Record<string, unknown>) => ({
    transientSegment: "| working…",
    mode: "normal",
    statusMessage: "",
    ...over,
  }) as Parameters<typeof spinnerRowReserved>[0];

  test("segment present in normal mode → row RESERVED (buffer shrinks by one)", () => {
    expect(spinnerRowReserved(st({}))).toBe(true);
  });

  test("a status message does NOT release the row (stable layout for the whole turn)", () => {
    expect(spinnerRowReserved(st({ statusMessage: "Fikra: approve?" }))).toBe(true);
  });

  test("command/mx modes and the minibuffer already own the bottom rows → no extra reservation", () => {
    expect(spinnerRowReserved(st({ mode: "command" }))).toBe(false);
    expect(spinnerRowReserved(st({ mode: "mx" }))).toBe(false);
    expect(spinnerRowReserved(st({ minibufferView: { prompt: "m:" } }))).toBe(false);
  });

  test("no segment → no reservation (the row returns to the buffer)", () => {
    expect(spinnerRowReserved(st({ transientSegment: undefined }))).toBe(false);
  });
});
