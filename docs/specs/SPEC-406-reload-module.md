# SPEC-406 — A changed module loaded again into the running editor (#406; RFC-051)

**Status:** built 2026-12-13; **graded 9 of 10 at round 1** (glm-5.4[1m]); the six minor findings closed after the 9; the criteria of the record read twice (PASS). The key is PROPOSED still (question 3); the six questions wait for the user (under Open). Branch `issue-406`, from `main` `b24657ee`.
PROPOSED; the questions for the user are under "Questions" (six, posted before round 1; each is built as
its first option). Branch `issue-406`, from `main` `b24657ee`.

## Goal

A module file that changed can be **loaded again into the running editor**: the new
definitions take effect at once, and the state of the instance is kept. The loop the
user wants is: edit the file, load it again, use it (the word of the user, 2026-11-30:
"A file, to count": a live change is for trying; it counts when it is in a file).

## What the issue asks (its six points, each a criterion below)

1. A module that is already loaded can be loaded again by name: from `tmax -e`, from
   the REPL buffer and from a file buffer (a key).
2. A function the module defines has its new definition at once.
3. The state is kept: a `defvar` keeps its value, buffers, modes and key bindings stay.
4. An error in the changed file is reported with its place, and the module keeps the
   definitions it had before.
5. It works from the source and with the binary (say what the binary needs).
6. `*Messages*` names the module and the time.

## Measured before the code (`GRADE/406/probe-before.log`, on `c57c45ac`)

- **P1, P2.** A module is loaded; its file changes; `(require-module "probe406")` again answers
  nil and the function is the one of before (1, not 2).
- **P3.** A module whose first load failed is `failed`; the file is repaired; `require-module`
  again answers "did not finish loading", and the module stays `failed`.
- **P4.** An environment that is a bare child of the environment of a module: a `set` there
  reaches the parent (the live one: `n` became 2). A child that begins with a COPY of the
  bindings: the write stays in the copy (the live one keeps 2, the copy has 3).
- **P5.** `defvar` defines unconditionally: `(defvar n 1)`, `(setq n 9)`, `(defvar n 2)` gives 2.
- **P6.** `log-message` writes a line in `*Messages*` and the status line.
- **After the first rows were written (`GRADE/406/probe-modified.log`, the code of `main`):**
  `buffer-modified-p` answers ONE flag of the editor, not a flag of the buffer that is current. A
  change in a buffer, then a switch to a buffer that was not changed: that buffer answers `t`; in
  the list of the buffers (`buffer-list-details`) the flag of that buffer is nil.

## What exists, read in the code (2026-12-13, `b24657ee`)

- **A second load does nothing.** `defmodule` returns at once when a record of that
  name is in the registry, whatever its state (`src/tlisp/evaluator/module-forms.ts`).
  A module whose load FAILED never recovers.
- **Every definition replaces.** `defvar` evaluates its value and defines it
  unconditionally; `defun`, `defmacro`, `key-bind` and `major-mode-register` replace too.
- **The registry has no way to drop or to replace a module.** A record is replaced
  only by a new `register` (`src/tlisp/module-registry.ts`), which makes a new
  record and moves the generation (the cache of M-x and the index of the exports
  follow it).
- **Who holds what.** Key bindings, the imports of other modules, M-x and the
  resolver of a command hold NAMES, looked up when used. A function VALUE given to a
  hook, and the environment a function closes over, are held as they are.
- **A module is loaded through the loader** (`src/tlisp/module-loader.ts`): the text
  is read from the embedded assets first, then from the core root, then from the
  working folder, `TLISP_PATH` and the roots of packages. The editor passes its core
  root only (`src/editor/editor.ts`). The record keeps the path and the exact
  text that was loaded.
- **In the binary** the core root is `/$bunfs/root/core`, read-only, fixed at build.
- No test pinned "a second load loads nothing" (R-9 pins it now).

## The design

### One primitive, one command, one key

- **`(module-reload NAME [PATH])`**, a primitive of TypeScript, in
  `src/editor/api/module-ops.ts`. It answers a hashmap, as `editor-eval-tlisp` does:
  `{ok t, name, path}` or `{ok nil, name, error, diagnostic}`. An error of the file is
  an answer, never a throw; only a wrong shape of the arguments is an error of the
  primitive. T-Lisp cannot do this itself: it needs the registry, the environment of
  the module and the loader.
- **`(reload-module NAME [PATH])`**, a command of T-Lisp
  (`src/tlisp/core/commands/reload.tlisp`): calls the primitive. On success it writes
  one line to `*Messages*` and to the status line (`log-message`) and answers `t`; on
  failure it signals the error, with its place in the message. With NAME nil it does
  what the key does (M-x `reload-module` in a T-Lisp file buffer).
- **`SPC l r`** (*proposed*), the normal mode of a buffer whose major mode is `lisp`:
  `reload-module-of-file`, which loads the module that the file of the buffer declares
  again, from the file as it is saved. A buffer of another major mode, a buffer without
  a file and a buffer with changes that are not saved are refused; the status line says
  why. A failure of the file is written to `*Messages*` with its place. The family
  `SPC l` (Lisp) has `SPC l l` (#393) and nothing else.

### What the primitive does, in order

1. **The module must be in the registry**, loaded or failed. A module never loaded is
   refused (`require-module` is for it); a module that is being loaded is refused (a
   cycle), and so is a reload that the body of the module itself asks while that module
   is being reloaded.
2. **The text.** PATH when it is given. Else the path the module was loaded from, when
   that is a file on the disk (not `<embedded:…>`, not under `/$bunfs`). Else the first
   file of that name that the loader's own search finds on the disk, in the order of the
   loader: the core root, the working folder, `TLISP_PATH`, the roots of packages and of
   the user. When there is none: refused, and the message names where the module was
   loaded from and every path that was looked at. The candidates are ONE list, shared by
   the loader and by the reload (`moduleCandidates`).
3. **The file must declare the module.** The name is the one the loader takes for a file
   (the first `defmodule` of the text). NAME given and another name declared: refused.
   NAME nil: the module is the one the file declares, and it must be in the registry.
   A file that declares no module, or that does not read: refused. In each case nothing
   changes.
4. **The reload is staged.** The body of the `defmodule` is evaluated in a NEW environment
   that is a child of the environment of the module and **begins with a copy of every
   binding of the module**. So a form of the body reads what the module had until the
   file defines the name again, and nothing it writes reaches the module that lives (P4:
   a bare child would write the live one). `defmodule` evaluates its body there and
   registers nothing (`ModuleReloadStage`).
5. **`defvar` keeps its value** in a staging: when the name is bound in the staging
   itself — which is the module's own binding, since the staging began with its copy —
   the value expression is NOT evaluated and the binding stays (the rule of `defvar` in
   Emacs; P5). The docstring is written again. A name bound only above the module (a
   builtin) is defined there as at a first load.
6. **An error** (a form of the body fails, or the file does not parse): the staging is
   dropped AND EMPTIED. The module keeps its definitions, its exports, its path, its
   text and its record: the record is the SAME object, the generation does not move. The
   error is answered with its place (the file, the line and the column). A function VALUE
   of the body that went into the editor before the failing form (a hook, a timer, a
   process filter) holds that staging: emptied, it reads and writes the table of the
   module and calls the definitions of before, as such a value does after a first load
   that fails.
7. **On success the staging is FOLDED into the environment of the module**: every
   binding goes into the table of that environment, and the staging is then EMPTIED.
   The environment of the module stays the same object. So every closure of the module,
   from whichever load, reads and writes ONE table: a function value held from before
   the reload (a hook) calls the new definition of its sibling and sees the same
   variables; a value held from the reload before sees the reload after it (the
   staging of the first is empty, and falls through to the table). The imports and the
   docstrings of the variables are those of the new file. The record is registered again
   with the new exports, the new path and the new text: the generation moves, so the
   cache of M-x and the index of the exports are built again.
8. A name the new file no longer defines stays bound in the environment of the module
   and is no longer exported: a qualified call fails; a function of the module calls it
   still.
9. Forms outside the `defmodule` in the file are evaluated in the global environment as
   at the first load; they are not staged (see the limit below).

### What a reload keeps and what it replaces

| Kept (the state of the instance) | Replaced (what the file defines) |
|---|---|
| the value of every `defvar` of the module | every `defun` and `defmacro` the file defines |
| a variable changed with `setq` since the first load | the imports (`require-module`) and the exports (`export`) |
| the buffers, the mode that is current, the major mode of each buffer | the path and the text of the record |
| a key bound before, by the module or by the user | the docstring of every `defvar` |

### The limit of a reload that fails (question 6, built as A)

The staging holds what the body defines. What the body **writes into the editor through a
primitive** is not taken back, as at a first load that fails: a key the body bound before the
failing form (`key-bind`) stays bound, and runs the definition of before by its name; a mode is
registered again; a hook that received a function VALUE at load holds that value and the new one
after a reload; a form outside the `defmodule` ran in the global environment. A `setq` of the body
INSIDE the `defmodule` is not in the module after the failure (the staging held it). A
`(provide "x")` of the body before the failing form stays in the features of the registry. A function
value of the body that went into the editor stays there too, and reads the module as it was (step 6).

### With the binary

The core modules are in the binary, read-only. A changed CORE module can be loaded
again only from a file on the disk: `(reload-module "editor/commands/x" "/path/x.tlisp")`,
or `SPC l r` in the buffer of that file (the path of the buffer is the path given). After
each start of the daemon the binary loads its own text again: the reload is to be done
again, until the binary is rebuilt.

## Completion Criteria

Each is checked by a row of `test/unit/reload-module-406.test.ts` whose title begins with the
criterion, unless said.

- [x] **R-1.** A module loaded, its file changed on disk: it is loaded again by the three
      doors: the call the `eval` request of the daemon makes (`interpreter.execute`), the
      prompt of the REPL, and the key `SPC l r` in the buffer of the file, opened as a user
      opens it.
- [x] **R-2.** A function has its new definition at once. The proof of the issue: a command
      redefined in its file, the file reloaded, the command called by the KEY it was bound
      to before the reload.
- [x] **R-3.** The state is kept: a `defvar` keeps its value and its expression is not
      evaluated again (two defvars whose expression counts: the count stays 2), a variable
      changed by a function since the first load keeps its value, the buffers, the major
      mode of a buffer and a key bound by the user before are there.
- [x] **R-4.** A form of the body that fails is answered with its place (the file, the line,
      the column), and the module keeps what it had: the definitions (a defun before the
      failing form is not in effect), a write of the body before the failing form, the
      exports, the path, the text, the record (the same object) and the generation. The
      command signals the error with its place. A file that does not read is an answer, and
      the module is as it was. A module whose first load failed can be loaded again, and
      then is loaded. The limit (the keys the body bound) is a row of its own.
- [x] **R-5.** The text is found by the rule of step 2: the path given; the path of the
      record when it is a file on the disk; else the search. A module with no file on the
      disk (loaded from an embedded asset or from the core root of a binary) is refused, and
      the message names where it was loaded from and every path that was looked at. With a
      path given, such a module is loaded again from that file, and from then on that file
      is the path of the record. A file that declares another module, or no module, or a
      module that is not loaded: refused, and nothing changes.
- [x] **R-6.** `*Messages*` holds ONE line for one reload: under the time of the editor
      (every line of the buffer carries `YYYY-MM-DD HH:MM:SS`), the module and the path;
      the status line shows the same text. A failure holds the module, the error and its
      place.
- [x] **R-7.** A name the new file no longer defines: bound in the module (a function of the
      module calls it still), not exported (a qualified call fails).
- [x] **R-8.** The generation of the registry moves; another module that imported this one
      calls the new definition by the qualified name and by the bare name; a function value
      held from before the reload calls the new definition of its sibling and reads and
      writes the same variables; a value held from the reload before sees the reload after it.
- [x] **R-9.** `require-module` does not change: a second call loads nothing although the file
      changed (a pin: it held before this piece); a module never loaded is refused by
      `reload-module`; a reload asked while the module is being loaded is refused, and that
      first load ends well.
- [x] **R-10.** The key: `SPC l r` in a buffer whose major mode is `lisp` and whose file
      declares a module (R-1). In a buffer of another major mode, in the REPL, in a buffer
      without a file and in a buffer with changes that are not saved, it does nothing and the
      status line says why (question 2). A change left in another buffer does not refuse the
      buffer of the file. M-x `reload-module` without a name loads the module of the file.
- [x] **R-11.** Every name the piece adds to the callables has a docstring: the two commands
      and the primitive; the inventory of the primitives is refrozen (466 → 467); the
      typecheck is clean in the four projects.
- [x] **R-12.** The red first: each row fails on the code before; a mutation of
      each rule (the staging, the kept `defvar`, the fold into one table, the refusal of
      another name, the record kept on a failure, the gate of the key) is seen by a row.
- [x] **R-13.** The full unit suite once and the sweep once, at the end, behind the
      gate: the failures are exactly the known set, or are proved on `main`. (Judged at
      the chain of the end, once.)

## Where each criterion is checked

Every row is in `test/unit/reload-module-406.test.ts`; the title of a row begins with the criteria it
checks and is the list of its assertions.

| Criterion | Row (the first words of its title) | What it proves |
|---|---|---|
| R-1 | "R-1, R-2, R-3, R-6: SPC l r in the buffer of a T-Lisp file loads the file again …" | the key, in a buffer opened from the file as a user opens it |
| R-1 | "R-1: by the call the eval request of the daemon makes, and typed at the prompt of the REPL …" | `interpreter.execute` (the call of `handlers/editing.ts`); the prompt |
| R-2 | the first row | a command redefined in its file, called by the key Q bound before the reload |
| R-3 | the first row | the defvars, a variable changed by a function, the buffers, the major mode, a key bound by the user |
| R-4 | "R-4: a form of the body that fails …" | the place; the record of before (the same object); the signal; a file that does not read |
| R-4 | "R-4: the limit of a reload that fails …" | the keys the body bound |
| R-4 | "R-4: the limit of a reload that fails, for a function value of the body that went into the editor …" | the staging emptied when it is dropped (round 1, finding 3) |
| R-4 | "R-4: a file that does not parse …" | the message of the reader and its place (round 1, finding 4) |
| R-4 | "R-4: a module whose first load failed …" | the recovery |
| R-5 | "R-5: the text is found by one rule …" | the path given; the path of the record; the search |
| R-5 | "R-5: a module with no file on the disk …" | the refusal and its message; the path given; the record registered again from a file the search cannot find (round 1, finding 2) |
| R-5, R-9 | "R-5, R-9: a file that declares another module, or no module …" | step 3 |
| R-6 | the first row; the last words of the row of R-10 | one line under the time; the status line; a failure with its place |
| R-7 | "R-7: a name the new file no longer defines …" | bound, not exported |
| R-8 | "R-8: the generation of the registry moves by one …" | the cache, the imports, a value held from before |
| R-8 | "R-8: a function value held from the reload before …" | two reloads |
| R-9 | "R-9: require-module does not change …"; the row of a failed first load | the pin, the refusals (at the first load and during a reload: round 1, finding 5) |
| R-10 | "R-10: the key in a buffer of another major mode …" | the four refusals; M-x `reload-module` by its keys, without a name (round 1, finding 4); the failure |
| R-11 | "R-11: each of the two commands and the primitive …"; the inventories (the census H) | the docstrings |

Through a real daemon: the playbook of the sweep, `tmax-use/playbooks/reload-module.yaml` (the key,
`require-module` again, the proof by a key, the state kept, a file that fails, `*Messages*`, the eval
request of the daemon, the prompt of the REPL, the refusal of a buffer with changes that are not saved;
it passes alone: `GRADE/406/playbook-alone-3.log`).

R-12: `GRADE/406/red-1.log` (the fourteen rows on `c57c45ac`: 0 pass, 14 fail) and the eleven
mutations (`GRADE/406/mutations-2.md`, the log of each under `GRADE/406/mutation-<rule>.log`): each rule
turned off in one place is seen by a row. R-13: the logs of the chain, `GRADE/406/full-unit-<tag>.log`
and `sweep-<tag>.log`, read once by `GRADE/406/evidence.ts` into `GRADE/406/end-<tag>.md`.

## The keys

| Key | Where | What it does | |
|---|---|---|---|
| `SPC l r` | the normal mode, in a buffer whose major mode is `lisp` | load the module that the file of the buffer declares again, from the file as it is saved; `*Messages*` names the module and the path, under the time | proposed |
| `(reload-module "name" ["path"])` | the prompt of the REPL, `tmax -e`, any T-Lisp code | the same, by name | the issue |
| `M-x reload-module` | a buffer whose major mode is `lisp` | with no name: the module of the file of the buffer | the issue |

## Out of this issue

Saving the state of the instance; an undo of a reload; the pause of the debugger; a
file watched for its changes; a binary that loads its core modules from a source tree.

## Questions for the user (posted 2026-12-13 about 03:50 as `REPL: QUESTIONS FOR THE USER 406`; each is built as its first option until answered)

1. **A `defvar` in a reloaded file.** A (built): it keeps its value; the expression
   is not evaluated again. B: the file's value is taken when the text of the `defvar`
   changed.
2. **The key and a buffer with changes that are not saved.** A (built): the key is
   refused with a message that says to save first ("a file, to count"). B: the buffer's
   text is what is loaded again.
3. **The key.** A (built, proposed): `SPC l r`.
4. **A name the new file no longer defines.** A (built): it stays bound in the module
   and is not exported. B: it is removed from the module.
5. **The binary.** A (built): a changed module is loaded again from a file on the
   disk, by an explicit path or by the search, and again after each start of the
   daemon until the binary is rebuilt. B: this piece also gives the binary a root of
   T-Lisp files on the disk (a decision of the build).
6. **A reload that fails, and what the body wrote into the editor before the failing
   form.** A (built): those writes stay, as at a first load that fails (the limit above,
   with a row). B: they are taken back (a transaction over the keymaps, the modes and
   the hooks).

The time in `*Messages*` is the one every line of that buffer carries; T-Lisp has no primitive of
the local time, and none is added for this.

## Open (proposals, until the user decides; a point here is no finding)

1. A reload is one module. A module that requires the reloaded one keeps the imports
   it recorded: nothing else is loaded again.
2. What a reload costs: the staging evaluates the body of the module once, and the
   bindings are copied twice (into the staging, then into the module).
3. The text of a file is parsed once per (origin, module, text) by the interpreter and the
   parse is shared (`parseProgramCached`): a file loaded again from ANOTHER path with the
   SAME text as before is evaluated under the spans of the first path. A form that fails
   in it names the first path. The rule of the interpreter (`src/tlisp/interpreter.ts`), not
   of this piece.
4. The six questions for the user, above. The twelve hours after the post passed at 15:50 on
   2026-12-13 without an answer: no answer is no decision. Each point stays built as its first
   option and stays here until the user decides.

## Seen, not of #406 (to tell the lead)

- **`buffer-modified-p` is one flag of the editor.** It reads `model.bufferModified`
  (`src/editor/api/buffer-ops.ts`), which a change sets and a switch of buffer does not
  clear: after a change in a buffer, a buffer that was not changed answers `t`
  (`GRADE/406/probe-modified.log`: three ways of making the second buffer give the same answer).
  The flag of ONE buffer is in the list of the buffers (`buffer-list-details`, `modified` of the
  entry whose `current` is true: the metadata of the buffers), and that is what the key asks — on
  the real daemon too (the playbook of the sweep, its last three steps). The comment of `kill-buffer`
  (`src/tlisp/core/commands/buffers.tlisp`) assumes the flag is one a buffer.

## The census

The census of each class the piece touches (the doors of the text of a module, the branches of
`defmodule`, the forms that define, the readers of the environment and of the record, the keys of
`SPC l`, the names added, what a body writes through a primitive, the tests of earlier pieces) is
`GRADE/406/census.md`, one line by member.

<!-- CENSUS:BEGIN (written by GRADE/406/census-to-spec.ts from GRADE/406/census.md) -->
## A. Every door through which the text of a module is evaluated

| # | Where | What it does with the change | Closed by |
|---|---|---|---|
| A1 | `src/tlisp/module-loader.ts` `createModuleLoader` → `loadSource` (`interpreter.execute(source, undefined, revision)`) | the first load, by `require-module`: `ctx.moduleReload` is null there, so `defmodule` takes its road of before | R-9 "require-module does not change"; the suites of the modules (`module-system`, the two of the boundaries) |
| A2 | `src/tlisp/module-loader.ts` `createModuleReloader` → `reloadModuleSource` (`src/tlisp/module-reload.ts`) | the reload: the one door that stages | R-1 to R-9 |
| A3 | `src/tlisp/module-loader-standalone.ts` (`interpreter.execute(source)`) | the profile `tlisp` alone: it has no editor and no reload | none: out of the piece (the issue is the running editor) |
| A4 | `src/editor/runtime/binding-runtime.ts` (`evalCode`: the bindings, the keymaps, the init file) | forms in the global environment; a `defmodule` there takes the road of before | none: no change (`evalDefmoduleForm` without a stage) |
| A5 | `src/editor/runtime/plugin-runtime.ts` (`evalCode` of a plugin) | as A4 | none |
| A6 | `src/server/rpc/handlers/editing.ts` (`interpreter.execute(code)`: the `eval` request) | the door of `tmax -e`: it calls `reload-module` | R-1 "by the call the eval request of the daemon makes" |
| A7 | `src/editor/api/eval-ops.ts` `editor-eval-tlisp` (the REPL, `SPC l l`) | the door of the prompt: it calls `reload-module` | R-1, the same row |
| A8 | `src/tlisp/library.ts` (the library written in T-Lisp) | loaded before any name of the editor exists | none |
| A9 | `src/editor/api/load-ops.ts` (`load`: `evalTlisp(content)` of a file) | a file evaluated by `load`: its forms outside a `defmodule` run in the global environment, and the `defmodule` of a module that is registered returns at once. Nothing is loaded again, as before this piece | none: no change (round 1, finding 1) |
| A10 | `src/editor/mode-loader.ts` (`evalTlisp(source)` of a file) | as A9 | none: no change (round 1, finding 1) |
| A11 | `src/tlisp/cli.ts` (`runEval`: `tlisp -e`, the profile alone) | as A9 | none: no change (round 1, finding 1) |

## B. Every branch of `defmodule` (`src/tlisp/evaluator/module-forms.ts`)

| # | Where | What | Closed by |
|---|---|---|---|
| B1 | `:215` the staging of a reload is looked for by the name of the module | the `defmodule` of a reload evaluates its body in the staging | every row of a reload that succeeds |
| B2 | `:218` a module that is registered is left alone (`!reload && resolve(name)`) | a second `require-module` loads nothing; a reload passes | R-9; R-1 |
| B3 | `:223-227` the environment of the body: the staging, or a new child of the builtins | where the definitions go | R-8 (a value held from before) |
| B4 | `:278` a form of the body that fails: `setFailed` only at a first load | a failed reload marks nothing | R-4 (the record of before: state, exports, path, text) |
| B5 | `:264` `require-module` inside the body, evaluated in the staging | the imports of the new file | R-8 (another module that imported this one; the import of `caller406` is read at each call) |
| B6 | `:304-307` the end: the exports and `done` to the reload, or `register` | the record is made by the reload, from its path | R-8 (the generation moves); R-5 (the path of the record) |

## C. Every form that defines a name in the environment of a module

| # | Where | What it does in a staging | Closed by |
|---|---|---|---|
| C1 | `src/tlisp/evaluator.ts` `defun` (`env.define`, `:1598`) | replaces the binding | R-2 (the new definition by its key) |
| C2 | `src/tlisp/evaluator.ts` `defmacro` (`env.define`, `:1999`) | replaces the binding | no row of its own: the same line as `defun`; no macro is in the module of the rows |
| C3 | `src/tlisp/evaluator.ts` `defvar` (`:2354-2366`): the value is KEPT when the name is bound in the staging itself | the expression is not evaluated again; a name bound only above (a builtin) is defined as at a first load | R-3 (`loads406` stays 2; `mod406-count` keeps 1) |
| C4 | the docstring of a `defvar` (`:2374`) | written again, also when the value is kept | no row of its own: the pages of the variables are those of SPEC-425 (their suite) |

## D. Every reader of the environment of a module and of its record

| # | Where | What it reads | Closed by |
|---|---|---|---|
| D1 | `src/tlisp/evaluator.ts` `evalSymbol` (`:707`, `:724`, `:743`): a qualified name, a name imported | `record.env.lookup` at each call: the record of the registry | R-8 (another module calls the new definition); R-7 |
| D2 | `src/tlisp/stdlib.ts` (`funcall` by a name, `:303`) | the same | R-8 (`funcall held406-value`) |
| D3 | `src/tlisp/evaluator.ts` `currentModuleNameForEnv` (`:805`) and `module-forms.ts` (`:150`, `:199`) | the identity of an environment in the chain: the staging is a CHILD of the environment of the module | no row of its own: the staging is made a child in `reloadModuleSource`; `(current-module)` is not changed by it |
| D4 | `src/editor/editor.ts` (`:2302-2304`: the module that defines a name that is not exported) | `record.env.bindings` by identity | no row: it reads the record, which is registered again |
| D5 | `src/editor/api/describe-ops.ts` (`:484`, `:494`, `:540`): the page of a function, of a variable | `record.env.bindings`, `variableDocstrings` | the suites of the help (SPEC-424, 425, 428, 429, 445, 448) |
| D6 | `src/editor/api/module-ops.ts` `module-lookup` (`:71`), `module-exports`, `describe-module` (`:91`) | `record.env`, `record.exports`, `record.sourcePath` | every row through `(module-exports …)`; R-5 |
| D7 | `src/tlisp/module-registry.ts` `listExports` (the cache by the generation) | the values of the exports, read again when the generation moves | R-8 (a bare name from another module: the cache must be built again) |
| D8 | `src/editor/editor.ts` `help-source-location` (`:1761`), `help-symbol-references` (`:1791`) | read the file at `record.sourcePath` | no row: they read the record, whose path is that of the reload |

## E. Every key of the family `SPC l`

| # | Where | What |
|---|---|---|
| E1 | `src/tlisp/core/commands/tlisp-repl.tlisp` (`SPC l l`) | the form at the cursor, evaluated in the running editor (#393) |
| E2 | `src/tlisp/core/commands/reload.tlisp` (`SPC l r`) | the module of the file, loaded again (#406, proposed) |

The two are bound in the normal mode; each refuses a buffer whose major mode is not `lisp`.

## F. Every name the piece adds

| # | Name | Kind | Its docstring |
|---|---|---|---|
| F1 | `module-reload` | a primitive of TypeScript (`src/editor/api/module-ops.ts`) | the table (`src/editor/api/documentation.ts`); `apropos` says that there is none (SPEC-429, section 5; #467) |
| F2 | `reload-module` | a command of T-Lisp, exported | its own |
| F3 | `reload-module-of-file` | a command of T-Lisp, exported | its own |
| F4 | `reload--file`, `reload--name`, `reload--line`, `reload--modified-p`, `reload--log` | functions of T-Lisp, not exported | none needed: they are not callables (not in the list of M-x) |

The row: "R-11: every name the piece adds to the callables has a docstring". The inventories: `.chore44-baseline/api-names-static.txt` (466 → 467), the count of `test/unit/editor-api-registry.test.ts`, the lists of `test/unit/command-docstrings-429.test.ts`.

## G. What the body of a module writes into the editor through a primitive (the class of question 6: it is not taken back when the reload fails)

| # | Where | What stays after a failed reload | Closed by |
|---|---|---|---|
| G1 | `key-bind` (`src/editor/editor.ts`) | a key the body bound before the failing form | R-4, the row of the limit: the key stays bound and runs the definition of before |
| G2 | `major-mode-register`, the minor modes | the mode is registered again | the limit, written in the spec; no row: the same primitive class as G1 |
| G3 | `add-hook` with a function VALUE at load | the list of the hook holds the value of before AND the new one | the limit, written in the spec; no row: no module of the core adds a hook at its load (a search: none) |
| G4 | `provide`, a `setq` or a `defvar` in the global environment (a form outside the `defmodule`) | as at a first load: those forms run before the staging | the limit, written in the spec |
| G5 | `require-module` of another module inside the body | that module is loaded when it was not | as at a first load; no row |
| G6 | a `setq` of the body INSIDE the `defmodule` | NOT in the module after a failure: the staging holds the write | R-4 (`mod406-count` is not 99) |
| G7 | `provide` (`src/tlisp/evaluator/module-forms.ts`) | the feature is in the registry of the features, also when the reload fails after it | the limit, written in the spec (round 1, finding 3) |
| G8 | a function VALUE of the body given to the editor before the failing form (a hook, a timer, a process filter) | the value stays in the editor; the staging it holds is EMPTIED when the staging is dropped, so it reads and writes the table of the module and calls the definitions of before | R-4, the row of the limit for a function value (round 1, finding 3) |

## H. Every test of an earlier piece that counts the names or pins a page this piece changes

| # | Test | What it counts | This piece |
|---|---|---|---|
| H1 | `test/unit/chore44-baseline-inventory.test.ts`, `.chore44-baseline/api-names-static.txt` | the names of the API (466) | 467: `module-reload` |
| H2 | `test/unit/editor-api-registry.test.ts` | the same count | 467 |
| H3 | `test/unit/command-docstrings-429.test.ts` | the commands (254) and the callables | the two commands; the callables and these three |
| H4 | `test/unit/special-forms-428.test.ts` (S-3, S-8) | the commands and the callables of the table; the pages of `apropos` for a word | as each row says after the run |
| H5 | `test/unit/help-text-424.test.ts` (H-3), `test/unit/variable-page-425.test.ts` (V-8) | the page of `key-bind`: its references name the modules that use it | the module of the reload uses `key-bind` too |
| H6 | `test/unit/tlisp-repl-393.test.ts`, `fixed-lines-393.test.ts` | the REPL | nothing: the change touches none of it (the suites run in the chain) |

A test of an earlier piece keeps its exact counts, raised by the names of this piece (finding 5 of the review of #393).
<!-- CENSUS:END -->

## The record of the checks on `e8819393` (the build, before round 1)

The criteria are ticked as BUILT, each by its row; none is graded yet.

R-13 — the record of the chain of the end, on `e8819393` (each log names this head):
- The typecheck is clean in the four projects (`GRADE/406/typecheck-1.log`).
- The full unit suite, once, behind the gate (`GRADE/406/full-unit-1.log`): 8120 pass, 19 fail, 433 files. The sixteen of #345 are exactly the known set (read from the record of #393). Outside them: "#374 on the current main — grading rounds 1 to 3: where a relative pat" (the row of #374 that takes the date in UTC, which fails every day between local midnight and 08:00, alone too (the record of #393: GRADE/393/issue-374-alone-final.log)); "SPEC-411 piece 1: --size WIDTHxHEIGHT for a capture > (unnamed)" (its file passes alone on this head (58 pass, 0 fail: capture-size-411-alone-1.log)); "Server observability > status returns daemon metadata and no frames be" (its file passes alone on this head (5 pass, 0 fail: server-observability-alone-1.log)) — rows of tests on main, not of this piece.
- The sweep, once, behind the gate (`GRADE/406/sweep-1.log`): 62 passed, 2 failed (334.11s) — 62 PASS lines; the failures: playbooks/eval-27-eval-last-sexp-buffer.yaml, playbooks/eval-47-tabs-viewport-misc.yaml.
- The playbook of the piece passes alone (`GRADE/406/playbook-alone-1.log`).

R-12 — the red of the rows on the code before (`GRADE/406/red-1.log`, a worktree of `c57c45ac`: 0 pass,
14 fail) and the mutations: the eleven of the first chain (`GRADE/406/mutations-2.md`: the staging, the
copy in the staging, the kept `defvar`, a new table, a staging kept full, the refusal of another name, a
failure that marks the module, the record not registered again, the gate of the key, the name on a
failure, the search before the path of the record) and the two of the rules added after round 1
(`GRADE/406/mutations-3.md`: a staging kept on a failure; no guard on the reload a module asks while it
is being reloaded). Each rule turned off in one place is seen by a row. The origin of the load, named as
the loader names it after round 1 (finding 6), is read by no row: it is the `kind` of the source of a
diagnostic, and R-4 reads the file, the line and the column.

## The rounds

**Round 1 (2026-12-13, 15:55 to 16:00): 9 of 10 by glm-5.4[1m]** (`GRADE/406/round-1/grade.md`, on
`1b2b3aa2`, the twelve hours after the post of the questions having passed without an answer). Every
criterion R-1 to R-13 MET; six findings, all minor, none a change of the design. THE LOOP STOPS: the first
9. The six were closed after it, each recorded here (the commit after `1b2b3aa2`):

1. **The census A lacked three doors** through which the text of a file is evaluated (`load`, the mode
   loader, `tlisp -e`): the three lines are in the census, each with the reason it needs no row.
2. **A title claimed "that file is then the path of the record" while the row read the record of
   before.** The row now reads the record that was registered again, from a file in a folder the search
   never looks in, and reloads without a path: only a record that names the file finds it.
3. **A function VALUE of a failed reload held the dropped staging**, detached from the module, and
   `(provide …)` of the body stayed in the features. The staging is now EMPTIED when it is dropped
   (`module-reload.ts`), so such a value reads and writes the table of the module and calls the
   definitions of before; the row of the limit for a function value pins it, and a mutation sees it.
   `provide` is written in the limit and in the census G.
4. **No row for a file that does not parse, and "M-x reload-module without a name" was called by
   eval.** The row of a file that does not parse pins the message of the reader and its place. The M-x
   door is driven by its keys now — and it was broken: M-x calls a command with no argument, and the
   command required NAME. The name is optional (`&optional`).
5. **A reload asked by the body of a module while that module is being reloaded was not refused.** It is
   refused now ("is being loaded again"), in both ways the name is given; the row of R-9 pins it, and a
   mutation sees it.
6. **The origin of the record's path was "core" whatever the folder.** It is named as the loader names
   it (under the core root: `core`; elsewhere: `user`).

Codex was at the limit of its account (the probe failed): the 9 is glm-5.4[1m]'s, and the closing comment
of #406 says so.

## The record of the chain of the end, on the final code `e750c016`

Run once after the closures, each step behind the gate (`GRADE/406/chain-all.sh 2`); each log names this
head in its first line; read by `GRADE/406/evidence.ts 2` into `GRADE/406/end-2.md`.

R-13 — the record of the chain of the end, on `e750c016` (each log names this head):
- The typecheck is clean in the four projects (`GRADE/406/typecheck-2.log`).
- The full unit suite, once, behind the gate (`GRADE/406/full-unit-2.log`): 8182 pass, 16 fail, 433 files. The sixteen of #345 are exactly the known set (read from the record of #393). No other failure.
- The sweep, once, behind the gate (`GRADE/406/sweep-2.log`): 62 passed, 2 failed (337.35s) — 62 PASS lines; the failures: playbooks/eval-27-eval-last-sexp-buffer.yaml, playbooks/eval-47-tabs-viewport-misc.yaml.
- The playbook of the piece passes alone (`GRADE/406/playbook-alone-2.log`).

The sweep's two failures are the known ones (#343 `eval-27`, #344 `eval-47`); the 62 PASS lines are the
61 playbooks and tests of the sweep with the playbook of this piece.

R-12 — the red of the SIXTEEN rows on the code before (`GRADE/406/red-2.log`: a worktree of `c57c45ac`
with the final test file copied in: 0 pass, 16 fail; the fourteen rows of round 1 in `GRADE/406/red-1.log`)
and the THIRTEEN mutations, each run on `e750c016` (`GRADE/406/mutations-4.md`; every file put back and
compared by sha256): each rule turned off in one place is seen by a row.

**The criteria of the record, read once before the landing** (`GRADE/406/end/`): the first read
(`READ-1.md`) gave R-13 MET and R-12 NOT MET — the two rows added after round 1 had not been shown red
on the code before, and eleven mutations had run on the tree before the final commit. Both were done on
the final code; the second read (`READ.md`) gave R-12 MET and R-13 MET: VERDICT PASS. Both by
glm-5.4[1m], read-only.
