/**
 * @file markdown-tags-840.test.ts
 * @description #840: markdown-mode colours #tags inline (per line, the rule of the agenda, a palette the user sets).
 *
 * The rows drive an editor of the process: a buffer is created, the major mode `markdown` is set, and a frame is
 * read (`getEditorState`), which is the door that brings the faces up to date. The colours are read from the frame
 * (`faceSpans`: by line, the columns and the name of the face). An edit goes through the primitives of the editor,
 * as an edit of the user does.
 *
 * The expected values are written HERE, apart from the code of the editor: the word that is coloured and the face
 * it has by hand; its columns are read from the line by a search of the word (`at`). The rule of the agenda scanner
 * is not rewritten: the row of agreement reads the scanner itself (`markdown-datatable-scan-text`, `markdown-datatable-spans-of`)
 * on each heading and compares with the words the frame colours.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KEY = "help-key";        // todo
const LINK = "help-link";      // next
const MODE = "help-mode-name"; // doing
const NOTE = "help-note";      // completed
const ERROR = "error";         // cancelled
const COUNT = "help-count";    // a tag that is not named

/** The synthetic buffer of the issue: 5,000 lines, 1,000 tagged (a state tag and a tag of scope on each). */
const SYNTHETIC_LINES = 5000;
const synthetic = (): string[] => {
  const states = ["todo", "next", "doing", "completed", "cancelled"];
  return Array.from({ length: SYNTHETIC_LINES }, (_, i) =>
    i % 5 === 0 ? `## task ${i} #${states[(i / 5) % states.length]} #tmax` : `Line ${i} of the synthetic buffer: a sentence of prose with no tag at all.`);
};

/** The range `l s l e` of WORD on the line L of the buffer, as `buffer-faces` gives it. */
const range = (l: number, line: string, word: string): string => {
  const [start, end] = at(line, word).split("-").map(Number) as [number, number];
  return `${l} ${start} ${l} ${end}`;
};

/** The value of an Either that is a Right (a Left is a step of the setup that failed). */
const right = <L, R>(value: Either<L, R>): R => {
  if (Either.isLeft(value)) throw new Error(`a step of the setup failed: ${String(value.left)}`);
  return value.right;
};

/** `start-end` of WORD in LINE, read by a search of the text: the columns of a span. */
const at = (line: string, word: string): string => {
  const start = line.indexOf(word);
  if (start < 0) throw new Error(`the row asks where ${JSON.stringify(word)} stands in ${JSON.stringify(line)}`);
  return `${start}-${start + word.length}`;
};

/** The ranges with a face of the buffer shown: `line start end face`, in their order. */
const faces = (ed: Editor): string[] =>
  (executeTlisp(ed, "(buffer-faces)").value as TLispValue[]).map((range) => (range.value as TLispValue[]).map((item) => String(item.value)).join(" "));

describe("#840 markdown-tags: the tags of a buffer coloured", () => {
  let fixture: EditorFixture;
  let ed: Editor;
  /** The lines the pass read since the witness was cleared. */
  let read: number[];

  /** An editor on a buffer of LINES in the mode markdown, its first frame read; the witness counts from there. */
  const open = async (lines: string[], name = "notes.md"): Promise<number> => {
    fixture = await createEditorFixture();
    ed = fixture.editor;
    executeTlisp(ed, '(require-module "editor/commands/markdown")');
    ed.createBuffer(name, lines.join("\n"));
    executeTlisp(ed, '(major-mode-set "markdown")');
    // the witness of the reads of a line: it counts, and answers from the buffer of the model as the primitive does
    read = [];
    ed.getInterpreter().defineBuiltin("buffer-get-line", (args: TLispValue[]) => {
      const line = args[0]!.value as number;
      read.push(line);
      const text = ed.getModel().currentBuffer!.getLine(line);
      return Either.isRight(text)
        ? Either.right({ type: "string", value: text.right } as TLispValue)
        : Either.left({ type: "BufferError", variant: "OutOfBounds", message: `Line number ${line} out of bounds` });
    });
    ed.getEditorState();
    const first = read.length;
    read = [];
    return first;
  };
  const frame = (): void => { ed.getEditorState(); };
  /** The spans a frame colours on LINE: `start-end:face`. */
  const coloured = (line: number): string[] => (ed.getEditorState().faceSpans?.[line] ?? []).map((span) => `${span.start}-${span.end}:${span.face}`);
  /** The lines a frame colours at all. */
  const colouredLines = (): string[] => Object.keys(ed.getEditorState().faceSpans ?? {});
  const insert = (line: number, column: number, text: string): void => {
    executeTlisp(ed, `(cursor-move ${line} ${column})(buffer-insert ${JSON.stringify(text)})`);
  };
  const remove = (startLine: number, startColumn: number, endLine: number, endColumn: number): void => {
    executeTlisp(ed, `(buffer-delete-range ${startLine} ${startColumn} ${endLine} ${endColumn})`);
  };
  /** What a form answers, as a line: its value, or `ERROR: …` with the message of its error. */
  const answer = (form: string): string => {
    const result = ed.getInterpreter().execute(form);
    if (result._tag === "Right") return "ok";
    return `ERROR: ${String((result.left as { message?: string }).message)}`;
  };
  afterEach(() => { fixture?.dispose(); });

  describe("the word rule is the scanner's", () => {
    test("a tag is coloured from its hash to its last letter, with the face of its name", async () => {
      const first = "## fix the parser crash #todo";
      const second = "call the bank #next";
      await open([first, second]);
      expect(coloured(0)).toEqual([`${at(first, "#todo")}:${KEY}`]);
      expect(coloured(1)).toEqual([`${at(second, "#next")}:${LINK}`]);
      expect(faces(ed)).toEqual([`${range(0, first, "#todo")} ${KEY}`, `${range(1, second, "#next")} ${LINK}`]);
    });

    test("#todolist is ONE tag; two tags on a line are two ranges, each with its own face", async () => {
      const one = "see #todolist now";
      const two = "## write the spike #todo #tmax";
      await open([one, two]);
      expect(coloured(0)).toEqual([`${at(one, "#todolist")}:${COUNT}`]);
      expect(coloured(1)).toEqual([`${at(two, "#todo")}:${KEY}`, `${at(two, "#tmax")}:${COUNT}`]);
    });

    test("the marks of a heading are no tag: at their start and when they close it", async () => {
      await open(["## Title", "### Another title ###", "#", "## ##"]);
      expect(faces(ed)).toEqual([]);
      expect(colouredLines()).toEqual([]);
      // the witness works: a tag on the last line is read and coloured
      read = [];
      insert(3, 5, " #next");
      frame();
      expect(read).toEqual([3]);
      expect(coloured(3)).toEqual([`${at("## ## #next", "#next")}:${LINK}`]);
    });

    test("a hash inside a word is no tag: C# and issue#12", async () => {
      const line = "learn C# then fix issue#12 #next";
      await open([line]);
      expect(coloured(0)).toEqual([`${at(line, "#next")}:${LINK}`]);
      expect(faces(ed)).toEqual([`${range(0, line, "#next")} ${LINK}`]);
    });

    test("a tag is read as it is written: #TODO is a tag of another name, with the face of a tag that is not named", async () => {
      const line = "## a heading #TODO";
      await open([line]);
      expect(coloured(0)).toEqual([`${at(line, "#TODO")}:${COUNT}`]);
    });

    test("a letter outside ASCII is not a letter of a tag (as the scanner reads it): the tag stops where it begins, and it does not join a hash to the word before", async () => {
      const line = "é#café and 中文#tag";
      await open([line]);
      expect(coloured(0)).toEqual([`${at(line, "#caf")}:${COUNT}`, `${at(line, "#tag")}:${COUNT}`]);
    });

    test("a sign of punctuation before a tag leaves it a tag: (#next), #next, and #next.", async () => {
      const line = "(#next), #next, and #next.";
      await open([line]);
      const [one, two, three] = [line.indexOf("#next"), line.indexOf("#next", 8), line.indexOf("#next", 16)];
      expect(coloured(0)).toEqual([`${one}-${one + 5}:${LINK}`, `${two}-${two + 5}:${LINK}`, `${three}-${three + 5}:${LINK}`]);
    });
  });

  describe("every line is read, the headings alone no more", () => {
    test("a tag in a line of prose and on a checkbox line is coloured", async () => {
      const heading = "## a heading #todo";
      const prose = "a line of prose #doing";
      const box = "- [ ] a checkbox #next";
      await open([heading, prose, box]);
      expect(coloured(0)).toEqual([`${at(heading, "#todo")}:${KEY}`]);
      expect(coloured(1)).toEqual([`${at(prose, "#doing")}:${MODE}`]);
      expect(coloured(2)).toEqual([`${at(box, "#next")}:${LINK}`]);
    });

    test("a tag in prose is coloured and is no task of the datatable: the scanner reads headings alone", async () => {
      await open(["a state tag in prose #todo", "- [ ] a checkbox #next"]);
      expect(faces(ed).length).toBe(2);
      expect(coloured(0)).toEqual([`${at("a state tag in prose #todo", "#todo")}:${KEY}`]);
      const tasks = executeTlisp(ed, `(length (editor/commands/markdown/datatable/markdown-datatable-scan-text (buffer-text)))`);
      expect(tasks.value).toBe(0);
    });
  });

  describe("a tag in code is not coloured", () => {
    test("in a fenced code block: backticks, more marks, a fence inside it that does not close it; the lines outside it are coloured", async () => {
      const before = "#todo before";
      const after = "#cancelled after";
      await open([before, "```", "#next in the block", "~~~", "#doing still in it", "````", after]);
      expect(coloured(0)).toEqual([`${at(before, "#todo")}:${KEY}`]);
      expect(colouredLines()).toEqual(["0", "6"]);
      expect(coloured(6)).toEqual([`${at(after, "#cancelled")}:${ERROR}`]);
    });

    test("a fence of tildes with an information, closed by as many marks; a line of backticks whose information holds a backtick opens no fence", async () => {
      const inBlock = "#doing not in a block";
      await open(["~~~~ python", "#todo inside", "~~~~~", "#next after", "``` a`b", inBlock]);
      expect(colouredLines()).toEqual(["3", "5"]);
      expect(coloured(5)).toEqual([`${at(inBlock, "#doing")}:${MODE}`]);
    });

    test("the information of the line that opens a fence is not code; a line of marks with words after them does not CLOSE a block: everything below it is code", async () => {
      const opening = "``` md #x";
      await open([opening, "#todo", "``` #y", "#next after"]);
      expect(coloured(0)).toEqual([`${at(opening, "#x")}:${COUNT}`]);
      expect(colouredLines()).toEqual(["0"]);
    });

    test("in a span of inline code on its line; the tags outside the span are coloured", async () => {
      const one = "use `#todo` and #next";
      const two = "`a` #doing `b #cancelled c` #next";
      await open([one, two]);
      expect(coloured(0)).toEqual([`${at(one, "#next")}:${LINK}`]);
      expect(coloured(1)).toEqual([`${at(two, "#doing")}:${MODE}`, `${at(two, "#next")}:${LINK}`]);
    });

    test("in a span of inline code that crosses the lines of a paragraph: the line below is code from its first column to the close", async () => {
      const below = "#todo c` #next";
      const last = "x #doing";
      await open(["a `b", below, "", last]);
      expect(coloured(0)).toEqual([]);
      expect(coloured(1)).toEqual([`${at(below, "#next")}:${LINK}`]);
      expect(coloured(3)).toEqual([`${at(last, "#doing")}:${MODE}`]);
    });

    test("a blank line ends a span that is not closed: the open backtick is a letter and the tags after it are coloured", async () => {
      const open_ = "a `b #todo";
      await open([open_, "", "#next"]);
      expect(coloured(0)).toEqual([`${at(open_, "#todo")}:${KEY}`]);
      expect(coloured(2)).toEqual(["0-5:help-link"]);
    });

    test("the close of a span that crosses lines is taken away on the line below: the line ABOVE, whose run is open at its end, is read again and its tag is coloured", async () => {
      const first = "a ` #todo";
      await open([first, "c #next`"]);
      // the run of backticks closes on the second line: both lines are code from the backtick to the close
      expect(coloured(0)).toEqual([]);
      expect(coloured(1)).toEqual([]);
      read = [];
      remove(1, 7, 1, 8);
      frame();
      expect([...read].sort((a, b) => a - b)).toEqual([0, 1]);
      expect(coloured(0)).toEqual([`${at(first, "#todo")}:${KEY}`]);
      expect(coloured(1)).toEqual([`${at("c #next", "#next")}:${LINK}`]);
    });

    test("the close of a span that crosses lines is typed on the line below: the line above is read again and its tag is code now", async () => {
      await open(["a ` #todo", "c"]);
      expect(coloured(0)).toEqual([`${at("a ` #todo", "#todo")}:${KEY}`]);
      read = [];
      insert(1, 1, "`");
      frame();
      expect([...read].sort((a, b) => a - b)).toEqual([0, 1]);
      expect(coloured(0)).toEqual([]);
    });

    test("every line of the paragraph between an open run and its close is read again when the close goes: three lines", async () => {
      await open(["a `", "b #x", "c #next`"]);
      expect(colouredLines()).toEqual([]);
      read = [];
      remove(2, 7, 2, 8);
      frame();
      expect([...read].sort((a, b) => a - b)).toEqual([0, 1, 2]);
      expect(coloured(0)).toEqual([]);
      expect(coloured(1)).toEqual([`${at("b #x", "#x")}:${COUNT}`]);
      expect(coloured(2)).toEqual([`${at("c #next", "#next")}:${LINK}`]);
    });

    test("the closing line of a span that crosses lines is deleted whole (dd on it): the line above is read again", async () => {
      const first = "a ` #todo";
      await open([first, "c #next`"]);
      executeTlisp(ed, "(cursor-move 1 0)");
      await ed.handleKey("d");
      await ed.handleKey("d");
      read = [];
      frame();
      expect(read).toContain(0);
      expect(coloured(0)).toEqual([`${at(first, "#todo")}:${KEY}`]);
    });

    test("the closing line of a span is deleted whole with a range with a face of its own on it: the lines that went are not a change of the ranges the fontifier left, so nothing is read", async () => {
      const taggedLine = "d #tmax";
      await open(["a ` #todo", "c #next`", taggedLine]);
      executeTlisp(ed, "(cursor-move 2 0)");
      await ed.handleKey("d");
      await ed.handleKey("d");
      read = [];
      frame();
      expect(read).toEqual([]);
    });

    test("a range set by hand on a buffer whose mode has a fontifier stands until the next frame, which leaves the tags alone on every line; buffer-face-clear is undone at it", async () => {
      await open(["one #todo", "three"]);
      executeTlisp(ed, '(buffer-set-face 1 0 1 5 "help-heading")');
      expect(faces(ed)).toEqual([`${range(0, "one #todo", "#todo")} ${KEY}`, "1 0 1 5 help-heading"]);
      frame();
      expect(faces(ed)).toEqual([`${range(0, "one #todo", "#todo")} ${KEY}`]);
      executeTlisp(ed, "(buffer-face-clear)");
      expect(faces(ed)).toEqual([]);
      frame();
      expect(faces(ed)).toEqual([`${range(0, "one #todo", "#todo")} ${KEY}`]);
    });

    test("a tag that begins inside a span of code and ends before its close touches the code: it is not coloured", async () => {
      const line = "`#to`do #next";
      await open([line]);
      expect(coloured(0)).toEqual([`${at(line, "#next")}:${LINK}`]);
    });

    test("a span that nothing closes before the end of the buffer is not code: its tags are coloured", async () => {
      const last = "a #todo ` b #next";
      await open(["", last]);
      expect(coloured(1)).toEqual([`${at(last, "#todo")}:${KEY}`, `${at(last, "#next")}:${LINK}`]);
    });
  });

  describe("the palette is the user's", () => {
    test("by default each of the five state tags has its own face, and a tag that is not named has one default face", async () => {
      const states = "#todo #next #doing #completed #cancelled";
      const scope = "#tmax #work";
      await open([states, scope]);
      expect(coloured(0)).toEqual([`${at(states, "#todo")}:${KEY}`, `${at(states, "#next")}:${LINK}`, `${at(states, "#doing")}:${MODE}`, `${at(states, "#completed")}:${NOTE}`, `${at(states, "#cancelled")}:${ERROR}`]);
      expect(coloured(1)).toEqual([`${at(scope, "#tmax")}:${COUNT}`, `${at(scope, "#work")}:${COUNT}`]);
    });

    test("markdown-tag-faces-set takes an alist of a name without the hash and a face: the buffer is read again, whole, at the frame that follows, and then no more", async () => {
      const line = "## a heading #todo #tmax";
      await open([line]);
      expect(answer(`(markdown-tag-faces-set (quote (("todo" "${LINK}") ("cancelled" "${KEY}"))))`)).toBe("ok");
      read = [];
      frame();
      expect(read.length).toBe(1);
      expect(coloured(0)).toEqual([`${at(line, "#todo")}:${LINK}`, `${at(line, "#tmax")}:${COUNT}`]);
      read = [];
      frame();
      frame();
      expect(read).toEqual([]);
    });

    test("the entry keyed t is the face of every tag that is not named", async () => {
      const line = "## a heading #todo #tmax";
      await open([line]);
      executeTlisp(ed, `(markdown-tag-faces-set (quote (("todo" "${LINK}") (t "${ERROR}"))))`);
      expect(coloured(0)).toEqual([`${at(line, "#todo")}:${LINK}`, `${at(line, "#tmax")}:${ERROR}`]);
    });

    test("a tag of another case is not the name of the list: #TODO is not todo", async () => {
      const line = "#TODO #todo";
      await open([line]);
      executeTlisp(ed, `(markdown-tag-faces-set (quote (("todo" "${LINK}"))))`);
      expect(coloured(0)).toEqual([`${at(line, "#TODO")}:${COUNT}`, `${at(line, "#todo")}:${LINK}`]);
    });

    test("a name with a hyphen or an underscore is a name of the list; an empty list leaves every tag with the built-in default face", async () => {
      const line = "a #in-review and #in_review tag";
      await open([line]);
      executeTlisp(ed, `(markdown-tag-faces-set (quote (("in-review" "${LINK}") ("in_review" "${ERROR}") ("todo" "${KEY}"))))`);
      expect(coloured(0)).toEqual([`${at(line, "#in-review")}:${LINK}`, `${at(line, "#in_review")}:${ERROR}`]);
      executeTlisp(ed, "(markdown-tag-faces-set (quote ()))");
      expect(coloured(0)).toEqual([`${at(line, "#in-review")}:${COUNT}`, `${at(line, "#in_review")}:${COUNT}`]);
    });

    test("the setter refuses what is not its own, says why, and keeps what stood", async () => {
      const line = "## a heading #todo";
      await open([line]);
      const before = coloured(0);
      expect(before).toEqual([`${at(line, "#todo")}:${KEY}`]);
      const refused = (form: string, word: string): void => {
        expect(answer(form)).toContain(`ERROR: `);
        expect(answer(form)).toContain(word);
        expect(coloured(0)).toEqual(before);
      };
      refused(`(markdown-tag-faces-set (quote (("todo" "window"))))`, "face of the editor");
      refused(`(markdown-tag-faces-set (quote (("todo" "help-key" "extra"))))`, "pair");
      refused(`(markdown-tag-faces-set (quote ("todo")))`, "pair");
      refused(`(markdown-tag-faces-set (quote (("a b" "help-key"))))`, "name that a tag spells");
      refused(`(markdown-tag-faces-set (quote (("#todo" "help-key"))))`, "without the hash");
      refused(`(markdown-tag-faces-set (quote ((1 "help-key"))))`, "name that a tag spells");
      refused(`(markdown-tag-faces-set "todo")`, "list");
      refused(`(markdown-tag-faces-set)`, "argument");
      refused(`(markdown-tag-faces-set (quote (("todo" "help-key"))) 1)`, "argument");
    });
  });

  describe("per line: the line that changed, and no other", () => {
    test("after an edit on one line, that line alone is read again; its neighbours keep their ranges as they were", async () => {
      const one = "one #todo";
      const two = "two #next";
      const three = "three #doing";
      await open([one, two, three]);
      const before = faces(ed);
      expect(before).toEqual([`${range(0, one, "#todo")} ${KEY}`, `${range(1, two, "#next")} ${LINK}`, `${range(2, three, "#doing")} ${MODE}`]);
      insert(1, 14, "!");
      frame();
      expect(read).toEqual([1]);
      // the tag of the line did not move: its range is the one the edit left, and no other buffer was made
      expect(faces(ed)).toEqual(before);
      insert(1, 0, "x");
      const afterTheEdit = ed.getModel().currentBuffer;
      read = [];
      frame();
      expect(read).toEqual([1]);
      expect(ed.getModel().currentBuffer).toBe(afterTheEdit);
      // the range of the tag moved with its text (SPEC-423) and is the one the pass would give: no buffer is made, the order stays
      expect(faces(ed)).toEqual([`${range(0, one, "#todo")} ${KEY}`, `${range(1, "xtwo #next", "#next")} ${LINK}`, `${range(2, three, "#doing")} ${MODE}`]);
    });

    test("a tag typed on a line that had none is coloured at the frame; a tag erased is not coloured any more", async () => {
      await open(["plain line", "## keep #todo"]);
      insert(0, 11, " #next");
      frame();
      expect(read).toEqual([0]);
      expect(coloured(0)).toEqual([`${at("plain line #next", "#next")}:${LINK}`]);
      read = [];
      remove(0, 11, 0, 17);
      frame();
      expect(read).toEqual([0]);
      expect(coloured(0)).toEqual([]);
      expect(coloured(1)).toEqual([`${at("## keep #todo", "#todo")}:${KEY}`]);
    });

    test("a line whose ranges did not change keeps its buffer: the frame after an edit that moves no tag makes no other buffer", async () => {
      await open(["## a heading #todo", "a line of prose"]);
      const beforeEdit = ed.getModel().currentBuffer;
      insert(1, 14, " and more");
      const afterEdit = ed.getModel().currentBuffer;
      expect(afterEdit).not.toBe(beforeEdit);
      read = [];
      frame();
      expect(read).toEqual([1]);
      expect(ed.getModel().currentBuffer).toBe(afterEdit);
      expect(coloured(0)).toEqual([`${at("## a heading #todo", "#todo")}:${KEY}`]);
    });

    test("a tag that grows by a letter typed in it is read again as it is written now: it is another tag", async () => {
      await open(["## a heading #todo"]);
      insert(0, 14, "X");
      frame();
      expect(coloured(0)).toEqual([`${at("## a heading #Xtodo", "#Xtodo")}:${COUNT}`]);
      remove(0, 14, 0, 15);
      frame();
      expect(coloured(0)).toEqual([`${at("## a heading #todo", "#todo")}:${KEY}`]);
    });

    test("a line break reads the two lines it makes; a join reads the line it makes", async () => {
      const one = "## one #todo";
      const two = "two #next";
      await open(["## one #todo two #next", "plain"]);
      insert(0, 13, "\n");
      frame();
      expect(read).toEqual([0, 1]);
      expect(coloured(0)).toEqual([`${at(one, "#todo")}:${KEY}`]);
      expect(coloured(1)).toEqual([`${at(two, "#next")}:${LINK}`]);
      remove(0, 13, 1, 0);
      read = [];
      frame();
      expect(read).toEqual([0]);
      expect(coloured(0)).toEqual([`${at("## one #todo two #next", "#todo")}:${KEY}`, `${at("## one #todo two #next", "#next")}:${LINK}`]);
    });
  });

  describe("no whole-buffer scan on a keystroke", () => {
    test("the synthetic buffer of the issue (5,000 lines, 1,000 tagged): the first frame reads every line once; an edit on one line reads ONE", async () => {
      const first = await open(synthetic());
      expect(first).toBe(SYNTHETIC_LINES);
      expect(faces(ed).length).toBe(2000);
      read = [];
      frame();
      frame();
      frame();
      expect(read).toEqual([]);
      insert(2501, 10, "x");
      frame();
      expect(read).toEqual([2501]);
      read = [];
      insert(2500, 40, "!");
      frame();
      expect(read).toEqual([2500]);
    }, 120000);

    test("markdown-tags-fontify-buffer by the keys of M-x (the prefix, the name, Enter): the whole buffer is read at the frame that follows, once", async () => {
      await open(["one #todo", "two #next", "three"]);
      executeTlisp(ed, "(cursor-move 0 1)");
      await ed.handleKey(" ");
      await ed.handleKey(";");
      expect(ed.getModel().mode).toBe("mx");
      for (const key of "markdown-tags-fontify-buffer") await ed.handleKey(key);
      read = [];
      await ed.handleKey("Enter");
      expect(ed.getModel().mode).toBe("normal");
      expect(read).toEqual([]);
      frame();
      expect(read).toEqual([0, 1, 2]);
      read = [];
      frame();
      expect(read).toEqual([]);
    }, 30000);

    test("markdown-tags-fontify-buffer called by its name reads the whole buffer again at the frame that follows, and once", async () => {
      await open(["one #todo", "two #next", "three"]);
      read = [];
      executeTlisp(ed, "(editor/commands/markdown/tags/markdown-tags-fontify-buffer)");
      expect(read).toEqual([]);
      frame();
      expect(read).toEqual([0, 1, 2]);
      read = [];
      frame();
      expect(read).toEqual([]);
    });
  });

  describe("the lines after the edited line", () => {
    test("a fence opened by the edit of two lines takes the colour from the lines of the block, and from no line below it", async () => {
      const top = "top #todo";
      const after = "after #doing";
      await open([top, "was a line #a", "#in #next", "was a line too #b", after]);
      // a line of marks alone before the second line and before the fourth: a block of two lines
      insert(1, 0, "```\n");
      insert(4, 0, "```\n");
      read = [];
      frame();
      expect(read).toEqual([1, 2, 3, 4]);
      expect(colouredLines()).toEqual(["0", "5", "6"]);
      expect(coloured(0)).toEqual([`${at(top, "#todo")}:${KEY}`]);
      expect(coloured(6)).toEqual([`${at(after, "#doing")}:${MODE}`]);
    });

    test("a fence closed gives the colour back to the lines of the block", async () => {
      const inBlock = "#in #next";
      await open(["top #todo", "```", inBlock, "```", "after #doing"]);
      expect(colouredLines()).toEqual(["0", "4"]);
      // the marks of the opening line and of the closing line go: had the closing line alone stayed, it would open a block
      remove(3, 0, 3, 3);
      remove(1, 0, 1, 3);
      read = [];
      frame();
      expect(read).toEqual([1, 2, 3]);
      // #in is a tag too: in the block it was code, and now it is a word of the line
      expect(coloured(2)).toEqual([`${at(inBlock, "#in")}:${COUNT}`, `${at(inBlock, "#next")}:${LINK}`]);
    });
  });

  describe("every way a buffer changes brings the same frame", () => {
    test("keys of the insert mode: a tag typed at the end of a line is coloured; the x of the normal mode on the line is read again", async () => {
      await open(["plain line", "## keep #todo"]);
      executeTlisp(ed, "(cursor-move 0 10)");
      await ed.handleKey("i");
      for (const key of [" ", "#", "t", "o", "d", "o"]) await ed.handleKey(key);
      await ed.handleKey("Escape");
      expect(coloured(0)).toEqual([`${at("plain line #todo", "#todo")}:${KEY}`]);
      await ed.handleKey("0");
      await ed.handleKey("x");
      expect(coloured(0)).toEqual([`${at("lain line #todo", "#todo")}:${KEY}`]);
      expect(coloured(1)).toEqual([`${at("## keep #todo", "#todo")}:${KEY}`]);
    }, 30000);

    test("a paste of three lines, each with a tag", async () => {
      await open(["one #todo", "two #next"]);
      insert(1, 10, "\na #doing\nb #cancelled\n");
      frame();
      expect(coloured(1)).toEqual([`${at("two #next", "#next")}:${LINK}`]);
      expect(coloured(2)).toEqual([`${at("a #doing", "#doing")}:${MODE}`]);
      expect(coloured(3)).toEqual([`${at("b #cancelled", "#cancelled")}:${ERROR}`]);
    });

    test("the undo (u): what a visit of the insert mode typed goes in one edit, and the colour goes with it", async () => {
      await open(["plain line"]);
      executeTlisp(ed, "(cursor-move 0 10)");
      await ed.handleKey("i");
      for (const key of [" ", "#", "n", "e", "x", "t"]) await ed.handleKey(key);
      await ed.handleKey("Escape");
      expect(coloured(0)).toEqual([`${at("plain line #next", "#next")}:${LINK}`]);
      read = [];
      await ed.handleKey("u");
      frame();
      expect(right(ed.getModel().currentBuffer!.getLine(0))).toBe("plain line");
      expect(read).toEqual([0]);
      expect(coloured(0)).toEqual([]);
    }, 30000);

    test("a frame read from a buffer that did not change reads nothing: twenty polls of an idle client cost no line", async () => {
      await open(["one #todo", "two #next"]);
      read = [];
      for (let i = 0; i < 20; i++) frame();
      expect(read).toEqual([]);
      // and the witness still sees a read
      insert(0, 9, "!");
      frame();
      expect(read).toEqual([0]);
    });

    test("a buffer edited while it was shown in another major mode is read whole when it is shown in markdown again", async () => {
      await open(["one #todo", "two #next"]);
      executeTlisp(ed, '(major-mode-set "text")');
      insert(0, 9, "x");
      frame();
      executeTlisp(ed, '(major-mode-set "markdown")');
      read = [];
      frame();
      expect(read).toEqual([0, 1]);
      // the letter typed joined the tag: it is another tag now
      expect(coloured(0)).toEqual([`${at("one #todox", "#todox")}:${COUNT}`]);
    });

    test("a buffer made again under its name without its ranges is read whole", async () => {
      await open(["one #todo", "two #next"]);
      ed.createBuffer("notes.md", "one #todo\nthree #doing");
      read = [];
      frame();
      expect(read).toEqual([0, 1]);
      expect(coloured(1)).toEqual([`${at("three #doing", "#doing")}:${MODE}`]);
    });

    test("a buffer whose major mode has no fontifier is left as it is", async () => {
      await open(["one #todo"]);
      executeTlisp(ed, '(major-mode-set "text")');
      ed.createBuffer("code.ts", "const a = 1; // #todo\n");
      executeTlisp(ed, '(major-mode-set "typescript")');
      read = [];
      frame();
      frame();
      expect(read).toEqual([]);
      expect(coloured(0)).toEqual([]);
      // the witness sees a read: the buffer of markdown with its tag, shown again, is read whole
      // the major mode is the buffer's own: this one was left in text
      read = [];
      executeTlisp(ed, '(buffer-switch "notes.md")(major-mode-set "markdown")');
      // the pass runs at the first frame read after the change of mode (a primitive may read one itself)
      frame();
      expect(read).toEqual([0]);
      expect(coloured(0)).toEqual([`${at("one #todo", "#todo")}:${KEY}`]);
    });
  });

  describe("the colours and the scanner agree on a heading", () => {
    const HEADINGS = [
      "# Day #todo",
      "## Something Something #todo #other-tags #etc",
      "### a subtask two levels under a task #doing ###",
      "## Write the renderer spike #tmax #next",
      "## learn C# #completed",
      "### fix issue#12 #cancelled",
      "## a heading that only organises",
      "## only a tag of scope #tmax",
      "#### deep #TODO",
      "  ## indented marks #next",
      "## tabs after the marks\t#todo",
      "## #hash #next",
    ];

    test("on each heading the tags the scanner reads are exactly the words the frame colours, columns for columns and in their order; a heading of a fenced block has neither", async () => {
      await open([...HEADINGS, "", "```", "## inside a block #todo", "```"]);
      const scan = executeTlisp(ed, `(editor/commands/markdown/datatable/markdown-datatable-scan-text (buffer-text))`).value as TLispValue[];
      expect(scan.length).toBe(HEADINGS.length);
      let words = 0;
      for (const heading of scan) {
        const fields = heading.value as Map<string, TLispValue>;
        const line = fields.get("line")!.value as number;
        const text = right(ed.getModel().currentBuffer!.getLine(line));
        const name = fields.get("name")!.value as string;
        // where the name stands on its line: after the marks of the heading
        const marks = /^ {0,3}#{1,6}/.exec(text)![0];
        const offset = text.indexOf(name, marks.length);
        expect(offset).toBeGreaterThan(0);
        const spans = executeTlisp(ed, `(editor/commands/markdown/datatable/markdown-datatable-spans-of ${JSON.stringify(name)})`).value as TLispValue[];
        const expected = spans.map((span) => {
          const [start, end] = (span.value as TLispValue[]).map((item) => item.value as number) as [number, number];
          return `${offset + start}-${offset + end}`;
        });
        words += expected.length;
        expect([line, (ed.getEditorState().faceSpans?.[line] ?? []).map((span) => `${span.start}-${span.end}`)]).toEqual([line, expected]);
      }
      // the headings hold more tags than the state tags: the row compares whole lists, not a sum
      expect(words).toBeGreaterThan(12);
      expect(colouredLines()).not.toContain(String(HEADINGS.length + 2));
    });
  });

  describe("the budget", () => {
    test("on the synthetic buffer the recolour of the edited line (the pass the frame runs on the buffer the edit left) is under a generous ceiling; the edit and its frame are printed", async () => {
      await open(synthetic());
      // the door, as a frame calls it: the pass alone, on the buffer the edit left
      const door = (ed as unknown as { fontify: { beforeFrame: () => void } }).fontify;
      const idle = performance.now();
      for (let i = 0; i < 20; i++) frame();
      const frameAlone = (performance.now() - idle) / 20;
      read = [];
      insert(2501, 10, "x");
      const t0 = performance.now();
      door.beforeFrame();
      const passOnAPlainLine = performance.now() - t0;
      expect(read).toEqual([2501]);
      read = [];
      insert(2500, 40, "!");
      const t1 = performance.now();
      door.beforeFrame();
      const passOnATaggedLine = performance.now() - t1;
      expect(read).toEqual([2500]);
      const t2 = performance.now();
      insert(2500, 40, "!");
      frame();
      const editAndFrame = performance.now() - t2;
      console.log(`MEASURE #840 (in the process; the time of the record is measured by the script of the record): the pass on a line without a tag ${passOnAPlainLine.toFixed(3)} ms; on a tagged line ${passOnATaggedLine.toFixed(3)} ms; an edit and its frame ${editAndFrame.toFixed(3)} ms; a frame alone ${frameAlone.toFixed(3)} ms`);
      expect(passOnAPlainLine).toBeLessThan(50);
      expect(passOnATaggedLine).toBeLessThan(50);
      expect(editAndFrame).toBeLessThan(100);
    }, 120000);
  });

  test("the module is loaded with the commands of the markdown: a buffer of the mode is coloured without the module being asked for", async () => {
    fixture = await createEditorFixture();
    ed = fixture.editor;
    executeTlisp(ed, '(require-module "editor/commands/markdown")');
    ed.createBuffer("day.md", "## a heading #todo\n");
    expect(executeTlisp(ed, '(auto-mode-detect "day.md")').value).toBe("markdown");
    executeTlisp(ed, '(major-mode-set "markdown")');
    expect((ed.getEditorState().faceSpans?.[0] ?? []).map((span) => `${span.start}-${span.end}:${span.face}`)).toEqual([`${at("## a heading #todo", "#todo")}:${KEY}`]);
  });
});

describe("#840 the manual", () => {
  test("the chapter of the datatable of the manual of the editor says how the tags are coloured, and its .info says the same", () => {
    // the build may break a line of the source at another place: every run of blanks is made one blank
    const source = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf-8").replace(/\s+/g, " ");
    const built = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.info"), "utf-8").replace(/\s+/g, " ");
    for (const sentence of [
      "every tag is coloured, on a heading and in a line of prose alike",
      "a state tag in a line of prose is coloured and is no task",
      "A tag is not coloured where it stands in code",
      "No other line is read.",
      "A range with a face set by hand in this buffer",
      "the tags again and the tags alone are coloured",
      "whose span of code is open at its end when the change takes its close away or gives it",
    ]) {
      expect(source).toContain(sentence);
      expect(built).toContain(sentence);
    }
    // the source writes the t of the pair as @code{t}; the built text has the letter between its quotes
    expect(source).toContain("the pair whose first element is @code{t} is the face of every tag that is not named");
    expect(built).toContain("the pair whose first element is ‘t’ is the face of every tag that is not named");
    expect(source).toContain("the pair whose first element is @code{t} is the face of every tag that is not named");
    for (const word of ["markdown-tag-faces-set", "markdown-tags-fontify-buffer", "markdown-datatable-state-tags-set"]) {
      expect(source).toContain(word);
      expect(built).toContain(word);
    }
    // the list of faces of the manual is the one the editor starts with
    const list = '("todo" "help-key") ("next" "help-link") ("doing" "help-mode-name") ("completed" "help-note") ("cancelled" "error") (t "help-count")))';
    expect(source).toContain(list);
    expect(built).toContain(list);
  });

  test("the manual of T-Lisp documents the four primitives of the piece: the four names are in its table of contents of functions", () => {
    const built = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf-8");
    for (const name of ["buffer-set-face-line", "buffer-fontify-request", "major-mode-fontify-set", "markdown-code-spans"]) {
      expect(built.split("\n").filter((line) => line.trim() === `-- Function: ${name}` || /^ -- Function: /.test(line) && line.includes(`Function: ${name} `)).length).toBe(1);
    }
  });
});

describe("#840 THE REAL PATH: the terminal client in a pseudo-terminal", () => {
  const COLS = 80;
  const ROWS = 24;
  const LINK_CODE = "\x1b[38;2;97;175;239m";
  const KEY_CODE = "\x1b[38;2;152;195;121m";
  const MODE_CODE = "\x1b[38;2;198;120;221m";
  const BOLD_CODE = "\x1b[1m";
  const DIM_CODE = "\x1b[2m";
  const JOURNAL = ["# Daily", "", "## call the bank #next", "use #todo in prose and #tmax too", "but `#next here` is code", "", "```", "#doing in a block", "```", "plain line"];
  /** The codes in force on the cells of WORD in the row of the screen that holds MARK. */
  const codesOf = (frame: ScreenFrame, mark: string, word: string): string[][] => {
    const row = frame.cells.findIndex((cells) => cells.map((cell) => cell.text).join("").includes(mark));
    if (row < 0) throw new Error(`no row of the screen holds ${JSON.stringify(mark)}; the screen:\n${frame.text}`);
    const line = frame.cells[row]!.map((cell) => cell.text).join("");
    const at = line.indexOf(word);
    if (at < 0) throw new Error(`${JSON.stringify(word)} is not on the row ${JSON.stringify(line)}`);
    return frame.cells[row]!.slice(at, at + word.length).map((cell) => cell.codes);
  };
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i840-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    // a daemon of the process of the test, on a socket of its own (never the default socket of the machine)
    server = new TmaxServer(testSocketPath("markdown-tags-840-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });

  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
  });

  const openJournal = (): void => {
    const editor = (server as unknown as { editor: Editor }).editor;
    executeTlisp(editor, `(progn (buffer-create "daily.md") (switch-to-buffer "daily.md") (buffer-insert-at-position 0 0 ${JSON.stringify(JOURNAL.join("\n"))}) (set-buffer-filename "daily.md") (major-mode-set "markdown") (cursor-move 0 0) nil)`); // the file of the buffer: the terminal client tokenizes by it (a heading is a token there, as in a journal of the user) // the cursor on line 1, column 1: the witness key of the helper reads it there
  };

  test("a journal buffer shows its tags coloured on the terminal; a tag typed is coloured at the key; a tag in code is not; the screen does not change while nothing is typed", async () => {
    openJournal();
    client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
    await client.waitForFrame((f) => f.text.includes("call the bank #next"), "the journal on the screen", client.mark());
    await client.takeKeys(); // no key of the test is written before the client takes one
    const shown = client.frame();
    // the state tag of a heading: the colour of its face on every cell of the tag
    expect(codesOf(shown, "call the bank", "#next").map((codes) => codes.includes(LINK_CODE))).toEqual([true, true, true, true, true]);
    expect(codesOf(shown, "in prose", "#todo").map((codes) => codes.includes(KEY_CODE))).toEqual([true, true, true, true, true]);
    // a tag in inline code takes no face: its cells are not in the colour of the face of next
    expect(codesOf(shown, "is code", "#next").map((codes) => codes.includes(LINK_CODE))).toEqual([false, false, false, false, false]);
    // the words around a tag are not in a colour of a face
    expect(codesOf(shown, "call the bank", "bank").some((codes) => codes.includes(LINK_CODE) || codes.includes(KEY_CODE))).toBe(false);
    // a tag on a heading keeps the bold of the heading over the colour of its face (round 2)
    const onTheHeading = codesOf(shown, "call the bank", "#next");
    expect(onTheHeading.map((codes) => codes.includes(LINK_CODE) && codes.includes(BOLD_CODE))).toEqual([true, true, true, true, true]);
    expect(codesOf(shown, "call the bank", "bank").every((codes) => codes.includes(BOLD_CODE))).toBe(true);
    // a tag that is not named is dim
    expect(codesOf(shown, "too", "#tmax").map((codes) => codes.includes(DIM_CODE))).toEqual([true, true, true, true, true]);
    expect(codesOf(shown, "in prose", "#todo").some((codes) => codes.includes(DIM_CODE))).toBe(false);
    // a tag in a fenced block takes no face: its cells have the codes of the word beside it in the block
    const inBlock = codesOf(shown, "in a block", "#doing");
    const beside = codesOf(shown, "in a block", "block");
    expect(inBlock.every((codes, i) => JSON.stringify(codes) === JSON.stringify(beside[Math.min(i, beside.length - 1)]))).toBe(true);
    expect(inBlock.some((codes) => codes.includes(MODE_CODE))).toBe(false);

    // a tag typed by the keys of the real client: G (the last line), A (the end of the line), the space, the tag, Escape
    const mark = client.mark();
    client.write("GA #doing");
    client.write("\x1b");
    const typed = await client.waitForFrame((f) => f.text.includes("plain line #doing") && /--NORMAL--/.test(f.text), "the tag typed and the normal state", mark, 30_000);
    expect(codesOf(typed, "plain line", "#doing").map((codes) => codes.includes(MODE_CODE))).toEqual([true, true, true, true, true, true]);

    // nothing flickers: a second with no key changes no cell of the screen (its text or its codes)
    const before = client.frame();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const after = client.frame();
    // every cell with its codes: the text of a cell alone would not show a colour that changed
    expect(after.cells).toEqual(before.cells);
  }, 180_000);
});
