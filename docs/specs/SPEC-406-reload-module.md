# SPEC-406 — A changed module loaded again into the running editor (#406; RFC-051)

**Status:** proposed 2026-12-13, on the branch `issue-406` from `main` `b24657ee`. Not built,
not graded. The key is PROPOSED; the questions for the user are under "Questions".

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

## What exists, read in the code (2026-12-13, `b24657ee`)

- **A second load does nothing.** `defmodule` returns at once when a record of that
  name is in the registry, whatever its state
  (`src/tlisp/evaluator/module-forms.ts:207-209`). So `(require-module "x")` again
  loads nothing new, and a module whose load FAILED can never recover: the loader
  runs, `defmodule` returns, and `require-module` answers "did not finish loading".
- **Every definition replaces.** `defvar` evaluates its value and `define`s it
  unconditionally (`src/tlisp/evaluator.ts:2345`); `defun`, `defmacro`, `key-bind`
  and `major-mode-register` replace too. To evaluate a file again as it is read today
  would reset every `defvar`.
- **The registry has no way to drop or to replace a module.** A record is replaced
  only by a new `register` (`src/tlisp/module-registry.ts:52-62`), which makes a new
  record and moves the generation (the cache of M-x and the index of the exports
  follow it).
- **Who holds what.** Key bindings, the imports of other modules, M-x and the
  resolver of a command hold NAMES, looked up when used. A function VALUE given to a
  hook, and the environment a function closes over, are held as they are.
- **A module is loaded through the loader** (`src/tlisp/module-loader.ts`): the text
  is read from the embedded assets first, then from the core root, then from the
  working folder, `TLISP_PATH` and the roots of packages; the editor passes its core
  root only (`src/editor/editor.ts:416-418`). The record keeps the path and the exact
  text that was loaded.
- **In the binary** the core root is `/$bunfs/root/core`, read-only, fixed at build;
  the source tree on disk is not read. Nothing makes the binary read a source tree.
- **An error in the body of a module** leaves the forms before it defined in a new
  environment that no lookup can reach, under a record marked failed.
- No test pins "a second load loads nothing".

## The design (a proposal of this tab)

### One primitive, one command, one key

- **`(module-reload NAME [PATH])`**, a primitive of TypeScript, in
  `src/editor/api/module-ops.ts`. It answers a hashmap, as `editor-eval-tlisp` does:
  `{ok t, path}` or `{ok nil, error, [diagnostic]}`; an error of the file is an
  answer, never a throw. T-Lisp cannot do this itself: it needs the registry, the
  environment of the module and the loader.
- **`(reload-module NAME [PATH])`**, a command of T-Lisp
  (`src/tlisp/core/commands/reload.tlisp`): calls the primitive; on failure signals
  the error with its place, so that the REPL prints it and a key puts it in
  `*Messages*`; on success writes to `*Messages*` and the status line:
  `Reloaded module NAME from PATH at HH:MM:SS`. It is what `tmax -e` calls and what
  is typed at the prompt of the REPL.
- **`SPC l r`** (*proposed*), the normal mode of a buffer whose major mode is `lisp`:
  `reload-module-of-file`, which reads the name in the `defmodule` of the buffer's
  file and calls `reload-module`. The family `SPC l` (Lisp) has `SPC l l`; nothing
  else is bound in it.

### What the primitive does, in order

1. **The module must be in the registry**, loaded or failed. A module never loaded
   is refused: `require-module` is for it.
2. **The text.** PATH when it is given. Else the path the module was loaded from,
   when that is a file on the disk (not `<embedded:…>`, not under `/$bunfs`). Else
   the first file of that name the loader's own search finds on the disk: the
   working folder, `TLISP_PATH`, the roots of packages and of the user. When there
   is none: refused, and the message says where it looked.
3. **The file is read whole, and it must declare NAME** in its `defmodule`. Another
   name: refused, nothing changes.
4. **The reload is staged.** The forms of the `defmodule` are evaluated in a NEW
   environment whose parent is the environment of the module that lives. Nothing of
   what lives is written during the staging.
5. **`defvar` keeps its value** during a reload: when the name is bound already, in
   the module or above it, the value expression is NOT evaluated and the binding
   stays (the rule of `defvar` in Emacs). The docstring is written again.
6. **An error** (the file does not read, or a form of the body fails): the staging
   is dropped. The module keeps its definitions, its exports, its path and its text
   of before, exactly: the error is answered with its place (the file, the line and
   the column) when it has one.
7. **On success**, every binding of the staging is copied into the environment of
   the module — the SAME object as before, so that a function value held from before
   (a hook) sees the new definitions of its siblings and writes the same variables.
   The exports are those of the new file. The record is registered again with that
   environment, the new path and the new text: the generation moves, so the list of
   M-x and the index of the exports follow.
8. A name the new file no longer defines stays bound in the environment of the
   module and is no longer exported: a qualified call to it fails, a call by its
   bare name from another module fails.
9. Forms outside the `defmodule` in the file are evaluated in the global environment
   as at the first load; they are not staged.

### With the binary

The core modules are in the binary, read-only. A changed CORE module can be loaded
again only from a file on the disk: `(reload-module "editor/commands/x" "/path/x.tlisp")`,
or a file that the search finds. After each start of the daemon the binary loads its
own text again: the reload is to be done again, until the binary is rebuilt. The
message of a refusal from the core root of the binary says so.

## Completion Criteria

Each is checked by a row of `test/unit/reload-module-406.test.ts` unless said.

- [ ] **R-1.** A module loaded, its file changed on disk: `(reload-module "name")`
      loads it again. From `tmax -e` (the `eval` request of the daemon), typed at the
      prompt of the REPL, and by the key of a file buffer.
- [ ] **R-2.** A function has its new definition at once. The proof of the issue: a
      command redefined in its file, the file reloaded, the command called by the KEY
      it was bound to before the reload.
- [ ] **R-3.** The state is kept: a `defvar` keeps its value (the value expression
      is not evaluated again: a `defvar` whose expression would count is counted
      once), a variable changed with `setq` after the first load keeps its value,
      buffers, the mode that is current and the key bindings made before are there.
- [ ] **R-4.** An error in the changed file is answered with its place, and the
      module keeps what it had: a form of the body that fails (the function
      redefined before the failing line is NOT in effect), and a file that does not
      read. A module whose first load failed can be loaded again, and then is loaded.
- [ ] **R-5.** The text is found by the rule of step 2: the path given; the path of
      the record; the search on the disk. A module loaded from the binary or from an
      embedded asset is refused when no file is found, and the message says where it
      looked. With a path given, a module of the core root of the binary is loaded
      again from that file.
- [ ] **R-6.** `*Messages*` holds one line that names the module, the path and the
      time; the status line shows it.
- [ ] **R-7.** A name the new file no longer defines: bound in the module, not
      exported.
- [ ] **R-8.** The generation of the registry moves; another module that imports
      this one calls the new definition; a function value held from before the
      reload calls the new definition of its sibling and sees the same variables.
- [ ] **R-9.** `require-module` does not change: a second call loads nothing; a
      module never loaded is refused by `reload-module`.
- [ ] **R-10.** The key: `SPC l r` in a buffer whose major mode is `lisp` and whose
      file declares a module; in another buffer it does nothing and the status line
      says why. A buffer with changes that are not saved is refused (question 2).
- [ ] **R-11.** Every name the piece adds to the callables has a docstring; the
      inventory of the primitives is refrozen; the typecheck is clean in the four
      projects.
- [ ] **R-12.** The red first: each row fails on the code before; a mutation of
      each rule (the staging, the kept `defvar`, the same environment, the refusal
      of another name) is seen by a row.
- [ ] **R-13.** The full unit suite once and the sweep once, at the end, behind the
      gate: the failures are exactly the known set, or are proved on `main`.

## The keys

| Key | Where | What it does | |
|---|---|---|---|
| `SPC l r` | the normal mode, in a buffer whose major mode is `lisp` and whose file declares a module | load the saved file again into the running editor; `*Messages*` names the module and the time | proposed |
| `(reload-module "name" ["path"])` | the prompt of the REPL, `tmax -e`, any T-Lisp code | the same, by name | the issue |

## Out of this issue

Saving the state of the instance; an undo of a reload; the pause of the debugger; a
file watched for its changes; a binary that loads its core modules from a source tree.

## Questions for the user (before round 1; each is built as its first option until answered)

1. **A `defvar` in a reloaded file.** A (proposed): it keeps its value; the expression
   is not evaluated again. B: the file's value is taken when the text of the `defvar`
   changed.
2. **A buffer with changes that are not saved.** A (proposed): the key is refused
   with a message that says to save first ("a file, to count"). B: the buffer's text
   is what is loaded again.
3. **The key.** A (proposed): `SPC l r`. The lead brings it to the user.
4. **A name the new file no longer defines.** A (proposed): it stays bound in the
   module and is not exported. B: it is removed from the module.
5. **The binary.** A (proposed): a changed module is loaded again from a file on the
   disk, by an explicit path or by the search, and again after each start of the
   daemon until the binary is rebuilt. B: this piece also gives the binary a root of
   T-Lisp files on the disk (a flag or a variable of the environment), which is a
   decision of the build.

## Open (proposals, until the user decides; a point here is no finding)

1. A reload is one module. A module that requires the reloaded one keeps the imports
   it recorded: nothing else is loaded again.
2. What a reload costs: the staging evaluates the body of the module once, and the
   bindings are copied once.
