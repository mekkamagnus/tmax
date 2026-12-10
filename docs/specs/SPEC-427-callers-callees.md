# SPEC-427: callers and callees on the page of a function (RFC-052, phase 4)

**Status:** Proposed 2026-12-08; rebased 2026-12-10 onto `main` `38555b02` (the `main` of #426 and #428), and the two findings of the last verdict on the branch fixed. Issue: #427. The design is RFC-052 (`docs/rfcs/RFC-052-help-after-helpful.html`), section 6.4; its measure is M5 (section 9); its decisions are those of section 11: decision 3 (callers and callees only: a scan of the forms; the list of the modules that mention the name leaves the page) and decision 8 (a function that only one module defines is described, and its name is in brackets on a page).

Every number of section 2 is from `main` at `85f85fe6`, read on the code of this branch by `GRADE/427/probe/facts-final.test.ts` (`GRADE/427/probe-facts-final-6.log`), in an editor of the tests that has its modules of the start loaded. The numbers of 3.8, of C-7 and of section 5 are read again on the `main` of the rebase (`GRADE/427b/probe/facts.test.ts`, `GRADE/427b/probe/facts-1.log`). An editor that loaded more modules (the modes of files it opened, fikra) has more.

## 1. Goal

Each page of a function says what it calls and what calls it. Each name in brackets is followed with Enter.

## 2. What happens today

Every sentence of this section is from `main` at `85f85fe6`, the `main` this spec was written on. SPEC-426 and #428 landed after it: section 7 of SPEC-426 and 3.6 and 3.8 here say what they changed.

| What a person does today | What they get |
|---|---|
| `SPC h f describe-function` | Under `— Key bindings —` a section `— References —`: `editor/commands/describe, editor/commands/debugger`, the modules whose text has the word. It says where the name is written, not what calls what: `help-follow` calls `describe-function`, and its page says so nowhere |
| `SPC h f key-bind` | Thirty modules under `References`, on one line |
| `SPC h f help-show-text` | `help-show-text is not defined.` Only its module defines that name: 441 names are defined in private by the loaded modules; `(describe-function-data "editor/commands/debugger/debugger-render")` answers nil too, by `module/name` (defect D4) |
| A page with ten names in brackets on one line | Tab reaches the first name of a line and no other |

## 3. The rule

### 3.1 The scan (`src/tlisp/call-scan.ts`)

`scanCalls(FORMS)` walks parsed forms. It evaluates nothing and reads no file. A function is a `defun` form whose name is a symbol, written anywhere in the forms except inside a `quote`, a `quasiquote` or a `defmacro`. A `defun` whose name is no symbol defines nothing, at any depth: it is no function, and its body is not walked. When a name is defined more than once in a module, only the last definition is answered: it is the one that runs. Its module is the name of the `defmodule` form it is written in, or none outside one. A `defun` written inside the body of another is a function of its own: the calls of its body are not the calls of the one around it.

A call is a list whose head is a symbol that is neither a special form nor a parameter of the function nor a parameter of a lambda the form is written in (the parameters of a lambda are not calls inside that lambda, and only there: outside it, a call of the same name is a call); and the first argument of a `funcall` when it is a string (`funcall` itself is a call too). The names are in the order of their first appearance in the body, a name once. A function that calls itself lists itself.

What is not walked, because the evaluator does not evaluate it: the docstring; the `(interactive …)` that begins the body; what a `quote` and a `quasiquote` hold; what a `require-module` holds (a module and the names it imports); the body of a macro written inside a function, and of one at the top level.

What is not a call, because its first cell is a name or a value there (the rule of the pairs of a `let`, RFC-052 6.4, at each form where it holds): the name of a pair of `let`, `let*` and `async-let`; the variable of a `dolist`; the test of a clause of a `cond` when it is a symbol (a list there is walked); the condition and its variables of a handler of `condition-case`; the list of parameters of a lambda.

A list whose first cell is not a symbol is a list of expressions: every cell of it is walked. (The script that counted the calls for the RFC skipped the first cell of such a list: it lost the first pair of every `let`.)

### 3.2 Where the forms come from

The scan reads the revision the loader kept for each loaded module (`ModuleRecord.revision`), through the cache of the parser: `parsedRevision` (`src/tlisp/interpreter.ts`) answers the forms from the cache when the text is there, and parses the text of the revision when it is not. A module that failed to load is not read. The five modules of the files of keys of the editor (`editor/keymaps`, `editor/bindings/normal`, `insert`, `visual`, `command`) have no revision on their record: they are not read. (SPEC-426, landed after this spec was written, keeps the revision of the text of those files on each function value they define; the scan reads the record of the module only.) A file asked for under a name its form does not declare loads under the name it declares, and is read there. A `defun` written in the file of a module outside its `defmodule` form is bound at the global scope: the scan reads its calls, and its bare names reach what the global scope reaches, not what the module of the file defines in private. A definition is read only while it is the one that runs: its name is bound, in the environment it was defined in, to the very function this revision defined — not to a number a `defvar` has put there since, nor to a function another text defined since under that name (a later file, a `defun` at the global scope). Nothing is kept between two pages.

### 3.3 `help-callees NAME`

A new primitive (`src/editor/api/describe-ops.ts`). It takes a name, a string, and answers a list of `(name module described)` in the order of 3.1; or nil. `module` is the module of the one function the calls of that name reach, or nil when they reach nothing or more than one function. `described` is `t` when every call of that name reaches the function the help describes by that name (3.5): then Enter on the name opens the page of the function that is called. Two equal modules say nothing (two nil modules least of all): identity does.

| The function NAME is | What it answers |
|---|---|
| No function the help describes | nil |
| A function of TypeScript | `()`: it has no body in T-Lisp |
| A function of T-Lisp that no loaded module defines (the init file of a user, a `defun` in `*scratch*`) | nil |
| A function of a loaded module | The list. The last definition of the name in its module is read: the body of an earlier one is nowhere |

The module of a pair is the module of the function the call reaches from where it is written, read as the evaluator reads the symbol (`src/tlisp/evaluator.ts`, the lookup of a symbol):

0. a name with a slash is read first as a public name `module/name`: the export of a loaded module under that name;
1. a name that an import brought into a module of the chain of the caller is that import — read before the binding of the module itself: a bare name that a `:import` brought in, while its module is loaded and binds the name (one that declares the name and binds nothing is passed over, as the evaluator passes over it, to the next import and to what the chain binds), or `alias/name`, the import of that alias when the chain of the caller has it;
2. then what the chain of the environment of the caller binds: the binding of the module of the caller, private or exported, and above it the environment of the builtins — the global environment is in the chain of a function of the global scope alone, since a module environment is a child of the environment of the builtins, not of the global one;
3. a bare name that no environment binds is what the one module that exports it exports; two modules that export the name reach nothing;
4. a name with a slash that is neither a public name nor an import is a binding of that very name in the chain of the caller (a function of the global scope written under a name with a slash).

The global environment is never read first, as a command reads it: a call in a module reaches what the evaluator reaches from the module.

What only the help can describe is not reached by a call: a function another module defines in private, by its bare name or by `module/name`.

A name called as the head of a list is read by the four steps above. A string given to `funcall` is a callback, read as `funcall` reads one (`src/tlisp/stdlib.ts`): from the global environment, then the public name of a module, then the one module that exports it — never the private binding of the module of the caller. For `alias/name`, an alias of the global environment takes the place of the public name when its module is loaded, exports the name and binds it (an export bound to nil is reached: `funcall` returns it), and discards it when the alias exports the name and binds nothing (`funcall` reaches nothing); an alias of the module of the caller alone is not one for a string. A name called both ways keeps both: `help-callers` counts the caller when either reaches the function, and the pair has a module only when both reach one function of one module. The scan keeps the two ways apart (`heads` and `strings`).

A name that reaches no function has no module; a name bound to anything but a function reaches none, and no other binding of that name is taken in its place.

### 3.4 `help-callers NAME`

The same arguments. It answers the functions of the loaded modules that call the function NAME is, each once, in the order of the scan (the modules in the order of their loading, the forms in the order of their text): a function is a caller when one of the calls of the body that runs reaches the same function value. Each caller is answered as `(name module described)` too: `described` is `t` when the help describes that caller by its bare name — a function two modules define in private is a caller written plain. So a call written `p427-entry`, `p427-a/p427-entry`, or the bare name inside `p427-a` are three ways to reach the one function; and the private `p427-shared` of one module is not the `p427-shared` another module exports. nil for a name the help cannot describe; an empty list for a function nobody calls. A function whose definition no loaded module holds (the init file of a user, a `defun` in `*scratch*`) is never a caller.

### 3.5 A function that only its module defines (decision 8)

The help has its own resolver (`resolveDefined`, `src/editor/editor.ts`): what `resolveCallable` finds — the global environment, the public name of a module, the one module that exports the name — and then a function that only a loaded module defines and does not export: by `module/name`, the name it has inside its module; and by its bare name when one loaded module defines it. Two modules define `p427-twice` and none exports it: the bare name is not described, `p427-a/p427-twice` and `p427-c/p427-twice` are, each its own function.

`describe-function-data` reads this resolver. So do `help-callees`, `help-callers`, `help-definition-source` (SPEC-426) and the page. A key and M-x keep the first three steps: a command that runs the bare name of a function only its module defines fails as before, and the list of M-x does not grow.

`describe-function-data` has one key more: `typescript`, `t` for a function of TypeScript.

### 3.6 The page of a function (`src/tlisp/core/commands/describe.tlisp`)

Two sections in the place of `References`, after the keys of the function: `— Calls —` and `— Called by —`. The list of the modules that mention the name leaves the page of a function. The page of a variable keeps its `References`.

Under the title of a section: the number of its names (`2 names`, `1 name`), then one name a line. One name a line, so that Tab reaches each: Tab moves to the next line with a reference, as today.

A name is in brackets when `described` is `t` — every call of that name reaches the function the help describes by it, so Enter on it opens the page of the function that is called — and a reference in brackets can hold its name: letters, digits and hyphens, from a letter, the pattern `help-scan-references` reads. Any other name is plain text: a name no call reaches (a variable of the module under the name of a function, even when the help describes a function of that name that has no module too); a name that reaches a function the help describes otherwise or not at all (a function two modules define in private; a function private to the module while another exports the name); a name whose bare name opens the page of another function (`describe-key` is a command of T-Lisp inside its module and a function of TypeScript by its bare name: the class of #419); a name written with its module or an alias (`p427-a/p427-entry`, `a/p427-entry`); a name with a character a reference cannot hold (`string=`, `>`).

What the Calls section says when the list is empty or nil:

| `help-callees` answers | The page |
|---|---|
| `()` and `typescript` is `t` | `It is a function of TypeScript: it has no body in T-Lisp.` |
| `()` and `typescript` is nil (a function of T-Lisp that calls nothing) | No section |
| nil | `What NAME calls is not known: no loaded module holds the definition that runs.` |

A Called by section with no name is not written, as the other sections are not.

`help-function-text` returns the text of the page: page and text are one composition (SPEC-424). Since SPEC-426 the page of a function is composed in four parts (`help-function-page`: the title, the head, the rest, and the lines of the definition, counted when the page is composed); the two sections are in the rest, and the lines of the definition are never read as names of a section. Since #428 `help-function-text` asks `describe-form-data` first: a special form and a macro have their own page, without these sections.

### 3.7 The keys

None new.

### 3.8 What it costs

Measured in an editor of the tests on the `main` of the rebase (115 modules loaded, 110 with a revision, 861,036 characters, 1319 functions; one run, `GRADE/427b/probe/facts.json`):

| The call | Warm | After the cache of the parser is emptied |
|---|---|---|
| `help-callees` | 9 ms | 97 ms |
| `help-callers` | 17 ms | 135 ms |
| A page of a function, asked a second time | 34 ms | 220 ms |
| What the page of `main` at `85f85fe6` read instead (`help-symbol-references`, `help-source-location`: every file of every module, twice) | 5 and 5 ms | not measured separately |

The parser cache holds at most 256 parses. The probe observed 256 entries after scanning the revisions and querying the function population; it did not measure cache occupancy immediately after startup or identify which revisions were resident then (the first count read 42 of the 110 revisions there). The first page of a function after the cache is emptied parses the revisions again (220 ms), and from then on a page reads the forms in memory (34 ms) until the keys of a session have pushed them out one by one.

## 4. Completion Criteria

Each numbered, with tests in `test/unit/callers-callees-427.test.ts` (the real path: `test/unit/callers-callees-427-real.test.ts`).

- **C-1 — the scan.** A call is a list whose head is a symbol that is not a special form: in the order of the first appearance, a name once. A parameter of the function is not a call, and a parameter written in a list is one at every level; the parameters of a lambda are not calls inside it and only there (after the lambda, in a sibling lambda, nested); a list whose head is not a symbol has every cell walked (the first pair of a `let`, a lambda called in the head of a list). A `funcall` by a string. The docstring and the `(interactive)` that begins the body; an `(interactive)` elsewhere is a call. The pairs of `let`, `let*`, `async-let`. The variable of a `dolist`. The test of a clause of `cond`. The condition and the variables of a handler of `condition-case`. The parameters of a lambda. What a `quote` and a `quasiquote` hold. What a `require-module` holds. A function defined inside a body. The body of a macro inside a function. The module of a function; a function outside a module; a `defun` at any depth. A `defun` whose name is not a symbol, outside and inside a body, at any depth. The last definition of a name in a module: the body of the first is nowhere. A function that calls itself.
- **C-2 — `help-callees`.** The names in order with the module of the function each reaches and whether it is the function the help describes, by the bare name and by `module/name`. A name private to the module of the caller is that one, though another module exports it. A name that reaches no function has no module; a name written with its module is answered as written. A name bound to anything but a function has no module, inside its module and from another one, and the function another module exports under that name is not taken in its place. A call read as the evaluator reads its symbol: an alias; a name an import brought in; a name that reaches nothing because only the help can describe it (the bare name of a function another module defines in private, a private `module/name`, a name no module exports, a module that is not loaded, an alias the caller does not have). A name two modules export: by its import, by its own module, and from outside by nothing; an import is read before the binding of the module. A name defined at the global scope in two files runs by the last file; a function written again from another text is read no more. A string given to `funcall`: read from the global environment, so it reaches the function a module exports and not the private function of the module of the caller; called both ways, a name reaches two things; an alias of the global environment is read, before it exists the call reaches nothing. A function of TypeScript: an empty list. nil for a name the help cannot describe and for a function of T-Lisp that no loaded module defines; a module that failed to load is not described. The last definition of a name in a module is read. A file asked for under a name its form does not declare loads under the name it declares, and its functions are read there. A function defined at the global scope in the file of a module calls what the global scope reaches, and is a caller. The arguments: one name, a string.
- **C-3 — `help-callers`.** By the bare name from outside, by the qualified name, once for two calls. A caller is a function whose call reaches that function value. A function defined twice is a caller by its last body only, and once; a function whose name a `defvar` has taken is no caller. The callers follow the calls: an alias makes its caller, a name that reaches nothing makes none. A function that calls itself is its own caller; the callers of a private function are those of its module, and the export of another module of the same name has its own. The caller a string `funcall` makes. A function of TypeScript has callers; a function whose definition no loaded module holds is never a caller; a failed module has none. nil; an empty list; the arguments. On the core as it is loaded: `describe-function` is called by `help-follow`.
- **C-4 — decision 8.** The data, the page and the docstring of a function only one module defines, with its module. Two modules define the name: the bare name is not described, `module/name` is. A failed module: not described. A command keeps what it ran, and the list of M-x does not grow.
- **C-5 — the page.** Two sections in the place of the list of the modules: the count, one name a line, after the keys of the function and before the names related to it (on a page that has them: `— Key bindings —`, `— Calls —`, `— Called by —`, `— Related —`, in that order). A name bound to a number is plain, beside a name in brackets; a name a call does not reach is plain, though the help describes a function of that name with no module too (the number `concat` in a module, and the function of TypeScript `concat`); a function of the module is in brackets. A name in brackets when the help describes it as the function of that module and a reference can hold its name; every other name plain, each kind named. A function of TypeScript: the sentence; its callers listed. A function of T-Lisp that no loaded module defines: the sentence. One caller is one name; no section for a function nobody calls or that calls nothing; a function that calls itself is in both. The three pages of a function the record of main holds. A page whose Calls are `p427-a/p427-entry`, `p427-twice` and `p427-does-not-exist`: all three plain. A name not defined: as before; the page of a variable keeps its list. The text of a program is the text of the page; the call changes nothing. The names in brackets have the face of a link.
- **C-6 — M5.** The body of `describe-function` as it was when the RFC measured it (`main` `eae6a615`, lines 69 to 116 of `describe.tlisp`, in `test/fixtures/help-427/`): the scan answers ten calls — `describe-function-data`, `nilp`, `describe-to-help`, `concat`, `hashmap-get`, `help-source-location`, `help-symbol-references`, `help-linkify`, `help-source-section`, `help-list-section` — and the eleven pairs of its `let` and its `let*` are left out. The ten names are all described on the core as it is, the two that only their module defines included. With the body of `describe-function` as it is on `main` after SPEC-426 and #428 (it asks the form first and composes its page in four parts), its page lists eight names under Calls (`describe-form-data`, `help-show-text`, `help-form-text`, `help-definition-source`, `help-function-page`, `help-page-text`, `nth`, `concat`) and `help-follow` under Called by. Enter on a name only its module defines, reached by Tab, opens its page. Enter follows each of the thirteen names in brackets of the Calls section in turn by Tab, `l` comes back and `r` goes forward again.
- **C-7 — the walk of the core.** The five modules without a revision are named. Every function value a loaded module defines under its name answers `help-callees` (1317 of 1317 on the `main` of the rebase); every pair with a module names a loaded module. How many pairs have no module is counted, not classified.
- **C-8 — the real path.** The terminal client in a pseudo-terminal of 80 by 24, on a daemon of this process: `SPC h f` and a name show the page with its section Calls on the screen; the buffer holds both sections; Tab walks to a name only its module defines; Enter opens its page on the screen; `l` shows the first page again. A function of TypeScript: the sentence on the screen, and in the buffer.
- **C-9 — the other pages.** The pages the record of main holds are compared without the delta of this spec on both sides (`test/helpers/help-pages-427.ts`): the record without its `References`, the page without its two sections; the rest is equal, in its order (the tests of SPEC-424 H-3 and SPEC-425 V-8). A page of a function is compared without its Source section too, since SPEC-426 (the definition that runs is pinned by the tests of that spec); the test of #428 (S-8) states the same delta.
- **C-10 — the gates.** The typecheck of the four projects; the tests of the branch; the attack on the tests by mutation; the test files that read what the change touches; the full unit suite and the sweep once, on the final code, against the known failures.

## 5. Open — what nobody has decided, and what was built meanwhile

- **The count is not dim.** RFC-052 6.4 says that the number of names is written dim, by a face (6.7). Section 6.7 is a proposal: decision 3 does not decide it. Built: the count is plain text, on a line of its own under the title.
- **One name a line.** RFC-052 6.4 says that Tab moves to a name, as today; it does not say how many names a line holds. Today Tab moves to the next line with a reference. Built: one name a line, so that Tab reaches each. `concat` has 281 callers in an editor of the tests: its page is long.
- **A function whose definition no loaded module holds.** The files of keys of the editor and the init file of a user have no revision on the record of their module. Built: its Calls section says that what it calls is not known; no page lists it as a caller. (A function written in the file of a module outside its `defmodule` form is read, and is a caller.) Since SPEC-426 the function value keeps the revision of the text it was defined in (`definitionLocation.source`) for those files too, and its page shows the definition that runs; the scan reads the record of the module only, so it could read it from the function value. Whether it should is for the user to decide.
- **A section with no name.** Built: not written, as the other sections are not when they are empty.
- **The cost.** On the `main` of the rebase a page of a function took 34 ms when the cache of the parser held the modules, and 220 ms after the cache was emptied (one run); on the `main` of the first count, 30 to 47 ms and 140 to 185 ms in six runs, where the page of main read the files in 8 to 10 ms. These numbers move from one run to the next by tens of milliseconds: the machine carries other work. The cache of the parser keeps 256 parses and serves the keys too. A cache of the forms of the revisions apart from it would make the worst case the warm case, and would keep forms between two pages, which RFC-052 6.4 says the scan does not.
- **What the scan does not find, beyond RFC-052 6.4.** A call inside an unquote of a `quasiquote`; a call by `apply`, or by any function other than `funcall` that takes a name; the body of a macro written inside a function. What it counts too much, beyond RFC-052 6.4: nothing new: a name that a `let` of the body binds to a function is still a call when it is called.
- **`describe-key`** is the fourth name a command of T-Lisp and a function of TypeScript share (RFC-052 counts three, D5). On a page it is plain, by the rule of 3.6. #419 decides what a key runs for the three; this one is for #419 too.
- **A name written with its module or an alias** (`p427-a/p427-entry`, `a/p427-entry`) is plain on a page: a reference in brackets cannot hold a slash. Enter on it, with the cursor on it, opens its page, as Enter follows any symbol under the cursor.
- **`buffer-switch` to the buffer that is already shown puts the cursor at the top.** Seen while the tests were written; not changed here.

## 6. What this spec does not change

- `help-symbol-references`: the page of a variable keeps its list of the modules.
- The keys of the help buffer; Tab and Enter as they are.
- What a key and M-x run; the list of M-x.
- The Source section of the page of a function, which is that of SPEC-426 since it landed (the definition that runs, under one line of Source); `help-source-location` and the Source section of the page of a variable.
- The faces of the names in brackets (SPEC-423): `help-link`, by the pattern of `help-scan-references`.
- The modules whose record has no revision (the files of keys of the editor): the scan does not read them.
