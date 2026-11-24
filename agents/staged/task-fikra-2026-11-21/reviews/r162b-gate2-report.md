VERDICT: PASS (independent-context review by the same model family — not a codex verdict)

r162b at HEAD (9b05cb6a). Claims 1–3 hold; round 1's F1 and F4 are closed. One new P2 (a cost regression), no P0/P1.

## Claims

1. HELD — both defences, and both needed.
   - Filter removed: the direct pin fails (4 kept for 1).
   - Old accessor with the filter kept: the replay witness fails with "string= requires string arguments". I rebuilt that mutant as a whole form, checked its paren balance against the committed file, and probed it: a malformed later entry and a non-list event throw, a normal lookup works.
   - Only `(stringp (car entry))` removed: same failure. Only the filter's `(stringp (car (car e)))` removed: the pin fails (2 for 1).
2. HELD — with the helper reverted to a bare `append-file` the witness fails (EISDIR); the writable path records.
3. HELD — the delta is the accessor, the reader and the provide list in event.tlisp, plus the two witnesses.

## A–D

**A. Held.** `42`, `"hello"`, `true`, `[[3,"x"],…]`: direct replay and rebuild do not throw; the rows before and after render.

**B. 37 line shapes and 9 trailing lines, none throws or blanks.**
- Dropped by the filter: `null`, `-0`, `1e400`, a 30-digit number, nested, empty, 1-element and 3-element arrays, `[]`, `{}`, blank, tab.
- Kept and harmless: duplicate keys (last wins), unicode escapes, `kind` as number, null, list or object, `"ok":null` (the emitters' real shape), `"summary":null`, CRLF, and nine malformed-LATER-entry forms — the row still renders.
- A BOM-prefixed object is dropped as unparseable (the JSON parser rejects it; pre-existing).
- Trailing line without its newline: a partial one is dropped by the completeness probe (I replicated its expression — it is not exported); a complete non-object one (`42`) is kept as a line, then dropped by the filter.
- Pre-existing: after an unterminated line the next emitted event is glued to it and lost.

**C. No real event is dropped.** `json-read-from-string` builds alists, never hashmaps (a null value is a 2-element pair; `{}` is nil), so the filter never sees a hashmap. Every real log on this machine — 8,601 files, 83,569 lines — old reader kept 83,135, new keeps 83,135, dropped 0. The emitters' 20 shapes: 20/20. A hashmap handed to the accessor in memory threw at ae0e9a68; it now reads as absent.

**D. Measurable — this is the P2.** The per-batch line-id walk (`fikra-thought-rebuild-line-ids`: every rebuild, and every rendered batch of the thread-routed emitter). Interleaved A/B, three rounds, min of 3, every variant derived from one text and run in one copy (the three edits reproduce the commit byte for byte):

| source | 1,000 lines | 6,000 lines |
|---|---|---|
| ae0e9a68 | 260–298 ms | 2.22–2.34 s |
| + filter | 292–322 ms | 2.45–2.61 s |
| + accessor | 321–339 ms | 2.63–2.73 s |
| HEAD | 338–357 ms | 2.67–2.69 s |

(The provide list alone is within noise.) That is +15–30% on the path: about two thirds from the accessor's extra `car` + `stringp` per scanned entry, one third from the filter. The turn-end replay shows no change (4,000 lines: 2.0–2.9 s at both commits). A native `alist-get` builtin would pay for totality and beat the old accessor.

## Findings

Reproduced, new:
- **F1 P2** — the cost in D.
- **F2 NIT** — three guards are unpinned: the accessor's `(if (listp event) …)` and the filter's `(= (length (car e)) 2)` and `(not (null e)`. Each removed alone, the three witnesses still pass. All three are redundant or invisible today.
- **F3 NIT** — the filter now drops an array-wrapped object (`[{"kind":…}]`) that the old reader kept; it rendered nothing before either.

Pre-existing, measured at both commits:
- **F4 P2** — each walk re-parses the whole log (0.35 s at 1,000 lines, 2.7 s at 6,000 at HEAD), and the whole-log replay is superlinear: 6,000 lines 3.5–4.4 s, 12,000 11 s, 24,000 28 s. The longest real log here is 6,007 lines.

## Not exercised

- The live daemon script (blocked).
- Real user logs: the corpus is suite output.
- A live emitter of hashmap events: I found none.

## Commands (all `--timeout 90000`)

- Probes and mutants ran in isolated copies only; the worktree's tracked files are untouched.
- HEAD, worktree: `fikra-event` 20/0, `fikra-replay` 10/0, `thought-deltas` 28/0, full `fikra-backend-ollama` 187 pass / 0 fail in 579 s (load 7–11).
- The other 23 fikra suites, one at a time: 331 pass / 0 fail.
- The three r162b witnesses on ae0e9a68 with HEAD's tests: 1 pass / 2 fail — the two new ones fail there because the helper and the reader were not exported; the behavioural check is the mutations.
- 9 mutants plus a control.
- Corpus of 8,601 logs.
- `bun run typecheck`: exit 0.

Cleanup: the isolated copies and every scratch file are removed; no process of mine is left.
