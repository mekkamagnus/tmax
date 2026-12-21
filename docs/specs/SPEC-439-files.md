# SPEC-439: files in the standalone runtime: `append-file`, `for-each-line`, `load`, and the folder of the script

**Status:** landed, grade 9 (round 2, by `glm-5.4[1m]` headless; round 1: 8.5, by codex; both on the code before the two rebases of section 2.6), 2026-12-21 (L1, row 7 of 8; issue #439)
**Date:** 2026-12-11
**Branch:** `l1-439`, begun from `main` `9f3a1ce6`, rebased onto `main` `b24657ee` on 2026-12-13 and onto `main` `07ca1374` on 2026-12-21 (section 2.6)

The measures, the decisions and the logs this spec names (`GRADE/439/…`, `L1-ORDER.md`) are records of the worktree and are not committed: every fact this spec states is written here. The user decided the goal, the place of the code and the first step (`L1-ORDER.md`). Nothing in section 5 is a decision of the user.

## 1. Goal

A script of the standalone runtime adds to a file, reads a file line by line, loads a file of forms in the global scope, and requires a module that is beside it.

- **`append-file`** adds a string at the end of a file and makes the file when it is not there.
- **`for-each-line`** gives each line of a file to a function, reading the file in pieces. No value type is added.
- **`load`** reads a file and evaluates each form in the global environment, as Common Lisp does. An error stops the load and says the file and the line.
- **The folder of the script** is searched by `require-module` before the working directory.

The three names are primitives of TypeScript: they reach the file system, and `load` evaluates code (`L1-ORDER.md`: "TypeScript keeps … the file system"). In the standalone runtime profile the three names are bound by that profile alone: none is bound by a `TLispInterpreterImpl` made alone. The editor binds `append-file` and `load` to other functions, which do not change.

What the row changes beside the four points:

- **The interpreter** has a method `executeEach`, and `execute` is a call to it (section 3.4): `load` needs to know the form of the file that was running when an error was made.
- **The manual** has a section, Files, in its chapter Standalone Runtime (the entry of `for-each-line`; `append-file` and `load` in prose), a paragraph in the entry of the editor's `append-file` and a sentence in the entry of its `load` that say what the standalone runtime profile does with the names, and the folder of the script in its list of the search in Standalone Module Loading; `tlisp.info` is rebuilt (section 3.8).
- **`cli.ts`** gives the folder of the script to the interpreter.

## 2. What is on main today (`9f3a1ce6`)

The measures of this section are in `GRADE/439/probes/`. Each was made on main (`9f3a1ce6`), on the binary of its code (`GRADE/439/bin/tlisp-before`) or on an interpreter made in process, unless its record is named as a measure on the code of the row (as some of section 2.2 are).

### 2.1 The names

- `src/tlisp/io-ops.ts` binds `print` (`:53`), `princ` (`:59`), `read-line` (`:65`), `read-file` (`:74`), `write-file` (`:87`), `file-exists?` (`:103`) and `directory-files` (`:112`). `read-file` reads a whole file; `write-file` writes a whole file. None has a docstring.
- In the standalone `(apropos "file")` gives `("directory-files" "file-exists?" "read-file" "write-file")`, `(apropos "load")` gives `("loaded-modules")`, `(apropos "line")` gives `("command-line-args" "read-line")`; `(boundp 'append-file)` and `(boundp 'load)` give `nil` (`p4-before-names.log`).
- `append-file` exists in the editor (`src/editor/api/file-ops.ts:687`): two arguments, a path and a string; its synchronous call gives `nil`; it expands `~` and drops a lone half of a surrogate. `load` exists in the editor (`src/editor/api/load-ops.ts:77`): it gives `nil`, and looks for FILE, then for FILE with `.tlisp` appended, in the working folder and in the load path.
- A `TLispInterpreterImpl` made alone has no `load` and no `append-file`: both are bound by the API of the editor.

### 2.2 What a failure carries

`load` reads the file whole (`readFileSync`), then `interpreter.execute(source, env, revision)` parses every form of SOURCE before it evaluates one, evaluates the forms one after the other, and returns the error of the first that fails (`src/tlisp/interpreter.ts:378`). The caller is not told which form was running. What the error carries (`snapshot-2.log`):

- `snapshot.failure` holds the line and the column, counted from 0, of the expression that failed, and the revision of its source. It is there for an error the evaluator locates, for the error of a builtin, for `(error …)` and for an error of the reader. A `return-from` at the top level makes an error that carries none (`f` of `snapshot-2.log`).
- `diagnostic` is there for an error the evaluator locates, for an error of the reader and for a builtin that throws (`g` of `snapshot-2.log`: `Value is not callable`); an error a builtin answers (`read-file failed`) and `(error …)` have none, and the entry point prints `Error: MESSAGE` for them, without a place (`p7-script-err-line.log`, `p8-builtin-err-line.log`). Their place is in `snapshot.failure`.
- `snapshot.frames` holds a frame a call entered, with the line and the revision of its call. A tail call replaces the frame of the caller: when a function of a module whose body is one call of `error` fails, the stack holds the frame of `error` alone and no call in the file that called the function (`S-27` of `debug-green-1.log`, on the code of the row before its fix).
- The parse cache (`src/tlisp/interpreter.ts:301`) hands the forms of an earlier parse of a text to a later evaluation of that text, and the places of those forms name the revision of the earlier evaluation: the first load of a file said line 2 for a failure inside a function of the file, and its second load said line 3 before the revisions were compared by what they are (`behaviours-1.log`, rows 4a and 4b, on the code of the row before its fix). The key of the cache has the origin, the name as it was given and the text: the same text under another name, in another folder, or first as a string, is parsed again, and a failure in it names its own line (`probes/round2-1.log`, rows 1a to 1g).
- On that main `ParsedForm.span` was the span of the first token of the program, for every form after the first: the parser looked for the token that started the form and took `this.tokens[0]` (`src/tlisp/parser.ts:185` to `:188` of `9f3a1ce6`; `form-spans-3.log`). The evaluator reads the place of an expression with `getSourceSpan` (`src/tlisp/source-metadata.ts`), which was right for the three forms measured. On main `b24657ee` the parser gives each top-level form its own span (#393): section 2.6.
- An error that has no snapshot gets one when it leaves the call of a builtin: the evaluator captures it at the call bracket (`captureAtCall`, `src/tlisp/evaluator.ts:455`), with the frame of the builtin. So the error `load` answers for a `return-from` at the top level of a file has a snapshot, and the error of the form has none (S-32d).

### 2.3 The loader

- `createModuleLoader` (`src/tlisp/module-loader.ts:89`) looks in the embedded modules, in the core path (`coreRoot`, `:94`: the modules `editor/`, `std/`, `fikra/` and `stagehand/`), then in `searchRoots` (`:100`): `cwd`, the entries of `TLISP_PATH` (`:96`), the package roots and the user roots (both empty unless the profile is given them). In each root it looks for NAME`.tlisp`, then for NAME`/plugin.tlisp` (`:161`). The folder of the script is nowhere: `cli.ts` gives the interpreter `{ allowShell: true, argv }` (`src/tlisp/cli.ts:53`).
- The editor calls `createModuleLoader` with `coreRoot` alone (`src/editor/editor.ts:415`).
- An embedded module is found before a file of the same name in the working folder (`module-facts-1.log`, row 5a).
- `ModuleLoaderOptions.cwd` is read when the interpreter is made; when no `cwd` is given, `process.cwd()` is read then (row 3a).

### 2.4 Common Lisp, measured on sbcl 2.5.2

`sbcl-2.log` (rows 1 to 8), `sbcl-4.log` (rows 9 to 12), `sbcl-6.log` (rows 12, 13 and 15):

- `(load "a.lisp")` gives `T`. `(load "a")` finds `a.lisp`: a name without a type finds the file with the type of the sources.
- A file that is not there, a folder, and a name without a type that names no file: an error of class `SIMPLE-FILE-ERROR`. With `:if-does-not-exist nil`, a missing file gives `NIL`.
- An error in the third line of a file stops the load: the form after it did not run, the `defun` before it stays. sbcl writes, as its context, `While evaluating the form starting at line 2, column 0 of FILE`.
- `read-line` gives `("a" "b")` for a, LF, b; `("a")` for a, LF; `("a" "")` for a, LF, LF; no line for an empty file; `("")` for a LF alone. It keeps a return in a line: a, CR, LF, b gives two lines of the characters (97 13) and (98). A file whose lines end with CR LF loads, and so does a file without a new line at its end.
- `load` gives `T` whatever the value of the last form is (row 13, with `:print t`).
- sbcl reads a file form by form: when a later form does not read, the forms before it were evaluated and the function they defined stays bound (`sbcl-7.log`, rows 1 to 6). T-Lisp reads and parses the whole file before any form is evaluated (section 3.4); that difference is under Open (item 19).
- sbcl has no guard against a file that loads itself: its control stack is exhausted and the process dies (`sbcl-8.log`).
- `(load "a.lisp")` when only `a.lisp.lisp` is there is a file error: sbcl appends its type to a name that has none (`sbcl-9.log`). The `load` of the editor appends `.tlisp` to any name that does not end in it, and so does this one.

### 2.5 The dialect and the machine as measured

`facts-1.log` (main): a function is given to a builtin of today quoted, bare, as a string or as a builtin (`mapcar`, rows 1a to 1h); a number, or a symbol bound to a number, makes `Value is not callable`; the message of `(error "boom")` is `"boom"`, between quotes, and the handler of `condition-case` receives that string; `setq` of a name that is not defined is an error (`set!: variable 'zz-n' is not defined`), so a variable of the global scope is made with `defvar`; `read-file` of a file that is not there gives `read-file failed` with `path` and `error` in its details, and `error` holds `ENOENT`. `spy-read-2.log` (this machine): `openSync` of a folder answers a descriptor and `readSync` on it throws `EISDIR`; a spy on `node:fs` sees the reads of a function of another module; a streaming decoder keeps a character of two bytes that is cut in two. `after-read-1.log` (the code of the row): `readFileSync` with UTF-8 keeps a mark of byte order at the start of a file (the code 65279) and reads a byte 0xff as the replacement character (row 1 and row 2); a string with a lone half of a surrogate is written as the bytes `ef bf bd` (row 3b).

### 2.6 The rebases (2026-12-13 and 2026-12-21)

The row was begun and graded on `main` `9f3a1ce6` (round 1: 8.5 by codex; round 2: 9 by `glm-5.4[1m]` headless). It was rebased twice. Each rebase is the word of the lead, by the word of the user.

**The first rebase (2026-12-13).** The eleven commits of the branch, from `9f3a1ce6` onto `main` `b24657ee` (#452 the undo, #393 the REPL), without a conflict. None of the nine files the branch changes was changed on `main` between the two heads (`git log 9f3a1ce6..b24657ee -- <the nine files>` names no commit).

**The span of a form.** #393 fixes on `main` the defect of section 2.2 (`54d96e2c`: the span of each top-level form is its own, from its first token to its last; `src/tlisp/parser.ts`; the loop of the parser is as #393 left it on `07ca1374`). This row had got around that defect in its own way: `load` read the place of the form that was running with `getSourceSpan(form.value)`, as the evaluator reads the place of an expression. By the word of the lead (2026-12-13) the row takes the fix of `main` and drops its own way: the branch changes no line of `src/tlisp/parser.ts`, and `load` reads the place in the field `span` of the form `executeEach` handed to it. `io-ops.ts` no longer imports `getSourceSpan`.

**What the reading changes, measured** (`GRADE/439/probes/form-spans-5.ts`, `probes/form-spans-7.log`, on `458fdd84`).

- The 167 `.tlisp` files found under `src/`, `examples/` and `tmax-use/`, and six texts (those of S-27, S-30, S-30b, S-32c and S-33, and a file of four atoms): 173 files, 255 top-level forms, all read.
- The START of the place, from which the line of the error is taken, is the same by the two readings for the 255.
- The END differs for 251 of them: under `getSourceSpan` it was the end of the first token of the form, for every list form; under the field it is the end of the last token of the form. The four whose ends are equal are the four atoms of the last text.
- **Nothing that a script of the standalone can reach reads that end** (`probes/end-reader-1.ts`, `end-reader-3.log`). The renderer of the entry point and of the REPL (`renderDiagnostic`, `src/tlisp/diagnostic-renderer.ts`) reads the start alone. `tlisp-last-error-json` reads the end, through `diagnosticToJSON` (`src/tlisp/diagnostics.ts`), but of the last diagnostic of the debug state, which is the diagnostic the evaluator made and not the copy `load` answers: after a load that fails in a module it gives the place in the module (two failures measured: an undefined symbol, and a builtin that throws), after a load that fails in the file, the failing expression. `diagnosticToLSP` reads the end and has no caller in `src/`, `bin/` and `scripts/`.
- **The row S-32c** compares the whole place since 2026-12-21: from the first character of the form of the file that was running to its last (of `s32c-lib.tlisp`: from line 2, column 0 to line 2, column 13, counted from 0). Its new assertion is seen red on the value of the old reading: `end` 1 where 13 is expected (`red-s32c-end-1.log`). The mutation C57 puts the end of the first token in place of the end of the form.

**The second rebase (2026-12-21).** The twelve commits of the branch, from `b24657ee` onto `main` `07ca1374` (809 commits), by the word of the user ("do l1 row 7 in place of working on the manual"). Two files were in conflict:

- `docs/tmax/tlisp.info`, a built file, at five commits: the side of `main` was taken at each of them, and the file was built again from the merged `docs/tmax/tlisp.texinfo` (`makeinfo --no-split`, texinfo 7.3) in the commit that follows the twelve, and again after each change of the texinfo since. A build of the merged source under its own name in a private folder is the same file: identical after the header, which names the output, and in the tag table, whose byte offsets shift with the length of that header (`info-compare-2.log`). The `tlisp.info` of `main` `07ca1374` is itself the build of its `texinfo` (the same comparison).
- `src/tlisp/module-loader.ts`, at the first commit, read on both sides: `main` builds the list of the search roots in `resolveModuleLoaderOptions` (#406), and the folder of the script (`scriptDir`) is the first of that list, where the row had it.

**The manual under the rules of the reference.** Between the two heads `main` gained the reference of T-Lisp (#469) with rows that read the manual (`test/unit/tlisp-reference-469.test.ts`): a name has ONE entry; a count of the names the standalone binds; the 52 names of the editor API are bound in the editor and not in the standalone. On the rebased head that file was red (`touched-469-reference-1.log`): `append-file` had three entries and `load` and `for-each-line` two; the standalone bound 167 names for 164; the standalone bound `append-file`. What was done, by the rule of `main` (`GRADE/439/decisions.md`, row 17):

- The manual has one entry by name (section 3.8): `for-each-line` keeps the entry of the section Files; `append-file` and `load` keep the entry of the editor, and a paragraph and a sentence say what the standalone runtime profile does with the name; the two texts of the row are prose in the section Files; I/O has no entry of the three names.
- The row of S-45 was written again for that shape (it also asserts the one entry by name and the node of each); S-36 asserts that the API of an Editor binds no `for-each-line`.
- Two rows of `test/unit/tlisp-reference-469.test.ts` were changed, each by a name: the count of the names the standalone binds is 167, and the three of #439 are looked for by name (`NAMES_SINCE_439`); the row "not in the standalone" leaves `append-file` out by name (`BOUND_IN_THE_STANDALONE_TOO`). Its other rows are not changed.

**On the rebased head.** The typechecks of the four projects are clean (`typecheck-rebase-3.log`, and `typecheck:test` again after the change of the two test files: `typecheck-rebase-4.test.out`); the test file gives 68 pass and 0 fail (`green-rebase-5.log`); the file of mutations holds 143, each text found once in its file (`tools/check-mutations.ts`). The test of the reference on this head gives 30 pass and 0 fail (`touched-469-reference-3.log`: 465 s, on `dfebc079` with the five files of that change not yet committed).

**No grading round ran on the code of either rebase.** The loop of the row was over before the first; the change of the reading was made by the word of the lead. What changed since the grade of round 2 is this section alone: the reading of the place, the rebuilt `tlisp.info`, the place of the folder of the script in the list of the loader, and the shape of the manual under the rules of the reference. The chain of the end ran on the rebased code on `1182a4d4`: section 7.

## 3. The rule

### 3.1 Where each lives

| What | Where |
|---|---|
| `append-file`, `for-each-line` | `registerIOPrimitives` (`src/tlisp/io-ops.ts`), beside `write-file` and `read-file` |
| `load` | `registerLoadPrimitive` (`src/tlisp/io-ops.ts`), called by `registerStandaloneProfile` (`src/tlisp/profiles/standalone.ts`) after `registerIOPrimitives`: it takes the class `TLispInterpreterImpl`, for `executeEach` |
| the folder of the script | the option `scriptDir` of `ModuleLoaderOptions` (`src/tlisp/module-loader.ts`); `cli.ts` gives it for a script |
| the docstrings | `APPEND_FILE_DOCSTRING`, `FOR_EACH_LINE_DOCSTRING` and `LOAD_DOCSTRING`, exported from `io-ops.ts` and put on the functions by `defineDocumentedBuiltin` (`src/tlisp/documented-builtin.ts`) |

`registerLoadPrimitive` is a function of its own because `io-ops.ts` is given the interface `TLispInterpreter` and `executeEach` is a method of the class. No type of `src/tlisp/types.ts` changes.

### 3.2 `append-file`

`(append-file PATH CONTENT)` adds CONTENT, a string, at the end of the file PATH and gives `nil`.

- The file is made when it is not there. The folder of PATH must be there.
- The write is complete when the call returns: the call is `appendFileSync`, and the next read of the file gives the text (S-3). Nothing more is asked of the disk than the system does for a written file.
- Nothing else is written: no new line comes before or after CONTENT.
- The path is taken as it is written: `~` is not the home folder, as for `write-file` (S-4). A lone half of a surrogate in CONTENT is written as the replacement character, as for `write-file`. The `append-file` of the editor does otherwise.
- It takes two arguments exactly. The errors, in the order the code meets them: another number of arguments (`append-file requires exactly 2 arguments`, with `actual` in the details); a disabled file system (`append-file filesystem access is disabled`); an argument that is not a string (`append-file requires a string argument`, a TypeError, with `actual`); a file that cannot be written (`append-file failed`, with `path` and `error` in the details, the message of the system). These are the messages of `write-file` on main, with the name changed.

### 3.3 `for-each-line`

`(for-each-line FUNCTION FILE)` calls FUNCTION with each line of the file FILE, a string, from the first to the last, and gives `nil`, whatever FUNCTION gives.

**The lines of a file.** A line ends at a new line. A return before that new line is part of the line; a return alone does not end a line. After the last new line, the text that is left is a line too; nothing left, no line. So:

| The file | The lines |
|---|---|
| `one`, LF, `two`, LF | `one`, `two` |
| `a`, LF, `b` | `a`, `b` |
| `a`, LF, LF | `a`, an empty string |
| nothing | no line |
| a LF alone | an empty string |
| `a`, CR, LF, `b` | `a`, CR; `b` |

This is what `read-line` of sbcl gives (`sbcl-4.log`, row 9).

**The text.** The lines are those of the text `read-file` gives for FILE (`readFileSync` with UTF-8): bytes that are not a well-formed character read as the replacement character, and a mark of byte order at the start of the file is a character of the first line. The decoder is made with `ignoreBOM`, because the decoder by default takes that mark away (`after-read-1.log`, row 1, on the code of the row before its fix).

**A file that grows.** Reading stops at the first read that brings no bytes. What is appended to FILE before that read is read, joined to the text of the line not ended yet; the last line without a new line is given after the end of the file has been read, and what the function appends then is not read by the call. A function that appends to FILE a line for each line it is given keeps the call running without end when the file ends with a new line (`probes/round1-2.log`, row 1: the process was stopped after 20 s and the file had 962,926 bytes); when the last line has no new line, that line is given after the read that brought nothing, and the call ends (S-14c); a function that appends a bounded number of lines sees the call end (S-14c). This is built and not decided (item 18).

**FUNCTION.** A function, or a symbol or a string that names a function of the global scope (a lookup in `globalEnv`, parents included: a builtin is found; a lexical binding of a call is not reached). Another value makes the error `for-each-line requires a function`, a TypeError, with `actual` in the details; `mapcar` makes `Value is not callable` for the same value (`facts-1.log`, rows 1e and 1f). FUNCTION is looked up once, before the file is opened: a function defined again under that name during the reading does not get the lines after (S-10b).

**The pieces.** The file is read by pieces of 65,536 bytes (`LINE_PIECE_BYTES`), decoded by a decoder that keeps a character cut by the end of a piece. A line is given to FUNCTION when the piece that holds its end has been read, and the last line of a file that does not end with a new line when the end of the file has been read. A file no longer than one piece is read whole. One line is held whole, however long it is: a file of one line is held whole.

**The exits.** An error made by FUNCTION is the answer of the call: the reading stops, the lines before the failing one were given to FUNCTION and the lines after it are not, though the rest of the piece read last was read from the file. An error a builtin given as FUNCTION makes is that error: `car` gives `car requires a list argument` and `funcall` gives `Undefined function: 1` for a line that names no function (`exits-1.log`, rows 4 and 5). A `return-from` written in a lambda given as FUNCTION exits the lambda, as it does for `mapcar`: every line is still read and the function around the call goes on (rows 1 to 3). So an error is the only way for FUNCTION to stop the reading before the end. A file that cannot be opened makes an error whose message is `for-each-line failed` and whose details hold `path` and `error`, the message of the system; FUNCTION is not called then. A read that fails after lines were handed over makes the same error. A folder is a file that cannot be read (`EISDIR` at the first read). Only the calls of the file system are guarded: what FUNCTION throws goes on as it is. The descriptor is closed on every way out; a close that fails does not change the answer: the call only read, and what it read is what it answers. The other errors, in the order the code meets them: another number of arguments (`for-each-line requires exactly 2 arguments`), a disabled file system (`for-each-line filesystem access is disabled`), FUNCTION not a function, a FILE that is not a string (`for-each-line requires a string argument`).

### 3.4 `load`

`(load FILE)` reads FILE and evaluates each of its forms in the global environment, from the first to the last, as the top level of a script does, and gives `t`.

**The file.** FILE is a path as it is written: a relative path is beside the working folder of the process, as for `read-file`. A file of that name is read as it is, whatever its ending. When the system says that no file has that name (its code is `ENOENT`; a folder, or a file that cannot be read, is not that answer: S-23) and FILE does not end in `.tlisp`, the file with `.tlisp` appended is read. The error and the diagnostic of a file read that way name FILE as it was given (S-22). No other folder is searched: not the folder of the script, not `TLISP_PATH`. Each call reads the text of the file again.

**The scope.** The forms run in `globalEnv`. A function the file defines, a variable made at its top level and a module it loads are seen by the code after the load, by `eval` too; the forms of the file see what was defined before the load. A function the file defines and a variable made at its top level are not seen by a function of a module, as a function of a script is not (S-19b). The module the file loads stays in the registry of the interpreter (S-19 calls its function after the load). The value of the last form is not given: `load` gives `t`, for a file whose last form is `(+ 1 2)`, for an empty file and for a file of comments.

**The order.** The file is read whole before any form is evaluated. An error made by a form stops the load: the forms after the failing one are not evaluated, and the definitions before it stay. A form that does not read stops the load before any form is evaluated: a function an earlier form defines is not defined (`after-read-1.log`, row 4).

**The errors.** In the order the code meets them: another number of arguments (`load requires exactly 1 argument`); a disabled file system (`load filesystem access is disabled`, and no form is evaluated); FILE not a string (`load requires a string argument`); a file that is not there (`load: file not found 'FILE'`, with the name as it was given); a file that cannot be read, a folder among them (`load: cannot read 'FILE': MESSAGE`, the message of the system, with `path` and `error` in the details).

**The line.** The error of a form says the file, a line and the message of the failure: `load: FILE:LINE: MESSAGE`; when no line is known, the file and the message: `load: FILE: MESSAGE`. A handler of `condition-case` receives the message, a string, and nothing else of the error (`facts-1.log`, rows 2b and 2c). The error is the error of the form in a copy: its variant and its details are those of the form's error, and its snapshot too when the form's error has one. An error that has none, a `return-from` at the top level, gets a snapshot at the call of `load`, from the evaluator, as any error of a builtin does (S-32d). The error of the form is not changed.

| The failure | LINE | The rows |
|---|---|---|
| an expression of the file, and the error places it | the line of that expression | S-24, S-25, S-26, S-29, S-34b |
| an error that places no expression (a `return-from`), or a failure in another source: a function of a module, of the script, or of a file the file loaded | the line where the form of the file that was running begins | S-27, S-28, S-30, S-30b, S-48 |
| a form that does not read | the line where the reader located its error | S-24b, S-29 |
| an error of which no line is known | none: `load: FILE: MESSAGE` | no row: the case was not met |

The first line is read from `snapshot.failure` when its source is the file loaded. Two revisions are one source when they are one object, or when they have the same name at the same place and the same text: a second load of a file shares the forms of the first parse (section 2.2). The second line is that of the form `executeEach` handed to `load` before the evaluator ran it, read in its field `span` (section 2.6). The fourth line is met when the evaluator kept no place of the failure and no form ran; no row makes it, and no measure met it.

**The diagnostic.** An error that has a diagnostic keeps a copy of it, with the new message and the file as its source (`kind` `user`, `name` and `uri` the path as it was given). For a failure in the file the place of the diagnostic is what it was. For a failure in another source the place of the diagnostic becomes that of the form of the file that was running: without it the diagnostic would put a line of the other source under the name of the file. The entry point prints the diagnostic, with its place (`--> FILE:LINE:COLUMN`) when the diagnostic has one: a diagnostic without a place, as that of a builtin that throws, prints its stack (`probes/round2-1.log`, row 2). An error that has no diagnostic keeps none, and the entry point prints `Error: load: FILE:LINE: MESSAGE`.

**The chain.** A file that loads a file that fails gives `load: A:LINE-A: load: B:LINE-B: MESSAGE`: each `load` says its own file and line. A file that loads itself at its top level, or at its top level loads a file that loads it, is loaded again at each load, and the forms before each load act again, until the limit of the stack of the evaluator stops it (`self-load-1.log`: the entry point exits with 1; the error ends with `Maximum call stack size exceeded.`). There is no guard against a cycle (item 13).

**A shebang** at the start of the file is not taken away. The entry point takes it away for a script (`stripShebang`, `cli.ts`); `load` does not: the line reads as a form whose head is the symbol `#!/usr/bin/env`, and, when the rest of the file reads, the evaluation fails with that undefined symbol at line 1.

**`executeEach`.** `TLispInterpreterImpl.executeEach(source, env, origin, scope, onForm)` is the body of `execute` with one line more: each top-level form is given to ONFORM before the evaluator runs it. `execute(source, env, origin, scope)` is a call to `executeEach` with no ONFORM. The interface `TLispInterpreter` does not change, and no caller of `execute` changes.

**The callers.** `load` evaluates in `globalEnv` wherever it is called: at the top level, or inside a function of a module (S-27b). The asynchronous evaluator calls the same primitives: `executeAsync` with `load`, with `for-each-line` and with a load that fails answers as `execute` does (S-18b).

### 3.5 The folder of the script

`ModuleLoaderOptions.scriptDir` is the folder of the script. `cli.ts` gives `dirname(resolve(path))` for a script, and nothing for `-e` and for the REPL. The loader puts it at the head of `searchRoots`, before `cwd`: the embedded modules and the core path come before it, as they come before the working directory; `TLISP_PATH`, the package roots and the user roots come after. In the folder it looks for NAME`.tlisp`, then for NAME`/plugin.tlisp`, as in every root. A module of the core path is found before a module of the same name in the folder of the script (S-41b). A module that is loaded already is the module a later ask gives, and its file is not read again (S-44b). A module that is not found lists the folder in `searched` before the working folder (and after the candidates of the core path, for a module of the core).

The folder is that of the path of the script as it is written: a relative path is beside the working folder, and a link in the path is not resolved (`path.resolve` reads no folder): for a link to the file of the script, the folder of the link is searched and not that of the file. The editor gives no `scriptDir` (`src/editor` names none).

### 3.6 What does not change

- The editor: its `append-file`, its `load` (S-36: nil on a synchronous call, `load: file not found 'FILE'` for a file that is not there), its loader, its pages of help (the section Files holds no line with the word `defun`, so the page of `helpgrep-run defun` is the record of #428 by its text).
- The other primitives of the standalone: `read-file`, `write-file`, `file-exists?`, `directory-files` and `read-line` keep their code and their messages.
- The search of `require-module` for everything that is not the folder of the script.
- No type of `src/tlisp/types.ts`, no special form, no evaluator, no library of T-Lisp, no dependency.

### 3.7 The docstrings

`(doc 'append-file)`, `(doc 'for-each-line)` and `(doc 'load)` give the docstring of the function and the names of its parameters: `append-file (path content)`, `for-each-line (function file)`, `load (file)`.

### 3.8 The manual

`docs/tmax/tlisp.texinfo`. A name has ONE entry in the manual: that is the rule of the reference since #469 (`test/unit/tlisp-reference-469.test.ts`, its rows 1 and 7), and the manual of this row is written under it (section 2.6).

- The chapter Standalone Runtime has a section, Files, between Standalone Module Loading and Formatting Output. It holds the entry `for-each-line function file`, which is the one entry of that name in the manual, and the texts of `append-file` and of `load` in prose: each sentence is as it was, but neither text is an entry, because the one entry of each of those names is the entry of the editor.
- `append-file` keeps the entry of the editor, under Editor API --- Files. Its line and its block of examples are those of `main`. A paragraph was added: the standalone runtime profile binds the name too; there a path is taken as it is written (a tilde is not the home folder), a lone half of a surrogate is written as the replacement character, as `write-file` writes it, and the errors are those of section 3.2.
- `load` keeps the entry of the editor, under Editor API --- Loading. A sentence was added: in the standalone runtime profile `load` is another function, which takes FILE as it is written (the name with `.tlisp` appended when no file has that name), evaluates each form in the global scope and gives `t`; the section Files says the rest.
- The section Files says that the three names are bound by the standalone runtime profile, `for-each-line` by it alone, and that the `append-file` and the `load` of the editor are other functions, with their places.
- Its section Standalone Module Loading lists the search as the `tlisp` command makes it (six items, the folder of the script the third) and says what that folder is. On `main` `9f3a1ce6` the list named three roots.
- Its section I/O has no entry of the three names (before 2026-12-21 it had two: `append-file path content` and `for-each-line function file`). It says that the section Files describes `append-file` and `for-each-line`, where their entries are, and that the `load` of the standalone runtime profile is described there.

`docs/tmax/tlisp.info` is built from it with `makeinfo --no-split`. It has the 51 nodes of the manual of `main` `07ca1374`: a section is not a node (the branch has one section more, Files, and as many nodes).

## 4. Completion Criteria

Each criterion but S-50 and S-51 is one test or more in `test/unit/files-439.test.ts`. The rows that read an interpreter read the standalone profile in process, or a `TLispInterpreterImpl` made alone (S-5, S-16, S-36: the name is bound nowhere else), or an Editor (S-36). The rows of S-5, S-6, S-16, S-17, S-33, S-36, S-37 to S-42, S-47 and S-49 run the real entry point, `src/tlisp/cli.ts`, in a child process with a private `TMPDIR`, a private `HOME` and a private socket. S-50 and S-51 have no test in the file: their records are under `GRADE/439/`, which is not tracked.

**`append-file`**

- **S-1 — it makes the file and writes the string.** `(append-file PATH "…")` gives `nil`; the file holds the string as it is, a character of several bytes and a new line included.
- **S-2 — it adds at the end.** Two calls write their strings in their order; the empty string adds nothing.
- **S-3 — on disk at the return.** The next form of one evaluation reads the text.
- **S-4 — the errors.** One argument and three arguments: `append-file requires exactly 2 arguments`, with `actual`. A number for the first argument and for the second: `append-file requires a string argument`, a TypeError (the whole error is compared for both). A folder that is not there: `append-file failed`, with the path and `ENOENT` in the details. A path that begins with a tilde is taken as it is written: `append-file failed`, and nothing is in the HOME. A disabled file system: `append-file filesystem access is disabled`, and the file is not made.
- **S-5 — the name and its docstring.** A `TLispInterpreterImpl` made alone has no `append-file`. `(doc 'append-file)` begins with `append-file (path content)` and holds phrases of its docstring. `apropos` gives the name once.
- **S-6 — through the entry point.** A script adds its first argument to a file and exits with 0; run twice, the file holds the two arguments.

**`for-each-line`**

- **S-7 — each line, a string, in its order, and nil.** With a file that ends with a new line and with one that does not; with a function whose value is a list.
- **S-8 — the ends of a file.** As the table of section 3.3.
- **S-9 — only a new line ends a line.** A return before it is part of the line; a return alone ends nothing.
- **S-10 — the forms of FUNCTION.** A lambda, a symbol, a bare name, a string that names a function of the global scope, and a builtin.
- **S-11 — the value of FUNCTION is not used.** A function that gives nil, one that gives a number and one that gives the line each get every line, with a file that ends with a new line and with one that does not; the call gives nil.
- **S-12 — the errors.** A number, a symbol that names nothing and a symbol that names a number: `for-each-line requires a function`. One and three arguments: `for-each-line requires exactly 2 arguments`. A number for FILE: `for-each-line requires a string argument`. A file that is not there and a folder: `for-each-line failed`, with the path in the details and `EISDIR` for the folder. A disabled file system: `for-each-line filesystem access is disabled`. The function is not called for a file that is not there, for a folder and for a disabled file system.
- **S-13 — an error made by FUNCTION.** The error is the answer of the call: the two lines before its line were given to FUNCTION, the lines after its line were not, and the error is the error of the function. The same at the last line of a file that does not end with a new line.
- **S-13b — the error of a builtin given as FUNCTION.** It is that error, not `for-each-line failed`.
- **S-13c — a `return-from` in a lambda given as FUNCTION.** It exits the lambda, as it does for `mapcar`: every line is read, the expressions of the lambda after it are not evaluated for that line, and the function around the call goes on.
- **S-4c — the order of the checks.** Two wrong things at once give the error of the first check: the number of arguments, then the file system, then the types; for `for-each-line`, FUNCTION before FILE. For each of the three primitives the number of arguments comes before the file system.
- **S-13d — the error through `for-each-line`.** The error of the call has the variant, the message, the details, the place of the failure, and the severity, the code, the message and the help of the diagnostic, of the error the function makes when it is called alone.
- **S-14 — the pieces.** A file of 200,000 lines is read by `readSync` in more than one read that brought bytes; the first read is not the whole file; no read is longer than the first; no line is handed to FUNCTION before the first read; lines were handed to FUNCTION before the last read was made; a file no longer than one piece is read by one read of its whole size.
- **S-14b — the descriptor.** Closed once on every way out: a file read to its end, an error of the function at a line that ends with a new line and at a last line that does not, a function that throws, a folder, a read that fails after the lines of the first piece were given. Not opened for a file that is not there. A close that fails after it closed changes neither the answer, nor the error of the function, nor what the function throws. The function that throws is a function value made by the test and given to the primitive by the test: nothing a T-Lisp function throws reaches the primitive (it becomes an error of the call: `probes/round1-2.log`, row 2).
- **S-14c — a file that grows.** A line appended while an earlier line is given is read; an append is joined to a line longer than a piece; an append made while the last line, without a new line, is given is not read; a function that appends a bounded number of lines sees the call end (101 lines given for 99 appends).
- **S-15 — a character cut by a piece, and the size of a piece.** The first read is 65,536 bytes; a character of two bytes that the end of the first piece cuts in two is one character of its line, which is longer than a piece.
- **S-15b — a character cut by the end of the file.** A file that ends with the first bytes of a character gives the lines of the text `read-file` gives for it, and the call gives `nil`.
- **S-15c — the text is that of `read-file`.** A mark of byte order at the start of the file is a character of the first line; a byte that is no character is the replacement character.
- **S-16 — the name and its docstring.** As S-5, with `for-each-line (function file)`.
- **S-17 — through the entry point.** A script gives the number of the lines of a file and its last line.

**`load`**

- **S-18 — the test the issue asks.** `load` loads a file that defines a function and the code after the load calls it; `load` gives `t`.
- **S-18b — through the asynchronous evaluator.** `executeAsync` with `load` gives `t` and the function the file defines is seen; with `for-each-line` gives `nil`; with a load that fails gives the error with the file and the line.
- **S-19 — the global scope.** A function, a variable made at the top level of the file and a module the file loads are seen by the code after the load, by `eval` too; the forms of the file see a variable made before the load.
- **S-19b — the global scope only.** A function the file defines is not seen by a function of a module, as a function of a script is not.
- **S-20 — the value.** A file whose last form is `(+ 1 2)`, an empty file and a file of comments each give `t`.
- **S-21 — the order of the forms**, and a string with a character of several bytes.
- **S-22 — the name.** A name without `.tlisp` reads the file with `.tlisp` appended; a name with another ending is read as it is when a file has it, and is not found when neither that name nor that name with `.tlisp` appended is a file; for a name with another ending for which only the name with `.tlisp` appended is a file, that file is read; a name with `.tlisp` reads as it is, and does not get `.tlisp` appended again when no file has that name.
- **S-23 — a file that is not there, and a folder.** `load: file not found 'FILE'` with the name as it was given, for a name without `.tlisp` and for one with it; a folder gives `load: cannot read 'FOLDER': MESSAGE` with `EISDIR`. A folder is not that answer: the name with `.tlisp` appended is not tried for it, even when that is a file.
- **S-24 — an undefined symbol at line 3.** The error says the file, line 3 and the message; the forms after are not evaluated; the definitions before stay.
- **S-24b — a form that does not read.** No form of the file is evaluated: a function its first form defines is not defined, nothing the file writes is written, and the error says the line of the reader.
- **S-25 — `(error …)` at line 2, and a builtin at line 3.** Each says the file, its line and the message of the error.
- **S-26 — inside a function of the file.** The line is that of the failing expression.
- **S-27 — inside a function of a module.** The line is that of the form of the file that called it.
- **S-27b — a load inside a module.** A load made inside a function of a module evaluates the file in the global scope, as a load at the top level does.
- **S-28 — a file loaded by the file.** The error says the two files, the line of the load in the first and the line the second names (that of the failing expression; none for a file that is not there, as S-49 shows).
- **S-29 — a form that does not read.** A string that does not end, a close parenthesis with no open one and a list that is not closed: the line and the message are those the reader gives on main (`probes/reader-main-1.log`: each text run as a script by the binary of main); the reader of this branch is asked to agree with them, and `load` to wrap them.
- **S-30 — a `return-from` at the top level.** The error says the file, the line of the form that was running and its message.
- **S-30b — a `return-from` inside a form that begins at another line.** The error says the line where that form begins.
- **S-31 — a handler.** `condition-case` receives the message with the file and the line as a string, and nothing else of the error: no other name is bound in the handler to the error; the load stopped at the failing form.
- **S-32 — the diagnostic for a failure in the file.** A copy of it is kept, its message is the message of the error, it names the file, and its place is what it was (the failing expression); an error that has no diagnostic keeps none.
- **S-32c — the diagnostic for a failure in another source.** It names the loaded file, and its place is the whole form of the file that was running, from its first character to its last, not a place of the other source.
- **S-32d — the error is a copy.** The variant and the details are those of the error of the form, and the snapshot too when that error has one; an error that has none gets one at the call of `load`, whose stack holds the frame of `load`. The diagnostic is a copy that differs in its message and its source, and in its place for a failure in another source. The error of the form is not changed. The error of the form is taken at the boundary of `executeEach`: the first error the evaluation of the file returns. The diagnostic of the copy is another object than the diagnostic of the form, and the error of the form is equal, field by field, to a copy of it taken before `load` answered.
- **S-33 — through the entry point.** A script that loads a file that fails exits with 1, and its error says the file and the line: with its place for an error whose diagnostic has one, `Error: load: FILE:LINE: MESSAGE` for one that has no diagnostic. A failure in a module prints the line of the loaded file. A script that loads a file that loads exits with 0.
- **S-34 — each call reads the text again.** Loaded twice, the forms run twice and a spy sees two reads of the path; changed between two loads, the new text is evaluated.
- **S-34b — the same failing file twice.** A failure inside a function of the file names the same line at the first load and at the second.
- **S-35 — the errors.** No argument and two arguments: `load requires exactly 1 argument`. A number: `load requires a string argument`. A disabled file system: `load filesystem access is disabled`, and no form of the file is evaluated.
- **S-36 — the name, the editor, the docstring.** A `TLispInterpreterImpl` made alone has no `load`. In an Editor, `load` gives nil on a synchronous call and keeps its own error; the API of an Editor binds no `for-each-line`. `(doc 'load)` begins with `load (file)` and holds phrases of its docstring. `apropos` gives the name once.
- **S-46 — a shebang.** A file that begins with one: the shebang is not taken away, and the evaluation fails with `#!/usr/bin/env` as an undefined symbol at line 1.
- **S-47 — a file that loads itself.** The entry point exits with 1, and the error names the file at two loads.
- **S-48 — a function of the script.** The line is that of the form of the file that called it.
- **S-49 — a relative name in a loaded file.** It is beside the working folder, not beside the file that loads it.

**The folder of the script**

- **S-37 — a module beside the script.** A script run from another folder requires it.
- **S-38 — a module of the working folder.** A script of another folder requires it when the folder of the script holds no module of that name.
- **S-39 — with `-e`.** There is no folder of a script: a module that is in one folder only is not found.
- **S-40 — the same name in the two folders.** The one beside the script is loaded.
- **S-41 — an embedded module.** It is found before a module of the same name beside the script.
- **S-41b — a module of the core path.** It is found before a module of the same name beside the script.
- **S-42 — the path as it is written.** A relative path; a path through a link to the folder of the script; a link to the file of the script put in another folder, whose own folder is searched and not that of the file.
- **S-43 — in process.** The option `scriptDir` is searched before the option `cwd`; without `scriptDir` the folder of `cwd` is searched.
- **S-44 — not found, and `TLISP_PATH`.** The error lists the folder of the script before the working folder; a module of `TLISP_PATH` is still found by a script of another folder.

**The manual**

- **S-44b — a module loaded before.** A module loaded from the working folder is the module a later ask gives under another alias: its file is read once, and it is given even when its file is gone. An interpreter that never loaded it does not find it.
- **S-10b — FUNCTION is looked up once.** A function defined again under the name given to `for-each-line` during the reading does not get the lines after.
- **S-45 — the manual and its info file.** The section Files: the entry of `for-each-line` alone, `append-file` and `load` in prose, no line with the word `defun`, and its phrases. Each of the three names has ONE entry in the manual: `for-each-line` in that section, under the node Standalone Runtime; `append-file` under Editor API --- Files and `load` under Editor API --- Loading, and those two say that the standalone runtime profile binds the name (their phrases are listed in the row). The list of the search with the folder of the script as the third item of six, and its phrases. I/O has no entry of the three names and sends to the section Files. `tlisp.info` has each of the three entries once (in the chapter Standalone Runtime, the one of `for-each-line`), the two sentences of the standalone runtime profile and the folder of the script.

**The docstrings**

- **In S-5, S-16 and S-36.** `(doc 'name)` holds phrases copied from the docstring, and the rows of the manual hold phrases copied from the manual. Each row lists its phrases; beside each is written the row or the record that asserts what it says. A phrase is read with `includes`: the row proves that the text is there, and what the phrase says is proved by the row named beside it.

**The end**

- **S-50 — the gates.** The typecheck of the four projects; the tests of the branch; the attack on the tests by mutation; the test files that read what the change touches; the full unit suite and the sweep once, on the final code, clean against the known failures. The numbers are in section 7.
- **S-51 — the live proof, recorded.** The same commands run by the binary of this worktree (`bun run build:tlisp`, then `./dist/tlisp`) and by a binary of the code of main (the `main` the branch stands on, `b24657ee`: section 2.6), in a private `TMPDIR` and `HOME`: appends, a file read line by line, loads, a load that fails, and a script that requires a module beside it from another folder. The logs are under `GRADE/439/evidence/`.

## 5. Open (for the user; no decision of the user is here)

The issue #439 and its comment "Scope and rules" state the first group and ask that it be written under Open; the row chose the second group, a point no document decides (`L1-ORDER.md`, correction 18; `GRADE/439/decisions.md`).

### 5.1 Stated by the issue, for the user to decide

1. **The name of the function that reads a file line by line is `for-each-line`, and its arguments are FUNCTION and FILE.** The issue: "The name is a proposal when no document states it". Common Lisp has no such function: it reads lines from a stream with `read-line`. The name is that of no standard; the order is that of `mapcar` and `filter` in T-Lisp, the function first.
2. **The place of the folder of the script in the search.** The issue says "first". It is built after the embedded modules and the core path and before the working directory: the place the working directory had (`L1-ORDER.md`, correction 15). Before the embedded modules, a file beside a script could take the place of a module of the standard library (S-41 is the row of the order built).

### 5.2 Chosen by the row, for the user to decide

3. **A return is part of a line**, as it is for `read-line` of sbcl. A file whose lines end with CR LF gives lines that end with a return. The `read-line` of the standalone takes the return away (`src/tlisp/io-ops.ts:65` on main).
4. **The last line without a new line, the empty file and the lone new line** give what sbcl gives (the table of section 3.3).
5. **The text of the file is that of `read-file`**: a mark of byte order at the start of the file is a character of the first line, and a byte that is no character is the replacement character.
6. **`for-each-line` gives `nil`**, whatever its function gives.
7. **`load` gives `t`.** Common Lisp gives true; the `load` of the editor gives `nil`.
8. **A name without a file is read with `.tlisp` appended** when the name does not end in `.tlisp`, as the `load` of the editor does. sbcl appends its type to a name that has none, and gives a file error for `(load "a.lisp")` when only `a.lisp.lisp` is there (`sbcl-9.log`). A name with another ending that is a file is read as it is; one for which only the name with `.tlisp` appended is a file gives that file. The name with `.tlisp` appended is tried only when the system says that no file has the name (`ENOENT`).
9. **The line of the error of `load`**: that of the expression that failed when the error places it in the file; else the line where the form of the file that was running begins (the table of section 3.4). The issue asks the file and the line and says no more.
10. **The messages of `load`**: `load: file not found 'FILE'`, `load: cannot read 'FILE': MESSAGE` and `load: FILE:LINE: MESSAGE`. The first is the message of the editor's `load`.
11. **The diagnostic of the error is kept**, with the new message, the file as its source, and for a failure in another source the form that was running as its place.
12. **A shebang is not taken away by `load`.** The entry point takes it away for a script.
13. **No guard against a cycle of loads.** A file that loads itself at its top level, or at its top level loads a file that loads it, is loaded again at each load, and the forms before each load act again, until the limit of the stack of the evaluator stops it.
14. **A symbol or a string given to `for-each-line` names a function of the global scope only.** A lexical binding, and a name qualified by the alias of a module (`alias/name`), are not looked up. A symbol that names a number makes `for-each-line requires a function`, where `mapcar` makes `Value is not callable`.
15. **A link in the path of the script is not resolved**: the folder searched is the folder of the path as it is written.
16. **The order of the checks**: first the number of arguments, then the file system, then the types; for `for-each-line`, FUNCTION before FILE.
17. **A lone half of a surrogate is written as the replacement character** by `append-file`, as by `write-file`. The `append-file` of the editor drops it.
18. **The points of the reading itself**: a piece is 65,536 bytes and one line is held whole, however long it is; a close of the descriptor that fails changes nothing; what FUNCTION throws goes on as it is (nothing a T-Lisp function throws reaches the primitive: it becomes an error of the call); the path of `append-file` is taken as it is written; a file that grows while it is read: reading stops at the first read that brings no bytes, and a function that appends a line for each line it is given keeps the call running without end when the file ends with a new line; an error is the only way for FUNCTION to stop the reading before the end.
19. **A form that does not read stops the load before any form is evaluated.** sbcl reads a file form by form, so the forms before it are evaluated and their definitions stay (`sbcl-7.log`). T-Lisp reads and parses the whole file first, because `load` is a primitive over `execute`.
20. **FUNCTION is looked up once, before the file is read**: a function defined again under that name during the reading does not get the lines after.
21. **A file read with `.tlisp` appended is named by the name as given** in the error and in the diagnostic of `load`.

## 6. Seen on the way (not filed, not changed)

Facts of main `9f3a1ce6`, each measured or read for this row.

1. **The error of a script that has a diagnostic names its line and not its file; one that has none names neither.** The entry point evaluates a script with no origin (`src/tlisp/cli.ts:53`): an undefined symbol prints `--> 3:2` (`p1-error-line3.log`), a form that does not read prints `<string>:3:8` (`p3-parse-error.log`), and `(error "boom")` prints `Error: "boom"` (`p7-script-err-line.log`).
2. **An error a builtin answers and `(error …)` have no diagnostic**, so the entry point prints `Error: MESSAGE` without a place for them (`p7-script-err-line.log`, `p8-builtin-err-line.log`). Their place is in `snapshot.failure`.
3. **`ParsedForm.span` is the span of the first token of the program, for every form after the first** (`src/tlisp/parser.ts:185` to `:188`). No more on `main` `b24657ee`: #393 fixed the parser (section 2.6).
4. **A tail call replaces the frame of the caller on the stack of the error** (`debug-green-1.log`, S-27).
5. **`src/tlisp/module-loader-standalone.ts` has no caller** in `src/`, `test/`, `bin/`, `scripts/` and `tmax-use/`; five documents under `docs/` name it (`facts-docs-1.log`).
6. **The list of the search in the manual named three roots** on main; the code searches also the core path. This row writes the list as the code makes it.
7. **The `read-line` of the standalone reads all of the standard input** and keeps its first line (`src/tlisp/io-ops.ts:65`).
8. **On main no primitive of `io-ops.ts` has a docstring**: `(doc 'read-file)` prints `read-file` and `(no docstring)` (`probes/doc-main-1.log`). `command-line-args` (`sys-ops.ts`) and the functions of the library have one. This row gives one to its three names.

### 6.1 Out of the piece

A finding that belongs to another issue: one line by point, for the lead to file.

- **A row red under the load of the suite, green alone.** `test/unit/definition-source-426-real.test.ts`, the row M10 of #426 (the page of `help-follow` on the screen of a real client): it timed out in the full unit suite of this row (a wait of 60 s for that page: `GRADE/439/full-suite.log`) and is green alone on `main` `07ca1374` (`alone-final-3.log`) and on this branch, its whole file alone: 2 pass, 0 fail (`alone-426-file-branch-1.log`). By the word of the lead (2026-12-21) it is not a defect of this row; the file of that row is the file of `main`.
- **A row of the same class.** `test/unit/special-forms-428-real.test.ts`, the proof through SPC h f on `defun` (#428): red alone on `main` `07ca1374` (`alone-final-3.log`: "AS ON MAIN, ALONE"), red in the suite of this row in a timed wait for the page; not in the baseline of `main` (green in the suite of `main`). The file of that row is the file of `main`.

## 7. The numbers of the end

Read from the logs under `GRADE/439/` (not committed) after the chain of the end `final-3`, on `1182a4d4`. The chain ran in two takes of the lock: `chain-lock.sh` stopped after the unit suite (the suite ended by itself with 17 rows red and gave exit 1, which the script read as a suite that did not end: a fault of the script, mended), and `chain-rest.sh` ran the sweep and the typechecks (`chain-final-3-rest.launcher.log`). The steps before the suite are those of the first take (`chain-final-3.launcher.log`). Before the landing the branch was rebased onto `main` `1b98ee39` (23 commits since `07ca1374`; none of them changes a file of this row: the two changes have no file in common, read with `git diff --name-only`). The commit the chain ran on, `1182a4d4`, is `a7cdabfb` after that rebase. On the rebased head: the four typechecks exit 0 (src), exit 0 (test), exit 0 (tmax-use), exit 0 (bench) (`typecheck-landing-1.log`); `test/unit/files-439.test.ts` 68 pass, 0 fail (`green-landing-1.log`); the test of the reference alone 30 pass, 0 fail (`touched-469-reference-4.log`).

- **The test file `test/unit/files-439.test.ts`:** 68 pass, 0 fail (`green-final-3.log`: Ran 68 tests across 1 file.).
- **Red before green**, the same file on the code of `main` `07ca1374` (`red-final-3.log`, `red-final-3.xml`): 5 pass, 63 fail. The 5 that pass there state what must stay: S-38, S-39, S-41, S-44b, S-45. (S-5, S-16 and S-36 pass in part: a `TLispInterpreterImpl` made alone has no such name on main either.)
- **The attack on the tests by mutation:** ## 143 mutations: 143 killed by an expected test, 0 not (none) (`mutations/attack-final-3.md`).
- **The 47 test files that read what the change touches**, each in its own process: 47 pass and 0 other (`touched-final-3.summary`).
- **The typecheck of the four projects:** exit 0 (src), 0 (test), 0 (tmax-use), 0 (bench) (`typecheck-final-3.log`).
- **The live proof on two binaries**, the same 20 commands: `evidence/before/report.txt` (the binary of `07ca1374`, built by `build-before.sh` from a clean export: `build-before-main-07ca1374.log`) and `evidence/after/report.txt` (the binary of this worktree, built from `1182a4d4`: `build-final-3.log`). The script is `evidence/live.ts`.
- **The full unit suite, once**, on `1182a4d4`: 9557 pass, 10 skip, 1 todo, 17 fail; Ran 9585 tests across 485 files. (`full-suite.log`). The 17 rows red. Compared BY NAME with the baseline of `main` `07ca1374`, the failures of that head measured once (`scripts/main-baseline.ts compare`, `compare-final-3.log`; its last line): 15 as on main, 2 new, 1 gone; baseline 07ca1374902e135db9593a1058c5717e1bd2429d (the merge base of the head the log names (1182a4d) and origin/main as the copy on this machine stands: nothing is fetched (git fetch origin first, or --sha <sha>)); exit 1. Each name NEW was run alone on a checkout of `main` (`alone-final-3.log`; its last line): 16 as on main, 1 new, 1 gone; 2 ran alone, 1 of them red, 2 named with the separator of the log made wide; baseline 07ca1374902e135db9593a1058c5717e1bd2429d (the merge base of the head the log names (1182a4d) and origin/main as the copy on this machine stands: nothing is fetched (git fetch origin first, or --sha <sha>)); exit 1. The row of #428 (the proof through SPC h f on `defun`) is red alone on `main` too: as on main. The one name NEW is the row M10 of #426 (the page of `help-follow` on the screen of a real client): red in this suite, in a wait of 60 s for that page under the load of the suite (`full-suite.log`: "timed out waiting for the page of help-follow on the screen"); green alone on `main` (`alone-final-3.log`: "green alone") and green on the branch, its whole file alone: 2 pass, 0 fail (`alone-426-file-branch-1.log`). It is not a defect of this row (the word of the lead, 2026-12-21): the file of that row is the file of `main`. It is under Out of the piece.
- **The e2e sweep, once:** 62 passed, 2 failed (359.67s) (`sweep.log`). The names that failed: eval-27-eval-last-sexp-buffer.yaml, eval-47-tabs-viewport-misc.yaml. The two of the record (#343 and #344): the same two as in the sweeps of the landings of #627, #630, #641 and #681 on `main` (the records of those pieces on `main` name them: `RECORD-627-the-home-of-the-lock.md`, `RECORD-630-the-place-that-speaks.md`, `RECORD-641-terminal-toggle.md`, `RECORD-681-terminal-view.md` under `docs/specs/`).
