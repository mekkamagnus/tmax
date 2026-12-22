/** #231: merge transient goggles flash spans over base (syntax) spans.
 * Shared by the capture-frame render path and the TUI client so the merge
 * logic (and its no-truncation guarantee) exists exactly once. */
import type { HighlightSpan, SpansByLine } from "../core/contracts/editor.ts";

/** Merge to max(base, flash) length — truncating to the flash's length would
 * drop syntax spans on every line below the flash region for its TTL. */
export function mergeFlashSpans(
  base: HighlightSpan[][] | undefined,
  flash: HighlightSpan[][] | undefined,
): HighlightSpan[][] | undefined {
  if (!flash) return base;
  const b = base ?? [];
  const len = Math.max(b.length, flash.length);
  const out: HighlightSpan[][] = [];
  for (let i = 0; i < len; i++) {
    // #840: a span of the flash is drawn over the spans with a face, which are cut around it
    out.push([...(b[i] ?? []), ...(flash[i] ?? []).map((span) => ({ ...span, overFaces: true }))]);
  }
  return out;
}

/** #840: merge the spans with a face OVER the base spans (the tokens), PROPERTY BY PROPERTY. Until #840
 * a face was under the tokens (`mergeUnderSpans`), and a tag of Markdown — a range with a face whose
 * style is a colour — standing on a heading, which is one token, was never drawn in its colour.
 * On the cells of a face a token is cut at the ends of the face and keeps what the face sets none
 * of: a token with a colour and the bold under a face with a colour alone is drawn in the colour of
 * the face and bold. The cells of a face that no token styles take the face alone. A cell in two
 * faces takes the first by the order of the start. The flash of a range (`overFaces`) stays over
 * the faces: a face is cut around it, as every face was around every token. The spans under (the
 * selected cells, the matches) are not touched: they are added after, by the renderer. */
export function mergeFacesOverSpans(
  base: HighlightSpan[][] | undefined,
  faces: SpansByLine | undefined,
): HighlightSpan[][] | undefined {
  if (!faces) return base;
  const out: HighlightSpan[][] = [];
  for (const lineText of Object.keys(base ?? {})) out[Number(lineText)] = base![Number(lineText) as keyof typeof base]!;
  for (const lineText of Object.keys(faces)) {
    const i = Number(lineText);
    const mine = [...(faces[i] ?? [])].sort((x, y) => x.start - y.start);
    const pieces: HighlightSpan[] = [];
    const flash = (out[i] ?? []).filter((span) => span.overFaces);
    // every token, cut at the start and at the end of each face; the part inside a face carries both styles
    for (const token of (out[i] ?? []).filter((span) => !span.overFaces)) {
      let from = token.start;
      for (const face of mine) {
        if (face.end <= from || face.start >= token.end) continue;
        if (face.start > from) pieces.push({ ...token, start: from, end: Math.min(face.start, token.end) });
        const start = Math.max(from, face.start);
        const end = Math.min(face.end, token.end);
        if (start < end) pieces.push({ ...token, start, end, style: { ...token.style, ...face.style }, face: face.face });
        from = end;
        if (from >= token.end) break;
      }
      if (from < token.end) pieces.push({ ...token, start: from });
    }
    // the cells of a face that neither a piece nor the flash styles: the face alone
    const taken = [...pieces, ...flash].map((piece) => [piece.start, piece.end] as [number, number]).sort((x, y) => x[0] - y[0]);
    for (const face of mine) {
      let from = face.start;
      for (const [start, end] of taken) {
        if (end <= from || start >= face.end) continue;
        if (start > from) pieces.push({ ...face, start: from, end: start });
        from = Math.max(from, end);
        if (from >= face.end) break;
      }
      if (from < face.end) pieces.push({ ...face, start: from });
    }
    out[i] = [...pieces, ...flash];
  }
  return out;
}

/** SPEC-423: merge the spans UNDER the base spans: the tokens of the lines a buffer declares in a
 * language (under the tokens of its file, so that on every cell where both have one the token of
 * the file is drawn). The spans with a face are merged over the tokens (`mergeFacesOverSpans`). A row
 * styles a cell with the first span that holds it (`applyHighlights` sorts by the start), so a
 * wide face would hide the tokens inside it. Each span under is cut around the cells a base span
 * styles: what is under is drawn on the cells nothing else styles. The base is an array by line;
 * `under` has a key for each line that has a span only, and a line of it beyond the base makes
 * the result longer. The base is copied line by line, by the lines that have a span (never by
 * walking to its last index): the base may be the result of a merge whose lines with a span are
 * far down a buffer, and a copy that walked to its last index would cost the lines before them at
 * every frame (SPEC-423). With no span under, the base is returned as it is. */
export function mergeUnderSpans(
  base: HighlightSpan[][] | undefined,
  under: SpansByLine | undefined,
): HighlightSpan[][] | undefined {
  if (!under) return base;
  const out: HighlightSpan[][] = [];
  for (const lineText of Object.keys(base ?? {})) out[Number(lineText)] = base![Number(lineText) as keyof typeof base]!;
  for (const lineText of Object.keys(under)) {
    const i = Number(lineText);
    const taken = [...(out[i] ?? [])].map((s) => [s.start, s.end] as [number, number]).sort((x, y) => x[0] - y[0]);
    const pieces: HighlightSpan[] = [];
    for (const span of under[i] ?? []) {
      let from = span.start;
      for (const [start, end] of taken) {
        if (end <= from || start >= span.end) continue;
        if (start > from) pieces.push({ ...span, start: from, end: start });
        from = Math.max(from, end);
        if (from >= span.end) break;
      }
      if (from < span.end) pieces.push({ ...span, start: from });
    }
    out[i] = [...(out[i] ?? []), ...pieces];
  }
  return out;
}
