/**
 * @file tlisp-reference-469.test.ts
 * @description #469: the T-Lisp reference (`docs/tmax/tlisp.texinfo`) is complete and true to the code.
 *
 * WHAT THE ROWS PIN, and what each leaves to the grader. The reference says of itself that it
 * documents the complete editor API. These rows read the `.texinfo` and the `.info` beside it, and
 * are written so that a false statement of the manual that an example measures makes them fail;
 * what each row leaves to the grader is said with it:
 * - Row 1: every name `(apropos "")` gives in the standalone has ONE entry of its kind (Function, or
 *   Macro for a macro). On main b24657ee 38 had none (the list B of #469).
 * - Row 2: the piece is those 38 names and no others: the digest of the sorted names is the digest
 *   of the names the standalone had no entry for on main (`GRADE/469/population.ts` makes it from the
 *   manual of main; the test cannot read main).
 * - Row 3: where each name works is what its entry says, and what is said of the editor is read:
 *   the four "standalone only" are bound in the standalone and not in the editor; `apropos` is
 *   another function in the editor (its call without argument opens the prompt of the minibuffer,
 *   where the standalone answers an error) and its entry says so in one pinned sentence; no other
 *   entry speaks of the editor (the sections say that both bind the names). For each of the other
 *   33, both bind a function, and EVERY line of its examples gives in a fresh editor what it gives in
 *   a fresh standalone, except the first checked line of the three names that read the history of the
 *   interpreter, which is nil in a fresh standalone and is what the editor has recorded in a fresh
 *   editor: there only a call that gives a value is asked. The behaviour is compared, not the text of
 *   the implementation. An entry that says of the editor something in other words than "standalone
 *   only", "binds another" and the word "editor" is read by the grader (M-6), not by the row.
 * - Row 4: the line of an entry agrees with the code. Where the function value carries its
 *   parameters (two names), they are compared whole and in order. A line that ends with `...` (a
 *   rest argument) is one of exactly two (`concat`, `error`) and is held by a checked call with no
 *   argument and one with two or more. Otherwise the entry holds ONE form, `(let ((str "hello")
 *   (index 1)) (string-char-at str index))` or the same under `async-let`, whose argument names are
 *   those of the line in the order of the line: that call must give what the entry says (a value,
 *   except for the three names that need a promise), it must be an error without its last
 *   argument, and with one literal argument more it must be an error or give the same answer; the
 *   name must be called in each of the three. For a line without arguments the form is the bare
 *   call. What stands after that: the roles of the arguments can be exchanged in the line AND the
 *   example together, and a name can be invented in both; the grader reads the roles against the
 *   code (M-2).
 * - Row 5: EVERY example gives what the entry says, in every block of examples. A line is
 *   `(form)  ; => TEXT`: TEXT is what `valueToString` writes for the value (the printer of the REPL
 *   and of `tlisp -e`), or `error "MESSAGE"` for an ERROR whose message is MESSAGE (a value that
 *   prints the same is a failure). A form followed by nothing else on its line is evaluated for what
 *   it sets up and must not fail. Texinfo is undone once, the form is read with its escapes kept,
 *   and the escapes of the expectation are read once. Every checked line must CALL the name of the
 *   entry (observed: its binding is wrapped and every call is counted). A line that is not a form
 *   and not a `;;` comment, or that holds anything else after its form, fails.
 * - Row 6: `tlisp.info` names each function once.
 *
 * The prose of an entry that no example measures is read against the code by the grader (M-7 of the
 * spec), not by a row.
 *
 * THE PIECES. The issue is landed in pieces by family (`docs/specs/SPEC-469-tlisp-reference-complete.md`).
 * The first piece is the whole of list B (rows 1 to 6). The second is 52 names of the editor API, list A
 * (rows 7 to 11). A later piece adds its own rows; the last closes list A with a row over every name of
 * the code.
 *
 * PIECE 2 — the names of the editor API (`PIECE_2`). The editor binds them and no standalone does, so
 * every example runs in a fresh EDITOR, under `executeAsync`: the path a key binding takes, where the
 * evaluator waits for what a function gives back as a promise. What the rows pin:
 * - Row 7: every name of the piece is a name of the editor API on this head and has ONE entry of the kind
 *   Function; the piece is those 52 names and no others (a digest) and none of piece 1. Since #439 the
 *   standalone runtime profile binds `append-file` too, with another behaviour, and since #440 `make-vector`,
 *   `aref` and `aset`: `BOUND_IN_THE_STANDALONE_TOO`.
 * - Row 8: the line of an entry agrees with its named form and with the calls the row makes of it.  No arity
 *   is read from the function value: the function values of the editor API carry none.  The line
 *   names each argument once: required words, then `&optional` words, then `&key` words (a section a marker
 *   opens is not empty), and a last word `name...` takes what is left.  A required word may carry its keyword
 *   in the line (`make-process :command command`), and a call then spells it `:command command`: a bare word
 *   stands for a bare required word alone.  The entry holds a checked named form, whose form is
 *   `(let ((a ...) (b ...)) (name a b))`: the words of its line in its order, each bound by name in the same
 *   form, in that order; a line with optional words has them ALL in that form (a binding the call does not use
 *   sets something up: a match), and so is a PREFIX of the keywords of an `&key` section, from the first on,
 *   each as `:name name`: the value of a keyword in that form is the word it names.  In a fresh editor, in a
 *   fresh empty folder for the names that need one, the
 *   bindings establish their values first (none may fail, and none may call the name); then the call alone is
 *   observed.  It gives what the line says with the function reached.  A line with `&key`: the call with its
 *   required words ALONE reaches the function and succeeds, for its keywords are optional.  Without its last
 *   required word, and
 *   without what stands after it (and, for a rest word, without its first value), it is an error with the
 *   function reached.  With one literal more it is an error or gives the same answer; a line that ends with
 *   `name...` must take it as one more value for the rest word, and its answer changes.  For `r` required and
 *   `k` optional words, a checked line is a call of the name with `r`, `r+1`, ... `r+k` positional words, and
 *   gives what it says in a fresh editor (a count error is no evidence that an optional word is accepted);
 *   for a name with a second form that call begins with a string literal.  What a function DOES with the
 *   arguments the probes hand it, the grader reads in the code.
 *   A name whose value is not the same from one editor to the next AND whose line has words (piece 5: `shell`, whose answer is the
 *   name of a terminal) has no text to compare for its call alone: its one form and its boundaries are looked for INSIDE the checked lines,
 *   which hold the call and give a fixed answer (`(shell-kill (shell))`), and each of those lines runs whole, alone, and gives what it
 *   says.  For such a name the row makes no call apart and none with one argument more.
 *   The keywords are not read from the text here: the row of the examples reads the keyword pairs that REACHED
 *   the function in calls of the checked lines, and compares them with the line, form by form (`SECOND_FORM`).
 *   A line
 *   without arguments is held by its bare call, which SUCCEEDS (an error example proves no calling form); for
 *   the two names whose value is not fixed (`NOT_A_FIXED_VALUE`) the bare call sits inside a checked form,
 *   which is run for what it gives, and the bare call apart, for the function it reaches.  What stands: the
 *   roles of the arguments can be exchanged in the line AND the example together, and a name can be invented
 *   in both; the grader reads the roles against the code.  The row cannot see the roles of words changed
 *   together in the line and the form, whether a word the line names is accepted and never read, nor whether
 *   an accepted value with no measured effect is read: the grader compares those with the code.
 * - Row 9: every checked line gives what the entry says, in a fresh editor for each entry, and what a line starts
 *   has ended when the entry is done.  Each checked line calls the name of the entry (observed) or OBSERVES an
 *   earlier result: a line that reads what the lines before it changed and is asked for a value, never an error
 *   (a constant alone, `t` or `nil`, reads nothing and is no observation).
 *   The permission to observe is opened by a checked line of its block that calls the name and gives the VALUE
 *   it was asked for (an expected error opens nothing).  An observation is a symbol alone, or a call of a
 *   reader, or `length` of one.  A reader is a name that the entry itself, or the introduction of its chapter
 *   or section, names in a sentence that reads ("the result is read with @code{NAME}"): an earlier entry names
 *   none.  The order of what the row sees is ONE order of events (a call of the name, a write, a path made).
 *   A symbol it reads must be written after the call that opened the permission, in that order (a write the
 *   environment of the editor received: a `defvar`, a `set!` in a callback; a write made BEFORE that call on
 *   the same line is none, and a write of a callback that comes while the line is waited for is one).  The call
 *   that opens the permission is the first call of the name in its line that GAVE a value: one that failed inside
 *   a line that succeeds opens nothing.  A reader of files (`READS_A_PATH`) that is given a string reads a path:
 *   it must be one an earlier line of the block MADE after that call, by an operation that COMPLETED with
 *   success, with that path for its argument (`PATHS_OF`): the path is the string the reader is given, or the
 *   value of the name it is given, read when the line runs; an error, the Boolean false, a promise (no example
 *   of the piece makes a path under `async-let`), a failed call, a comment, an expectation or a content makes
 *   none; the Boolean true makes one.  Each keyword the line names was received in
 *   the place of a key by a call of the checked lines in the FORM of the line, and each keyword of the second
 *   form of the entry (`SECOND_FORM`) was received in that form, which the code selects when the first argument
 *   is not a string, by the VALUE of its first argument: a string makes the code read the positional form,
 *   which reads no pair.  The arguments are read two by two from the offset of the first pair, as the code reads
 *   them (`PAIR_READERS`: a name with no reader of pairs reads no pair, however its line is written; the reader of http-request is reached only after a string as first argument), and each keyword
 *   received is named for its form.  A keyword written in a branch that never ran reaches no
 *   function.  The setups an entry states, which the row
 *   makes and reads in the examples: the lines of its buffer (`WITH_A_BUFFER`: the FIRST comment of its
 *   examples names them); an empty folder (`IN_AN_EMPTY_FOLDER`: a comment of its examples says so, and the
 *   working folder of the row is a fresh one); a server on this machine (`http-request` and `http-cancel`: the
 *   text `127.0.0.1:PORT` stands in the entry, in its examples or in its prose, it is the ADDRESS a request is
 *   given, as a string literal in that place or as the literal bound to the name that stands there by the nearest
 *   binding of the enclosing `let`, or beyond a parameter of a function, the variable of a `dolist`, or the
 *   variable and the parameters of a clause of a `condition-case` (each binding its own; a binding made by the
 *   expansion of a macro is not seen); at least one request is given it, and at least one
 *   request REACHES the function with the address of the server of the row.  The address that reaches the function
 *   holds none; the port is that of a server
 *   the row starts, and the text is nowhere else in the source).  A wait is asked by the work a line STARTS,
 *   known by its KIND and the number its successful start returns.  A process has ended when an entry of the
 *   exit of its number is among the entries the log keeps, and its number is gone from the table of the
 *   editor by the error that says so (asked of the function itself, outside the observer; which is so after
 *   its sentinel).  The question is an ACTION: any other answer (the number is still held) FAILS the work at
 *   once, for an end the question makes is no end of the example.  A request has ended when its completion was called with its number AFTER its start, and
 *   the number is no longer in flight (asked of `http-cancel` itself; the question stops a request still in
 *   flight, and that is a failure).  A start that a later line of its block controls, by the same number
 *   written as a literal in a call of the control of its kind (`signal`, `process-close-stdin` for a process;
 *   `http-cancel` for a request), waits at that line, and the control must then run: a control is counted
 *   when it succeeds (a cancellation when it gives `t` alone).  Any other start waits at once.  Every wait
 *   that falls due on a line has the deadline of the line (3 s), and the clock is read after the condition: a
 *   due wait that reaches its deadline FAILS the row, and so does work outstanding when the entry is done.
 *   A rejected start waits for nothing.  The timer of the editor is stopped when the entry is done, and the
 *   stop must succeed.  What stands: a syntactic call of the name in a line that never runs is masked by
 *   another call of the name during the same line; the row counts the calls, it does not tell one from
 *   another.  And a symbol written with the value it already had is seen as written: the row sees the write,
 *   not a change.  A request written in a branch that never ran credits a literal as text only: which literal a
 *   request that ran was given, the row does not tell, beyond the two facts said above.  And the row does not tell
 *   whether a reader concerns the object the example changed, beyond a path: a fold read of another buffer, or a query of the log of another category, the grader compares with
 *   the example.
 * - Row 10: where each name works: the editor binds it to a function, the standalone binds it not, and
 *   its entry stands under a node of the Editor API.
 * - Row 11: `tlisp.info` names each function of the piece once.
 *
 * PIECE 3 — buffers, the undo, where tmax is installed, the major modes, the minor modes, the confirmations
 * (`PIECE_3`, 39 names).  Its five rows (12 to 16) are the five rows of piece 2 run once more, by `rowsOfAPiece`:
 * one implementation, the same assertions, on the names and the setups of piece 3, under titles of its own (the
 * mutations of piece 2 find their rows by words of the titles of piece 2).  What is its own:
 * - Row 12: 39 names, each with ONE entry of the kind Function; none of piece 1 or of piece 2 (a digest).
 * - Rows 13 and 14: as rows 8 and 9.  No name of the piece starts a process or a request, reads a pair of
 *   keywords or has a second form: `starts`, `controls` and `secondForm` are empty.  Nine names read the lines of
 *   a buffer their first comment names (`withABuffer`); four give a value that is not the same from one editor to
 *   the next (`notAFixedValue`: the number of buffers, the identity of a buffer, the folder of the installation).
 * - The service of the confirmations is ONE for the process (`OF_THE_CONFIRMATION_SERVICE`): it is put back to
 *   its start before each editor the rows make for one of its eight names and after the entry.  Two comments of
 *   the examples stand for what a reader has, and the row makes what they name, at their line, after the lines
 *   before ran: `;; a request of the source "S" waits, scope "SC", kind "K", detail "D":` (a token made by the
 *   service, and a request that waits: the row FAILS when the request is refused, for its source has no handler
 *   or its token was taken), and `;; a token of the source "S", scope "SC", is bound to NAME:` (a token made and
 *   bound to NAME).  A token is made by the service itself: through its name it needs a scope of fikra that is
 *   live, which a fresh editor has not.  The row cannot see that the request was made with the token the comment
 *   stands for beyond its scope, nor which handler answered.
 * - Rows 15 and 16: as rows 10 and 11.
 *
 * PIECE 4 — the text objects, the words, the comments, the snippets, dired, occur, the ghost text (`PIECE_4`, 50 names).
 * Its five rows (17 to 21) are the five rows of piece 2 run once more, by `rowsOfAPiece`.  What is its own:
 * - Row 17: 50 names, each with ONE entry of the kind Function; none of piece 1 (a digest).
 * - Rows 18 and 19: as rows 8 and 9.  No name of the piece starts a process or a request, reads a pair of keywords or has
 * a second form.

 * PIECE 4 — the text objects, the words, the comments, the snippets, dired, occur, the ghost text (`PIECE_4`, 50 names).
 * Its five rows (17 to 21) are the five rows of piece 2 run once more, by `rowsOfAPiece`.  What is its own:
 * - Row 17: 50 names, each with ONE entry of the kind Function; none of piece 1 (a digest).
 * - Rows 18 and 19: as rows 8 and 9.  No name of the piece starts a process or a request, reads a pair of keywords or has
 * a second form.  31 names read the lines of a buffer their first comment names (`withABuffer`).
 * PIECE 5 — the last 48 names of the editor API (`PIECE_5`): the cursor, the case of words, the search that grows, the flash,
 * comint, the shells, the modules, the faces, an external program, evaluation, the cache, grep, the projects, the last command,
 * a string read, the vault of markdown.  Its five rows are the five rows of piece 2 run once more, by `rowsOfAPiece`, under
 * titles of its own.
 *
 * THE CLOSING OF THE LISTS (the last piece; the decisions of the user of 2026-12-14 on points 5 and 6 of Open, SPEC-469):
 * - The names of the code: every name of the editor API has its entry.  Piece 4 was built and not landed when the row was written: its 50 names were `NOT_LANDED`, the names that alone might miss an entry.  Piece 4 landed on 2026-12-17: the list is empty, and each half of the row fails the day a name has no entry.
 *   written: its 50 names are `NOT_LANDED`, and they alone may miss an entry; each of them still misses one, so the list is
 *   emptied where the second of the two pieces lands.
 * - The names that exist: each entry is the entry of a name that the editor API has, the standalone names, the table of the
 *   special forms has, or an editor binds (asked of the editor as its `fboundp` asks, for a function or a macro, with the testing
 *   daemon loads it).  `NAMES_NOTHING_DEFINES` are the entries older than this issue whose name nothing defines; they alone may stand.
 * - One setup is the piece's own, and it is a list of a piece (`withTheMode`; empty for the pieces before): the comment
 *   `;; the major mode of the editor is MODE:` stands for the major mode the reader's editor is in, and the row sets it
 *   at its line and in each fresh editor it makes for the name. (The second setup of piece 4 as it was built, a private
 *   HOME for the names whose examples write under the HOME, is covered by the private HOME of the whole file.)
 * - A private HOME for the WHOLE FILE (the decision of the user of 2026-12-16 on point 18 of Open, SPEC-469: "Whole file private"):
 *   an empty folder stands for the HOME of the user from the first row to the last, so that no example of any piece writes under the
 *   HOME of whoever runs the test.  `cache-save` replaces `~/.config/tmax/backlink-cache.json`, and the wrapper of the unit suite makes
 *   no private HOME of its own.  No list of names is needed, and an example does not have to name a file to be covered.  And an editor the
 *   rows make has a HOME of ITS OWN under it, an empty folder: a fresh editor is fresh only so (the example of `cache-save` leaves a file
 *   of the cache under the HOME, which the editor of `cache-load` must not find).
 * - The two booleans: the reader has no word `#t` or `#f` and the printer writes `t` and `nil`.  No example writes them; `=`, `<`
 *   and `>` give what their examples say, and each gives `t` in one and `nil` in another; the chapter Data Types names `t` and
 *   `nil` and writes neither `#t` nor `#f`.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, createTestAPIContext } from "../helpers/editor-fixture.ts";
import { createEditorAPI } from "../../src/editor/tlisp-api.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import { confirmationService } from "../../src/editor/api/confirmation-service.ts";
import { SPECIAL_FORMS } from "../../src/tlisp/evaluator/special-form-dispatch.ts";
import { loadTrtFrameworkSync } from "../../src/tlisp/trt/bootstrap.ts";
import type { EvalContext, TLispFunction, TLispInterpreter, TLispValue } from "../../src/tlisp/types.ts";
import { createList, valueToString } from "../../src/tlisp/values.ts";
import { Either } from "../../src/utils/task-either.ts";

const ROOT = join(import.meta.dir, "../..");
const SOURCE = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
const INFO = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");

/** The names the editor does not bind: their entries say "standalone only". */
const STANDALONE_ONLY = ["doc", "format--aesthetic", "format--decimal", "loaded-modules"];
/** The name the editor binds to ANOTHER function: its entry says so in one sentence. */
const ANOTHER_IN_THE_EDITOR = ["apropos"];
/** That sentence, as the entry holds it (the spaces of its lines are joined before the comparison). */
const APROPOS_SENTENCE = "In the standalone this is a function; the editor binds another @code{apropos}, a command of no argument that asks for a pattern in the minibuffer.";
/** The lines of the entries that end with `...`: a rest argument. */
const REST_ARGUMENTS = ["concat", "error"];
/** The names whose named call can only give an error in the standalone: no promise can be made to reach them. */
const ERROR_ONLY_WITNESS = ["promise-value", "promise-then", "promise-resolved-p"];
/** The names that read the history of the interpreter: its state at the first checked line is the editor's own in an editor. */
const READS_THE_HISTORY = ["tlisp-last-error", "tlisp-last-error-json", "tlisp-backtrace"];

/** Piece 1: the functions of the standalone that had no entry on main b24657ee, in the order of the issue. */
const PIECE_1 = [
  "<=", ">=", "apropos", "char-code", "char-toggle-case", "concat", "debugger-frame-id", "debugger-last-report", "debugger-revision-text", "doc",
  "equal", "error", "format--aesthetic", "format--decimal", "hex-decode", "hex-encode", "keymap-mutable-set!", "loaded-modules", "make-promise",
  "marginalia-annotate-builtin-candidates", "minibuffer-exact-index-bulk", "orderless-filter-candidates", "promise-resolved-p", "promise-then",
  "promise-value", "stable-sort", "string-char-at", "string-display-width", "string-printable-p", "string-repeat", "string-toggle-case",
  "tlisp-backtrace", "tlisp-last-error", "tlisp-last-error-json", "trace", "trace-list", "untrace", "vertico-rows-bulk",
];
/** The sha256 of the sorted names of the piece joined by a newline: the names the standalone had no entry for on main b24657ee, as `GRADE/469/population.ts` reads them from the manual of main. */
const PIECE_1_ON_MAIN = "8e1740a037215b41ea529394580b8e480287ad859a535ed61e59a97e25fca409";
/** The names the standalone runtime profile binds since #439 (SPEC-439): they have their entry, and are counted by name. */
const NAMES_SINCE_439 = ["append-file", "for-each-line", "load"];
/** The names the standalone runtime profile binds since #440 (SPEC-440): three names of the editor API and one beside `file-exists?`; they have their entry (one entry by name), and are counted by name. */
const NAMES_SINCE_440 = ["make-vector", "aref", "aset", "file-exists-p"];

// ---------------------------------------------------------------- the manual

/** One entry of the reference: its line and its block up to `@end deffn`. */
interface Entry { kind: string; name: string; arguments: string[]; block: string; exampleBlocks: string[][]; exampleLines: string[] }

/** Every entry `@deffn` of the source, in the order of the file. */
function entriesOf(source: string): Entry[] {
  const lines = source.split("\n");
  const out: Entry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i]!.match(/^@deffn (Function|Macro|Special Form) ([a-zA-Z0-9!?*<>=+\/-]+)(.*)$/);
    if (!match) continue;
    let end = i + 1;
    while (end < lines.length && !lines[end]!.startsWith("@end deffn")) end++;
    const exampleBlocks: string[][] = [];
    let open: string[] | null = null;
    for (const line of lines.slice(i, end + 1)) {
      const trimmed = line.trim();
      if (trimmed === "@example" || trimmed.startsWith("@example ")) open = [];
      else if (trimmed === "@end example") { if (open) exampleBlocks.push(open); open = null; }
      else if (open) open.push(line);
    }
    const written = match[3]!.trim();
    out.push({
      kind: match[1]!, name: match[2]!,
      arguments: written === "" ? [] : written.split(/\s+/),
      block: lines.slice(i, end + 1).join("\n"),
      exampleBlocks,
      exampleLines: exampleBlocks.flat(),
    });
  }
  return out;
}
const ENTRIES = entriesOf(SOURCE);
const entryNamed = (name: string): Entry[] => ENTRIES.filter((entry) => entry.name === name);

// ---------------------------------------------------------------- a line of an example

/** What one line of an example asks: a form evaluated for its setup, or a form with what it must give. */
type Parsed = { form: string; checked: false } | { form: string; checked: true; error: boolean; text: string } | { malformed: string };
type Checked = Extract<Parsed, { checked: true }>;

/** What texinfo writes for a brace and for an at sign, undone once. */
const texinfo = (text: string): string => text.replace(/@([{}@])/g, "$1");
/** The two escapes of the manual in an expected text, read once: `\n` is a newline and `\"` a quote. */
const manualEscapes = (text: string): string => text.replace(/\\(["n])/g, (_m, c: string) => (c === "n" ? "\n" : '"'));

/**
 * Where the first form of TEXT ends, by the reader's rules: a string ends at a quote that is not
 * escaped and a list at its parenthesis; a semicolon outside a string begins a comment, so a form
 * that is not closed before it does not close on the line. What follows the form cannot move its end.
 */
function endOfForm(text: string): number {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inString) { if (c === "\\") i++; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === ";") return -1;
    else if (c === "(") depth++;
    else if (c === ")") { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}

/** Read one line between `@example` and `@end example`: null for a line that is blank or a comment. */
/** What a line asks for after its form: nothing (the form sets something up), or `; => TEXT`. */
function askedFor(form: string, rest: string): Parsed {
  if (rest === "") return { form, checked: false };
  if (!rest.startsWith("; => ")) return { malformed: `what follows the form is neither nothing, a comment nor '; => ': ${rest}` };
  const expected = manualEscapes(rest.slice(5));
  const message = expected.match(/^error "(.*)"$/s);
  if (expected.startsWith("error")) return message ? { form, checked: true, error: true, text: message[1]! } : { malformed: `an error is asked for without its message between quotes: ${expected}` };
  if (expected.startsWith('"') && !expected.endsWith('"')) return { malformed: `a string is asked for without its closing quote: ${expected}` };
  return { form, checked: true, error: false, text: expected };
}

/** Read one line between `@example` and `@end example`: null for a line that is blank or a comment. A form is a list, or a symbol alone (`my-out  ; => "a"`), which is read for its value. */
function parseExampleLine(line: string): Parsed | null {
  const text = texinfo(line).trim();
  if (text === "" || text.startsWith(";;")) return null;
  if (!text.startsWith("(")) {
    const alone = text.match(/^([a-z][a-zA-Z0-9!?*<>=+\/-]*)[ \t]+(; => .*)$/s);
    if (!alone || !/^[a-z][a-zA-Z0-9!?*<>=+\/-]*$/.test(alone[1]!)) return { malformed: "a line of an example that is not a form" };
    // the expectation is read first: a symbol alone is read for its value, never for an error
    const asked = askedFor(alone[1]!, alone[2]!);
    if (!("malformed" in asked) && asked.checked && asked.error) return { malformed: "a symbol alone cannot be asked for an error: it is read for its value" };
    return asked;
  }
  const end = endOfForm(text);
  if (end < 0) return { malformed: "a form that does not close on its line, or a comment inside it" };
  return askedFor(text.slice(0, end), text.slice(end).trim());
}
const isParsed = (parsed: Parsed | null): parsed is Parsed => parsed !== null;
const isChecked = (parsed: Parsed): parsed is Checked => "checked" in parsed && parsed.checked === true;

// ---------------------------------------------------------------- a form read as data

type Node = string | Node[];
const isList = (node: Node | undefined): node is Node[] => Array.isArray(node);

/**
 * Read one closed form into a nested array: an atom is its text, a string its text between its
 * quotes, a quoted form the list `(quote form)`. A semicolon ends what is read.
 */
function readNode(text: string): Node {
  let at = 0;
  const read = (): Node => {
    while (at < text.length && /\s/.test(text[at]!)) at++;
    if (at >= text.length || text[at] === ")" || text[at] === ";") return "";
    if (text[at] === "'") { at++; return ["quote", read()]; }
    if (text[at] === "(") {
      at++;
      const items: Node[] = [];
      while (at < text.length && text[at] !== ")" && text[at] !== ";") items.push(read());
      at++;
      return items;
    }
    if (text[at] === '"') {
      const start = at++;
      while (at < text.length && text[at] !== '"') at += text[at] === "\\" ? 2 : 1;
      at++;
      return text.slice(start, at);
    }
    const start = at;
    while (at < text.length && !/[\s()";]/.test(text[at]!)) at++;
    return text.slice(start, at);
  };
  return read();
}
const printNode = (node: Node | undefined): string => (isList(node) ? (node[0] === "quote" ? `'${printNode(node[1])}` : `(${node.map(printNode).join(" ")})`) : node ?? "");
/** Inside FORM, the first call of NAME and the `let` whose call it is (null when FORM holds no such call): the text of each, read again as written. */
function innermost(form: string, name: string): { call: string | null; let: string | null } {
  const found: { call: string | null; let: string | null } = { call: null, let: null };
  const walk = (node: Node, holder: Node | null): void => {
    if (found.call !== null || !isList(node)) return;
    if (node[0] === name) { found.call = printNode(node); found.let = holder ? printNode(holder) : null; return; }
    const own = node[0] === "let" && isList(node[2]) && node[2]![0] === name ? node : null;
    for (const child of node) { walk(child, own ?? holder); if (found.call !== null) return; }
  };
  walk(readNode(form), null);
  return found;
}
const escaped = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isSymbol = (node: Node | undefined): node is string => typeof node === "string" && /^[a-z][a-zA-Z0-9!?*<>=+\/-]*$/.test(node);

/** The first list in NODE that is evaluated and whose head is NAME, with the lists that hold it, the innermost first. Quoted data is not evaluated: it is not searched. */
function callOf(node: Node | undefined, name: string, holders: Node[][] = []): { call: Node[]; holders: Node[][] } | null {
  if (!isList(node) || node[0] === "quote") return null;
  if (node[0] === name) return { call: node, holders };
  for (const item of node) {
    const found = callOf(item, name, [node, ...holders]);
    if (found) return found;
  }
  return null;
}
/** The number of arguments of the first call of NAME a form holds, by its text. */
const argumentsOfFirstCall = (form: string, name: string): number | undefined => { const found = callOf(readNode(form), name); return found ? found.call.length - 1 : undefined; };
const sameNodes = (a: Node | undefined, b: Node | undefined): boolean => isList(a) && isList(b) ? a.length === b.length && a.every((item, k) => sameNodes(item, b[k])) : a === b;

/** The one form an entry holds for the line of its arguments: `(let ((p v) ...) (name p ...))`, or the bare `(name)`. */
interface Witness { parsed: Checked; async: boolean; values: string[] }
function witnessOf(entry: Entry, checked: Checked[]): Witness | undefined {
  const name = entry.name;
  if (entry.arguments.length === 0) {
    const bare = checked.find(({ form }) => sameNodes(readNode(form), [name]));
    return bare ? { parsed: bare, async: false, values: [] } : undefined;
  }
  for (const parsed of checked) {
    const top = readNode(parsed.form);
    if (!isList(top) || (top[0] !== "let" && top[0] !== "async-let") || top.length !== 3) continue;
    const bindings = top[1];
    const call = top[2];
    if (!isList(bindings) || !isList(call) || call[0] !== name || !sameNodes(call.slice(1), entry.arguments)) continue;
    const pairs = bindings.map((binding) => (isList(binding) && binding.length === 2 && isSymbol(binding[0]) ? binding : null));
    if (pairs.some((pair) => pair === null)) continue;
    const words = (pairs as Node[][]).map(([word]) => word as string);
    if (new Set(words).size !== words.length || !sameNodes(words, entry.arguments)) continue;
    return { parsed, async: top[0] === "async-let", values: (pairs as Node[][]).map(([, value]) => printNode(value)) };
  }
  return undefined;
}

// ---------------------------------------------------------------- the interpreters

interface Interpreter {
  globalEnv: { lookup(name: string): TLispValue | undefined; define(name: string, value: TLispValue): void };
  execute(source: string): unknown;
  executeAsync?(source: string): Promise<unknown>;
  defineBuiltin(name: string, fn: (args: TLispValue[]) => unknown): void;
}
type Outcome = { isLeft: boolean; text: string };

/** A fresh interpreter of the standalone profile, as the rows read it. */
const standalone = (): Interpreter => createStandaloneInterpreter({ allowShell: false }) as unknown as Interpreter;

/**
 * The ONE door through which the rows make an editor: under a HOME of its own, an empty folder under the private HOME of the file.  A fresh editor is
 * fresh only so: the example of `cache-save` leaves a file of the cache under the HOME, and an editor made after would find it (`cache-load`
 * would give "loaded" where its entry says "no-cache").  `dispose` puts the HOME of the file back and removes the folder.  The HOME is read
 * when an editor is made, so it is set before.
 */
async function editorUnderAFreshHome(content: string): Promise<{ interpreter: Interpreter; dispose(): Promise<void> }> {
  const home = process.env.HOME;
  const own = mkdtempSync(join(PRIVATE_HOME, "home-"));
  process.env.HOME = own;
  let fixture: Awaited<ReturnType<typeof createEditorFixture>>;
  try {
    fixture = await createEditorFixture({ initialContent: content, bufferName: "a.txt" });
  } catch (error) {
    process.env.HOME = home;
    throw error;
  }
  return { interpreter: fixture.editor.getInterpreter() as unknown as Interpreter, dispose: async () => { try { await fixture.dispose(); } finally { process.env.HOME = home; rmSync(own, { recursive: true, force: true }); } } };
}

/** A fresh editor with its core loaded, as the editor binds the names; `dispose` is called by the row. */
async function freshEditor(): Promise<{ interpreter: Interpreter; dispose(): Promise<void> }> {
  return editorUnderAFreshHome("one\n");
}

/** Evaluate a form where it runs: under the evaluator that awaits when it holds an `async-let` that is evaluated, else as the REPL runs it. */
async function evaluate(interpreter: Interpreter, form: string): Promise<Outcome> {
  const result = (callOf(readNode(form), "async-let") ? await interpreter.executeAsync!(form) : interpreter.execute(form)) as { _tag: string; right?: TLispValue; left?: { message: string } };
  return result._tag === "Right" ? { isLeft: false, text: valueToString(result.right!) } : { isLeft: true, text: result.left!.message };
}

/** The number a value carries, when it carries one. */
const numberOf = (value: unknown): number | undefined => (typeof value === "number" ? value : undefined);

/**
 * Put a counting wrapper on the binding of NAME: from now on every call of the name is counted and goes on to the
 * function.  AFTER, when given, is called with the answer of the function and its arguments after a call that
 * returns (a function that throws has been counted, and AFTER is not called).  RECEIVED, when given, is called
 * with the arguments before the function runs.  The context of the evaluation is handed on as it came: a function
 * that reads it (the mode of the evaluation) must not run another branch because it is observed.
 */
function observeWith(interpreter: Interpreter, name: string, after?: (answer: unknown, args: TLispValue[]) => void, received?: (args: TLispValue[]) => void): { count(): number; original: TLispFunction } {
  const original = interpreter.globalEnv.lookup(name) as TLispFunction;
  if (original?.type !== "function") throw new Error(`${name} is not bound to a function`);
  let calls = 0;
  // the call is counted BEFORE the function runs: a function can throw (a function of the standalone throws its validation error)
  const seen = (args: TLispValue[]): void => { calls++; received?.(args); };
  const wrapped = {
    ...original,
    value: (args: TLispValue[], context?: EvalContext) => { seen(args); const answer = original.value(args, context); after?.(answer, args); return answer; },
    // a function written in T-Lisp is run through its body, not through `value`
    ...(original.bodyEval ? { bodyEval: (args: TLispValue[]) => { seen(args); const answer = original.bodyEval!(args); after?.(answer, args); return answer; } } : {}),
    ...(original.asyncValue ? { asyncValue: async (args: TLispValue[], context: unknown) => { seen(args); const answer = await (original.asyncValue as (a: TLispValue[], c: unknown) => Promise<unknown>)(args, context); after?.(answer, args); return answer; } } : {}),
  } as TLispFunction;
  interpreter.globalEnv.define(name, wrapped as TLispValue);
  return { count: () => calls, original };
}
const observe = (interpreter: Interpreter, name: string): (() => number) => observeWith(interpreter, name).count;

interface LineRun { line: string; checked: boolean; invoked: boolean; failures: string[]; outcome?: Outcome }

/** Run the lines of the examples of an entry, in order, in the one interpreter given: the examples are compared with what the code gives. */
async function runEntry(interpreter: Interpreter, entry: Entry): Promise<LineRun[]> {
  const calls = observe(interpreter, entry.name);
  const runs: LineRun[] = [];
  for (const raw of entry.exampleLines) {
    const parsed = parseExampleLine(raw);
    if (!parsed) continue;
    if ("malformed" in parsed) { runs.push({ line: raw.trim(), checked: false, invoked: false, failures: [parsed.malformed] }); continue; }
    const before = calls();
    const outcome = await evaluate(interpreter, parsed.form);
    const invoked = calls() > before;
    const failures: string[] = [];
    if (parsed.checked) {
      const wrong = parsed.error ? (!outcome.isLeft || outcome.text !== parsed.text) : (outcome.isLeft || outcome.text !== parsed.text);
      if (wrong) failures.push(`the code gives ${outcome.isLeft ? `the error ${JSON.stringify(outcome.text)}` : JSON.stringify(outcome.text)}`);
      if (!invoked) failures.push("the name of the entry is not called");
    } else if (outcome.isLeft) failures.push(`a form of the example fails: ${JSON.stringify(outcome.text)}`);
    runs.push({ line: raw.trim(), checked: parsed.checked, invoked, failures, outcome });
  }
  return runs;
}
const firstCheckedOf = (runs: LineRun[]): number => runs.findIndex((run) => run.checked);
const countOfEditor = (block: string): number => (block.match(/\beditor\b/gi) ?? []).length;
const oneLine = (block: string): string => block.replace(/\s+/g, " ");

// ---------------------------------------------------------------- the rows

describe("#469 — the T-Lisp reference: piece 1, the functions of the standalone", () => {
  test("every function the standalone names has one entry", () => {
    const interpreter = standalone();
    const result = interpreter.execute('(apropos "")') as { _tag: "Left" } | { _tag: "Right"; right: { value: { value: string }[] } };
    if (result._tag === "Left") throw new Error("(apropos \"\") failed in the standalone profile");
    const names = result.right.value.map(({ value: name }) => ({ name, kind: interpreter.globalEnv.lookup(name)?.type === "macro" ? "Macro" : "Function" }));
    const wrong = names.filter(({ name, kind }) => entryNamed(name).length !== 1 || entryNamed(name)[0]!.kind !== kind);
    expect(wrong.map(({ name }) => name), "names of `(apropos \"\")` without exactly one entry of their kind").toEqual([]);
    // 164 names on main 07ca1374, three since #439 (SPEC-439) and four since #440 (SPEC-440), each looked for by name on the lines after
    // 172 since #811 piece 1b: regexp-test is a builtin of the stdlib, so the standalone binds it; 173 since the word completion (string-match-unique, a builtin of the stdlib too)
    expect(names.length, "the names the standalone binds on this head").toBe(173);
    expect(names.filter(({ name: bound }) => bound === "regexp-test").length, "the name #811 piece 1b binds in the standalone").toBe(1);
    expect(NAMES_SINCE_439.filter((name) => !names.some(({ name: bound }) => bound === name)), "the names #439 binds in the standalone").toEqual([]);
    expect(NAMES_SINCE_440.filter((name) => !names.some(({ name: bound }) => bound === name)), "the names #440 binds in the standalone").toEqual([]);
  });

  test("the piece is the 38 functions of the standalone that had no entry on main", () => {
    const interpreter = standalone();
    const names = new Set(((interpreter.execute('(apropos "")') as { right: { value: { value: string }[] } }).right.value.map(({ value }) => value)));
    expect(PIECE_1.filter((name) => !names.has(name)), "a name of the piece that the standalone does not bind").toEqual([]);
    expect(new Set(PIECE_1).size, "a name written twice in the piece").toBe(PIECE_1.length);
    // the identity of the piece, not only its size: another name of the standalone in the place of one of the 38 fails
    expect({ names: PIECE_1.length, digest: createHash("sha256").update([...PIECE_1].sort().join("\n")).digest("hex") }, "the names of the piece against those of main b24657ee").toEqual({ names: 38, digest: PIECE_1_ON_MAIN });
    expect(new Set(STANDALONE_ONLY).size, "the names whose entries say standalone only").toBe(4);
    expect(ANOTHER_IN_THE_EDITOR, "the name the editor binds to another function").toEqual(["apropos"]);
    expect([...STANDALONE_ONLY, ...ANOTHER_IN_THE_EDITOR, ...REST_ARGUMENTS, ...ERROR_ONLY_WITNESS, ...READS_THE_HISTORY].filter((name) => !PIECE_1.includes(name)), "a list of the piece that names a name outside it").toEqual([]);
    expect(PIECE_1.filter((name) => entryNamed(name)[0]?.arguments.some((word) => word.endsWith("..."))), "the names whose line ends with ...").toEqual(REST_ARGUMENTS);
    for (const name of REST_ARGUMENTS) expect(entryNamed(name)[0]?.arguments, `${name}: the words of its line`).toEqual(["args..."]);
  });

  test("the four standalone-only names are not bound in the editor, apropos is another function there, and the other 33 give the same in both", async () => {
    const failures: string[] = [];
    const alone = standalone();
    const isFunction = (interpreter: Interpreter, name: string): boolean => interpreter.globalEnv.lookup(name)?.type === "function";
    const first = await freshEditor();
    try {
      for (const name of STANDALONE_ONLY) {
        const entry = entryNamed(name)[0];
        if (!isFunction(alone, name)) failures.push(`${name}: the standalone does not bind it to a function`);
        if (first.interpreter.globalEnv.lookup(name) !== undefined) failures.push(`${name}: its entry says "standalone only" and the editor binds it`);
        if (!entry?.block.includes("standalone only")) failures.push(`${name}: the entry does not say "standalone only"`);
      }
      const apropos = entryNamed("apropos")[0];
      const said = apropos ? oneLine(apropos.block) : "";
      if (!said.includes(APROPOS_SENTENCE)) failures.push("apropos: the entry does not hold the sentence that says the editor binds another apropos");
      if (apropos?.block.includes("standalone only")) failures.push('apropos: the entry says "standalone only", and the editor binds another apropos');
      if (countOfEditor(apropos?.block ?? "") !== countOfEditor(APROPOS_SENTENCE)) failures.push("apropos: the entry speaks of the editor in more than that sentence");
      if (!isFunction(alone, "apropos")) failures.push("apropos: the standalone does not bind it to a function");
      if (isFunction(first.interpreter, "apropos")) failures.push("apropos: the global environment of the editor holds a function under that name");
      const inTheStandalone = await evaluate(alone, "(apropos)");
      if (!inTheStandalone.isLeft || inTheStandalone.text !== "apropos requires exactly 1 string argument") failures.push(`apropos: in the standalone a call without argument gives ${JSON.stringify(inTheStandalone.text)}`);
      const inTheEditor = await first.interpreter.executeAsync!("(apropos)") as { _tag: string; right?: TLispValue };
      if (inTheEditor._tag !== "Right" || !valueToString(inTheEditor.right!).includes('"prompt" "Apropos (regex): "')) failures.push("apropos: in the editor a call without argument does not open the prompt of the minibuffer");
    } finally {
      await first.dispose();
    }
    const shared = PIECE_1.filter((name) => !STANDALONE_ONLY.includes(name) && !ANOTHER_IN_THE_EDITOR.includes(name));
    expect(shared.length, "the names the standalone and the editor bind alike").toBe(33);
    for (const name of shared) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      // where the name works is said by the sections: the entry itself does not speak of the editor, under no wording
      if (countOfEditor(entry.block) !== 0 || entry.block.includes("standalone only")) failures.push(`${name}: the entry speaks of where the name works, and the standalone and the editor bind it alike`);
      // the behaviour is compared, not the text of the implementation: every line of the examples, in order, after the same
      // lines before it, in a fresh standalone and in a fresh editor
      const here = await runEntry(standalone(), entry);
      const editor = await freshEditor();
      let there: LineRun[] = [];
      try { if (!isFunction(editor.interpreter, name)) failures.push(`${name}: the editor does not bind it to a function`); there = await runEntry(editor.interpreter, entry); } finally { await editor.dispose(); }
      const untouched = READS_THE_HISTORY.includes(name) ? firstCheckedOf(here) : -1;
      here.forEach((mine, at) => {
        const its = there[at];
        if (!mine.checked || !its?.checked) { if (mine.failures.length || its?.failures.length) failures.push(`${name}: ${mine.line}  ; a line of the example fails to set up (${mine.failures.join("; ")} ${its?.failures.join("; ")})`); return; }
        if (!mine.invoked || !its.invoked) failures.push(`${name}: ${mine.line}  ; the name is not called (${mine.invoked ? "it is in the standalone" : "not in the standalone"}; ${its.invoked ? "it is in the editor" : "not in the editor"})`);
        if (at === untouched) {
          // the state of the interpreter at its first checked line is the editor's own: only a call that gives a value is asked there
          if (its.failures.length !== 0 && its.outcome?.isLeft) failures.push(`${name}: ${mine.line}  ; in the editor the call gives an error: ${JSON.stringify(its.outcome?.text)}`);
          return;
        }
        if (mine.failures.length || its.failures.length) { failures.push(`${name}: ${mine.line}  ; ${[...mine.failures, ...its.failures].join("; ")}`); return; }
        if (mine.outcome?.isLeft !== its.outcome?.isLeft || mine.outcome?.text !== its.outcome?.text) failures.push(`${name}: ${mine.line}  ; gives ${JSON.stringify(mine.outcome?.text)} in the standalone and ${JSON.stringify(its.outcome?.text)} in the editor`);
      });
      if (READS_THE_HISTORY.includes(name)) {
        const bare = here[untouched]?.line ?? "";
        if (!/^\(\S+\)\s*; => nil$/.test(texinfo(bare).trim())) failures.push(`${name}: the first checked line of an entry that reads the history is the bare call, which gives nil in a fresh standalone (${bare})`);
      }
    }
    expect(failures).toEqual([]);
  }, 240_000);

  test("the line of an entry agrees with the parameters of its function or with a call of its entry", async () => {
    const failures: string[] = [];
    // the function values that carry their parameters: their lines are compared whole, in order
    const withParameters = PIECE_1.filter((name) => (standalone().globalEnv.lookup(name) as { parameters?: string[] } | undefined)?.parameters !== undefined);
    expect(withParameters, "the names whose function value carries its parameters").toEqual(["format--aesthetic", "format--decimal"]);
    for (const name of withParameters) {
      expect({ name, written: entryNamed(name)[0]?.arguments ?? null }, `${name}: the line of the entry`).toEqual({ name, written: (standalone().globalEnv.lookup(name) as unknown as { parameters: string[] }).parameters });
    }
    for (const name of PIECE_1.filter((piece) => !withParameters.includes(piece))) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      const checked = entry.exampleLines.map(parseExampleLine).filter(isParsed).filter(isChecked);
      if (REST_ARGUMENTS.includes(name)) {
        // a rest argument: a checked line calls the name with no argument, and another with two or more, each giving what the entry says
        const probe = standalone();
        const counts = new Set((await runEntry(probe, entry)).filter((run) => run.checked && run.invoked && run.failures.length === 0).map((run) => argumentsOfFirstCall(texinfo(run.line).split(";")[0]!.trim(), name)));
        if (!counts.has(0) || ![...counts].some((count) => count !== undefined && count >= 2)) failures.push(`${name}: its line ends with ... and its checked lines call it with ${[...counts].join(", ") || "no"} argument(s)`);
        continue;
      }
      const count = entry.arguments.length;
      const witness = witnessOf(entry, checked);
      if (!witness) { failures.push(`${name}: no checked line is the one form of its line (${count === 0 ? `(${name})` : `(let ((${entry.arguments.map((word) => `(${word} ...)`).join(" ")})) (${name} ${entry.arguments.join(" ")}))`})`); continue; }
      const probe = standalone();
      const calls = observe(probe, name);
      // the call runs under the evaluator its example runs under
      const run = async (form: string): Promise<Outcome & { invoked: boolean }> => {
        const before = calls();
        const outcome = await (witness.async ? evaluate(probe, `(async-let ((probe-tlisp-469 1)) ${form})`) : evaluate(probe, form));
        return { ...outcome, invoked: calls() > before };
      };
      const call = `(${[name, ...witness.values].join(" ")})`;
      const original = await run(call);
      if (!original.invoked) failures.push(`${name}: the call ${call} does not reach the function`);
      if (original.isLeft !== witness.parsed.error || original.text !== witness.parsed.text) failures.push(`${name}: the call ${call} gives ${JSON.stringify(original.text)} and the entry says ${JSON.stringify(witness.parsed.text)}`);
      if (original.isLeft && !ERROR_ONLY_WITNESS.includes(name)) failures.push(`${name}: the call named as its line gives an error, so the line rests on nothing the standalone can run (${call})`);
      if (count > 0) {
        const fewer = await run(`(${[name, ...witness.values.slice(0, -1)].join(" ")})`);
        if (!fewer.invoked || !fewer.isLeft) failures.push(`${name}: without its last argument it gives ${JSON.stringify(fewer.text)} (${fewer.invoked ? "the function was called" : "the function was not reached"}), and its line names ${count} arguments`);
      }
      const more = await run(`${call.slice(0, -1)} 1)`);
      if (!more.invoked) failures.push(`${name}: with one argument more the function is not reached: ${JSON.stringify(more.text)}`);
      else if (!more.isLeft && (original.isLeft || more.text !== original.text)) failures.push(`${name}: with one argument more it gives ${JSON.stringify(more.text)}, neither an error nor what the call gives`);
    }
    expect(failures).toEqual([]);
  });

  test("every example gives what the entry says, and calls the name of the entry", async () => {
    const failures: string[] = [];
    for (const name of PIECE_1) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      // an entry has at least one block of examples, and each block has a checked line
      if (entry.exampleBlocks.length === 0 || entry.exampleBlocks.some((block) => !block.map(parseExampleLine).filter(isParsed).some(isChecked))) failures.push(`${name}: ${entry.exampleBlocks.length === 0 ? "no block of examples" : "a block of examples with no checked line"}`);
      const runs = await runEntry(standalone(), entry);
      for (const run of runs) failures.push(...run.failures.map((failure) => `${name}: ${run.line}  ; ${failure}`));
    }
    expect(failures).toEqual([]);
  });

  test("tlisp.info names each function of the piece once", () => {
    // an entry begins a line of the .info: ` -- Function: NAME`, then its arguments
    const lineOf = (name: string): RegExp => new RegExp(`^ -- Function: ${escaped(name)}( |$)`, "m");
    const counts = PIECE_1.map((name) => [name, INFO.split("\n").filter((line) => lineOf(name).test(line)).length] as const);
    expect(counts.filter(([, count]) => count !== 1)).toEqual([]);
  });
});

// ---------------------------------------------------------------- piece 2: the names of the editor API

/** Piece 2: 52 names of the editor API that had no entry on main bf7fc7ba, in the order of the manual. */
const PIECE_2 = [
  "make-string", "downcase", "make-vector", "aref", "aset",
  "string-match", "match-string", "match-beginning", "match-end", "replace-regexp-in-string",
  "json-encode", "json-read-from-string",
  "append-file", "file-canonical-path", "file-entry-id", "file-glob", "file-realpath", "file-rename", "file-rmdir", "file-symlink-p",
  "shell-exec", "shell-exec-argv", "make-process", "process-write", "process-close-stdin", "signal", "process-cwd",
  "http-request", "http-cancel",
  "find-heading-ranges", "fold-toggle", "fold-open", "fold-close", "fold-close-all", "fold-open-all", "fold-by-level", "fold-is-collapsed", "fold-get-ranges",
  "editor-time-now", "editor-transient-timer-start", "editor-transient-timer-stop",
  "echo", "log-message", "message-log-level", "set-message-log-level", "message-log-max", "set-message-log-max", "clear-messages",
  "observability-buffer", "daemon-buffer", "log-program-run", "log-query",
];
/** The sha256 of the sorted names of piece 2 joined by a newline (`GRADE/469/population-2.ts`: names of the editor API without an entry on main bf7fc7ba). */
const PIECE_2_ON_MAIN = "c19765e0193b9a9570a69a6c0cba7946175ae788b0262883c1d21946b2dc1ef3";
/**
 * The names of the piece that the standalone runtime profile binds TOO (#439, SPEC-439: the standalone has an
 * `append-file` of its own, with another behaviour, which the one entry of the name says; #440, SPEC-440:
 * `make-vector`, `aref` and `aset`, whose one entry of the name says what it does in the standalone, and
 * `file-exists-p`, a name no piece lists). The row of the piece
 * that reads "not in the standalone" leaves them out by name; a second such name is added here, never in the row.
 */
const BOUND_IN_THE_STANDALONE_TOO = new Set(["append-file", "make-vector", "aref", "aset", "file-exists-p"]);
/** What the rows of a piece of the editor API need to know of it: its names, and the setups its entries state. */
interface Piece {
  /** Its names, in the order of the manual. */
  names: string[];
  /** The sha256 of the sorted names joined by a newline: the names the editor API had no entry for on main `main`. */
  onMain: string;
  /** The commit of main on which the names were read without an entry. */
  main: string;
  /** The title of the block of its five rows. */
  title: string;
  /** The titles of its five rows, in their order: the piece, the line, the examples, where the names work, the .info. */
  titles: { one: string; line: string; ex: string; where: string; info: string };
  /** The names whose value is not the same from one call to the next: the clock, the working folder. */
  notAFixedValue: string[];
  /** The names whose examples are typed in an empty folder: the row makes one and makes it the working folder. */
  inAnEmptyFolder: string[];
  /** The names whose examples read the lines of a buffer the entry names in its first comment. */
  withABuffer: string[];
  /** The names whose examples may hold the placeholder of the port. */
  withAServer: string[];
  /** The names whose examples start the timer of the editor: the row stops it when the entry is done. */
  withTheTimer: string[];
  /** The names whose examples say, in a comment, that the editor is in a major mode: the row sets that mode at the comment's line, and in each fresh editor it makes for the name. */
  withTheMode: string[];
  /** The names whose entry documents a second form of call by keywords, apart from the words of its line: the name, then the keywords of that form. */
  secondForm: Record<string, string[]>;
  /** The names that start work the editor goes on with, known by the number a successful start returns. */
  starts: string[];
  /** The names that end or stop work that was started, by its number. */
  controls: string[];
}

/** Piece 2 as its rows read it: its five titles and its five lists as they were written. */
const PIECE_2_PIECE: Piece = {
  names: PIECE_2, onMain: PIECE_2_ON_MAIN, main: "bf7fc7ba",
  title: "#469 — the T-Lisp reference: piece 2, the names of the editor API",
  titles: {
    one: "the piece is 52 names of the editor API, and each has one entry",
    line: "the line of an entry agrees with its named form and with the calls the row makes of it",
    ex: "every checked line gives what the entry says, calls its name or observes an earlier result, and the entry waits for what it starts",
    where: "each name is bound in the editor, not in the standalone but for append-file (#439) and for make-vector, aref and aset (#440), and stands under a node of the Editor API",
    info: "tlisp.info names each function of piece 2 once",
  },
  notAFixedValue: ["editor-time-now", "process-cwd"],
  inAnEmptyFolder: ["append-file", "file-canonical-path", "file-entry-id", "file-glob", "file-realpath", "file-rename", "file-rmdir", "file-symlink-p"],
  withABuffer: ["find-heading-ranges", "fold-toggle", "fold-open", "fold-close", "fold-close-all", "fold-open-all", "fold-by-level", "fold-is-collapsed", "fold-get-ranges"],
  withAServer: ["http-request", "http-cancel"],
  withTheTimer: ["editor-transient-timer-start"],
  secondForm: { "log-program-run": ["category", "level", "text", "exit", "duration", "tail", "pid", "frame"] },
  starts: ["make-process", "http-request"],
  controls: ["signal", "process-close-stdin", "http-cancel"],
  withTheMode: [],
};

/** Piece 3: 39 names of the editor API that had no entry on main fbee7efa, in the order of the manual: buffers, the undo, where tmax is installed, the major modes, the minor modes, the confirmations. */
const PIECE_3 = [
  "buffer-get-line", "buffer-count", "buffer-read-only-p", "buffer-fixed-lines", "buffer-id", "buffer-id-name", "buffer-append", "buffer-append-to", "buffer-set-fixed-lines", "buffer-rename", "buffer-kill", "buffer-bury", "buffer-switch-silent",
  "undo-begin", "undo-commit", "undo-visit-end", "undo-history-forget",
  "client-launch-dir", "tmax-root", "tmax-mcp-bridge-path",
  "major-mode-description", "major-mode-doc", "default-major-mode-get", "set-default-major-mode", "enable-local-variables-p", "set-enable-local-variables", "major-mode-magic", "magic-mode-add", "magic-mode-rules",
  "minor-mode-keymap", "minor-mode-set-lighter",
  "confirmation-token-mint", "confirmation-handler-register", "confirmation-pending", "confirmation-resolve", "confirmation-cancel", "confirmation-token-revoke", "confirmation-resolver-kind", "confirmation-set-resolve-policy",
];
/** The sha256 of the sorted names of piece 3 joined by a newline (`GRADE/469/population-3.ts`: names of the editor API without an entry on main fbee7efa, in the five families of the piece). */
const PIECE_3_ON_MAIN = "0cee3fed08db364ed5d80e7cc9e3240801263b98752da8d9325a406a5575b3a0";
/** Piece 3 as its rows read it. */
const PIECE_3_PIECE: Piece = {
  names: PIECE_3, onMain: PIECE_3_ON_MAIN, main: "fbee7efa",
  title: "#469 — the T-Lisp reference: piece 3, buffers, the undo, modes, confirmations, where tmax is installed",
  titles: {
    one: "the piece is 39 names of the editor API, and each has one entry",
    line: "the line of an entry matches its named form and the calls the row makes of it",
    ex: "every checked line gives what the entry says, calls its own name or reads an earlier result, and what it starts has ended",
    where: "each name is bound in the editor, not in the standalone, and is under a node of the Editor API",
    info: "tlisp.info names each function of piece 3 once",
  },
  notAFixedValue: ["buffer-count", "buffer-id", "tmax-root", "tmax-mcp-bridge-path"],
  inAnEmptyFolder: [],
  withABuffer: ["buffer-get-line", "buffer-fixed-lines", "buffer-append", "buffer-append-to", "buffer-set-fixed-lines", "undo-begin", "undo-commit", "undo-visit-end", "undo-history-forget"],
  withAServer: [],
  withTheTimer: [],
  secondForm: {},
  starts: [],
  controls: [],
  withTheMode: [],
};

/** Piece 4: 50 names of the editor API that had no entry on main ec0f9ec9, in the order of the manual: the comments, the ghost text, occur, the text objects, the words, dired, the snippets. */
const PIECE_4 = [
  "comment-region-active-p", "comment-toggle-line", "comment-region-lines", "uncomment-region-lines",
  "ghost-text-set", "ghost-anchor-set", "ghost-text-clear",
  "occur-buffer-name", "occur-set-source", "occur-source-get",
  "text-object-region", "change-inner-angle", "change-inner-bracket", "change-inner-tag", "change-inner-word", "change-around-angle", "change-around-brace", "change-around-bracket", "change-around-paren", "change-around-tag", "change-around-word", "delete-inner-double-quote", "delete-inner-single-quote", "delete-around-angle", "delete-around-brace", "delete-around-bracket", "delete-around-double-quote", "delete-around-paren", "delete-around-single-quote", "delete-around-tag",
  "word-end-WORD", "word-next-WORD", "word-previous-WORD", "word-previous-end", "word-previous-end-WORD",
  "dired-decode-name", "dired-encode-name", "dired-insert-lines", "dired-mark-rows",
  "snippet-current-field", "snippet-exit-internal", "snippet-field-active-p", "snippet-list", "snippet-load-dir", "snippet-lookup", "snippet-next-field-internal", "snippet-parse-body", "snippet-prev-field-internal", "snippet-reload", "snippet-start-expansion",
];
/** The sha256 of the sorted names of piece 4 joined by a newline (`GRADE/469/population-4.ts`: names of the editor API without an entry on main ec0f9ec9, in the seven families of the piece). */
const PIECE_4_ON_MAIN = "7594b861cc49d8377cf3efb9aae05f482cef13811752de71db070e770e75f017";
/** Piece 4 as its rows read it. */
const PIECE_4_PIECE: Piece = {
  names: PIECE_4, onMain: PIECE_4_ON_MAIN, main: "ec0f9ec9",
  title: "#469 — the T-Lisp reference: piece 4, text objects, words, comments, snippets, dired, occur, ghost text",
  titles: {
    one: "the piece is 50 names of the editor API, and each has one entry",
    line: "the line of an entry fits its named form and the calls the row makes of it",
    ex: "every checked line gives what the entry says, calls the name of its entry or reads an earlier result, and what it starts has ended",
    where: "each name is bound in the editor, not in the standalone, and its entry is in the Editor API",
    info: "tlisp.info names each function of piece 4 once",
  },
  notAFixedValue: [],
  inAnEmptyFolder: [],
  withABuffer: ["comment-toggle-line", "comment-region-lines", "uncomment-region-lines", "occur-source-get", "text-object-region", "change-inner-angle", "change-inner-bracket", "change-inner-tag", "change-inner-word", "change-around-angle", "change-around-brace", "change-around-bracket", "change-around-paren", "change-around-tag", "change-around-word", "delete-inner-double-quote", "delete-inner-single-quote", "delete-around-angle", "delete-around-brace", "delete-around-bracket", "delete-around-double-quote", "delete-around-paren", "delete-around-single-quote", "delete-around-tag", "word-end-WORD", "word-next-WORD", "word-previous-WORD", "word-previous-end", "word-previous-end-WORD", "dired-insert-lines", "dired-mark-rows"],
  withAServer: [],
  withTheTimer: [],
  secondForm: {},
  starts: [],
  controls: [],
  withTheMode: ["comment-toggle-line", "comment-region-lines", "uncomment-region-lines", "snippet-list"],
};

// ---------------------------------------------------------------- piece 5: the last names of the editor API

/** Piece 5: the last 48 names of the editor API that had no entry on main 9a2ec15e, in the order of the manual: the cursor, the case of words, the search that grows, the flash, comint, the shells, the modules, the faces, an external program, evaluation, the cache, grep, the projects, the last command, a string read, the vault of markdown. */
const PIECE_5 = [
  "scan-visible-column", "ts-capitalize-word", "ts-downcase-word", "ts-upcase-word", "ts-transpose-chars", "search-incremental-active-p",
  "flash-region", "comint-buffer-p", "comint-list", "comint-process-status", "comint-history-prev", "comint-history-next", "comint-send",
  "comint-signal", "comint-kill", "comint-run", "shell", "shell-list", "shell-alive-p", "shell-get-lines", "shell-send", "shell-resize",
  "shell-kill", "module-reload", "buffer-faces", "buffer-set-face", "buffer-face-clear", "face-style", "face-set-style", "buffer-languages",
  "buffer-set-languages", "editor-eval-tlisp", "buffer-sexp-before-point", "buffer-top-level-form-at-point", "tlisp-form-complete-p", "cache-get",
  "cache-set", "cache-save", "cache-load", "exec-lookup", "rg-event->hit", "project-detect-root", "project-files-walk", "project-search",
  "last-command", "read-string", "markdown-vault-notes", "ts-open-external"
];
/** The sha256 of the sorted names of piece 5 joined by a newline (`GRADE/469/population-5.ts`: names of the editor API without an entry on main 9a2ec15e, less the 50 of piece 4). */
const PIECE_5_ON_MAIN = "1e266bf20b824be76a9ce3025cb17b05022ae14de59f3c0d25e567d1a27ffb9e";
/** Piece 5 as its rows read it. */
const PIECE_5_PIECE: Piece = {
  names: PIECE_5, onMain: PIECE_5_ON_MAIN, main: "9a2ec15e",
  title: "#469 — the T-Lisp reference: piece 5, the last names of the editor API",
  titles: {
    one: "the piece is the last 48 functions of the editor's API, and each is described by a single entry",
    line: "the signature line of an entry fits the form that names it and the calls made of it by the row",
    ex: "each line with an expectation yields what is written, invokes the function of its entry or inspects an outcome, and nothing it sets going is left when the entry ends",
    where: "the editor supplies each function and the standalone does not, and each entry is inside the Editor API",
    info: "the built reference mentions each function of piece 5 a single time",
  },
  notAFixedValue: ["shell"],
  inAnEmptyFolder: ["module-reload", "project-detect-root", "project-files-walk", "project-search", "markdown-vault-notes"],
  withABuffer: ["editor-eval-tlisp", "buffer-sexp-before-point", "buffer-top-level-form-at-point", "scan-visible-column", "ts-capitalize-word", "ts-downcase-word", "ts-upcase-word", "ts-transpose-chars",
    "buffer-faces", "buffer-set-face", "buffer-face-clear", "buffer-languages", "buffer-set-languages"],
  withAServer: [],
  withTheTimer: [],
  secondForm: {},
  starts: [],
  controls: [],
  withTheMode: [],
};

/** How long the row waits for what ends by itself, at most, after one line. */
const SETTLE_MS = 3000;
/** The comment that names the lines of the buffer of an entry; the comments after it, one by line, are its lines. */
const BUFFER_MARKER = ";; the buffer holds these lines:";
/** The text of the examples of `http-request` that the row replaces by the port of a server of its own. */
const PORT_TEXT = "127.0.0.1:PORT";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const SOURCE_LINES = SOURCE.split("\n");
/** The line of each entry `@deffn` of the source, in the order of `ENTRIES`. */
const DEFFN_LINES = SOURCE_LINES.map((line, at) => (/^@deffn (Function|Macro|Special Form) /.test(line) ? at : -1)).filter((at) => at >= 0);

/** Evaluate a form as a key binding does: under the evaluator of the editor that waits for a promise. */
async function evaluateInEditor(interpreter: Interpreter, form: string): Promise<Outcome> {
  const result = (await interpreter.executeAsync!(form)) as { _tag: string; right?: TLispValue; left?: { message: string } };
  return result._tag === "Right" ? { isLeft: false, text: valueToString(result.right!) } : { isLeft: true, text: result.left!.message };
}

/** The node of the manual an entry stands under. */
const nodeOf = (at: number): string => {
  for (let line = DEFFN_LINES[at] ?? 0; line >= 0; line--) if (SOURCE_LINES[line]!.startsWith("@node ")) return SOURCE_LINES[line]!.slice(6);
  return "";
};

/** The lines of the buffer an entry names, joined by a newline with a newline at the end; null when it names none. */
function bufferOf(entry: Entry): string | null {
  const lines = entry.exampleLines.map((raw) => texinfo(raw).trim());
  const at = lines.indexOf(BUFFER_MARKER);
  if (at < 0) return null;
  const held: string[] = [];
  for (const line of lines.slice(at + 1)) {
    // a comment that stands for the major mode is not a line of the buffer
    if (MODE_MARKER.test(line)) continue;
    if (line === ";;") { held.push(""); continue; }
    if (!line.startsWith(";; ")) break;
    held.push(line.slice(3));
  }
  return held.length === 0 ? null : `${held.join("\n")}\n`;
}

/** Every list in NODE that is written with the head NAME, outside a quoted form: in a branch that is never taken and in the body of a function that is never called as well.  Whether the call RAN is seen when the lines run. */
function callsOf(node: Node | undefined, name: string): Node[][] {
  if (!isList(node) || node[0] === "quote") return [];
  return [...(node[0] === name ? [node] : []), ...node.flatMap((item) => callsOf(item, name))];
}

/** The names of the confirmations.  The service they read is ONE for the process: it is put back to its start before each editor the row makes for one of them and after the entry, and what an example leaves behind (a handler, a policy) goes with it. */
const OF_THE_CONFIRMATION_SERVICE = ["confirmation-cancel", "confirmation-handler-register", "confirmation-pending", "confirmation-resolve", "confirmation-resolver-kind", "confirmation-set-resolve-policy", "confirmation-token-mint", "confirmation-token-revoke"];
/** Put the service of the confirmations back to its start: no handler, no token, no request that waits, no timer, the kind of the resolver `unknown` and the policy `interactive-only`. */
const resetTheService = (): void => { confirmationService.sweepAll(); confirmationService.reset(); };
/** A comment of the examples that stands for a request the reader has: its source, its scope, its kind and its detail. */
const REQUEST_MARKER = /^;; a request of the source "([^"]*)" waits, scope "([^"]*)", kind "([^"]*)", detail "([^"]*)":$/;
/** A comment of the examples that stands for a token the reader has, bound to a name: its source, its scope and the name. */
const TOKEN_MARKER = /^;; a token of the source "([^"]*)", scope "([^"]*)", is bound to ([a-z][a-zA-Z0-9-]*):$/;
/** The comment of the examples that says they are typed in an empty folder. */
const EMPTY_FOLDER_MARKER = ";; in an empty folder:";
/** A private HOME for the WHOLE FILE (the decision of the user of 2026-12-16 on point 18 of Open, SPEC-469): an empty folder stands for the HOME of the user from the first row to the last, and is removed after.  The wrapper of the unit suite makes no private HOME: an example that writes under the HOME would write under that of whoever runs the test. */
const PRIVATE_HOME = mkdtempSync(join(tmpdir(), "tlisp-reference-469-home-"));
const HOME_OF_THE_PROCESS = process.env.HOME;
beforeAll(() => { process.env.HOME = PRIVATE_HOME; });
afterAll(() => { process.env.HOME = HOME_OF_THE_PROCESS; rmSync(PRIVATE_HOME, { recursive: true, force: true }); });

/** A comment of the examples that stands for the major mode the reader's editor is in: the row sets that mode at its line. */
const MODE_MARKER = /^;; the major mode of the editor is ([a-z][a-z0-9-]*):$/;
/** The mode the examples of an entry say the editor is in: that of its first comment of this kind, else null. */
function modeOf(entry: Entry | undefined): string | null {
  for (const raw of entry?.exampleLines ?? []) { const marked = texinfo(raw).trim().match(MODE_MARKER); if (marked) return marked[1]!; }
  return null;
}
/** Set the major mode of an editor to MODE, as a comment of the examples stands for. */
const setTheMode = (interpreter: Interpreter, mode: string): Promise<Outcome> => evaluateInEditor(interpreter, `(major-mode-set "${mode}")`);
/** A name as the line of an entry writes it. */
const NAME = /^[a-z][a-zA-Z0-9-]*$/;
/** One value: the literal 1. */
const ONE: TLispValue = { type: "number", value: 1 };

/** The words of the line of an entry of piece 2, as the code reads its arguments: required words (a required word may carry its keyword in the line, `make-process :command command`), then `&optional` words, then `&key` words; a last word `name...` takes what is left.  Each name once, and a section a marker opens is not empty. */
interface Line2 { required: { name: string; keyword: boolean }[]; optional: string[]; keys: string[]; rest: string | null }
function readLine2(entry: Entry): Line2 | { malformed: string } {
  const words = entry.arguments;
  const line: Line2 = { required: [], optional: [], keys: [], rest: null };
  let part: "required" | "optional" | "keys" = "required";
  const seen = new Set<string>();
  const malformed = (why: string): { malformed: string } => ({ malformed: `${entry.name}: ${why} (${words.join(" ")})` });
  for (let at = 0; at < words.length; at++) {
    const word = words[at]!;
    if (word === "&optional" || word === "&key") {
      if (part === "optional" && line.optional.length === 0) return malformed("&optional is followed by no word");
      if (word === "&optional" ? part !== "required" : part === "keys") return malformed(`${word} stands where it cannot`);
      part = word === "&optional" ? "optional" : "keys";
      continue;
    }
    if (word.startsWith("&")) return malformed(`an unknown marker ${word}`);
    if (word.endsWith("...")) {
      const rest = word.slice(0, -3);
      if (at !== words.length - 1 || part !== "required" || !NAME.test(rest) || seen.has(rest)) return malformed("... does not end the required words with a name of its own");
      line.rest = rest;
      seen.add(rest);
      continue;
    }
    const keyword = part === "required" && word.startsWith(":");
    const name = keyword ? words[at + 1] ?? "" : word;
    if (!NAME.test(name) || (keyword && `:${name}` !== word) || seen.has(name)) return malformed(`${word} is not written as an argument of the line, once`);
    if (keyword) at++;
    seen.add(name);
    if (part === "required") line.required.push({ name, keyword });
    else line[part].push(name);
  }
  if (part === "optional" && line.optional.length === 0) return malformed("&optional is followed by no word");
  if (part === "keys" && line.keys.length === 0) return malformed("&key is followed by no word");
  return line;
}

/** One argument a call gives its function, and the keyword the line writes before it. */
interface Slot { word: string; keyword: boolean }
/** What a call gives its function, read against its line: the positional words (each required word, then the rest word, or a prefix of the optional words), then its keyword pairs.  Null when the call does not follow the line. */
interface Shape { slots: Slot[]; keys: string[] }
function shapeOf(line: Line2, items: Node[]): Shape | null {
  const slots: Slot[] = [];
  const keys: string[] = [];
  let at = 0;
  for (const { name, keyword } of line.required) {
    if (!keyword && items[at] === name) { slots.push({ word: name, keyword: false }); at++; }
    else if (keyword && items[at] === `:${name}` && items[at + 1] === name) { slots.push({ word: name, keyword: true }); at += 2; }
    else return null;
  }
  if (line.rest !== null) {
    if (items[at] !== line.rest) return null;
    slots.push({ word: line.rest, keyword: false });
    at++;
  } else {
    for (const word of line.optional) {
      if (items[at] !== word) break;
      slots.push({ word, keyword: false });
      at++;
    }
  }
  while (at < items.length) {
    const key = items[at];
    if (typeof key !== "string" || !key.startsWith(":")) return null;
    // a keyword without its value is no pair; and its value is the word it names, the binding of the named form (another expression of the same answer is no evidence of that binding)
    if (at + 1 >= items.length || items[at + 1] !== key.slice(1)) return null;
    keys.push(key.slice(1));
    at += 2;
  }
  return { slots, keys };
}

/** The one form an entry holds for the line of its arguments: `(let ((a ...) (b ...)) (name a b))`, or the bare `(name)`.  `establish` is that form with its call replaced by one that hands the values of the bindings to the row. */
interface Witness2 { parsed: Checked; establish: string; slots: Slot[] }
function witness2(entry: Entry, line: Line2, checked: Checked[]): Witness2 | undefined {
  const name = entry.name;
  if (line.required.length === 0 && line.optional.length === 0 && line.keys.length === 0 && line.rest === null) {
    const bare = checked.find(({ form }) => sameNodes(readNode(form), [name]));
    return bare ? { parsed: bare, establish: bare.form, slots: [] } : undefined;
  }
  for (const parsed of checked) {
    const top = readNode(parsed.form);
    if (!isList(top) || top.length !== 3 || top[0] !== "let") continue;
    const bindings = top[1];
    const call = top[2];
    if (!isList(bindings) || !isList(call) || call[0] !== name) continue;
    const shape = shapeOf(line, call.slice(1) as Node[]);
    // the keyword pairs are those of the line, in its order
    if (!shape || !sameNodes(shape.keys, line.keys.slice(0, shape.keys.length))) continue;
    // a line with optional words: the one form gives them all, in the order of the line
    if (line.optional.some((word, at) => shape.slots[line.required.length + at]?.word !== word)) continue;
    const slots = [...shape.slots, ...shape.keys.map((key): Slot => ({ word: key, keyword: true }))];
    if (slots.length === 0) continue;
    const pairs = bindings.map((binding) => (isList(binding) && binding.length === 2 && isSymbol(binding[0]) ? (binding as [string, Node]) : null));
    if (pairs.some((pair) => pair === null)) continue;
    const bound = (pairs as [string, Node][]).map(([word]) => word);
    if (new Set(bound).size !== bound.length) continue;
    // each word the call uses is bound by the form, once, and in the order of the call
    let next = 0;
    const inOrder = slots.every(({ word }) => { while (next < bound.length && bound[next] !== word) next++; return next++ < bound.length; });
    if (!inOrder) continue;
    const establish = printNode(["let", bindings, ["tlisp469-values", ...slots.flatMap((slot) => (slot.keyword ? [`:${slot.word}`, slot.word] : [slot.word]))]]);
    return { parsed, establish, slots };
  }
  return undefined;
}

interface ProbeEditor { interpreter: Interpreter; calls(): number; evaluate(form: string): Promise<Outcome> }
type Reached = Outcome & { invoked: boolean };

/** Run one probe in a fresh editor whose buffer holds CONTENT, in a fresh empty folder made the working folder when EMPTY; NAME is observed. */
async function inAFreshEditor<T>(name: string, content: string, empty: boolean, run: (probe: ProbeEditor) => Promise<T>): Promise<T> {
  const home = process.cwd();
  const folder = empty ? mkdtempSync(join(tmpdir(), "tlisp-reference-469-")) : null;
  if (folder) process.chdir(folder);
  // an editor made for a name whose examples say the editor is in a major mode is in that mode
  const mode = modeOf(entryNamed(name)[0]);
  // the service of the confirmations is one for the process: each probe of one of its names starts from its start
  const ofTheService = OF_THE_CONFIRMATION_SERVICE.includes(name);
  if (ofTheService) resetTheService();
  try {
    const editor = await freshEditorWith(content);
      if (mode !== null) {
        const set = await setTheMode(editor.interpreter, mode);
        if (set.isLeft) throw new Error(`the major mode ${JSON.stringify(mode)} is not set in a fresh editor: ${JSON.stringify(set.text)}`);
      }
    try {
      const calls = observe(editor.interpreter, name);
      return await run({ interpreter: editor.interpreter, calls, evaluate: (form) => evaluateInEditor(editor.interpreter, form) });
    } finally {
      await editor.dispose();
      if (ofTheService) resetTheService();
    }
  } finally {
    if (folder) { process.chdir(home); rmSync(folder, { recursive: true, force: true }); }
  }
}

/** A literal form of the entry, evaluated alone in a fresh editor. */
const literally = (name: string, form: string, content: string, empty: boolean): Promise<Reached> =>
  inAFreshEditor(name, content, empty, async ({ calls, evaluate }) => {
    const before = calls();
    const outcome = await evaluate(form);
    return { ...outcome, invoked: calls() > before };
  });

/**
 * The call of a witness in a fresh editor, apart from its bindings.  The bindings of the form establish their values first, in
 * the order of the form: they may not fail, and none may call the name.  Then ONE call of name is observed alone, with the
 * values PICK keeps, through `apply`: the function is the one the editor binds (wrapped), the values those of the bindings.
 */
async function established(name: string, witness: Witness2, pick: (values: TLispValue[]) => TLispValue[], content: string, empty: boolean): Promise<Reached & { established: boolean }> {
  return inAFreshEditor(name, content, empty, async ({ interpreter, calls, evaluate }) => {
    let held: TLispValue[] = [];
    interpreter.defineBuiltin("tlisp469-values", (args: TLispValue[]) => { held = args; return Either.right(createList(args)); });
    interpreter.defineBuiltin("tlisp469-fn", () => Either.right(interpreter.globalEnv.lookup(name)!));
    interpreter.defineBuiltin("tlisp469-args", () => Either.right(createList(pick(held))));
    const setup = await evaluate(witness.establish);
    if (setup.isLeft || calls() > 0) return { ...setup, invoked: false, established: false };
    const before = calls();
    const outcome = await evaluate("(apply (tlisp469-fn) (tlisp469-args))");
    return { ...outcome, invoked: calls() > before, established: true };
  });
}

/** The entry and the introduction it stands under: the text from the nearest node or section above it, without the entries it holds, and the prose of the entry itself, without its examples.  A reader of a result is named there, and there alone: an earlier entry of the same node names none for this one. */
function scopeOf(entry: Entry): string {
  const at = ENTRIES.indexOf(entry);
  let line = DEFFN_LINES[at] ?? 0;
  while (line > 0 && !/^@(node|section) /.test(SOURCE_LINES[line]!)) line--;
  const intro = SOURCE_LINES.slice(line, DEFFN_LINES[at] ?? 0).join("\n").replace(/@deffn [^\n]*\n[\s\S]*?@end deffn\n/g, "");
  const own = entry.block.replace(/@example[^\n]*\n[\s\S]*?@end example\n/g, "");
  return `${intro}\n${own}`;
}

/** The names a text names as readers of a result: each @code{NAME} after "with" in a sentence that reads. */
function readersOf(text: string): Set<string> {
  const readers = new Set<string>();
  for (const sentence of text.split(/(?<=\.)\s+/)) {
    if (!/\bread\b/i.test(sentence)) continue;
    for (const match of sentence.matchAll(/with\s+@code\{([\w-]+)\}((?:,?\s*(?:and\s+)?@code\{[\w-]+\})*)/g)) {
      readers.add(match[1]!);
      for (const more of match[2]!.matchAll(/@code\{([\w-]+)\}/g)) readers.add(more[1]!);
    }
  }
  return readers;
}

/** The first binding of SYMBOL in a form: the list `(symbol value)`. */
/** The names a parameter list binds: every symbol of it (the markers &optional and &rest bind nothing); of a declaration, its name and, when a marker &optional stands before it and the last item is a symbol, that supplied-p name as well.  A declaration's default is not walked: it is no use of an address. */
function parameterNamesOf(parameters: Node): string[] {
  const names: string[] = [];
  const add = (item: Node | undefined): void => { if (isSymbol(item) && !["&optional", "&rest"].includes(item as string)) names.push(item as string); };
  if (isList(parameters)) {
    parameters.forEach((parameter, at) => {
      add(parameter);
      if (isList(parameter)) {
        add(parameter[0]);
        if (parameters[at - 1] === "&optional" && parameter.length >= 3 && isSymbol(parameter.at(-1))) add(parameter.at(-1));
      }
    });
  } else add(parameters);
  return names;
}

/**
 * How many times a form gives a request the address with the placeholder of the port: a string literal in the place
 * of the address of `http-request`, or the name that stands there when the NEAREST binding of the enclosing `let`
 * holds that literal.  Each binding is its own (a token): a binding of the same name by an outer `let` or
 * `async-let`, by a parameter of a function, by the variable of a `dolist`, or by the variable and the parameters of
 * a clause of a `condition-case` is hidden, even when it holds no placeholder; two bindings that both hold one are
 * two occurrences, and two uses of one are one.  A binding made by the expansion of a macro is not seen.  A literal
 * bound to a name that no request of its scope is given counts for nothing.  A quoted form counts for nothing.
 */
function addressesHolding(node: Node | undefined, bound: ReadonlyMap<string, symbol>, used: Set<symbol>): number {
  if (!isList(node) || node[0] === "quote") return 0;
  const holds = (item: Node | undefined): boolean => typeof item === "string" && item.startsWith("\"") && item.includes(PORT_TEXT);
  if (node[0] === "lambda" || node[0] === "defun" || node[0] === "defmacro") {
    // the parameters of a function hide an outer binding of their names in its body, and bind no address; the body stands from node[2] of a lambda and node[3] of a definition
    const inner = new Map(bound);
    for (const parameter of parameterNamesOf(node[node[0] === "lambda" ? 1 : 2] as Node)) inner.delete(parameter);
    return node.slice(node[0] === "lambda" ? 2 : 3).reduce((sum, item) => sum + addressesHolding(item, inner, used), 0);
  }
  if (node[0] === "dolist") {
    // the list is made where the form stands; the variable hides an outer binding of its name in the body alone
    const list = isList(node[1]) ? addressesHolding(node[1]?.[1], bound, used) : 0;
    const inner = new Map(bound);
    const variable = isList(node[1]) ? node[1]?.[0] : node[1];
    if (isSymbol(variable)) inner.delete(variable);
    return list + node.slice(2).reduce((sum, item) => sum + addressesHolding(item, inner, used), 0);
  }
  if (node[0] === "condition-case") {
    // the protected form runs where the form stands; in a clause the variable of the form and the parameters of the clause hide an outer binding of their names, and the body of the clause runs with them hidden
    const guarded = addressesHolding(node[2], bound, used);
    const clauses = node.slice(3).reduce((sum, clause) => {
      const inner = new Map(bound);
      if (isSymbol(node[1])) inner.delete(node[1] as string);
      for (const parameter of parameterNamesOf(clause?.[1] as Node)) inner.delete(parameter);
      return sum + (isList(clause) ? clause.slice(2).reduce((s, item) => s + addressesHolding(item, inner, used), 0) : 0);
    }, 0);
    return guarded + clauses;
  }
  if (node[0] === "let" || node[0] === "let*" || node[0] === "async-let") {
    const bindings = node[1];
    if (!isList(bindings)) return 0;
    let inner = new Map(bound);
    const own: symbol[] = [];
    let count = 0;
    // an initializer runs where the form runs its bindings: with the bindings before it in a let*, with the enclosing ones in a let and an async-let
    for (const binding of bindings) {
      if (!isList(binding) || binding.length !== 2 || !isSymbol(binding[0])) continue;
      if (node[0] === "let*") count += addressesHolding(binding[1], inner, used); else count += addressesHolding(binding[1], bound, used);
      inner.delete(binding[0] as string);
      if (!holds(binding[1])) continue;
      const token = Symbol(binding[0] as string);
      own.push(token);
      inner.set(binding[0] as string, token);
    }
    count += node.slice(2).reduce((sum, item) => sum + addressesHolding(item, inner, used), 0);
    return count + own.filter((token) => used.has(token)).length;
  }
  if (node[0] === "http-request" && (holds(node[1]) || bound.has(node[1] as string))) {
    // a literal in the place of the address is one occurrence; a name there is none (its literal is counted by the `let` that binds it, once)
    if (!holds(node[1])) used.add(bound.get(node[1] as string)!);
    return (holds(node[1]) ? 1 : 0) + node.slice(2).reduce((sum, item) => sum + addressesHolding(item, bound, used), 0);
  }
  return node.reduce((sum, item) => sum + addressesHolding(item, bound, used), 0);
}

/** The readers whose string argument is a path. */
const READS_A_PATH = ["read-dir", "read-file-content", "file-exists-p", "file-modtime", "file-stat", "file-realpath", "file-canonical-path", "file-entry-id", "file-glob", "file-symlink-p"];

/** The paths an observation reads: the strings a reader of files is given, outside the value of a keyword; a quoted atom is given as it is written. */
function stringsRead(parsed: Checked): string[] {
  if (!parsed.form.startsWith("(")) return [];
  const form: Node = readNode(parsed.form);
  const read = isList(form) && form[0] === "length" && form.length === 2 ? form[1] : form;
  if (!isList(read) || !READS_A_PATH.includes(String(read[0]))) return [];
  // every argument of a reader of files is a path: a string (as the line writes it, with its quotes) or a name
  const strings: string[] = [];
  for (const argument of read.slice(1)) {
    const value = isList(argument) && argument[0] === "quote" ? argument[1] : argument;
    if (typeof value === "string") strings.push(value);
  }
  return strings;
}

/** The calls that make a path, and the arguments that are their paths.  A path an observation reads is one of these, made by a call that succeeded. */
/** The names whose reader of keyword pairs the code reaches only after a first argument that is a string. */
/** The names whose code reads keyword pairs, and where the first pair begins: make-process and log-query from their first argument, http-request from its second (the code checks the url first), and the second form of log-program-run from its first argument when that argument is not a string.  Every other name reads no pair, however its line is written. */
const PAIR_READERS: Record<string, number> = { "make-process": 0, "log-query": 0, "http-request": 1 };
const PATHS_OF: Record<string, number[]> = { "write-file-content": [0], "append-file": [0], "file-copy": [0, 1], "file-mkdir": [0], "file-remove": [0], "file-rename": [0, 1], "file-rmdir": [0] };

/**
 * The keywords a call RECEIVED in the place of a key, read from the arguments that reached the function as the code
 * reads them: two arguments by two from the offset of the first pair (after the bare required words of the line; the
 * pair of a required keyword begins at its own place; in the second form of an entry, from its first argument).  A
 * slot that is no keyword is passed, and the slot after a keyword is its value, a keyword or not.  A keyword that is
 * the VALUE of a positional word (`log-message :info`) is in no place of a key.
 */
function keywordsReceived(from: number, args: TLispValue[]): string[] {
  const keyword = (arg: TLispValue | undefined): boolean => arg?.type === "symbol" && String(arg.value).startsWith(":");
  const keys: string[] = [];
  for (let at = from; at + 1 < args.length; at += 2) if (keyword(args[at])) keys.push(String(args[at]!.value).slice(1));
  return keys;
}

/**
 * Why a checked line that does not call the name of its entry is no observation of the lines before it, by its
 * form alone: null when it is one.  An observation reads a reader the entry or its introduction names, or `length`
 * of one.  The reader is given values.  Whether a symbol it reads was written, and a string it reads was made a
 * path, by a line that RAN before it is seen when the lines run.
 */
function observationFailure(parsed: Checked, readers: Set<string>): string | null {
  // a symbol alone is read for its value: whether a line wrote it is seen when the lines run
  if (!parsed.form.startsWith("(")) return null;
  const form: Node = readNode(parsed.form);
  const read = isList(form) && form[0] === "length" && form.length === 2 ? form[1] : form;
  if (!isList(read) || read.length === 0) return "its form is neither a symbol nor a call";
  const reader = read[0];
  if (typeof reader !== "string" || !readers.has(reader)) return `it calls ${printNode(reader)}, which the entry and its introduction do not name as something the result is read with`;
  const given = read.slice(1);
  for (const [at, argument] of given.entries()) {
    // the value of a keyword is the choice of the reader: not a path
    const previous: Node = at > 0 ? given[at - 1]! : "";
    if (typeof previous === "string" && previous.startsWith(":")) continue;
    if (isList(argument)) {
      if (argument[0] !== "quote" || isList(argument[1])) return `its reader is given ${printNode(argument)}, not a value`;
      continue;
    }
  }
  return null;
}

/** The symbols a form reads that WRITTEN does not hold: a symbol alone, or a bare symbol given to a reader (the value of a keyword excepted). */
function unwritten(form: string, written: Set<string>): string[] {
  const read = (node: Node, at: number, holder: Node): string[] => {
    if (isList(node)) return node[0] === "quote" ? [] : node.flatMap((item, index) => read(item, index, node));
    const previous = holder[at - 1];
    if (at === 0 || (isSymbol(previous) && previous.startsWith(":"))) return [];
    if (isList(node) || !isSymbol(node) || node === "t" || node === "nil" || written.has(node)) return [];
    return [node];
  };
  return read(readNode(form), -1, []);
}

/** A work of the editor that a line starts, and that the row waits for. */
interface Work { kind: "process" | "request"; n: number; line: number; continued: boolean; controlled: boolean; due: boolean; deadline: number; done: boolean; failed: boolean; called: boolean }
/** The names that end or stop work of a KIND, by its number. */
const controlsOf = (kind: Work["kind"]): string[] => (kind === "process" ? ["signal", "process-close-stdin"] : ["http-cancel"]);

/** Whether a line after POSITION of BLOCK calls a control of the kind of ITEM with its literal number: the start is a deliberate continuation, which waits at that line, and which must then run. */
function continuedLater(block: string[], position: number, item: Work): boolean {
  for (const raw of block.slice(position + 1)) {
    const parsed = parseExampleLine(raw);
    if (!parsed || "malformed" in parsed) continue;
    for (const control of controlsOf(item.kind)) for (const call of callsOf(readNode(parsed.form), control)) if (call[1] === String(item.n)) return true;
  }
  return false;
}

/** Wait until CONDITION holds; true only when it holds BEFORE the DEADLINE: the clock is read after the condition. */
async function until(deadline: number, condition: () => boolean | Promise<boolean>): Promise<boolean> {
  for (;;) {
    if (await condition()) return performance.now() < deadline;
    const left = deadline - performance.now();
    if (left <= 0) return false;
    await sleep(Math.min(20, left));
  }
}

/** A fresh editor with its core loaded, whose buffer holds CONTENT; `dispose` is called by the row. */
async function freshEditorWith(content: string): Promise<{ interpreter: Interpreter; dispose(): Promise<void> }> {
  return editorUnderAFreshHome(content);
}

/** The value a form gives in an editor under the evaluator of a key binding; undefined when it is an error. */
async function valueInEditor(interpreter: Interpreter, form: string): Promise<TLispValue | undefined> {
  const result = (await interpreter.executeAsync!(form)) as { _tag: string; right?: TLispValue };
  return result._tag === "Right" ? result.right : undefined;
}

/** The texts of the entries of a list of entries of the log, as `log-query` gives them: the value that follows each name "text". */
const textsOf = (log: TLispValue | undefined): string[] => {
  const entries = (log as { type: string; value: { type: string; value: unknown }[] } | undefined)?.value;
  if (log?.type !== "list" || !Array.isArray(entries)) return [];
  const texts: string[] = [];
  for (const entry of entries) {
    const pairs = (entry as { type: string; value: { type: string; value: unknown }[] }).value;
    if (entry.type !== "list" || !Array.isArray(pairs)) continue;
    for (let at = 0; at + 1 < pairs.length; at += 2) if (pairs[at]!.type === "string" && pairs[at]!.value === "text") texts.push(String(pairs[at + 1]!.value));
  }
  return texts;
};

/**
 * Count the calls of the completion of `http-request`, the function `fikra-http-complete`, and keep the number each
 * is given: a line of an example can define it again, so `arm` puts the counter back after each line.  SEEN, when
 * given, is called with the number after a call that returns.
 */
function completionCounter(interpreter: Interpreter, seen?: (n: number) => void): { arm(): void; ids(): number[] } {
  let armed: TLispValue | undefined;
  const ids: number[] = [];
  const arm = (): void => {
    const current = interpreter.globalEnv.lookup("fikra-http-complete");
    if (current?.type !== "function" || current === armed) return;
    const original = current as TLispFunction;
    const note = (args: TLispValue[]): void => { const n = numberOf((args[0] as { value?: unknown } | undefined)?.value); if (n !== undefined) { ids.push(n); seen?.(n); } };
    armed = {
      ...original,
      value: (args: TLispValue[], context?: EvalContext) => { const answer = original.value(args, context); note(args); return answer; },
      // a function written in T-Lisp is run through its body, not through `value`, and the context is handed on
      ...(original.bodyEval ? { bodyEval: (args: TLispValue[]) => { const answer = original.bodyEval!(args); note(args); return answer; } } : {}),
      ...(original.asyncValue ? { asyncValue: async (args: TLispValue[], context: unknown) => { const answer = await (original.asyncValue as (a: TLispValue[], c: unknown) => Promise<unknown>)(args, context); note(args); return answer; } } : {}),
    } as TLispFunction;
    interpreter.globalEnv.define("fikra-http-complete", armed as TLispValue);
  };
  return { arm, ids: () => ids };
}
/** A call of NAME whose form is the call alone: how many positional arguments it gives (all that stand before its first keyword) and whether it gives a keyword pair. */
function positionalOf(form: string, name: string): { count: number; keys: boolean } | null {
  const top = readNode(form);
  if (!isList(top) || top[0] !== name) return null;
  // a keyword written alone is no positional word (a quoted one can be the VALUE of one: the level of log-message)
  const at = top.slice(1).findIndex((item) => typeof item === "string" && item.startsWith(":"));
  return { count: at < 0 ? top.length - 1 : at, keys: at >= 0 };
}

/** The five rows of a piece of the names of the editor API, run once by piece: rows 7 to 11 for piece 2, 12 to 16 for piece 3. */
const rowsOfAPiece = (piece: Piece): void => describe(piece.title, () => {
  test(piece.titles.one, () => {
    const api = createEditorAPI(createTestAPIContext());
    expect(piece.names.filter((name) => !api.has(name)), "names of the piece that are not names of the editor API on this head").toEqual([]);
    expect(new Set(piece.names).size, "a name written twice in the piece").toBe(piece.names.length);
    expect(piece.names.filter((name) => PIECE_1.includes(name)), "a name of the piece that is in piece 1").toEqual([]);
    // the identity of the piece, not only its size: another name of the editor API in the place of one of its names fails
    expect({ names: piece.names.length, digest: createHash("sha256").update([...piece.names].sort().join("\n")).digest("hex") }, "the names of the piece against those of main " + piece.main).toEqual({ names: piece.names.length, digest: piece.onMain });
    expect([...piece.notAFixedValue, ...piece.inAnEmptyFolder, ...piece.withABuffer, ...piece.withAServer, ...piece.withTheTimer, ...piece.starts, ...piece.controls, ...piece.withTheMode, ...Object.keys(piece.secondForm)].filter((name) => !piece.names.includes(name)), "a list of the piece that names a name outside it").toEqual([]);
    expect(piece.starts.filter((name) => piece.controls.includes(name)), "a name that starts work and controls it").toEqual([]);
    expect(piece.withTheTimer.filter((name) => [...piece.notAFixedValue, ...piece.inAnEmptyFolder, ...piece.withABuffer, ...piece.withAServer, ...piece.starts, ...piece.controls].includes(name)), "a name of the timer and of a setup or a wait").toEqual([]);
    const wrong = piece.names.filter((name) => entryNamed(name).length !== 1 || entryNamed(name)[0]!.kind !== "Function");
    expect(wrong, "names of the piece without exactly one entry of the kind Function").toEqual([]);
  });

  test(piece.titles.line, async () => {
    const failures: string[] = [];
    for (const name of piece.names) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      const line = readLine2(entry);
      if ("malformed" in line) { failures.push(line.malformed); continue; }
      const checked = entry.exampleLines.map(parseExampleLine).filter(isParsed).filter(isChecked);
      // the buffer the entry names, when it names one; a call that needs it is made in an editor that holds it
      const content = piece.withABuffer.includes(name) ? bufferOf(entry) ?? "one\n" : "one\n";
      const empty = piece.inAnEmptyFolder.includes(name);
      // the keywords are not read from the text here: a keyword counts when the function RECEIVED it, which is seen when the lines run (the row of the examples)
      const words = [...line.required.map((word) => (word.keyword ? `:${word.name} ` : "") + word.name), ...line.optional];
      if (words.length === 0 && line.keys.length === 0 && line.rest === null) {
        // a line without arguments: its bare call, which SUCCEEDS (an error example proves no calling form)
        const bare = checked.find(({ form, error }) => !error && sameNodes(readNode(form), [name]));
        const inside = bare ? undefined : checked.find(({ form }) => { const calls = callsOf(readNode(form), name); return calls.length === 1 && calls[0]!.length === 1; });
        if (!bare && (!piece.notAFixedValue.includes(name) || !inside)) { failures.push(`${name}: no successful checked line is the bare call (${name})`); continue; }
        // the checked form is run for what it gives; a bare call inside one is run apart, for the function it reaches
        const checkedForm = await literally(name, (bare ?? inside)!.form, content, empty);
        if (!checkedForm.invoked) failures.push(`${name}: the form ${(bare ?? inside)!.form} does not reach the function`);
        if (checkedForm.isLeft !== (bare ?? inside)!.error || checkedForm.text !== (bare ?? inside)!.text) failures.push(`${name}: the form ${(bare ?? inside)!.form} gives ${JSON.stringify(checkedForm.text)} and the entry says ${JSON.stringify((bare ?? inside)!.text)}`);
        const plain = bare ? checkedForm : await literally(name, `(${name})`, content, empty);
        if (!plain.invoked || plain.isLeft) failures.push(`${name}: the bare call (${name}) does not reach the function, or is an error: ${JSON.stringify(plain.text)}`);
        const more = await literally(name, `(${name} 1)`, content, empty);
        if (!more.invoked) failures.push(`${name}: with one argument more the function is not reached: ${JSON.stringify(more.text)}`);
        else if (!more.isLeft && !piece.notAFixedValue.includes(name) && (plain.isLeft || more.text !== plain.text)) failures.push(`${name}: with one argument more it gives ${JSON.stringify(more.text)}, neither an error nor what the bare call gives`);
        continue;
      }
      // a name whose value is not the same from one editor to the next and whose line has words (its call alone has no text to compare): its one form
      // and its boundaries are looked for INSIDE the checked lines, which hold the call and give a fixed answer
      const unfixed = piece.notAFixedValue.includes(name);
      const inner = unfixed ? checked.map((parsed) => innermost(parsed.form, name)) : [];
      const viewed = unfixed ? checked.map((parsed, at) => ({ ...parsed, form: inner[at]!.let ?? inner[at]!.call ?? parsed.form })) : checked;
      const calls = unfixed ? checked.map((parsed, at) => ({ ...parsed, form: inner[at]!.call ?? parsed.form })) : checked;
      const witness = witness2(entry, line, viewed);
      if (!witness) {
        const spelled = `(let ((${[...words, ...line.keys].map((word) => `(${word} ...)`).join(" ")})) (${name} ${words.join(" ")}${line.keys.length ? " ..." : ""}${line.rest ? ` ${line.rest}` : ""}))`;
        failures.push(`${name}: no checked line is the one form of its line (${spelled})`);
        continue;
      }
      // a keyword stands in the call before the word it names: two entries of the values for that word
      if (unfixed) {
        // the whole checked line runs alone, in a fresh editor, and gives what it says.  The row makes no call of the name apart and none with one
        // argument more for such a name: it has no text to compare there, and what the call starts is not ended by the row.
        const run = async (at: number, what: string): Promise<void> => {
          const whole = checked[at]!;
          const alone = await literally(name, whole.form, content, empty);
          if (!alone.invoked) failures.push(`${name}: ${what}, the line ${whole.form}, does not reach the function in a fresh editor`);
          else if (alone.isLeft !== whole.error || alone.text !== whole.text) failures.push(`${name}: ${what}, the line ${whole.form}, gives ${JSON.stringify(alone.text)} in a fresh editor and the entry says ${JSON.stringify(whole.text)}`);
        };
        await run(viewed.indexOf(witness.parsed), "the one form of its line");
        for (let p = 0; p <= line.optional.length; p++) {
          const count = line.required.length + p;
          const at = calls.findIndex((parsed) => { const given = positionalOf(parsed.form, name); return !parsed.error && given !== null && given.count === count && !given.keys; });
          if (at < 0) { failures.push(`${name}: no successful checked line holds a call with its ${line.required.length} required words and ${p} of its ${line.optional.length} optional words`); continue; }
          await run(at, `a call with ${p} of its ${line.optional.length} optional words`);
        }
        continue;
      }
      const spans = witness.slots.map((slot) => (slot.keyword ? 2 : 1));
      const offsets: number[] = [];
      let total = 0;
      for (const span of spans) { offsets.push(total); total += span; }
      const all = witness.slots.map(() => true);
      const keeping = (kept: boolean[]) => (values: TLispValue[]): TLispValue[] => witness.slots.flatMap((_slot, at) => (kept[at] ? values.slice(offsets[at]!, offsets[at]! + spans[at]!) : []));
      const original = await established(name, witness, keeping(all), content, empty);
      if (!original.established) failures.push(`${name}: the bindings of ${witness.establish} fail or call the name: ${JSON.stringify(original.text)}`);
      if (!original.invoked) failures.push(`${name}: the call of its line, with the values its form binds, does not reach the function`);
      if (original.isLeft !== witness.parsed.error || original.text !== witness.parsed.text) failures.push(`${name}: the call of its line gives ${JSON.stringify(original.text)} and the entry says ${JSON.stringify(witness.parsed.text)}`);
      if (line.keys.length > 0) {
        // a line with keywords: its required part ALONE reaches the function and succeeds (its keywords are optional).  A required keyword made optional in the line leaves a required part that is an error.
        const least = await established(name, witness, keeping(all.map((_kept, at) => at < line.required.length)), content, empty);
        if (!least.invoked || least.isLeft) failures.push(`${name}: the call of its line with its ${line.required.length} required words alone gives ${JSON.stringify(least.text)} (${least.invoked ? "the function was called" : "the function was not reached"}), and its line names ${line.keys.length} keywords after &key: that call must reach the function and succeed`);
      }
      if (line.required.length > 0) {
        // without its last required word, and without what stands after it: an optional word must not slide into a required place
        const fewer = all.map((_kept, at) => at < line.required.length - 1);
        const short = await established(name, witness, keeping(fewer), content, empty);
        if (!short.invoked || !short.isLeft) failures.push(`${name}: without its last required word ${line.required.at(-1)!.name} it gives ${JSON.stringify(short.text)} (${short.invoked ? "the function was called" : "the function was not reached"})`);
      }
      if (line.rest !== null) {
        const restless = all.slice();
        restless[restless.length - 1] = false;
        const short = await established(name, witness, keeping(restless), content, empty);
        if (!short.invoked || !short.isLeft) failures.push(`${name}: without its first value for ${line.rest} it gives ${JSON.stringify(short.text)} (${short.invoked ? "the function was called" : "the function was not reached"})`);
        if (!checked.some((parsed) => !parsed.error && (() => { const given = positionalOf(parsed.form, name); return given !== null && given.count >= line.required.length + 2; })())) failures.push(`${name}: no successful checked line is the call (${[name, ...line.required.map((word) => word.name), line.rest, line.rest].join(" ")}) with two or more values for ${line.rest}`);
      }
      const more = await established(name, witness, (values) => [...values, ONE], content, empty);
      if (!more.invoked) failures.push(`${name}: with one argument more the function is not reached: ${JSON.stringify(more.text)}`);
      else if (line.rest !== null) {
        // a line that ends with `name...` takes one literal more as one more value for it
        if (more.isLeft || original.isLeft || more.text === original.text) failures.push(`${name}: with one value more for ${line.rest} it gives ${JSON.stringify(more.text)}: the line ends with ${line.rest}..., and the answer does not change`);
      } else if (!more.isLeft && (original.isLeft || more.text !== original.text)) failures.push(`${name}: with one argument more it gives ${JSON.stringify(more.text)}, neither an error nor what the call gives`);
      // the boundaries of the optional words: a successful checked line is a call with r, r+1, ... r+k positional words
      for (let p = 0; line.optional.length > 0 && p <= line.optional.length; p++) {
        const count = line.required.length + p;
        // for a name with a second form, the boundary is a call whose first argument is a string literal: a string is what makes the code read the positional form
        const at = checked.findIndex((parsed) => { const given = positionalOf(parsed.form, name); const first = (readNode(parsed.form) as Node[])[1]; return !parsed.error && given !== null && given.count === count && !given.keys && (piece.secondForm[name] === undefined || (typeof first === "string" && first.startsWith('"'))); });
        if (at < 0) { failures.push(`${name}: no successful checked line is a call with its ${line.required.length} required words and ${p} of its ${line.optional.length} optional words`); continue; }
        const form = checked[at]!.form;
        const full = await literally(name, form, content, empty);
        if (!full.invoked || full.isLeft !== checked[at]!.error || full.text !== checked[at]!.text) failures.push(`${name}: the checked line ${form} gives ${JSON.stringify(full.text)} in a fresh editor (${full.invoked ? "the function was called" : "the function was not reached"}), and the entry says ${JSON.stringify(checked[at]!.text)}); its success, not the absence of the word error, is the evidence of a boundary`);
        if (p < line.optional.length) continue;
        const extra = await literally(name, `${form.slice(0, -1)} 1)`, content, empty);
        if (!extra.invoked) failures.push(`${name}: with one argument more than ${form} the function is not reached: ${JSON.stringify(extra.text)}`);
        else if (!extra.isLeft && (full.isLeft || extra.text !== full.text)) failures.push(`${name}: with one argument more than ${form} it gives ${JSON.stringify(extra.text)}, neither an error nor what that call gives`);
      }
    }
    expect(failures).toEqual([]);
  }, 300_000);


  test(piece.titles.ex, async () => {
    const failures: string[] = [];
    for (const name of piece.names) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      // an entry has at least one block of examples, and each block has a checked line that calls the name
      if (entry.exampleBlocks.length === 0 || entry.exampleBlocks.some((block) => !block.map(parseExampleLine).filter(isParsed).filter(isChecked).some((parsed) => callOf(readNode(parsed.form), name)))) failures.push(`${name}: ${entry.exampleBlocks.length === 0 ? "no block of examples" : "a block of examples with no checked line that calls the name"}`);
      // the setups the entry states are said in its examples
      const texts = entry.exampleLines.map((raw) => texinfo(raw).trim());
      if (piece.inAnEmptyFolder.includes(name) && !texts.includes(EMPTY_FOLDER_MARKER)) failures.push(`${name}: no comment of its examples is "${EMPTY_FOLDER_MARKER}"`);
      if (piece.withABuffer.includes(name) && texts.find((text) => text.startsWith(";;")) !== BUFFER_MARKER) failures.push(`${name}: the first comment of its examples is not "${BUFFER_MARKER}"`);
      if (piece.withTheMode.includes(name) !== (modeOf(entry) !== null)) failures.push(`${name}: ${piece.withTheMode.includes(name) ? "no comment of its examples is \";; the major mode of the editor is MODE:\"" : "a comment of its examples names the major mode, and the piece does not declare the name"}`);
      const occurrences = entry.block.split(PORT_TEXT).length - 1;
      if (piece.withAServer.includes(name)) {
        // the port of the example is a placeholder, and it is counted in the address a request is given: a string in the place of the address, or the value bound to its name there.  A comment, the prose or another argument counts for nothing.
        let addresses = 0;
        for (const raw of entry.exampleLines) {
          const parsed = parseExampleLine(raw);
          // each time the placeholder stands in a line, it is the address a request is given (a comment, the prose or another argument counts for nothing)
          const written = texinfo(raw).split(PORT_TEXT).length - 1;
          const given = !parsed || "malformed" in parsed ? 0 : addressesHolding(readNode(parsed.form), new Map(), new Set());
          addresses += given;
          if (given !== written) failures.push(`${name}: ${raw.trim()}  ; it holds ${PORT_TEXT} ${written} ${written === 1 ? "time" : "times"}, and ${given} of them are the address of a request`);
        }
        if (addresses === 0) failures.push(`${name}: no request of its examples is given the address ${PORT_TEXT}`);
        else if (addresses !== occurrences) failures.push(`${name}: its entry holds ${PORT_TEXT} ${occurrences} times, and ${addresses} of them are the address of a request of its examples`);
        if (SOURCE.split(PORT_TEXT).length - 1 !== ENTRIES.filter((other) => piece.withAServer.includes(other.name)).reduce((sum, other) => sum + other.block.split(PORT_TEXT).length - 1, 0)) failures.push(`${PORT_TEXT} is in the source outside the entries of ${piece.withAServer.join(", ")}`);
      } else if (occurrences > 0) failures.push(`${name}: its examples hold ${PORT_TEXT}, and the row starts a server for ${piece.withAServer.join(", ")} alone`);
      // an observation, by its form: a checked line that does not call the name reads a reader the entry or its introduction names, and a path or a name that an earlier line of the block names
      const readers = readersOf(oneLine(scopeOf(entry)));
      for (const block of entry.exampleBlocks) {
        for (const raw of block) {
          const parsed = parseExampleLine(raw);
          if (parsed && isChecked(parsed) && !callOf(readNode(parsed.form), name)) {
            const why = parsed.error ? "an observation is asked for as an error" : ["t", "nil"].includes(parsed.form) ? "it is a constant, and reads nothing that a line changed" : observationFailure(parsed, readers);
            if (why) failures.push(`${name}: ${raw.trim()}  ; ${why}`);
          }
        }
      }
      const home = process.cwd();
      const folder = piece.inAnEmptyFolder.includes(name) ? mkdtempSync(join(tmpdir(), "tlisp-reference-469-")) : null;
      let server: ReturnType<typeof Bun.serve> | null = null;
      let editor: { interpreter: Interpreter; dispose(): Promise<void> } | null = null;
      // the service of the confirmations is one for the process: the entry starts from its start, and what it leaves goes after it
      const ofTheService = OF_THE_CONFIRMATION_SERVICE.includes(name);
      try {
        // the server answers "hello" and a newline to each request but one of /slow, which it never answers
        if (piece.withAServer.includes(name)) server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: (request) => (new URL(request.url).pathname === "/slow" ? new Promise<Response>(() => {}) : new Response("hello\n")) });
        if (folder) process.chdir(folder);
        if (ofTheService) resetTheService();
        const content = piece.withABuffer.includes(name) ? bufferOf(entry) ?? "" : "one\n";
        if (piece.withABuffer.includes(name) && content === "") failures.push(`${name}: the first comment of its examples does not name the lines of the buffer ("${BUFFER_MARKER}")`);
        editor = await freshEditorWith(content);
        const interpreter = editor.interpreter;
        // the line of the examples that runs, for all that is recorded under it
        let line = -1;
        // the events the row sees, in ONE order: a call of the name in the line that runs, a write of a global name (a defvar, a set! in a callback), a path made
        let clock = 0;
        const writes: { at: number; name: string }[] = [];
        const environment = interpreter.globalEnv as unknown as Record<string, (...args: unknown[]) => unknown>;
        for (const method of ["define", "set"]) {
          const write = environment[method]!;
          environment[method] = (...args: unknown[]) => { writes.push({ at: clock++, name: String(args[0]) }); return write.apply(interpreter.globalEnv, args); };
        }
        // the paths the lines made, and the arguments the function received in the checked lines
        const made: { at: number; paths: string[] }[] = [];
        const received: TLispValue[][] = [];
        let opened = -1;
        // the event of the call of the name in the line that runs, and of the first of its calls that gave a value: a call that failed inside a line that succeeds opens nothing
        let current = -1;
        let openedOk = -1;
        let checking = false;
        // whether a request reached the function with the address of the server of the row (a request written in a branch that never ran reaches none)
        let addressed = false;
        // the work started in this editor, known by its KIND and the number its successful start returns
        const work: Work[] = [];
        let controlled: { kind: Work["kind"]; n: number }[] = [];
        const tag = (answer: unknown): string | undefined => (answer as { _tag?: string } | undefined)?._tag;
        const valueOf = (answer: unknown): TLispValue | undefined => (answer as { right?: TLispValue } | undefined)?.right;
        const numberIn = (value: unknown): number | undefined => numberOf((value as { value?: unknown } | undefined)?.value);
        const answerOf = (watched: string): ((answer: unknown, args: TLispValue[]) => void) | undefined => {
          if (PATHS_OF[watched]) return (answer, args) => {
            // a call that failed makes no path: an error, or the Boolean false (a folder not removed, a file not copied).  The Boolean true is a success.  A promise makes none here: no example of the piece makes a path under async-let
            const value = valueOf(answer);
            if (tag(answer) !== "Right" || value?.type === "promise" || (value?.type === "boolean" && value.value === false)) return;
            made.push({ at: clock++, paths: PATHS_OF[watched]!.flatMap((at) => (typeof args[at]?.value === "string" ? [String(args[at]!.value)] : [])) });
          };
          if (piece.starts.includes(watched)) return (answer, args) => {
            const n = numberIn(valueOf(answer));
            if (tag(answer) !== "Right" || n === undefined) return;
            if (watched === "http-request" && typeof args[0]?.value === "string" && args[0].value.includes(PORT_TEXT)) failures.push(`${name}: a request is given the address ${JSON.stringify(args[0].value)}: the placeholder reached the function`);
            if (watched === "http-request" && typeof args[0]?.value === "string" && args[0].value.startsWith(`http://127.0.0.1:${server?.port}/`)) addressed = true;
            work.push({ kind: watched === "make-process" ? "process" : "request", n, line, continued: false, controlled: false, due: false, deadline: 0, done: false, failed: false, called: false });
          };
          if (piece.controls.includes(watched)) return (answer, args) => {
            // a control is of its kind: signal and process-close-stdin control a process; http-cancel controls a request when it gives t alone
            const n = numberIn(args[0]);
            const right = valueOf(answer);
            if (tag(answer) !== "Right" || n === undefined) return;
            if (watched === "http-cancel") { if (right?.type === "boolean" && right.value === true) controlled.push({ kind: "request", n }); }
            else controlled.push({ kind: "process", n });
          };
          return undefined;
        };
        const watches = new Map<string, ReturnType<typeof observeWith>>();
        // the name of the entry first, so that it is wrapped once
        // the first call of the name in the line that runs opens the events of that line; a call in a checked line hands on the arguments that reached the function
        const first = (args: TLispValue[]): void => { current = clock++; if (opened < 0) opened = current; if (checking) received.push(args); };
        const afterOf = (watched: string): ((answer: unknown, args: TLispValue[]) => void) | undefined => (watched !== name ? answerOf(watched) : (answer, args) => { answerOf(name)?.(answer, args); if (openedOk < 0 && tag(answer) === "Right") openedOk = current; });
        for (const watched of [name, ...piece.starts, ...piece.controls, ...Object.keys(PATHS_OF)]) if (!watches.has(watched)) watches.set(watched, observeWith(interpreter, watched, afterOf(watched), watched === name ? first : undefined));
        const calls = watches.get(name)!.count;
        const completion = completionCounter(interpreter, (n) => { for (const item of work) if (item.kind === "request" && item.n === n) item.called = true; });
        /** The answer of the function itself (not the wrapper) called with one number. */
        const asked = (watched: string, n: number): unknown => watches.get(watched)?.original.value([{ type: "number", value: n }] as TLispValue[]);
        const ended = async (item: Work): Promise<boolean> => {
          if (item.kind === "request") {
            // its completion was called with its number after its start; and the number is no longer in flight, asked of http-cancel itself, outside the observer.  The question stops a request still in flight: that is a failure, said once.
            if (!item.called) return false;
            const answer = asked("http-cancel", item.n) as { _tag: string; right?: TLispValue } | undefined;
            const inFlight = answer?._tag === "Right" && answer.right?.type === "boolean" && answer.right.value === true;
            if (inFlight && !item.failed) { item.failed = true; failures.push(`${name}: the request number ${item.n}, started by line ${item.line + 1} of its examples, was still in flight after its completion was called with its number`); }
            return answer?._tag === "Right" && !inFlight;
          }
          // a process: an entry of the exit of that number among the entries the log keeps, and its number gone from the table of the editor by the error that says so (asked of process-close-stdin itself, outside the observer)
          const log = await valueInEditor(interpreter, '(log-query :category "process")');
          const exited = textsOf(log).some((text) => new RegExp(`^◀ pid ${item.n} exited: -?\\d+$`).test(text));
          if (!exited) return false;
          const gone = asked("process-close-stdin", item.n) as { _tag: string; left?: { message: string }; right?: TLispValue } | undefined;
          if (gone?._tag === "Left" && gone.left?.message === `No process with pid ${item.n}`) return true;
          // the number is still held: the question has reached the process (it has closed its input, when it had one).  An end the question makes is no end of the example: the work fails, and nothing more is asked of it.
          if (!item.failed) { item.failed = true; failures.push(`${name}: the process number ${item.n}, started by line ${item.line + 1} of its examples, has an entry of its exit in the log and is still held by the editor: the exit was written, not made to happen by the example (the question of the row gives ${gone?._tag === "Left" ? JSON.stringify(gone.left?.message) : JSON.stringify(gone?.right ? valueToString(gone.right) : "nothing")})`); }
          return false;
        };
        let blockStart = 0;
        for (const block of entry.exampleBlocks) {
          let calledAt = -1;
          let calledEvent = -1;
          for (const [position, raw] of block.entries()) {
            // a comment that stands for a request the reader has: the row makes it, by the service itself, after the lines before it ran
            const request = texinfo(raw).trim().match(REQUEST_MARKER);
            if (request && ofTheService) {
              const [, source, scope, kind, detail] = request as RegExpMatchArray & [string, string, string, string, string];
              // a token is made by the service itself: through the name it needs a scope of fikra that is live, which a fresh editor has not
              const token = confirmationService.mintToken(source!, scope!);
              if (token === null) failures.push(`${name}: ${raw.trim()}  ; the scope ${scope} has a token already, so the row makes no request`);
              else {
                // the request waits for a decision; the call of its handler is made at once, by the evaluator of the editor
                void confirmationService.mediate({ source: source!, token, kind: kind!, detail: detail! }).catch(() => undefined);
                // the call of the handler is made while the request is taken: the next line reads what it wrote
                await sleep(20);
                if (!confirmationService.pendingList().some((pending) => pending.scope === scope)) failures.push(`${name}: ${raw.trim()}  ; the row made the request, and it does not wait: its source has no handler, or its token was refused`);
              }
              continue;
            }
            // a comment that stands for a token the reader has: the row makes one and binds it to the name
            const held = texinfo(raw).trim().match(TOKEN_MARKER);
            if (held && ofTheService) {
              const [, source, scope, bound] = held as RegExpMatchArray & [string, string, string, string];
              const token = confirmationService.mintToken(source!, scope!);
              if (token === null) failures.push(`${name}: ${raw.trim()}  ; the scope ${scope} has a token already, so the row binds none to ${bound}`);
              else await evaluateInEditor(interpreter, `(defvar ${bound} ${JSON.stringify(token)})`);
              continue;
            }
            // a comment that stands for the major mode the reader's editor is in: the row sets it, at its line
            const marked = texinfo(raw).trim().match(MODE_MARKER);
            if (marked) {
              const set = await setTheMode(interpreter, marked[1]!);
              if (set.isLeft) failures.push(`${name}: ${raw.trim()}  ; the major mode is not set: ${JSON.stringify(set.text)}`);
              continue;
            }
            const parsed = parseExampleLine(server ? raw.split(PORT_TEXT).join(`127.0.0.1:${server.port}`) : raw);
            if (!parsed) continue;
            if ("malformed" in parsed) { failures.push(`${name}: ${raw.trim()}  ; ${parsed.malformed}`); continue; }
            line = blockStart + position;
            controlled = [];
            completion.arm();
            const before = calls();
            opened = -1;
            current = -1;
            openedOk = -1;
            checking = parsed.checked;
            const outcome = await evaluateInEditor(interpreter, parsed.form);
            checking = false;
            const invoked = calls() > before;
            if (parsed.checked) {
              const wrong = parsed.error ? (!outcome.isLeft || outcome.text !== parsed.text) : (outcome.isLeft || outcome.text !== parsed.text);
              if (wrong) failures.push(`${name}: ${raw.trim()}  ; the code gives ${outcome.isLeft ? `the error ${JSON.stringify(outcome.text)}` : JSON.stringify(outcome.text)}`);
              if (callOf(readNode(parsed.form), name)) {
                if (!invoked) failures.push(`${name}: ${raw.trim()}  ; the name of the entry is not called`);
                // the permission to observe is opened by a call that gives its VALUE: an expected error is no success.  Its event is that of the first call of the name in the line
                else if (!wrong && !parsed.error && calledAt < 0 && openedOk >= 0) { calledAt = line; calledEvent = openedOk; }
                // a call that failed inside a line that succeeds opens nothing
                else if (!wrong && !parsed.error && calledAt < 0) failures.push(`${name}: ${raw.trim()}  ; the name is called in it and no call of the name gives a value: the line opens no permission to observe`);
              } else if (calledAt < 0) failures.push(`${name}: ${raw.trim()}  ; a checked line that does not call the name comes after no successful checked call of its block that calls the name`);
              else if (!wrong) {
                // a symbol it reads was written after the call that opened the permission, in the order of the events (a write BEFORE that call on the same line is none; a write of a callback while the line is waited for is one)
                const written = new Set(writes.filter((write) => write.at > calledEvent).map((write) => write.name));
                for (const symbol of unwritten(parsed.form, written)) failures.push(`${name}: ${raw.trim()}  ; it reads the symbol ${symbol}, which no line of this block wrote after its first successful call of the name`);
                // a string it reads is a path an earlier line made after that call: a call that succeeded with that path for its argument (a failed call, a comment, an expectation or a content makes none)
                const paths = new Set(made.filter((path) => path.at > calledEvent).flatMap((path) => path.paths));
                // the path is the string the reader of T-Lisp gives the argument when the line runs: a literal and a name alike are read by the interpreter
                for (const given of stringsRead(parsed)) {
                  const held: TLispValue | undefined = await valueInEditor(interpreter, given);
                  const path = held?.type === "string" ? String(held.value) : undefined;
                  if (path === undefined) failures.push(`${name}: ${raw.trim()}  ; it reads ${given} as a path, and the row cannot establish what it names`);
                  else if (!paths.has(path)) failures.push(`${name}: ${raw.trim()}  ; it reads the path ${path}, which no line of this block made after its first successful call of the name`);
                }
              }
            } else if (outcome.isLeft) failures.push(`${name}: ${raw.trim()}  ; a form of the example fails: ${JSON.stringify(outcome.text)}`);
            // what this line started is continued by a later line of its block, or falls due now; what it controlled falls due now
            const here = work.filter((item) => item.line === line);
            for (const item of here) item.continued = continuedLater(block, position, item);
            for (const control of controlled) for (const item of work) if (item.kind === control.kind && item.n === control.n && !item.done) { item.continued = false; item.controlled = true; item.due = true; }
            for (const item of here) if (!item.continued) item.due = true;
            // every wait that falls due on this line has the deadline of the line
            const deadline = performance.now() + SETTLE_MS;
            for (const item of work) {
              if (!item.due || item.done) continue;
              if (item.deadline === 0) item.deadline = deadline;
              // a wait ends by its condition before its deadline, or at once when the condition itself found the work still in flight (a failure, said there)
              item.done = await until(item.deadline, async () => (item.failed ? true : ended(item)));
              if (!item.done && !item.failed) { item.failed = true; item.done = true; failures.push(`${name}: ${raw.trim()}  ; the ${item.kind} number ${item.n}, started by line ${item.line + 1} of its examples, has not ended ${SETTLE_MS} ms after this line made its end due`); }
            }
          }
          // a continuation planned in this block must have run in it
          for (const item of work) if (item.line >= blockStart && item.line < blockStart + block.length && item.continued && !item.controlled) failures.push(`${name}: line ${item.line + 1} of its examples starts the ${item.kind} number ${item.n}, which a later line of its block was to control, and none did`);
          blockStart += block.length;
        }
        // each keyword is seen in the calling FORM it belongs to: each keyword the line names was received in the place of a key by a call of its checked lines in the form of its line, and each keyword the second form of the entry names was received in that form, which the code selects when the first argument is not a string; and each keyword a call received in a form is named for that form.  A keyword written in a branch that never ran reaches no function.
        const signature = readLine2(entry);
        if (!("malformed" in signature)) {
          const declaredHere = [...signature.keys, ...signature.required.filter((word) => word.keyword).map((word) => word.name)];
          const declaredThere = piece.secondForm[name] ?? [];
          const here = new Set<string>();
          const there = new Set<string>();
          for (const args of received) {
            // a keyword is received where the code reads a pair: by the calling convention of the implementation (the second form of log-program-run when the first argument is not a string; otherwise the reader of the name, when it has one), not by the words of the line
            const other = declaredThere.length > 0 && args[0]?.type !== "string";
            if (other) { for (const key of keywordsReceived(0, args)) there.add(key); }
            else {
              const from = PAIR_READERS[name];
              if (from !== undefined && !(name === "http-request" && args[0]?.type !== "string")) for (const key of keywordsReceived(from, args)) here.add(key);
            }
          }
          for (const key of declaredHere) if (!here.has(key)) failures.push(`${name}: its line names the keyword :${key}, and no call of its checked lines receives it in the form of its line`);
          for (const key of here) if (!declaredHere.includes(key)) failures.push(`${name}: a call of its checked lines receives the keyword :${key} in the form of its line, which its line does not name`);
          for (const key of declaredThere) if (!there.has(key)) failures.push(`${name}: the second form of its entry names the keyword :${key}, and no call of its checked lines receives it in that form`);
          for (const key of there) if (!declaredThere.includes(key)) failures.push(`${name}: a call of its checked lines receives the keyword :${key} in its second form, which that form does not name`);
        }
        for (const item of work) if (!item.done) failures.push(`${name}: the ${item.kind} number ${item.n}, started by line ${item.line + 1} of its examples, has not ended when the entry is done`);
        if (server && !addressed) failures.push(`${name}: no request of its examples reached the function with the address of the server of the row`);
      } finally {
        if (editor) {
          if (piece.withTheTimer.includes(name)) {
            const stopped = await evaluateInEditor(editor.interpreter, "(editor-transient-timer-stop)");
            if (stopped.isLeft) failures.push(`${name}: the timer of the editor is not stopped: ${JSON.stringify(stopped.text)}`);
          }
          await editor.dispose();
          if (ofTheService) resetTheService();
        }
        server?.stop(true);
        if (folder) { process.chdir(home); rmSync(folder, { recursive: true, force: true }); }
      }
    }
    expect(failures).toEqual([]);
  }, 300_000);
  test(piece.titles.where, async () => {
    const failures: string[] = [];
    const alone = standalone();
    const editor = await freshEditor();
    try {
      for (const name of piece.names) {
        if (alone.globalEnv.lookup(name) !== undefined && !BOUND_IN_THE_STANDALONE_TOO.has(name)) failures.push(`${name}: the standalone binds it`);
        if (editor.interpreter.globalEnv.lookup(name)?.type !== "function") failures.push(`${name}: the editor does not bind it to a function`);
        const at = ENTRIES.findIndex((entry) => entry.name === name);
        if (at < 0) { failures.push(`${name}: no entry`); continue; }
        if (!nodeOf(at).startsWith("Editor API")) failures.push(`${name}: its entry stands under the node "${nodeOf(at)}"`);
      }
    } finally {
      await editor.dispose();
    }
    expect(failures).toEqual([]);
  });

  test(piece.titles.info, () => {
    // an entry begins a line of the .info: ` -- Function: NAME`, then its arguments
    const lineOf = (name: string): RegExp => new RegExp(`^ -- Function: ${escaped(name)}( |$)`, "m");
    const counts = piece.names.map((name) => [name, INFO.split("\n").filter((line) => lineOf(name).test(line)).length] as const);
    expect(counts.filter(([, count]) => count !== 1)).toEqual([]);
  });
});
rowsOfAPiece(PIECE_2_PIECE);
rowsOfAPiece(PIECE_3_PIECE);
rowsOfAPiece(PIECE_4_PIECE);

rowsOfAPiece(PIECE_5_PIECE);

// ---------------------------------------------------------------- the last piece: the lists are closed

/**
 * The names of the piece that was built on `docs-469-p4` and was landed after piece 5 (2026-12-17, at 8 by the word of
 * the user): the list is EMPTY since.  So each half of the closing row fails the day a name of the editor's API has no entry.
 */
const NOT_LANDED: string[] = [];
/** The names the reference gives an entry that NOTHING defines on this head: entries of the chapter Testing Framework, older than this issue (SPEC-469, Open 15). */
const NAMES_NOTHING_DEFINES = ["assert-equal", "assert-false", "assert-not-equal", "assert-true", "test-run", "test-run-all"];

describe("#469 — the closing of the lists: the names of the code, the names that exist, the two booleans", () => {
  test("every function of the editor's API has its entry, save the names of the piece that is not landed", () => {
    const api = [...createEditorAPI(createTestAPIContext()).keys()].sort();
    expect(api.filter((name) => entryNamed(name).length === 0), "names of the editor API without an entry").toEqual(NOT_LANDED);
    expect(NOT_LANDED.filter((name) => entryNamed(name).length !== 0), "names of NOT_LANDED that have an entry: the list is to be emptied").toEqual([]);
  });

  test("each entry of the reference is the entry of a name that exists on this head", async () => {
    // a name exists when the editor API has it, the standalone names it, the table of the special forms has it, or an editor binds it
    const exists = new Set<string>([...createEditorAPI(createTestAPIContext()).keys(), ...Object.keys(SPECIAL_FORMS)]);
    const apropos = standalone().execute('(apropos "")') as { _tag: string; right?: { value: { value: string }[] }; left?: { message: string } };
    if (apropos._tag !== "Right") throw new Error(`(apropos "") failed in the standalone profile: ${apropos.left?.message}`);
    for (const { value } of apropos.right!.value) exists.add(value);
    const editor = await freshEditor();
    try {
      // the testing framework of the editor, as the daemon loads it at its start
      if (!loadTrtFrameworkSync(editor.interpreter as unknown as TLispInterpreter)) throw new Error("loadTrtFrameworkSync returned false");
      // what the editor binds is asked of the editor itself, as its fboundp asks: a function or a macro
      for (const name of ENTRIES.map((entry) => entry.name).filter((name) => !exists.has(name))) {
        const kind = (editor.interpreter as unknown as { lookupSymbol(name: string): { type?: string } | undefined }).lookupSymbol(name)?.type;
        if (kind === "function" || kind === "macro") exists.add(name);
      }
    } finally {
      await editor.dispose();
    }
    expect(ENTRIES.map((entry) => entry.name).filter((name) => !exists.has(name)).sort(), "entries whose name nothing defines on this head").toEqual(NAMES_NOTHING_DEFINES);
  }, 120_000);

  test("no example writes a boolean the reader cannot read, =, < and > give t and nil, and Data Types names the two booleans", async () => {
    // the reader has no word #t or #f ("Undefined symbol: #t"): the printer writes t and nil
    const inExample: string[] = [];
    let inside = false;
    SOURCE.split("\n").forEach((line, at) => {
      if (line.startsWith("@example")) inside = true;
      if (inside && /#t\b|#f\b/.test(texinfo(line))) inExample.push(`${at + 1}: ${line.trim()}`);
      if (line.startsWith("@end example")) inside = false;
    });
    expect(inExample, "lines of an example that write #t or #f").toEqual([]);
    const failures: string[] = [];
    for (const [name, answers] of [["=", ["t", "nil"]], ["<", ["t", "nil"]], [">", ["t", "nil"]]] as const) {
      const runs = await runEntry(standalone(), entryNamed(name)[0]!);
      failures.push(...runs.flatMap((run) => run.failures.map((failure) => `${name}: ${run.line}: ${failure}`)));
      const given = runs.filter((run) => run.checked && run.failures.length === 0).map((run) => run.outcome!.text);
      for (const answer of answers) if (!given.includes(answer)) failures.push(`${name}: no example of its entry gives ${answer}`);
    }
    const chapter = SOURCE.slice(SOURCE.indexOf("@chapter Data Types"), SOURCE.indexOf("@chapter Evaluation"));
    if (/#t\b|#f\b/.test(chapter)) failures.push("Data Types writes #t or #f");
    const booleans = chapter.match(/@item Booleans\n([^\n]*)/)?.[1] ?? "";
    if (!booleans.includes("@code{t}") || !booleans.includes("@code{nil}")) failures.push(`the item Booleans of Data Types names not @code{t} and @code{nil}: ${JSON.stringify(booleans)}`);
    expect(failures).toEqual([]);
  });
});

describe("#469 — the build of the .info files", () => {
  const MAKEFILE = readFileSync(join(ROOT, "docs/tmax/Makefile"), "utf8");

  test("the Makefile builds each manual into one .info file, with makeinfo --no-split", () => {
    // The build of the binary embeds ONE .info by manual. A plain makeinfo starts NAME.info-1, NAME.info-2, ...
    // at the first node after the output passes its split size and leaves NAME.info an index without the text.
    const recipes = ["tmax", "tlisp"].map((manual) => [manual, MAKEFILE.match(new RegExp(`^\\tmakeinfo (.*?)${manual}\\.texinfo -o ${manual}\\.info$`, "m"))?.[1] ?? "(no recipe)"] as const);
    expect(recipes).toEqual([["tmax", "--no-split "], ["tlisp", "--no-split "]]);
  });
});
