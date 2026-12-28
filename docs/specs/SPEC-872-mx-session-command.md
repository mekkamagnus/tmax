# SPEC-872 — `M-x` sees a command defined in the session: its cache is keyed on the names of the session too (#872)

Status: **landed** (2026-12-28): grade 9 at round 1 (glm-5.4[1m], 09:31 to 09:37) — C-1 to C-9 and C-12 MET; C-10
and C-11, deferred at the round, MET by the chain of the end `c1` (13 of 13 mutants killed; the full unit suite by
name against `f87d1ea52`: 20 as on main, 16 new, each green alone on both trees; the sweep with the one name the
sweep of main fails; the three typechecks at exit 0); four findings MINOR, fixed at the bar. The piece was rebased
once, on main `a54732f89`. The head that lands is the one this Status is committed on (RECORD, the Evidence).

The fixed part of a piece that goes through a grading loop. The history of the rounds is in the
record file: `RECORD-872-mx-session-command.md` beside this file. This file changes only when the goal, a
criterion, a decision, the census, a point under Open, a point under "Out of this piece" or
"Where the rest is" changes, or its Status. Rule: `rules/specs.md`.

## Goal

A command defined by an evaluation of the session — typed at the prompt of the REPL, run by `eval-buffer` or
`eval-defun`, by the init file, or sent by a client — is a candidate of `M-x` at the next `M-x`, with no module
loaded in between and no command to run. Today it is among the interactive callables and not among the candidates:
**the cache of `M-x` is keyed on the generation of the registry alone** ([#872](https://github.com/mekkamagnus/tmax/issues/872));
the completion at point had the same fault and was mended in #839 piece 3.

When the piece is landed:

- the cache of `M-x` is keyed on what a definition can change in its candidates: the generation of the registry, as
  before, AND the names of the session — the key the completion at point is keyed on. Read warm (neither moved) it
  answers the same list and builds nothing. (The keys bound to a command are a third fact of a candidate, which
  this key does not hold: under "Out of this piece".);
- whatever an evaluation binds at the top level, the candidates of `M-x` are the names of the interactive table: a
  new command, a function that becomes a command under its name, a command that is one no longer, a function of the
  session on the name of a command of a module;
- `session-defined-names` says of each name whether it is a command (its fourth key, `interactive`), because its
  three keys cannot tell a function that becomes a command under the same name and docstring;
- the order of the candidates is the order of today, and a user notices nothing but the command that is now there.

**Where the code lives.** `src/tlisp/core/commands/execute-extended-command.tlisp` (the key of the cache, its two
comments) and `src/editor/editor.ts` (`session-defined-names`: one key more in an entry). The completion at point
(`src/tlisp/core/completion/at-point.tlisp`) is not changed: it already asks the two facts.

## Decisions of the user

- 2026-12-17, 13:12 (the word of the user, the rule of the orders): **"Recommended options at once"** — a question
  no longer stops a piece: the tab posts the questions with their recommended options and goes on at once; the lead
  brings the questions to the user.
- 2026-12-28, 08:26 (the order of the lead for this tab, `MX872-ORDER.md`: four open points and the recommended
  options of the lead; the user decided nothing of them). The piece is built on each recommended option; they are
  under Open, Q-1, Q-3 and Q-4.

## Criteria

| ID | Criterion | Evidence |
|---|---|---|
| C-1 | A command defined by an evaluation of the session AFTER the cache of `M-x` was built is a candidate at the next refresh and at the next `M-x`, with no module loaded in between and nothing reset: by the primitives (the generation did not move; the candidates grew by that name) and by keys (`SPC ;`, the name, Enter runs the command). | `test/unit/mx-session-command-872.test.ts`, the rows `C-1` |
| C-2 | The cache is keyed on the generation of the registry AND the names of the session: read warm (neither moved) it answers the SAME list and builds nothing; it is built again when the generation moves (a module loads), when a name joins the session, and when the entry of a name changes (a function defined again); and it is read warm again after each. | the rows `C-2` |
| C-3 | Whatever an evaluation binds at the top level, the candidates of `M-x` at the next refresh are the names of the interactive table (`callable-command-details t`), in its order, the names `trt-` and `should-` left out: a new command (a bare declaration, a spec, a function object under a `defvar`); a function that becomes a command under the same name and docstring; a command that is one no longer; a function of the session on the name of a command of a module, with and without the declaration; a macro, a variable and a function without the declaration, which are no candidates. | the rows `C-3` |
| C-4 | Each entry of `session-defined-names` carries four keys: `name`, `documentation`, `callable` and `interactive` — `t` when the binding of the session under that name is a function that declared itself a command (the flag the table of the callables reads), `false` otherwise (as `callable` answers its no): for a function without the declaration, for a variable and for a macro; it changes when the function is defined again. | the rows `C-4`; `test/unit/repl-completion-839.test.ts`, its row `C-2 … each with the four keys` |
| C-5 | Through the REAL client: the REPL is opened by its keys, `M-x` is opened and closed by its keys (the cache is built; the row proves that the generation is the same at its two opens), a command is TYPED at the prompt and evaluated, `M-x` is opened by its keys again: the list of the prompt offers the command under the prefix typed, and Enter runs it. | `test/unit/mx-session-command-client-872.test.ts` |
| C-6 | Nothing else moves: the candidates of a fresh editor are those of main by name; their order is alphabetical as before; a module load still builds the cache again; the names of the test infrastructure stay out when they are defined at the prompt; the row of BUG-78 (the second refresh far cheaper than the first) and the `minibuffer` benchmark keep their floors. | the rows `C-6`; `test/unit/mx-completion-cache.test.ts`; `bench/tests/bench-rfc044.test.ts`; RECORD, M-8 and M-12 |
| C-7 | The manual says, where it tells `M-x`, that a command defined in the session is offered as soon as it is defined; the entry of `session-defined-names` in the reference says the fourth key; both are built. | the rows `C-7` (the sources and the built files) |
| C-8 | The decision is recorded: an ADR says what the key of the cache is, why the fourth key is there, and what it costs; its row is in the index of the ADRs. | the row `C-8`; `docs/adrs/index.md` |
| C-9 | The rows are SEEN red on a tree of main before the fix, and each red is read as the defect's. `(record)` | RECORD, M-13 and the Evidence |
| C-10 | The mutants of the list of the piece are killed by the rows. `(record)` | RECORD, the Evidence |
| C-11 | The three typechecks exit 0; the full unit suite is compared by name with the baseline of main `f87d1ea52`, and every name that is new runs alone on the branch and on a tree of main before it is called new. `(record)` | RECORD, the Evidence |
| C-12 | A lesson in `docs/learnings.md`: a cache is keyed on every fact its candidates are built from, and the key is read from the list of the things that can change it, never from the loads of one kind. | `docs/learnings.md`, its last section |

Every criterion has one ID that no round changes. A criterion that must change is changed in a
commit of its own that says why.

## The census of each class

Every member of each class by a search of the code on main `dcf100e97` (RECORD, M-11).

| Class | Count | Where the list comes from |
|---|---|---|
| The caches keyed on the generation of the registry | 2: the candidates of `M-x` (`execute-extended-command.tlisp`, `command-completion-refresh`); the table of the completion at point (`at-point.tlisp`, `completion-at-point-table`) | `rg -n 'module-registry-generation' src` — the primitive (`editor.ts`) and its two readers |
| The forms of the dialect that bind a name at the top level of the session | 3: `defun`, `defmacro`, `defvar` (`defconst`, `defcustom`, `defparameter`, `defalias`, `fset` and `set` are not in the dialect; `setq` on a name not bound is refused) | RECORD, M-4 A |
| The forms of the dialect that unbind a name | 0 | RECORD, M-3 |
| The readers of the private state of the cache of `M-x` | 1 file: `bench/completion-helpers.ts` reads `command-completion-cache-gen` and `command-completion-candidates`, and sets the generation to -1; used by `bench/micro-minibuffer.ts`, `bench/micro-heavy.ts` and `bench/tests/bench-rfc044.test.ts` | `rg -n 'command-completion-cache' --glob '!docs/**'` |
| The tests that call `command-completion-refresh` or `command-completion-table` | 3 files: `mx-completion-cache.test.ts`, `mx-interactive-only.test.ts`, `ts-commands-839.test.ts` (and `bench/tests/bench-rfc044.test.ts`, which is not in the unit suite) | `rg -l 'command-completion-refresh\|command-completion-table' test bench` |
| The readers of `session-defined-names` or of its entry | under `src/`: `editor.ts`, `at-point.tlisp`; under `test/`: 8 files — `repl-completion-839`, `word-completion-931`, `tlisp-repl-393`, `symbols-436`, `eval-435`, `list-library-438`, `special-forms-428`, `command-docstrings-429`; the two manuals | `rg -l 'session-defined-names' src test docs/tmax` |
| The frozen lists of the help a changed docstring can turn red | 3 files: `test/fixtures/help-428/pages-of-main.json`, `help-424/pages-of-main.json`, `help-429/callables-of-main.json` | `ls test/fixtures/help-42*` |
| The modules on disk, and those a fresh editor of the fixture has loaded | 188 and 153 (`editor/commands/messages` is among those not loaded: a row loads it to move the generation) | RECORD, M-9 |
| The benchmarks of the refresh of the cache | 2: `minibuffer` (the cache read warm, fifty times; its floor is 100 ms), `heavy-commands / completion-build` (the cache built; it reads the generation the cache was built at) | `bench/micro-minibuffer.ts`, `bench/micro-heavy.ts` |
| Mentions of #872 in the tree before the piece | 0 | `rg -n '#872'` |

## Open (proposals, until the user decides)

A point under Open is not a finding. "asks" marks a point whose answer changes the code or the
text: it is put to the user before round 1.

- **Q-1 (asks)** The key of the cache of `M-x` (the point 1 of the order). (a) the generation of the registry and
  the names of the session, as the completion at point reads them — two variables in each module, the two
  primitives give the key to both, and no callable is added; (b) one function that answers the key to the two
  modules (a callable more: its entry in the reference, the inventories, the frozen lists); (c) a counter of the
  definitions in the environment of TypeScript (a change in the evaluator; exact and cheap to read, and blind to
  nothing that goes through it — and a reader that binds the environment another way moves it not at all).
  Recommended: (a). State: open — built on (a).
- **Q-2 (asks)** The three keys of an entry of `session-defined-names` cannot tell a function that BECOMES a
  command under the same name and the same docstring: with the key of (a) alone, `(defun zz () 1)` then
  `(defun zz () (interactive) 1)` is still not a candidate of `M-x` until a module loads or another name joins
  (RECORD, M-3) — the defect of the issue, in a narrower case. (a) a fourth key, `interactive`, in each entry: one
  line in the primitive, and the two caches are exact; (b) the three keys alone, and the narrower case stays;
  (c) no cache: the table is built at every `M-x` (about 9 ms an open on this machine, RECORD, M-8), the two
  benchmarks of the cache go with it, and two records of decisions stand reversed (ADR-0212, ADR-0268).
  Recommended: (a). State: open — built on (a).
- **Q-3** The row of a command REMOVED (the point 3 of the order). The dialect has no form that unbinds a name
  (RECORD, M-3): a name defined by an evaluation never leaves the session. Recommended: the rows are "a command
  that no longer declares itself one" and "a function of the session on the name of a command of a module"; a way
  to unbind a name is out of this piece. State: open — built on it.
- **Q-4** The files of counts and the readers of the docstrings (the point 4 of the order). Recommended: they are
  not changed unless a measure says the key, the fourth key or a docstring makes one red; the record says why.
  State: open.
- **Q-5 (asks)** The manual. Recommended: one sentence in the section that tells `M-x`: a command defined in the
  session is offered as soon as it is defined. State: open — built on it.
- **Q-6 (asks)** The record of the decision. Recommended: a new ADR says the key and why; ADR-0212 stays as it was
  written (the records of decisions are not rewritten). State: open — built on it.

## Out of this piece

- **The dialect has no form that unbinds a name of the session** (`fmakunbound`, `makunbound`): a name defined by
  an evaluation is bound for the life of the editor. The lead files it.
- **The keys bound to a command are a third fact of a candidate, and the cache is not keyed on them** (finding 2 of
  round 1; RECORD, M-19): each entry of the interactive table carries `bindings`, read from the map of the keys,
  and the list of `M-x` shows them; `key-bind` and `key-unbind` at the prompt change that map and move neither fact
  of the key, so the list shows the old keys until the cache is built again (on main too). No cheap fact of the keys
  answers today (`key-bindings` builds the whole list): a counter of the bindings would be a primitive of its own,
  with its inventories. The lead files it.
- **The cost of `session-defined-names`** (RECORD, M-17): at each call it builds the map of all the exports of all
  the modules and scans the table of the documentation by name — a fixed cost whatever the count of names, paid
  at each open of `M-x` now, and at each ask of the completion at point since #839. The lead files it.
- The other items of the census of the REPL of #839; the history list of several lines (#892); the door that tells
  a module its prompt was cancelled (#893).
- ADR-0212 says a command defined by an evaluation will not appear in `M-x` until the next module load, and calls
  it acceptable: that sentence is no longer true after this piece. The record is not rewritten (Q-6).

## Where the rest is

- The record of the run: `RECORD-872-mx-session-command.md`.
- The order of the tab: `MX872-ORDER.md` (not committed).
- The evidence (logs, verdicts, coaches, the scripts of the rounds): `GRADE/872/` (not committed).
