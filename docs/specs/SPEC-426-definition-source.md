# SPEC-426: the definition that runs, and the key `s` (RFC-052, phase 3)

**Status:** Proposed 2026-12-08. Issue: #426. The design is RFC-052 (`docs/rfcs/RFC-052-help-after-helpful.html`), sections 6.1 and 6.2; its measures are M2, M3, M8 and M10 (section 9); its decisions are those of section 11: decision 1 (`s` opens the text that was loaded, never the file on disk), decision 6 (`s` is one of the two keys the help buffer gains), decision 7 (a function redefined live: the docstring and the source come from the definition that runs) and decision 8 (a function that only its module defines is described).

Every number of section 2 is from `main` at `85f85fe6` (`GRADE/426/probe-facts.log`, a probe that loads the 145 modules declared under `src/tlisp/core`). Every number of section 4 is from a run of the tests of this spec (`GRADE/426/r1-15.log`). Round 1 of the grading changed sections 3.3, 3.4 and the criteria D-3, D-7 and D-8.

## 1. Goal

The page of a function shows its whole definition, and says where that definition is: the one that runs when the name is called. A definition made live is marked. The key `s` opens, in a read-only buffer, the text that was loaded.

## 2. What happens today

| What a person does today | What they get |
|---|---|
| `SPC h f help-follow` | Under `— Source —` the absolute path of the file, cut at the edge of the window, and six lines of the file read from disk. `help-follow` has eight: the page stops in the middle of `(if (or (nilp name) …` |
| `SPC h f kill-buffer` | The excerpt is the form of another name: `(defvar kill-buffer-pending-name nil`, because the first line that matches `(def… kill-buffer` is a defvar. 22 of the 1347 exported functions have such a page |
| `SPC h f help-source-section` | `help-source-section is not defined.`: 933 functions that only their module defines have no page |
| A function redefined in `*scratch*` | The docstring is the new one; the source is the text of a file, as it is on disk now |
| `SPC h f keymap-register` | A path and six lines: the page reads the file. No key opens it |

## 3. The rule

### 3.1 `help-definition-source`

A new primitive, `help-definition-source` (`src/editor/api/describe-ops.ts`): `(help-definition-source NAME)`. NAME is a string. It answers nil or a hashmap with `origin`:

| `origin` | When | The other fields |
|---|---|---|
| `core`, `user`, `embedded` | A module that was loaded | `path` (as the page writes it: from the folder that holds the modules of the editor when the path is under it — `commands/describe.tlisp`, the same from a source tree and from the binary — and the path as it is otherwise), `line`, `column`, `text`, `loaded` |
| `string` | A text that was evaluated | `line`, `column`, `text`, `loaded` |
| `typescript` | A function of TypeScript | none |

`text` is the whole defining form, from its opening parenthesis to its closing one. `line` and `column` are 1-based and say where the form begins. `loaded` is the whole text that was loaded or evaluated, as it was. nil for a name that is no function and no macro, and for one whose text was not kept.

- **The function it reads** is the one `describe-function-data` reads: the global environment first, then the public name of a module, then the one module that exports the name — and then, since this spec (decision 8), the one loaded module that defines the name and does not export it. A key and M-x keep the three first steps: a command that runs the bare name of a function only its module defines fails as before. The help has its own resolver for that (`resolveDefined`, `src/editor/editor.ts`); `describe-function-data` and `help-definition-source` are its two readers. The docstring of a key on the page of a mode keeps the three steps.
- **A function of TypeScript** is a builtin: its value has no body in T-Lisp.
- **Nothing is read from disk.** The function value holds the revision of the text it was defined in (RFC-043). The form is the innermost list of that revision around the token of the name (`definitionForm`, `src/tlisp/definition-form.ts`), found in the tokens of the revision: the ones the tokenizer read when the revision was evaluated, so a parenthesis inside a string or a comment is not one. RFC-052 says the forms are those of the parser's cache; the spans the parser keeps end at the opening parenthesis of a list, so they cannot give the end of a form, and the cache forgets its oldest 256 entries. The tokens give both ends.

### 3.2 A file the editor read names itself (6.1: keep the revision)

RFC-052 says there is nothing to build: a revision is kept for a module. The editor reads five files another way: `keymaps.tlisp` and the four files of `bindings/`, and the init file. They were evaluated as texts with no name, so the 33 functions of `keymaps.tlisp` and every function of a user's `init.tlisp` would have been shown as made live, with no file to hold them. `BindingRuntime` now gives the evaluator the path of the file it read (`src/editor/runtime/binding-runtime.ts`), and the editor evaluates it under a revision whose origin is `core` under the folder of the modules and `user` elsewhere, named as the page writes its path (`fileRevision`, `src/editor/editor.ts`). The fallback bindings, which are a text of TypeScript, stay a text that was evaluated.

### 3.3 The page of a function (6.2)

One rule: the docstring and the source come from the same function value, the one that runs.

The definition | The line of Source
|---|---|
| In a module that was loaded | `— Source —  commands/describe.tlisp:594` |
| Evaluated live: no file holds it | `— Source —  evaluated live; no file holds it` |
| A function of TypeScript | `— Source —  a function of TypeScript` |

Under the first two, an empty line and the whole form. The form is code, as it was written: no rule of the page touches its lines. They are found from what the page was written from — the form's first line and its number of lines — never by their shape: a line of the form can begin like the title of a section or like the line of Source, and a docstring of the page can hold those words too. So a name in brackets inside the form has no face, and Tab and Enter do not take it for a reference of the page. The docstring of a redefinition is the docstring of the new definition; when it has none, the page shows the text of the hand-written table when the table has one, and else `No documentation available`, as for a function that has none (decision 7). The page of a variable keeps its Source section (`help-source-location`).

The line of Source carries its location: the title is its first 10 cells, bold; the location begins two cells after it and is blue and underlined. The words of the other two rows have no face: they are not a path.

### 3.4 The key `s` (decisions 1 and 6)

One new key in the help mode: `(key-bind "s" "(help-view-source)" "normal" "help")`, the command `help-view-source`.

- On the page of a function whose text is kept: a read-only buffer with the text that was loaded — the whole module for a definition a loaded module holds, the whole text that was evaluated for one made live — and the cursor on the first line of the form, which is the first line of the window. The buffer has no file name and is never the file as it is on disk. It is named `*Source: commands/describe.tlisp*` after the path the page writes, or `*Source: evaluated live*`.
- **What `s` opens is what the page was written from.** The page keeps the answer of `help-definition-source` it was made with (`help-page-source`, in its entry of the history with the name of its function, `help-page-function`). `s` reads it and never asks for the name again: a function defined again after the page does not change what that page opens, and a page come back by `l` or `r` opens the definition it shows. A page written when nothing could be opened opens nothing still.
- **`s` writes again only a buffer it made, and only while that buffer is as `s` left it.** The buffer is known by its identity (`help-source-buffer-id`), not by its name, and is written again only while it is still read-only and has no file. A buffer of that name that `s` did not make, one that was made writable, or one that was given a file by a save: each is left as it is, and the text goes into a new buffer, whose name carries a number (`*Source: commands/describe.tlisp* <2>`). The flag that says a buffer was changed is not read: the editor does not keep it for each buffer (an insert in `*Help*` sets it in the source buffer too).
- Where nothing can open — the page of another tool, a function of TypeScript, a name that is not defined — a message says so, and no buffer is made or changed.
- A new major mode, `help-source`, with `q` and `Escape` bound to `help-source-bury`: the source buffer is buried and the page is shown again, its cursor and the first line of its window where they were. Called anywhere else, `help-source-bury` buries nothing and says so.

## 4. Completion Criteria

Each numbered, each with tests: `test/unit/definition-form-426.test.ts` (F-1), `test/unit/definition-source-426.test.ts` (the rest), and the real path in `test/unit/definition-source-426-real.test.ts`.

- **F-1 — `definitionForm`.** The whole text of a form of several lines, and the line and column of its opening parenthesis; a form that does not begin at the first column; the innermost form around the name (a defun in a progn, a parameter list, and a place that comes after a nested list of its own form, as the name of a definition a macro writes can); a form a macro writes; a parenthesis inside a string and inside a comment is not one, with an escaped quote and a semicolon inside a string; two forms of one name; undefined for a place that begins no token, a token outside every list, a list that does not close and a text the tokenizer refuses.
- **D-1 — the primitive.** A function of a loaded module: `origin` core, its path, and `text` a slice of the file on disk that is one whole form defining the name, at the line and the column it names. A function of TypeScript: `origin` alone. A variable, a name that is not defined and a special form: nil. A call that is no string, with no argument or with two: an error. A macro value with a definition location answers its form; one without, nil.
- **D-2 — the definition that runs (M3).** A defun typed in `*scratch*` and evaluated there: the page shows its docstring, `evaluated live; no file holds it`, and its whole text as the source. `apropos` redefined live: the new docstring and the new definition, and neither the old text nor the name of the file. A redefinition without a docstring: `No documentation available`, and the new definition. The calls change no buffer, no mode and no cursor.
- **D-3 — the walk (M2).** Every module declared under `src/tlisp/core` loads (145), and each is one of the loaded modules. Every function binding of every loaded module (2290) has exactly one outcome, counted before anything is left out: 2282 answer a definition that is a slice of a file of the core — one whole form defining the name at the line and the column named, no later form of the file defining the name again, the text that was loaded being the file —; 7 names that two modules or more define and none exports are not described (D-4), each for a checked reason; 1 name that a function of TypeScript shares answers that function. A function binding that keeps no revision is a failure, not a function left out. The population is read a second way, by the scanner of the tests: each of the 2293 forms `(defun` at the first column of the files is one of those 2290 functions, or one of the 3 that a file defines at the global scope outside its module, and each of those 3 answers its definition in its file. The expected text is never read through the code under test.
- **D-4 — a function only its module defines (decision 8).** The help finds it: its data with its module, its definition, its page. A command that runs its bare name fails as before, and it is not in the list of M-x. When two modules define the name and none exports it, it is not described. A function of a module that failed to load is not found.
- **D-5 — a file the editor read.** The functions of `keymaps.tlisp`: origin core, the path `keymaps.tlisp`, the line of the file. A function of the init file: origin user, the path of the file, its line.
- **D-6 — the page.** The page of `help-follow`, every line; the same text for a program. A definition longer than six lines is whole on the page.
- **D-7 — the faces.** The title of the line of Source bold, the path blue and underlined from its first cell to the end of the line, the two spaces and the definition without a face; the rows live and TypeScript: the title bold and nothing else; the page of a variable keeps its faces; a page come back by `l` has them. The definition is code for every rule: a definition whose docstring has a name in brackets (`help-detect-references`) has no face on its lines and Tab does not stop in it, where the same words in the docstring of the page are a link and a reference; a definition whose lines at the first column look like a title, like the line of Source and like names in brackets has no face, while the same lines in the docstring of the page have theirs; a definition of one line with names in brackets; the titles after a definition keep their face.
- **D-8 — the key `s` (M10).** On the page of `help-follow`: the buffer `*Source: commands/describe.tlisp*`, read-only, with the text of the file, no file name, the mode `help-source`, the cursor and the first line of the window on the definition; the keys of editing change nothing, in the normal mode and in the insert mode. `q` and `Escape`: the page again, the cursor and the first line where they were; then `q` leaves the help as before. `s` again on another function of the module: the same buffer. A definition made live: `*Source: evaluated live*` with the whole text that was evaluated; another one: the same buffer, the other text. Where nothing can open: a message for each case, and the buffer, the buffers, the text and the cursor as they were. A page come back by `l` and `r`: `s` follows the page shown, and adds nothing to the history. The two commands are in the list of M-x with a docstring; the mode is registered with its description. `help-source-bury` by M-x outside the source buffer buries nothing and says so, and inside it answers the name of the buffer buried. A function defined again after its page: the page come back by `l` shows the definition it was written from and `s` opens that one; a new page of the name opens the definition that runs now. A page written when the name was not defined opens nothing after the name is defined. A source buffer given a file by `write-file` is left as it is: `s` makes another, and writes again that other; a buffer made writable and changed, and a buffer of the name of `s` that `s` did not make, are left as they are.
- **D-9 — the real path (M10).** The terminal client in a pseudo-terminal of 80 by 24 on a daemon of this process: `SPC h f`, `help-follow` and Enter show the page with the line of Source; `s` shows the source buffer with the definition on the first row of the window, under its number, in the mode `help-source`; `x` is refused with `Buffer is read-only`; `q` shows the page again. On the page of `key-bind`, `s` shows the message and the page stays.
- **D-10 — the other pages.** The pages recorded on the source of `main` (`test/fixtures/help-424/pages-of-main.json`) change only by what this spec adds. A page of a function: its Source section is this spec's (D-6) and the rest of the page is the record. The page of the current mode: the keys `s`, `q` and `Escape` hold the entries they held on `main`, in their order, and one more each — `s  →  [(help-view-source)]`, first among the entries of `s`; `q  →  [(help-source-bury)]`, third; `Escape  →  [(help-source-bury)]`, second — each with the docstring of its command; the keys `q` and `Escape` sit where they sat, and the key `s` follows the entry of `S-TAB` where it followed the entry of `{` on `main` (the page lists the keys in the order of the editor's key table, and a key bound again goes to the end of it). The other pages are those of the record, as the tests of #424 and #425 compare them.
- **D-11 — the gates.** The typecheck of the four projects; the tests of the branch; the attack on the tests by mutation; the test files that read what the change touches; the full unit suite and the sweep once, on the final code, against the known failures; the live proof from a source tree and from the binary.

## 5. Open — what nobody has decided, and what was built meanwhile

- **The colours of the definition (M8).** The page shows the definition in one colour. RFC-052 section 6.1 gives the source lines the colours of a T-Lisp file through `buffer-set-languages`, which is piece 2 of #423: it is not on `main` (stuck at 7/10) and, by the decision of the user of 2026-12-07, comes last of the queue. M8 waits for it. The page is written so that piece has one place to declare: the lines between the line of Source and the next title of a section.
- **`*Help*`, `*Info*` and `*Cheatsheet*` are taken by their name.** The commands of the help find a buffer by its name, make it writable and write it again. A buffer of that name that is not theirs is overwritten. It is the class of the source buffer of this spec (closed here for that buffer only, 3.4), and it is on `main` for those three: not changed here.
- **The name of the source buffer.** `*Source: commands/describe.tlisp*`, and one buffer `*Source: evaluated live*` for every text evaluated live (the next one replaces the text). The user may want a buffer for each text.
- **A name only its module defines is not in brackets** on a page: `help-linkify` knows the names of the exports. RFC-052 section 6.4 and its measure M5 (phase 4, #427) put such names in brackets.
- **A definition its file holds as a string.** A module that evaluates a string (`(editor-eval-tlisp "(defun …")`, as `debugger.tlisp` does for `debugger-on-error`) defines a function whose revision is that string: its page says `evaluated live; no file holds it`, and `s` opens the string alone. One function on `main`. The editor cannot tell a string a file evaluated from one a person evaluated: nothing says which it was.
- **Plugins** (`loadPluginsFromDirectory`) are still evaluated as texts with no name. Nothing loads them at the start of the editor today.
- **The line of Source names the first line of the form**, where the definition begins; the function value holds the place of its name. They differ only when a form is written with its name on a later line.
- **`line` and `column` are 1-based**, as the line of Source writes them and as `help-source-location` answers its line.
- **A reference inside the definition is not followed by Tab**: the lines of the form hold no reference of the page (3.3). Enter on a symbol of the form, with the cursor put there by hand, still describes it, as it does on any line.

## 6. What this spec does not change

- `help-source-location` and the Source section of the page of a variable.
- What a key and M-x run: the resolver of the dispatch has its three steps.
- The pages of a key, of a mode, of apropos, of apropos-documentation and of helpgrep, beyond the entries the new key and commands add to the page of a mode and to the lists of names.
- The macros: a macro keeps no definition location and has no page (RFC-052, 6.5; #428).
- The fallback bindings of the editor, `tmax -e`, `eval-buffer`, `eval-last-sexp`: a text that was evaluated is a definition made live.
