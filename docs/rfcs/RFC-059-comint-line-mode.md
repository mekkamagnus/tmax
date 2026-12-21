# RFC-059: comint in line mode — each program started its own way, a transcript the person can edit

**Status:** Proposed on 2026-12-17; **rewritten on 2026-12-21 on the finding of section 10; NOT accepted**: the owner reads it
before anything is built. Nothing of it is implemented.

**What the rewrite changed.** Sections 0 to 9 were first written on 2026-12-17 around one way of starting a program: a
pseudo-terminal with `TERM=dumb`, as Emacs does. On 2026-12-18 six programs were measured under three ways of starting
them, the documentation of other tools was read, and Codex read the design. The finding was: no one way of starting is
right for every program; a pipe is not beyond repair; and the first text never said who draws the characters a person
types. Sections 0 to 9 are written here on that finding: a reader of them meets no claim that the finding withdrew.
Section 10 keeps the pointer to the evidence, and what the evidence says of the two routes that wait (markers and a
protocol). The decisions of the user stand, and each is quoted where the design rests on it.

**Where the facts come from.** Four kinds of source, and a fact that is not read in the code says which it uses:

- a captured log in `/Users/mekael/Documents/programming/typescript/tmax-lead-captures/comint-rfc-059-2026-12-17/`, outside
  the repository (the list of files is in section 10);
- the notes of the measurement beside the logs (`results-2026-12-18.md`, `tool-notes.md`), for what no log holds;
- earlier reports of tabs and issues, named where they are used;
- the code of main `b09bd781` (2026-12-21), cited as `file:line`.

A sentence that needs a number none of these gives says that it was not measured.

**Related:** [SPEC-099](../specs/SPEC-099-comint-mode.md) (the comint on pipes, #165), [SPEC-100](../specs/SPEC-100-comint-interactive.md)
(the interactive layer, not built), [SPEC-500](../specs/SPEC-500-run-node-run-python.md) (`run-node`, `run-python`),
[SPEC-498](../specs/SPEC-498-shell-kill-ends-its-program.md) (how a program of the editor is ended), [RFC-014A](RFC-014A-shell-mode.md)
(the terminal), [RFC-051](RFC-051-live-development-inside-tmax.md) (the T-Lisp REPL), `src/editor/api/comint-ops.ts`,
`src/core/pty.ts`, `src/tlisp/core/commands/comint.tlisp`, `src/editor/tlisp-api.ts`.

## Decisions of the user

Eight decisions on two days. Each is quoted in the words the earlier text of this RFC recorded, and again at the place
where the design rests on it.

**2026-12-17.** Four questions were asked, each with a recommended option, and the user took every recommended option.

- **D1 — the keys.** "Insert-mode RET sends the input region; normal-mode Enter on a prompt line copies that line into
  a fresh input region; C-c interrupt / C-d EOF work in insert mode."
- **D2 — the names.** "Keep the shipped `comint-*` T-Lisp names; grow keyword arguments."
- **D3 — the first starters.** "`run-node`, `run-python` and `comint-shell`, with the starter table user-extensible
  from `init.tlisp`."
- **D4 — the history.** "Off by default; a user-set ring file name enables `comint-write-input-ring`/`comint-read-input-ring`."

**2026-12-18.** The user asked to compare the designs of the wider ecosystem before this RFC went further ("Compare
designs first"). Four choices that no experiment can settle were put to the user, each with a recommended answer, and
the user took every recommended answer:

- **D5 — where the person types, and what the buffer is.** "Both. The window the person types into comes first; keys
  that send a line or a block from the code file come next." And the buffer is text a person can edit and search, not a
  screen (the first text, 10.2 and 10.5).
- **D6 — what may be needed from outside tmax.** "Nothing. Talking to Python and Node uses only what tmax has."
- **D7 — more than text in the answers.** "Not now."
- **D8 — people against agents.** "People first, and every step can also be asked for from outside."

**2026-12-21.** The user asked where this RFC falls in the queue. The lead proposed to rewrite it in a tab of its own,
and to build it after the jump (#743, `dart`) and before `act` on a thing (#702). The user said "go" (as the order of the
lead of that day records it).

## 0. Summary

tmax can talk to a running program today in one useful way and one broken way.

- **The terminal** (shell-mode, RFC-014A): the program gets a real pseudo-terminal and the buffer is its screen. Since
  #681 the normal state of the editor works over that screen.
- **The comint buffer** (SPEC-099, #500): an ordinary buffer that should hold what a program prints, line by line. The
  program is always started on a pipe (`comint-ops.ts:44`). `M-x run-node` shows an empty buffer, because Node on a pipe
  is not a REPL (#523). The prompt of Python is not shown until the program writes a whole line (#525). There are no keys:
  a command of comint is bound to none, and only the two starters are in M-x.

This RFC is about the second. **One sentence:** a comint buffer is a transcript that the person can edit; each program is
started the way that program needs, a pipe or a pseudo-terminal, as its **starter** says; **the editor owns what the
person types** (it is written in the buffer once and sent, and a line that comes back is removed only when it is exactly
the line that was sent); output that arrives while a line is typed goes above that line.

Three findings of 2026-12-18 carry the design (section 1 has them with their logs):

1. **No one way of starting is right for every program.** One procedure, with the steps of a REPL session, was run on six
   programs under three ways of starting them: 18 cells. A pipe suits five programs as REPLs when they are started the
   right way. A pseudo-terminal with `TERM=dumb` suits Python and gives the line back a second time.
2. **A pipe is not beyond repair.** What is wrong on a pipe today is code: the end of the input sent as a byte, two
   streams read by two loops, a line held back until its end.
3. **On a pseudo-terminal the typed line comes back.** When everything the terminal returns is added to a buffer built
   the way an editor builds one, the line is there twice, as a literal substring, for four programs of five. Emacs shows
   it twice too under its default setting.

The RFC is written on the recommended option to its one open question (section 7): **a pipe by default, a
pseudo-terminal as an option of the starter**. The recommendation is a judgement; the measurements do not force it.

**Where this piece sits among the others.** The view of a program in the normal state is on main (#681: a terminal, its
screen read by the editor). This RFC is about the other kind of program buffer: the line mode of a REPL. By the word of
the user of 2026-12-21, the build of this RFC comes after the jump (#743, `dart`) and before `act` on a thing (#702).

## 1. The problem, with its evidence

Two days of measurement, made outside the editor of tmax except where a line says "live".

- **2026-12-17:** Python and Node on a pipe against a pseudo-terminal with `TERM=dumb`, and Emacs comint as the reference.
- **2026-12-18, between 01:08 and 01:34** (the notes): one procedure, with the steps of a REPL session, run on six
  programs under three ways of starting them; a trial of the echo; the markers of two shells; a Jupyter kernel. The
  machine was heavily loaded (load average 231, the notes), so no timing was measured that day.

Every script is TypeScript on Bun (1.4.5), except the two oracles, which are Emacs Lisp run by Emacs in batch. The notes
say that each was typechecked before it ran; no log of a typecheck is kept. The programs (the notes): Python 3.13.7,
IPython 8.14.0, Node 24.13.1, Deno 2.4.5, Bun 1.4.5 and the Ruby of the system with irb 1.0.0.

A reading of 2026-12-17 that 2026-12-18 narrowed or withdrew says so here, and says what stands.

### 1.1 On a pipe five programs of six do not repeat the line typed, and an editor does not need it to

Measured on 2026-12-17 (`probe-piped.log`, A and B):

- `python3 -i` piped: the prompts `>>> ` reach the buffer through stderr only, and what was typed is never echoed.
- `node` piped: no prompt. Node ran the two lines of the probe as one script, answered a `ReferenceError` and exited.

**Withdrawn:** the conclusion the first text drew, that a pipe cannot make a transcript. In an editor the person types
into the buffer, so the typed text is there once already (2026-12-18, section 1.7). **What stands:** `node` with no
argument on a pipe is not a REPL; `node -i` is (`matrix.log`: prompt yes, result yes). `M-x run-node` starts `node` with
no argument on a pipe (`comint.tlisp:35`), and its buffer stays empty. That is #523.

**The exception** (`matrix.log`, irb on a pipe: `echo=yes`): irb repeats the line on a pipe too. So "a pipe does not echo"
is true of the terminal of the system, not of every program.

### 1.2 `comint-eof` sends a byte, and a pipe reads it as a character

`comint-eof` sends `\x04` as data (`comint.tlisp:60`). Measured (`probe-piped.log`, A): piped Python received it inside
a line, answered

```
SyntaxError: invalid non-printable character U+0004
```

and stayed alive. The real end of the input, closing stdin, made it exit with code 0.

On a pseudo-terminal the line discipline of the terminal makes `\x04` the end of the input. Measured on an **empty**
line: Python exited with code 0 (`spike-pty2.log`). **Not measured:** the same in the matrix of 2026-12-18, because its
script pressed Ctrl-D on a line that already had text (`results-2026-12-18.md`, reading 3).

In the matrix, closing the input of a pipe ended the four programs still running at that step: Python, IPython, Bun and
irb (`matrix.log`, their pipe cells). The test was not made on Node and Deno: they had already exited at the step of the
interrupt, and the script closes the input only for a program that has not exited (`matrix.ts`).

### 1.3 The two streams of a pipe arrive in the order of two loops

`comint-ops.ts:78-79` drains stdout and stderr with two independent loops. Measured (`probe-piped.log`, C): a program
printing `o1 e1 o2 e2 o3 e3`, alternating the two streams, gave the buffer order `o1 o2 o3 e1 e2 e3` in **5 of 5 runs**.
Errors come apart from the commands that caused them.

This stands, and it was seen again in the cells of 2026-12-18 on a pipe: the prompts of Python travel on stderr and its
results on stdout (`probe-piped.log`, A), and in `matrix.jsonl` the two meet in the order the two loops happened to read
them. By reading the code: the two loops share one decoder (`comint-ops.ts:59`), so the second half of a character split
over two reads of one stream can come after bytes of the other stream. A pseudo-terminal delivers one stream by construction.

**Not measured:** the two streams read by one reader. Two pipes carry no order between them, so what order one reader
gives, or whether the two can be merged before they are read, is for the implementing spec to measure, not to assume (3.2).

### 1.4 Escape sequences reach the buffer

Measured on 2026-12-17: through the pipe path a raw ESC byte reaches the assembled lines (`probe-piped.log`, D). The
first text also reports that in the live editor (a private socket, `printf '\033[31mRED\033[0mplain'` through
`comint-run`) the buffer read back as `033[31mRED033[0mplain`; no capture of it is kept.

**Narrowed on 2026-12-18** (`matrix.log`, the column `esc`: the count of ESC characters on the wire):

| Way of starting | Python | IPython | Node | Deno | Bun | irb |
|---|---|---|---|---|---|---|
| a pipe | 0 | 36 | 0 | 2 | 4 | 0 |
| a pseudo-terminal, `TERM=dumb` | 0 | 36 | 0 | 2 | 856 | 6 |
| a pseudo-terminal, xterm | 837 | 236 | 41 | 531 | 856 | 6 |

**What stands:** the guard against escape sequences is needed, and on a pipe too. **Withdrawn:** that `TERM=dumb` keeps a
child plain. It does so best for Python and Node, less for Ruby (6 ESC characters), and not for IPython, Deno or Bun.

### 1.5 Every line of output switches buffers, and a line waits for its end

- `tlisp-api.ts:2520`: every output line is one T-Lisp evaluation that switches to the comint buffer, appends, and
  switches back when the buffer shown before was another. That this transient switch is ever drawn for a person to see
  was not measured; that it runs while the person may be typing is in the code.
- `comint-ops.ts:69-75`: a line reaches the buffer only when its end arrives, except a remainder flushed when the stream
  ends. The prompt `>>> ` of Python has no end of line: measured by the tab of #500, the buffer held the two lines of the
  banner and no prompt after 20 seconds (#525, SPEC-500).

These two stand as they were measured. They are defects of the output path, and the output path is built again (3.2).

### 1.6 Without `TERM=dumb` some REPLs are screen applications

Measured on 2026-12-17 (`spike-pty.log`): Python 3.13 on a pseudo-terminal with a full terminal type sends bracketed
paste, the show and hide of the cursor, a prompt wrapped in colours, and a **redraw of the prompt and the cursor after
every character the script wrote**. No prompt stands at the start of a line: prompt anchoring finds zero.

**Narrowed on 2026-12-18:** the transcripts of Python under xterm (837 ESC characters), of Deno (531) and of Bun (856)
show the line redrawn again and again while the script wrote it. The script wrote whole strings (`matrix.ts`), so how
many redraws one keystroke causes was not counted. Under `TERM=dumb`, Python, Node and Ruby send 0, 0 and 6. For Bun,
`TERM=dumb` did not simplify the session that was run: 856, the same count as under xterm.

### 1.7 With `TERM=dumb` three programs give a clean transcript, and the typed line comes back

**2026-12-17.** `spike-pty2.log`: the transcript of Python is `>>> 1+1`, `2`, `>>> print('hello-dumb')`, `hello-dumb`,
`>>> `, `KeyboardInterrupt`, with zero raw ESC bytes. `spike-pty3.log`: Node gives `> 1+1`, `2`, `> `, also clean. Real
Emacs comint, given a scripted session of the same kind, gives a transcript of the same shape: prompt, echo, result,
`KeyboardInterrupt` (`oracle-comint.log`). Emacs also hands the child `TERM=dumb` (`comint.el:519`, applied at `:948`, in
the copy of the file that is in the evidence folder).

**2026-12-18, the finding.** Those transcripts were made by a script that typed into the terminal. The person of an
editor types into the buffer. The trial built a buffer the way an editor builds one (each character typed goes in, Enter
ends the line, then what the terminal returns is added) and gave it the line `40+2` under `TERM=dumb` (`echo-trial.log`):

| What is done with what the terminal returns | python3 | node | deno | bun | irb |
|---|---|---|---|---|---|
| A. It is all added | **twice** | **twice** | **twice** | once | **twice** |
| B. The same, the terminal told not to echo | **twice** | **twice** | once | once | **twice** |
| C. As many characters are skipped as were sent, plus two | once, exact | once, **a blank line left in the buffer** | once, exact | once, **by accident** | once, exact |

- In B the line is still twice for Python, Node and Ruby after `stty -echo` was asked before the program started. The
  notes read it as those programs printing the line themselves; whether a program then changed the setting of the
  terminal was not examined.
- In C six characters are skipped for a line of four (`echo-trial.ts`: the length of what was sent, plus two). For
  Python, Deno and irb that is exactly the echo with its line end. Node ends the echo in `\r\r\n`: the skipped text was
  `40+2\r\r`, and the newline stayed as a blank line after the line. The notes of 2026-12-18 say that a byte of the
  program's own output was dropped; the script did not do that. For Bun the skipped text was the start of an escape
  sequence. **C is a count of characters of the decoded text, and it is no general solution.**
- **What the table counts.** The count is of literal substrings in the buffer as the trial built it, escape sequences and
  all (`echo-trial.ts`). Bun's "once" is therefore not "once after the escape sequences are removed": the redraws it
  returns hold the typed line again and again between the sequences. The table says what the trial counted, and the trial
  is not the rule of 3.3 through the guard of 3.2.
- **Real Emacs behaves the same.** With Python 3.13, a line typed into the buffer and then sent: with the default
  `comint-process-echoes = nil` the buffer of Emacs holds the line twice; with `comint-process-echoes = t` once
  (`oracle-echo.log`; the count line of that script says 0 for both, the buffer it printed is the evidence).

**So:** the transcript on a pseudo-terminal is clean only if the editor rules the echo (3.3). None of A, B or C is the
rule proposed there: that rule is a judgement of engineering made from these three failures, and it was not measured
(section 8). And the transcript of Emacs is not the test of this design: under its default setting it shows the defect.

### 1.8 Interrupt, the end of the input and completion are per program

**2026-12-17.** On a pseudo-terminal, `\x03` gave `KeyboardInterrupt` in Python and `\x04` exited it with code 0
(`spike-pty.log`, `spike-pty2.log`).

**2026-12-18, the matrix.** One procedure, with the steps of a REPL session, was run on six programs under three ways of
starting them: 18 cells. The inputs differ by language, and a program that exited early skipped the steps after
(`matrix.ts`; raw cells `matrix.jsonl`; the table as the script first printed it `matrix.log`). The table below is read
from the raw transcripts by `matrix-show.ts`, because the column "complete" of `matrix.log` looked for a whole word
where only the missing letters arrive.

| Program | A pipe | A pseudo-terminal, `TERM=dumb` | A pseudo-terminal, xterm |
|---|---|---|---|
| Python 3.13 | prompt and result; the line is not repeated; the program survives an interrupt; a block of lines works; **no completion**; 0 ESC characters | prompt and result; the line comes back; the interrupt works; the block works; **completion works** (`math.sq` + Tab gives `math.sqrt(`); 0 ESC characters | all of that, and completion too; **837** ESC characters; the line is redrawn while the script wrote it |
| IPython 8.14 | prompt `In [n]:`; the line is not repeated; `Out[1]: 42`; the interrupt works; 36 ESC characters | **the typed lines come out wrong**: `40+22`, `import mathh`; Tab becomes a letter `t` (`math.sqt`); the interrupt works | works; a warning that the terminal answers no request for the position of the cursor; 236 ESC characters |
| Node 24 | prompt and result; **an interrupt ends the REPL with no message** | prompt and result; the line comes back; an interrupt prints `ERR_SCRIPT_EXECUTION_INTERRUPTED` and the REPL stays alive; 0 ESC characters | works; results in colour; 41 ESC characters |
| Deno 2.4 | **no prompt**: one arithmetic expression was answered and no prompt was shown | prompt and result; the line comes back; **Ctrl-C exits the REPL**, as its banner says; the result is still coloured (2 ESC characters) | syntax colours; the line is redrawn while the script wrote it (531 ESC characters); Ctrl-C exits |
| Bun 1.4 | works as a REPL: prompt and result; the line is not repeated; an interrupt is silent and the program stays alive; 4 ESC characters | `TERM=dumb` does not simplify the session: 856 ESC characters, the same count as under xterm; the line is redrawn while the script wrote it; completion works | the same as the `TERM=dumb` column |
| Ruby irb 1.0 | **no prompt shown**; works line by line (`Switch to inspect mode.`); **the line comes back with no terminal**; `IRB::Abort (abort then interrupt!)` and the program stays alive; 0 ESC characters | prompt and result; the line comes back; `^C` and a traceback, and the program stays alive; 6 ESC characters | the same as the `TERM=dumb` column |

Readings (`results-2026-12-18.md`, and the raw cells):

1. No way of starting is right for every program.
2. On a pipe, five programs work as REPLs when started the right way (`python3 -q -i`, `node -i`, `bun repl`, `irb`,
   `ipython3`), and an interrupt ends the REPL of Node without a message. For Deno only this is established: no prompt
   was shown and the one line was answered.
3. Completion was offered by Python on a pseudo-terminal of both kinds, by IPython under xterm and by Bun on a
   pseudo-terminal of both kinds. In the four pipe cells where that step was reached, never. It is **not measured** for
   Node on a pipe and for Deno in all three ways: they had exited at the step of the interrupt.
4. **How the completion was asked** (`matrix.ts`): the script wrote an incomplete name to the program and then Tab. The
   program completed text it had already received. In the design of 3.3 the program receives a line only at RET.
5. The interrupt was asked in two different ways: a signal on a pipe, the Ctrl-C character on a pseudo-terminal. The
   table compares the two paths as a person meets them.
6. `matrix.log` says `interrupt=NO` for irb on a pipe. That is a limit of the detector, which looks for `Interrupt`;
   the transcript holds `IRB::Abort`.

### 1.9 Bulk output and latency: numbers of a script, not a proof, and not of tmax

`flood-final.log` (2026-12-17): Python was asked to print 20,000 lines of eighty `x`, and shortly after the flood began a
bare character was written to the terminal. What the log holds:

- the transcript of the run is 1,640,214 characters long;
- it holds 20,001 runs of at least forty `x`;
- the bare character was seen in the transcript **72.4 ms** after it was written;
- a command written after the flood was seen back in **22 ms**.

With the program idle, `spike-pty.log` reports **20.5 ms** between writing `1+1` and seeing it in the transcript.

**What these numbers are not.**

1. They do not prove that the flood was delivered whole. The detector counts runs of `x`, not lines; the length is of
   the whole transcript; and the detector of the end of the flood looked for a number the script never prints and said
   timeout (`spike-pty3.log`, `flood-final.log`). Whole delivery is a row of section 6.
2. The 72.4 ms and the 20.5 ms are what the scripts saw in the transcript, with their own polling in them (5 ms and
   20 ms; the first detector can also answer later than the first arrival, because it wants the run of `x` broken or the
   character at the very end). The script calls the first "kernel echo"; that Python was still printing at that moment,
   and which process drew the character, was not established.
3. None is of a person typing in the real client of tmax while output arrives. That was not measured on either day.

### 1.10 The interactive layer is specified and not built

`SPEC-100-comint-interactive.md` defines the comint major mode, where RET goes, the keys of the mode and the name in the
status line. All ten of its criteria are unchecked.

`comint.tlisp` defines seven commands. Only `run-node` and `run-python` declare themselves for M-x. `comint-send-input`
is bound to no key and does not, so it can be called from T-Lisp alone (`comint.tlisp:42`). SPEC-100 found that RET in a
comint buffer inserts a newline, and no binding has been added since: the only line of `bindings/` that names comint is
the `require-module` (`normal.tlisp:110`). The commands are loaded for every buffer and bound in none.

### 1.11 Small measured defects on the way

- **Repaired since 2026-12-17:** the dead parameters of `comint-run`. It takes two or three arguments and reads the
  third (`comint-ops.ts:183`, `:196-199`); #500 landed.
- `comint-send` pushes into the history the text it was given without its ends (`data.trim()`, `comint-ops.ts:240`):
  indentation is lost.
- The program inherits the working folder and the environment of the editor and gets none of its own
  (`comint-ops.ts:43-47`).
- `comint-kill` sends one signal, `SIGTERM`, and says at once that the program is not alive (`comint-ops.ts:113-114`).
  `destroyAll` (`:163`) is called by nothing under `src`: an editor that stops ends its terminals (`editor.ts:4155`) and
  not its comint programs.
- The buffer layer has no read-only range in an arbitrary place. It can fix whole lines at its top and a prefix of the
  next line (`withFixedLines`, `src/core/buffer.ts:352`, #393): that is the shape of a transcript followed by an input
  line. So to protect a transcript by force is possible; 3.3 says why it is not chosen.
- Six issues of comint are open. Section 11 says of each whether this design makes it go away.

## 2. What exists today

| Piece | Where | State on main `b09bd781` |
|---|---|---|
| The process layer | `src/editor/api/comint-ops.ts` | On pipes only (`:43-47`); output by whole lines (`:69-75`); two readers with one decoder (`:59`, `:78-79`); an instance is the name of its buffer, and `run` ends any instance of that name first (`:41`) |
| The commands | `src/tlisp/core/commands/comint.tlisp` | Seven exported: the two starters, send, interrupt, end of input, history back and forward; and the shared `comint-run-program`, not exported. No key binding |
| The primitives | `src/editor/api/comint-ops.ts` | Nine. Six take the name of a buffer: `comint-run`, `-send`, `-kill`, `-signal`, `-process-status`, `-buffer-p`. The two of history read the current buffer, and `-list` takes nothing |
| The terminal | `src/core/pty.ts`, `src/core/terminal-manager.ts` | For shell-mode. It puts a real terminal type in place of an inherited `dumb` when no value is given (`pty.ts:66`, #201: CLIs made with Ink degrade under it). A caller that gives `TERM` in the environment of the spawn is obeyed. Since #681 the normal state of the editor works over its screen |
| Ending a program | the code of #498 | `shell-kill`: the signal of a terminal that goes away, a wait, then `SIGKILL`; a process is signalled only by its pid and its start time. `Editor.stop()` ends the terminals |
| A REPL inside the editor | `src/tlisp/core/commands/tlisp-repl.tlisp` | The T-Lisp REPL: no subprocess. `SPC l l` evaluates the form at the cursor of a T-Lisp buffer and shows the result in `*tlisp-repl*`: the precedent in the tree for sending from a code file |
| `make-process` | T-Lisp, `&key filter sentinel stderr-filter cwd env` | For scripts. Its callbacks run in the session that started the process (#306) |
| The client | the TUI client polls `render-state` (`rules/daemon-client.md`) | Carries text appended to a buffer (`capture-early.txt`, `capture-late.txt`) |
| SPEC-100 | `docs/specs/` | Specified, not built |

## 3. The design

**One sentence:** a comint buffer is a transcript that the person can edit; each program is started the way its starter
says; the editor owns what the person types; output that arrives while a line is typed goes above that line.

A rule of this section that no measurement behind section 1 covers says so. The implementing spec measures it first.

### 3.1 The process layer: a session, started the way its program needs

**A session** is a program, the buffer of its transcript, its history and its input line. It is known by the name of its
buffer, as today (D2).

**A starter** says how one program is started. It is data that T-Lisp holds (3.6), and the user can add to it from
`init.tlisp` (D3). The matrix showed that one way of starting is not right for every program (1.8), so the starter, not
the layer, chooses. Its fields:

| Field | What it says |
|---|---|
| `command`, `args` | How that program is a REPL: `node -i` on a pipe, `node` on a pseudo-terminal |
| `tty` | The channel: **a pipe** when nil, the default, or **a pseudo-terminal** when `t` |
| `term` | On a pseudo-terminal: the value of `TERM`. `dumb` for Python, Node and Ruby by the matrix. It goes into the environment of the spawn, which `pty.ts:66` obeys. Nothing in `pty.ts` changes |
| `env`, `cwd` | Added to the environment of the editor, as `pty.ts` does, and the working folder of the program |
| `prompt` | The patterns of its prompts: the prompt and the continuation prompt (`>>> ` and `... ` for Python; for Node, `> `, its only prompt). What they are used for is in 3.3 |
| `echo` | Whether the program **repeats the line sent**. It has no default: it is read from a measurement of that program, never guessed |
| `block` | How a block of that language is sent. It names a function of T-Lisp that returns the text to send. None exists yet (3.4) |
| `buffer` | The name of its buffer |

A call of `comint-run` whose command is not in the starter table **needs `:echo`**. The call is refused when it is not
given and the command names no starter: output would have to be compared, or appended as it comes, and that is the
decision the field exists for. A starter named by its command (the first argument) supplies `echo` and the rest for that
command. The two-argument call above works because a starter for `python3` is in the table.

**Why a pipe by default.** On a pipe five of the six programs measured do not repeat the line (`echo=NO` in
`matrix.log`; irb prints it itself), a block of lines goes as sent (Python), Python, Node and Ruby send no ESC
character, and no completion was offered in any pipe cell where it was measured. **This is a recommendation, not a thing
the measurements force:** a pseudo-terminal gives Python one stream where a pipe gives two (1.3), and nothing measured in
the real client compares the two. It is the recommended option to the open question of section 7, and the RFC is written
on it.

**The first starters** (D3: `run-node`, `run-python`, `comint-shell`):

| Starter | Channel and command | Why, from the matrix |
|---|---|---|
| `run-python` | A pipe, `python3 -q -i`, as the matrix started it | Prompt and result, the line not repeated, an interrupt survived, a block that works, 0 ESC characters. It gave no completion. A pseudo-terminal with `TERM=dumb` is an option of the starter |
| `run-node` | A pseudo-terminal, `TERM=dumb`, `node` | On a pipe `node -i` is a REPL, but an interrupt ends it with no message. On the pseudo-terminal the interrupt is reported and the REPL stays alive, with 0 ESC characters. It costs the echo, which 3.3 rules. That a REPL an interrupt cannot stop is unusable is a judgement; the two cells are measured |
| `comint-shell` | **Not measured.** Only zsh 5.9 and bash 3.2 without a setup file were run, for the markers (3.2) | It stays a starter by D3, and it is built after an interactive shell is measured under tmax, last of the three |

**Completion is not a reason to choose a pseudo-terminal in this version.** The completion the matrix measured on a
pseudo-terminal was given to a name the program had already received, before Tab (1.8). In this design the program
receives a line only at RET (3.3). So the first version offers no completion on either channel, and completion in the
editor is a later piece, on either channel (section 7).

**With a file** (`run-node <file>`, `run-python <file>`): the program is a script, not a REPL. It keeps the pipe of today
(SPEC-500), and the keys of 3.4 do not send to it: what they would send is input to a script. The rest of the session is
as for a REPL: the person can type into its input line, interrupt it and end its input, and a caller from outside (3.7)
can send to it. A REPL partway through a command of several lines, and a program reading its own input with `input()`,
are alike from outside: nothing in the design knows which the program wants. The keys of 3.4 send what they are given,
to the program as it is.

**Interrupt and the end of the input follow from the channel.** They are not a field of the starter: both ways were
measured, and no program in the matrix needs a third.

| | A pipe | A pseudo-terminal |
|---|---|---|
| Interrupt | a signal to the process (`SIGINT`, what `comint-signal` does today) | the character `\x03`, which the terminal turns into the signal |
| End of the input | its standard input is closed | `\x04` on an **empty** line |

What the program then does is its own. Node on a pipe ends without a message; Deno on a pseudo-terminal exits at Ctrl-C
and says so in its banner. `comint-process-status` reports the exit.

**When a session ends, and what it leaves.**

- A session ends when its process has exited **and** both of its streams are read to their end. Only then does
  `comint-process-status` say `exited:N`, and only then can another session take the name of its buffer. What a process
  that ended still had to write reaches its own transcript and no other.
- Ending a session ends the program the way #498 ends a shell: the signal, a wait, `SIGKILL`, each by pid and start
  time. The guarantees of SPEC-498 (C-2 and C-6: a program that ignores the polite signal, what starts during the wait, a
  process named by pid and start time) hold for a pipe as for a pseudo-terminal. An editor that stops ends its sessions.
  **Killing the buffer of a live session ends the session** the same way.
- On 2026-12-18 five kernels that a script had "killed" were found alive afterwards and stopped by their process numbers
  (the notes; section 10): a `kill()` alone is not an end.
- **A session that ended leaves its buffer**: the transcript, still in the comint mode, with the unfinished input line
  as its last line of text. `comint-buffer-p` is still true there. `comint-process-status` says `exited:N`. RET, the
  interrupt and the end of input say on the status line that the program has ended and send nothing. The history stays
  with the buffer. When the user runs the starter again and that buffer is free, the new session takes it.

**Two sessions are never one.** Today an instance is the name of its buffer, so two files with one name in two folders
share one buffer and the second run ends the first (#528). That followed from a decision of the user on #500 (Q-2: the
name of the buffer says the file, without its folder; SPEC-500, "Out of this piece"). In this design the name keeps the
file and not its folder, as decided, and **the name of the buffer of a live session is unique**: a second file of the same
name gets a number in the name, as issue #528 asks, and ends nothing. `comint-list` names the sessions that live (#651).

**Names and identity.** A session is its program, its history and its processor, tied to one buffer. Renaming a live
buffer renames how the person and the callers reach the session, and nothing else. A starter run again while a session of
that starter lives starts a **second** session and a second buffer of that name with a number, as for files. A code
buffer (3.4) remembers the session it sent to by that session's program and its own buffer; when that session has ended,
the next send starts a new one. It never sends into a buffer whose name a new session has taken since.

**Between the exit and the end.** When the process has exited but a stream still has to be read to its end, the session is
**draining**: `comint-process-status` says `draining`, what the process still wrote is put in its buffer, and no send
reaches a program that is not there. When both are done, the session is over and says `exited:N`. `comint-list` names a
session while it drains; it stops naming it when the session is over, or when the buffer that holds it is killed.

### 3.2 The output path

One processor in TypeScript for each session. No T-Lisp evaluation for a line, no switch of buffer.

```
bytes of the program → decoded, one decoder by stream → line ends, escape sequences removed → the rule of the echo (3.3) → into the buffer of the session, above the input line
```

1. **Decoded across chunks, with one decoder for each stream.** A character whose bytes are split over two reads is
   decoded once. Today one decoder serves the two streams of a pipe (1.3).
2. **The two streams of a pipe.** Today two loops (1.3). The two pipes have no order between them, and one reader cannot
   bring it back. Two ways:
   - (a) the two are merged into one stream before they are read, if the interface of the process allows it. **Not
     measured** whether Bun allows it.
   - (b) the two are read each with its own decoder and shown in the order their bytes arrive. The limit is said: two
     lines written close together on the two streams can change places. That is shown to happen today: 5 runs of 5 put
     every line of stdout before any of stderr (1.3).

   **This is the most important question the measurements leave open behind Python on a pipe** (section 7): the prompts of
   Python travel on stderr and its results on stdout. The implementing spec measures (a) first. **What counts as passing**
   for the choice it makes: in a capture of the real client, the prompt of a REPL lands after the result of the line
   before it and before the next line typed, in a session long enough for both streams to be exercised; a single capture
   in the right order is not a proof, and the record of the spec says what the chosen way guarantees and what it does not.
   If no way gives that, the answer to section 7 is asked again.
3. **Line ends.** `\n`, `\r\n`, and `\r\r\n`, which Node sends on a pseudo-terminal (`spike-pty3.log`). A carriage return
   that is not part of a line end is dropped: a program that draws a progress bar with one shows its steps on one line.
   Not measured; a later piece if it is wanted.
4. **Escape sequences are removed.** This is a guard, not a parser: the full parser of ANSI stays with the terminal. It is
   needed on a pipe too (1.4). The forms in the measured cells are colours (`ESC[33m` … `ESC[39m`, `ESC[36m` … `ESC[0m`,
   `ESC[1m`, `ESC[4m`) and moves of the cursor (`ESC[J`, `ESC[2C`), in the cells of Bun and irb of `matrix.jsonl`. A
   sequence cut by the boundary of two reads is not measured: it is a row of section 6.
5. **A line that has no end yet is shown when its bytes arrive** (#525). It is the pending line. When the program writes
   more of it, the same line grows; when its end arrives, the line is complete. There is no timer. **One exception:** the
   bytes that can still be an echo of a line just sent are held back until they are known not to be (3.3).
6. **Where it goes: above the input line** (3.3). The processor writes into the buffer of the session through a factual
   primitive of TypeScript, and the buffer shown in no frame changes. The clients see it through the `render-state` poll,
   as today. No push and no callback in T-Lisp is proposed on the path of the output.
7. **Markers are not designed here.** No marker of the two kinds the script looks for — OSC 133 and OSC 633 — was detected
   in the 18 cells; the script counts those two sequences alone (`matrix.ts`, `osc133.ts`), so no other kind was looked
   for. zsh 5.9 and bash 3.2 sent none of them (`osc133.log`). A starter may say one day that its program sends markers;
   that belongs to a shell made to send them.
8. **The history of undo, and the size.** The output of the program is not an edit of the person: it does not enter the
   history of undo. Whether the layer of undo can keep an insertion out was not read here; the implementing spec reads it
   first and says so if it cannot. **What undo means here:** undo and redo move the text of the buffer. A sent line stays
   sent: undo does not take a line out of what the program has run, and does not send it again. The editor does not trim a
   transcript (D5: text the person can edit; Conjure trims its log, `tool-notes.md`). What a transcript of many thousands
   of lines costs in memory and in drawing is not measured. Whether lines that arrive together are put in the buffer
   together is for the implementing spec, after a first measure in the real client.

### 3.3 The typed text: the input line and the echo

The editor owns what the person types. The person types into the window (D5: "the window the person types into comes
first"), and the buffer is text that can be edited and searched (D5).

**The input line.** The last line of the buffer is the line the person types into. It has two parts: a **prompt part**,
which may be empty, and the **typed part**. When the line becomes the input line, the editor records where the typed part
begins. That place is a position on the line: an edit before it moves it as it would move the cursor. It is never found
again by reading the text. So a program that prints `>>> ` or `> ` in its output changes nothing in what RET sends.

**Under ordinary edits** the input line is text like any other, because the buffer is text a person can edit (D5):

- The person may delete or change the prompt part. The recorded place moves with the edit. If everything before it is
  deleted, it is the first column of the line.
- If the input line is joined with the line above it, the text of that line stands before the typed part. The input line
  is the line that results, as the last line of the buffer always is.
- A paste of several lines is text like any other. RET then sends the typed part of the last line only. A block is sent
  with the keys of 3.4.
- Undo and redo move the text of the buffer as they move it anywhere. Undo of the line end that a RET inserted brings the
  line back as it was to type; it does not unsend what was sent, and does not send again (3.2).
- RET with the cursor above the input line inserts a newline, as in any buffer. RET sends only when the cursor is on the
  input line.

**RET** (D1: "insert-mode RET sends the input region") sends the typed part with a line end. The whole input line becomes
a line of the transcript, and a new empty input line opens under it with the cursor on it, still in insert mode. RET on an
empty typed part sends an empty line: that is how a block ends in Python.

**A prompt that has no end of line yet.** Its bytes are shown at once (3.2). **At each arrival**, the pending line (the
last line of the output, while it has no line end) joins the input line when two things hold: it matches the pattern of
the starter, and the input line is empty (no prompt part, nothing typed, and no selection that touches it). It becomes
the prompt part of the input line.

**A joined prompt can turn out to be output.** A program that is not a REPL can print `>>> ` in the middle of a line of
output, and only its next write shows it. The rule of the join answers for that: the join is undone, and the whole line
goes back into the output above the input line. What the person typed on that line in the meantime is written there first:
it stays where it was typed, and nothing of it is sent. Whether that undo takes the cursor with it is for the implementing
spec; the person's text never goes back into the output.

The cursor follows a join **only when the cursor is on the input line**. A cursor elsewhere in the transcript, a selection
elsewhere and the place the person is looking at do not move. A prompt that arrives in two pieces waits in the output for
its second piece and joins when it is whole.

That gives the look a person knows from a terminal:

```
>>> 1+1
2
>>> 
```

This is an illustration of the rules, not a capture.

**Output goes above the line being typed.** Every complete line, and every pending line that did not join, goes in above
the input line. The typed text stays with its text: its column is the same, and the number of its line grows by the
number of the lines inserted above. The cursor and a selection keep their place in the same way. If the person edits a
pending line and more of it arrives, the rest is added at the end of that line. A person who types ahead of the prompt
sees:

```
>>> sleep(10)
done
>>> 
1+1
```

Here `done` and the prompt arrived while `1+1` was being typed. Nothing of what the person typed is lost or moved into
the output.

**Normal mode.** Enter on a line of the transcript that was sent copies its typed part into the input line (D1: "normal-mode
Enter on a prompt line copies that line into a fresh input region"). D1 calls such a line a prompt line. A line sent
before any prompt arrived has no prompt part, and it is copied the same way. If the input line already holds an unfinished
draft, the copied line is **recalled** (M-p does the same): the draft goes back one place in the history, and the copied
text stands in the input line. Nothing of the draft is lost. To edit the transcript sends nothing.

**The rule of the echo.** Where the starter says that the program repeats the line sent (`echo`), the bytes that return
after a send are compared with what was sent. **The comparison owns one line at a time**, and it compares that line with
the first line **sent and not yet answered** — sent and its echo not yet seen:

1. **Held back.** After a send, the bytes that return are not shown while they are still the beginning of a prompt of
   the starter followed by the line waited for (`>>> 40+2`, or `40+2`).
2. **At the line end.** Equal to a prompt of the starter followed by the line waited for: the line is **removed**, that
   send is answered, and the next outstanding send, if there is one, becomes the one waited for. Not equal: it is
   **shown whole**, and the wait is over for that send.
3. **When it differs.** As soon as the held text is no longer that beginning, it is **shown** as output, and the wait is
   over for that send.
4. **One line for each line sent**, in order. A block sent at once waits for its lines one after the other.
5. **While a send is waited for, a result of an earlier command can look like its echo.** To Python after `40+2` and then
   `42`, sent in that order: the first echo is removed, and the returned line `42` is the **result** of the first send.
   So a send is answered only by a line **with the prompt of the starter before it**, where the program sends prompts;
   and where it does not, the wait of a send is ended by the first returned line **whatever it is**, and only that line
   is compared. The result line then always lands after it, and is kept.

So a possible echo is never shown in part, and nothing shown is ever taken back.

- **Never by a count of characters.** The count was exact for three programs and left the line end of Node in the buffer
  (1.7).
- **What it promises, and when.** A sent line that the program repeats is in the buffer once when its echo is among the
  first thing the program returns after the send. If other output comes between the send and the echo, that output ends
  the wait and the echo stays: a copy too many, nothing lost.
- **What it can lose.** A result that equals the line waited for and arrives before it is taken for the echo, and is gone.
  That is why `echo` has no default. The narrowing of 5 closes the case of two commands in flight; a case it does not
  close is a result equal to the line sent that arrives between the send and its echo.
- **An output equal to the input as a real result.** For example, to Python the line `'40+2'`, with its quotes, is a
  string whose answer is the same text: the echo is first and goes, the result is second and stays. Not measured: it is a
  row of section 6.
- **It is a judgement of engineering**, made from the three failures of 1.7. None of it was measured: not with a result
  equal to the input, not with output between a send and its echo, not with two sends in flight.
- **Sends from several places.** The person, the keys of a code file (3.4) and a caller from outside (3.7) all send
  through one door of the session, one after the other in the order they arrive, and each waits for its echo in that
  order. A send from the code file or from outside does not touch the input line: its lines are written in the transcript
  as sent lines, above the input line. An interrupt, the exit of the program or a write that fails ends every wait: what
  is held and what returns after that is **shown**, nothing held is thrown away. A window send that fails leaves the text
  in the input line and says so on the status line. A send from the code file or from outside that fails stays where it
  came from (in the file; the caller is told), and nothing is written to the input line.
- **More than one line.** On a pseudo-terminal Python returns each line of a block with a prompt before it: `>>> def f(x):`,
  `...     return x * 2 + 7`, `... `, `>>> f(50)` (`matrix.jsonl`, the cell python3 dumb). The same rule removes them,
  one for each line sent in order. On a pipe Python returned, for the block written at once, one line of prompts with no
  line end before the result: `>>> ... ... >>> >>> 107` (the cell python3 pipe). **How that line of prompts is told from
  output is not designed here:** it is the first measure of the implementing spec for 3.4.

**Protection and faces.** The buffer layer can fix the lines of a transcript (`withFixedLines`, 1.11). It is not used:
D5 chose text the person can edit. The prompt part, the lines that were sent and the output carry faces
(`src/core/buffer-faces.ts`); the palette is a proposal.

**The history** (D4). It lives with the buffer of the session.

- **What enters it:** every line sent from the input line that is not empty, as it was sent, indentation included. A
  repeated line is kept.
- **What does not:** a block sent from a code file (it is in the file). A line that answers a request of a program for
  input (`input()`) enters like any other: the editor cannot tell the two apart.
- M-p and M-n recall an entry into the typed part of the input line; M-r searches it.
- Nothing is written to the disk unless the user sets the name of a ring file. Then `comint-write-input-ring` and
  `comint-read-input-ring` write and read it (D4). A password typed to a program would be in that file as any other line:
  the file is the user's to name and to protect. Emacs makes the same default choice:
  `comint-input-ring-file-name` is `nil` (`comint.el:252`).

### 3.4 Sending from the code file

D5: "keys that send a line or a block from the code file come next". This part is built after the window.

- In a buffer whose language has a starter, keys send **the line at the cursor**, **the selected text** or **a block**
  to the session of that starter. The cursor stays in the code file, and the code file stays the buffer shown.
- **Which session.** A session that the starter started as a REPL and that runs. Not a session that runs a file (3.1).
  If several run, a command chooses and the code buffer remembers the choice. If none runs, the starter starts one.
- **What the session shows.** The sent text once, as lines that were sent above the input line, then what the program
  returns under the rule of the echo. An unfinished input line of the person stays where it is.
- **A block** is sent as its lines, then an empty line. **That form is provisional.** The one block measured has no blank
  line inside: `def f(x):`, `    return x * 2 + 7`, an empty line, `f(50)`, written at once, made Python answer 107 on a
  pipe, on a pseudo-terminal with `TERM=dumb` and under xterm (`matrix.log`, `block=yes` in the three cells of Python).
  At the prompt of Python a blank line can end a block, so a function with a blank line inside may not go as those lines.
- **The rule for a block the program would not read as it stands:** it is sent by a way the starter names (the field
  `block` of 3.1), or it is not sent, and the status line says why. It is never sent in a form that would run something
  else. Which way, for Python and for Node, is the first measure of this part.
- **Not measured:** a function with blank lines inside, a selection with its indentation, a long paste, and code that asks
  the person for input (`input()`). How the common indentation of a selection is removed is a question of the language:
  iron.nvim formats the sent text for Python, and toggleterm.nvim advises `ipython --no-autoindent` and no trimming of
  spaces (`tool-notes.md`).
- A block is source code written to a program that reads code. It is not a series of answers to a program that asks for
  input: those are lines typed in the window. **The editor cannot tell one from the other.** A REPL partway through a
  command of several lines, and a program sitting in its own `input()`, look alike from outside (3.1). The keys send what
  they are given to the program as it is: the person decides that the program is ready to read code. The design is a
  faithful transport of source text, not a knowledge of the state of the program.
- **Not sent:** a block whose starter names no way to send it, and a block the way of the starter would not send faithfully
  (above).
- **The precedent in the tree:** `tlisp-repl-eval-at-point`, on `SPC l l`, evaluates the form at the cursor of a T-Lisp
  buffer and shows the result in `*tlisp-repl*` (section 2).
- **The keys** are bound in the mode of each language. Which keys is not decided here.

### 3.5 The interactive layer

The ten criteria of SPEC-100 are taken over on the new layer, with these changes:

- **A comint major mode in T-Lisp** (`core/modes/comint.tlisp`). The session turns it on when it makes its buffer. It is
  not found by the name of the buffer, as SPEC-100 had it. Today a buffer of comint has no major mode of its own (#650).
- **The keys** are bound in the mode, the way the modes that bind their own keys do it (SPEC-470, on main). **D1 decides
  the keys**, and it replaces the keys of SPEC-100, which were written before it (SPEC-100 binds `C-c C-c` and `C-c C-d`
  in the normal state):
  - RET in insert mode sends, when the cursor is on the input line;
  - **C-c interrupts, and C-d ends the input, in insert mode** (D1: "C-c interrupt / C-d EOF work in insert mode"). C-d
    ends the input when the typed part is empty; with text on the line it does what it does in any buffer, because the
    end of the input was measured on an empty line alone (1.2);
  - Enter in normal mode on a line that was sent copies it into the input line;
  - M-p and M-n work in the normal state, as SPEC-100 binds them. D1 does not speak of them; whether they also work in
    insert mode is for the implementing spec.
- **The status line** shows the name of the mode, as it does for every major mode. SPEC-100 wrote `--COMINT--`.
- **What comint always had and tmax lacks:** going from prompt to prompt in the transcript, on the pattern of the starter.

### 3.6 The T-Lisp layer

The `comint-*` names stay (D2). `comint-run` keeps its positional arguments and takes keyword arguments after them: the
fields of a starter (3.1). `make-process` takes keywords the same way (`&key filter sentinel stderr-filter cwd env`). The
names of the keywords are a proposal:

```
(comint-run "python3" (list "-q" "-i"))
(comint-run "node" (list) "*node-repl*" :tty t :term "dumb" :prompt (list "> ") :echo t)
(comint-run "some-tool" (list "--repl") :echo nil)
```

The first works because a starter for `python3` is in the table and supplies `echo`. The third has no starter: it must
give `:echo` itself, or the call is refused (3.1).

- Keywords may follow two arguments or three.
- A fourth positional argument is still an error.
- A keyword and a positional argument that say the same thing (the third argument and `:buffer`) are an error that says
  so.

The starters are data that T-Lisp holds: a table from the name of a starter to its fields. `run-node`, `run-python` and
`comint-shell` read it, and the user adds a starter from `init.tlisp` (D3).

TypeScript grows only what is factual: the processor of the output (3.2), a session on a pipe or on a pseudo-terminal,
sending to a session, the interrupt, the end of the input, the insertion above the input line, and the association from a
code buffer to its session. Which program, how a block of its language is sent and which keys send are decisions of
T-Lisp.

**Completion** in a comint buffer is not built here (3.1, section 7). When it is, the tables and the keys of completion
belong to T-Lisp, as they do everywhere in tmax.

### 3.7 What a session can say of itself

D8: "every step can also be asked for from outside". Through `eval` on the socket of the daemon, an agent can:

- list the sessions that live, by the name of their buffer;
- send text to one, interrupt it, end its input;
- read the transcript, because it is a buffer;
- ask whether the program runs or has exited, and with which code.

What it cannot know: that the program has finished with a command, and whether the program wants code or wants answers to
its own questions (3.4). No OSC 133 sequence was detected in the 18 cells (3.2). A line that looks like a prompt is not a
report. For that the program itself must say so: the protocol of a Jupyter kernel (section 10). It waits, by D6.

## 4. Why this design and not the alternatives

The first text made four decisions as if they were one. They can be chosen apart, and a good design mixes them.

| Choice | The options |
|---|---|
| **Start:** how the program is started | a pipe; a pseudo-terminal with `TERM=dumb`; a pseudo-terminal with a full terminal type; a protocol the program speaks (a Jupyter kernel) |
| **Boundaries:** how the editor knows what the prompt is, what the person typed and what the program printed | guessing from the text of the prompt; the editor owning the typed text; markers the program sends (OSC 133); the protocol saying so |
| **Where the person types** | a window to type into; the code file with "send this part"; both |
| **The buffer** | text a person can edit and search; a screen |

**Start**

| Way | What it gives | What it costs |
|---|---|---|
| A pipe | The line once for five programs of six (irb repeats it); a block as sent (Python); no ESC character from Python, Node or Ruby (1.8) | No completion in the four pipe cells where it was measured; an interrupt ends the REPL of Node; no prompt from Deno; two streams with no order between them (1.3) |
| A pseudo-terminal with `TERM=dumb` | One stream; the interrupt and the end of the input as on a real terminal (1.8) | The line comes back (1.7); the lines of IPython come out wrong; Deno and Bun send ESC characters anyway; Ctrl-C exits Deno |
| A pseudo-terminal with a full terminal type | What the program can draw | Hundreds of ESC characters, and the line redrawn while it is written (1.6). tmax has it: it is the terminal of #681 |
| A protocol | The program itself says what is input and what is output; completion with no terminal; an interrupt from the Python kernel (section 10) | ZeroMQ written by hand, a kernel by language, no interrupt from Deno, kernels left running (section 10) |

**Completion is not in the column of what a pseudo-terminal gives here.** The completion measured on it was given to text
the program had already received, and in this design the program receives a line only at RET (3.1).

**Chosen: a pipe by default and a pseudo-terminal where the program needs it, said by the starter** (3.1). It is a
recommendation (section 7).

**Boundaries**

- *The text of the prompt.* It is used here for four things: the look of the buffer, going from prompt to prompt, and
  the two rules that compare text with a prompt (the join of a pending line and the rule of the echo). It breaks when a
  program prints a line that looks like a prompt. It **never** decides what RET sends: that place is recorded.
- *The editor owns the typed text.* **Chosen.** Where the program does not repeat the line, nothing more is needed.
  Where it does, the returned text is compared with what was sent and removed only on a match (3.3).
- *Markers.* Exact, but only where the program sends them: no OSC 133 sequence was detected in 18 cells.
- *A protocol.* Exact, at the costs above. It waits, by D6.

**Where the person types, and the buffer.** Both, the window first; text (D5).

**What other tools do** (`tool-notes.md`, each line with its source, read on 2026-12-18):

- **Zed** speaks to Jupyter kernels and shows each result in the code file, under the code that was run. A kernel by
  language.
- **Conjure** evaluates from the code file and puts the results in a log buffer the person can edit. One interface serves
  several ways of talking to a program, a client by language.
- **iron.nvim** sends a line, a block or a selection from the code file into a window. For Python 3.13 it sets
  `PYTHON_BASIC_REPL=1`, with the note that it is needed.
- **toggleterm.nvim** is a terminal with "send these lines" added.
- **VS Code** reads markers that the shell sends, when a script is loaded into the shell: bash, fish, pwsh, zsh.
- **Emacs comint** keeps a window the person types into, and starts the program on a pseudo-terminal with `TERM=dumb`.
  With Python 3.13 its buffer shows the typed line twice under its default setting (1.7).

Three put the code file first: Zed, Conjure and iron.nvim. Codex would too (section 9). The user chose the window first
(D5), and that stands.

**Why not the transcript of Emacs as the test.** The first text took the transcript of Emacs comint as the test of the
design. Reproduced in its default setting, it shows a line twice (1.7). The test is the behaviour a person can see
(section 6).

## 5. Migration

1. **`comint-run`** keeps its positional arguments and takes keyword arguments after them (3.6). A row of the tests of #500
   refuses a fourth positional argument (`test/unit/run-commands-500.test.ts:273`, criterion C-4 of SPEC-500): it stays
   true. The entry of the reference says more than it does.
2. **`run-node` without a file** starts Node on a pseudo-terminal with `TERM=dumb` instead of a pipe (`comint.tlisp:35`).
   **`run-python` without a file** stays on a pipe, started `python3 -q -i` instead of `python3 -i` (`comint.tlisp:40`):
   the matrix measured that form, and `-q` leaves out the banner. A row of the tests of #500 waits for that banner
   (`test/unit/run-commands-500.test.ts:256`, criterion C-3 of SPEC-500 names `python3 -i`): the row is rewritten to wait
   for the prompt instead, and the criterion is re-based with SPEC-100. **With a file**, both keep what SPEC-500 built:
   the program runs the file on a pipe.
3. **`comint-send`** keeps its name and its two arguments. Two changes of behaviour:
   - it no longer pushes into the history the text without its ends (`comint-ops.ts:240`); the history holds what is sent
     from the input line, as it was sent (3.3);
   - in a session on a pseudo-terminal, `\x03` and `\x04` written by a caller mean what they mean on a terminal. The first
     text said so too. A caller that sent those bytes to the buffer of Node changes behaviour with the channel.

   **`comint-eof`** changes for any caller that used it on a pipe: it sent a byte that Python read as a character (1.2); it
   now ends the input the way of the channel.
4. **A pipe is the default**, so the `:pipe` option of the first text, for "the rare child that must not see a tty", is no
   longer an exception.
5. **The seven rows of `test/unit/comint-mode.test.ts`.** All seven start a process on a pipe (`mgr.run`); six exercise
   the layer and are rewritten with it. The row of the history (line 68) changes with the history (3.3).
6. **SPEC-100 is not edited by this RFC.** Its criteria are re-based in the implementing spec (3.5), and its keys of C-c
   are replaced by D1.

## 6. Measures of done

Each row says how it is seen. The rows 1 to 11 are the window, which is built first; the rows of the sessions, the output
path and the program go with the layer they belong to.

**Started, and the typed line**

1. `M-x run-python`: the buffer shows the prompt `>>> ` as soon as Python writes it, before anything is typed (#525).
   `1+1` and RET, **typed through the real client of tmax**: the buffer reads `>>> 1+1`, `2`, `>>> `. The typed line is
   there once.
2. The same for `M-x run-node`, on a pseudo-terminal: the typed line is there once. This is the rule of the echo through
   the real client.
3. Two commands in flight, the second of them `42`: the result `42` of the first is kept, and the echo of the second is
   removed (3.3, rule 5).
4. An output equal to the input is kept when it is a real result: `'40+2'` in Python, on a pipe and on a pseudo-terminal.
5. Output that arrives between a send and its echo is shown, and the echo stays: nothing is lost.
6. A possible echo is never shown in part. A text that differs from the line waited for is shown at once. What is held
   when a wait is cancelled (an interrupt, the exit, a write that fails) is shown, not thrown away.
7. A program that prints `>>> ` or `> ` in its output changes nothing in what RET sends. RET with the cursor above the
   input line inserts a newline.
8. Output that arrives while a line is typed goes above it. The typed text, the cursor and a selection keep their place
   in the text.
9. A prompt that arrives in two pieces joins the input line when it is whole. A cursor elsewhere in the transcript does not
   move when a prompt joins.
10. A joined prompt that turns out to be ordinary output goes back into the output, above the input line; what the person
    typed on that line in the meantime stays where it was typed and is not sent.
11. After edits to the input line (the prompt part deleted, the line joined with the one above, a paste of several lines),
    RET sends the typed part only.
12. M-p and M-n recall the history into the input line, with its indentation. Enter in normal mode on a sent line recalls
    it: an unfinished draft goes back one place in the history. The ring file is written and read only when the user named
    one.
13. Undo and redo move the text of the buffer; they do not unsend or send again (3.2).

**The program**

14. Python and Node stay alive through `comint-interrupt` and evaluate another expression after it: `40+3` gives `43`.
15. The end of the input, **on an empty line**, for a pipe and for a pseudo-terminal: the program exits, and
    `comint-process-status` says `exited:0` for Python.
16. An interrupt, the exit of the program or a write that fails ends every wait of the echo.

**The output path**

17. A program that sends escape sequences puts none in the buffer: on a pipe and on a pseudo-terminal, with a sequence
    cut by the boundary of two reads.
18. Every line of output lands without a switch of buffer. A test reads the current buffer across a burst of output.
19. A flood of 20,000 lines is delivered whole, **counted by lines** and not by runs of a character (1.9). Typing in the
    real client during the flood stays under a bound that the implementing spec sets **after a first measure**. No number
    is promised here.
20. The two streams of a pipe: the prompts and the results of Python appear in the order of the program in a capture of
    the real client, by the way the implementing spec chose, in a session long enough for both streams to be exercised
    (3.2). If no way gives that, that is said in the record of the spec, and section 7 is asked again.
21. An undo after output arrived removes no line of output.

**The sessions and the mode**

22. A buffer of a session has the comint mode, the status line names it, and the keys of comint act there and not in
    another buffer (#650).
23. Two files with one name in two folders give two sessions and two buffers, and the first is still running (#528).
    After `comint-kill`, `comint-list` does not name the session (#651).
24. Two sessions, Python and Node, run at once, each with its own history.
25. A session that ended: its buffer stays in the mode; RET says that the program has ended; what the first process
    still wrote never reaches a second session of the same name. Killing the buffer of a live session ends the program.
    No child process is left after that and after the editor stops: each is looked up by pid and start time, as the rows
    of #498 do.
26. `comint-process-status` says `draining` for a session whose process has exited while a stream is still being read, and
    `exited:N` when both are done. A send during `draining` sends nothing and says so.
27. Renaming the buffer of a live session does not end it; the session is reached by the new name. A starter run again
    while a session of that starter lives gives a second buffer with a number, and ends nothing.
28. A call of `comint-run` whose command names no starter and gives no `:echo` is refused (3.1).
29. `comint-run` takes its keyword arguments, and refuses a fourth positional argument and a keyword that repeats a
    positional one.

**From the code file** (built after the window)

30. From a Python file: a function with a blank line inside is sent by the way the starter names, then `f(50)`. The buffer
    of the session shows the block once and `107`. The cursor stays in the file.
31. A selection with its indentation, sent to Python and to Node, runs as it stands in the file.
32. A program that asks the person for input (`input()`) gets the line typed in the buffer.

**For an agent** (D8)

33. Through `eval` on a private socket: the sessions are listed, a line is sent, the transcript is read, the program is
    interrupted, and its exit is read.

**Always**

34. `bun run typecheck` is clean; the suites that the change touches are green; every new regression row was seen to
    fail on the commit before it.

## 7. Questions for the user

### 7.1 Answered on 2026-12-17

Q1 to Q4 were asked with recommended options and the user took every recommended option. They are D1 to D4 at the top of
this RFC; the questions are kept for the record in the history of this file.

### 7.2 Answered on 2026-12-18

The four choices of the ecosystem comparison: D5 to D8 at the top of this RFC.

### 7.3 Open, and what this RFC is written on

**Q5 — Python: a pipe or a pseudo-terminal?** What each gave in the matrix (1.8), for `python3 -q -i` on a pipe and
`python3 -q` with `TERM=dumb` on a pseudo-terminal:

| | A pipe | A pseudo-terminal with `TERM=dumb` |
|---|---|---|
| The line typed | not repeated | comes back; the rule of 3.3 removes it |
| An interrupt | survived | survived |
| ESC characters | 0 | 0 |
| The streams | two: prompts on stderr, results on stdout, no order guaranteed between them (1.3, 3.2) | one |
| Completion | none | given — **to text the program had already received** |

**The completion is not a reason to choose the pseudo-terminal in the first version.** In this design the program
receives a line only at RET, so the first version offers no completion on either channel, and completion in the editor is
a later piece on either channel.

**Recommended, and what this RFC is written on:** a pipe by default; a pseudo-terminal as an option of the starter;
completion from the editor as a later piece.

**It is a recommendation.** The measurements do not force it. What weighs for the pipe: nothing to undo on the line sent,
on the channel where five programs of six needed no terminal. What weighs for the pseudo-terminal: one stream.

**What could change the answer:** the measure of 3.2 on the two streams of a pipe. If the prompts of Python keep landing
after their results and the streams cannot be merged, the pseudo-terminal becomes the default for Python.

## 8. Out of scope, and not measured

**Not measured:**

- Any timing in the real client of tmax with output arriving.
- The rule of the echo: nothing of it was measured (3.3), and the trial of 2026-12-18 was not driven through the real
  client, because the design is not built.
- The join of a pending prompt, the place of the input line under edits, and where the cursor goes: rules of 3.3, on
  which no measurement was made.
- A program asked to read input from the person (`input()`).
- Real code sent from a code file: a function with blank lines inside, a selection with its indentation.
- The two streams of a pipe read together, and whether they can be merged before they are read.
- How the line of prompts that a pipe returned for a block (3.3) is told from output. Its occurrence was measured, in the
  cell python3 pipe of `matrix.jsonl`.
- An escape sequence cut by the boundary of two reads.
- Whether a whole flood was delivered (1.9).
- An interactive shell under tmax.
- The end of the input on an empty line through the matrix: there, the terminal case pressed Ctrl-D on a line with text;
  the pipe cases closed the input.
- The completion of a program that had exited at the step of the interrupt (1.8).
- What a very long transcript costs in memory and in drawing.
- Kakoune's REPL buffer (the page was not fetched); a kernel for JavaScript on Node; interactive input from a kernel.

**Out of scope by decision of the user:** a Jupyter kernel and other protocols (D6), rich output (D7).

**Out of scope by the measurement, as a recommendation of this RFC:** prompt markers, since no marker of the two kinds
looked for — OSC 133 and OSC 633 — was detected in 18 cells.

**Out of scope otherwise:** two frames on one comint buffer; Windows; a program that needs to move the cursor inside the
line mode (the terminal of tmax is for it); the palette of the faces; the keys that send from a code file; to fix a
transcript by force with `withFixedLines`.

## 9. Review record

**2026-12-18: one independent read of the first text.** Codex (`gpt-6.3-astra`, medium effort, its default on this
machine; read-only; the prompt `codex-prompt.md`, the answer `codex-out.log`) was given the RFC, the measurements and the
four choices, and not the opinion of the agent that wrote them. Its verdict: **change RFC-059 substantially and keep its
idea of an editable transcript.** Its own pick: pipes or pseudo-terminals per program; the editor owns the typed text;
text. It would build Python on a pipe first, then Node on a pseudo-terminal with `TERM=dumb`, and leave Jupyter, rich
output and shell markers for later. It named Conjure as the closest precedent.

It disagreed with the measurements on six points, and each was checked against the logs and accepted (`results-2026-12-18.md`,
"Corrections made after Codex read this file"). The read of 2026-12-21 (below) found that one of those six was accepted
with a wrong number: in the echo trial six characters were skipped, not seven (1.7).

It differs from the decision of the user in one place: it would put the code file first. The user chose the window first
(D5), and that stands.

**2026-12-21: one independent read of the rewritten text.** Codex (`gpt-6.3-astra`, medium effort, its default; read-only;
a model that did not write the text) was given the rewritten RFC, the first text, the evidence, the code and the six
issues, and asked for what is wrong, what is missing and what no measurement supports. The prompt and the answer are
`read-prompt.md` and `codex-answer.md`, kept under `GRADE/059/` of the tab, outside the repository. Its verdict: **keep
the direction and revise the document before the owner decides.**

Its findings, by class, and what was done:

| Class | What the read found | What was done |
|---|---|---|
| A claim a log contradicts | The end of the input did not end "all six" programs on a pipe: Node and Deno had exited. The echo trial skips six characters, not seven: a blank line was left, no byte lost. irb on a pipe shows no prompt. The completion of Python under xterm is not shown as a menu. The client of the Jupyter trial is 100 lines under the stated boundary, not 106 | Each corrected in 1.2, 1.7, 1.8, section 10. The notes of 2026-12-18 are not edited; the RFC says where they are wrong |
| A universal claim the matrix contradicts | "A pipe never repeats the line", "no completion, never", "Bun always", "redrawn twice per key" | Said for the programs measured (1.1, 1.6, 1.8, 3.1, 4) |
| A claim on the code | `comint.tlisp` binds no key, where issue #650 says the commands are bound in the normal state. The buffer has `withFixedLines`. `pty.ts:66` obeys an explicit `TERM`. `comint-send` pushes into the history | Corrected (1.10, 1.11, 2, 3.1, 3.3, 5, 11) |
| A rule that cannot hold with another | The pending line is shown at once, and a possible echo must not be | The echo is held back until it is known (3.2, 3.3) |
| A rule that was not called a judgement | The rule of the echo; a pipe by default; Node on a pseudo-terminal | Called a judgement where it stands (1.7, 3.1, 3.3, 4, 7.3) |
| A benefit the first version cannot give | The completion measured on a pseudo-terminal was given to text the program had already received, and this design sends a line only at RET | Said in 1.8, 3.1, 4, 7.3. It changes what Q5 says |
| A rule of the design left incomplete | The input line under edits. Sends from several places. The two streams of a pipe. The cursor when it is elsewhere. What a session that ended leaves. Killing a buffer. The fields of a starter. A block with a blank line inside. The keys of D1 against SPEC-100. The history. The keywords after two arguments. Undo and the size of a transcript | Each has a rule in 3.1 to 3.6 and a row in section 6 |
| A number without a captured log | The load average, the 20 seconds of #525, the string of the live editor, the five kernels | The opening of the RFC now names four kinds of source, and each fact says its own |

**The second read of 2026-12-21.** Because the first named claims that a log contradicts, a second read was run on the
revised text (its prompt `read-prompt-2.md`, its answer `codex-answer-2.md`, the same reader). It said of the first
findings: 30 fixed, 6 not fixed, 1 rightly left; and it read the revised text again.

What it found, by class, and what was done:

| Class | What the second read found | What was done |
|---|---|---|
| A rule that can discard a real result | With two sends in flight, the result of an earlier command can be taken for the echo of a later one | Rule 5 in 3.3: a send is answered by a line with the prompt of the starter before it where the program sends prompts; where it does not, the first returned line ends the wait, whatever it is. Row 3 of section 6 |
| A joined prompt can be output | A program can print `>>> ` inside ordinary output, and the join has no undo | A rule in 3.3: the join is undone, the line goes back into the output, the person's text stays. Row 10 of section 6 |
| A pending line and a send can claim the same text | The echo comparison does not say where it begins when a pending line is already shown | Said in 3.3: the comparison begins at the send; what was shown before the send stays shown, and a wait that does not match is over at the first difference (3.3, rules 1 to 3) |
| A stronger promise than the design permits | "Never sent in a form that would run something else", while the design cannot know whether the program wants code | Narrowed in 3.1 and 3.4: faithful transport; the person decides that the program is ready. Said for an agent too (3.7) |
| A starter contract left open | `echo` has no default, and the two-argument example gives none | A rule in 3.1: a call whose command names no starter needs `:echo`, or it is refused. A third example in 3.6. Row 28 of section 6 |
| Ordering and readiness not defined for Python on a pipe | One capture in the right order is not a proof; the phrasing of the question was wrong | Said in 3.2: what counts as passing for the choice. Row 20 of section 6 |
| Held text at a cancelled wait | The text held back had no rule at an interrupt or an exit | Said in 3.3: what is held is shown, nothing held is thrown away. Row 6 of section 6 |
| Transitions of the input line still missing | Undo and redo across a send; a draft under a recall; the prompt deleted from a sent line | Rules in 3.3; rows 12 and 13 of section 6 |
| Sessions and names | Renaming a live buffer; a second session of the same starter; `draining` between the exit and the end | Rules in 3.1; rows 26 and 27 of section 6 |
| A script session and a failed send from outside | Typing to a script was undecided; a failed external send was told to write into the input line | Said in 3.1 and 3.3: a script session is driven like a REPL except by the keys of 3.4; a failed send from a file or from outside stays where it came from |
| A migration row missed | A test of #500 waits for the banner of Python, which `-q` removes; all seven rows of the comint test start a process | Named in 5 (the row is rewritten to wait for the prompt) |
| Numbers that claim more than their detectors | The echo trial counts literal substrings; the flood's detectors do not establish the moment or the whole; the marker claims exceeded the two kinds looked for | Said in 1.7, 1.9, 3.2, section 10 |
| Smaller corrections | The Deno cell ("one arithmetic expression was answered"), "the same inputs", Ruby and `TERM=dumb`, a buffer switch seen or not, the remainder flushed at the end of a stream, the claim of section 0 in the review record | Corrected in 1.5, 1.6, 1.7, 1.8, section 9 |

What was **left, on purpose**, for the implementing spec or for a later piece, and is said so in the RFC: the representation
of the input boundary and the exact transitions of undo (3.3 says the observable behaviour only); whether Bun can merge
the two streams of a pipe (3.2); performance bounds of a long transcript (3.2); the exact keys of 3.4 and of M-p in insert
mode (3.4, 3.5); the palette of the faces; how a starter is matched to a command by name and arguments in detail (3.6).

Not done, and said here: nothing was measured anew. The judgement calls the second read asked to settle are settled as
rules with their costs said beside them; a rule the owner may want differently is marked as a judgement (the rule of the
echo, the default of a pipe, Node on a pseudo-terminal).

## 10. Where the evidence is, and what it says that sections 0 to 9 do not

**The folder.** `/Users/mekael/Documents/programming/typescript/tmax-lead-captures/comint-rfc-059-2026-12-17/`, outside the
repository.

| Day | Files |
|---|---|
| both | `results-2026-12-18.md` (every finding with its log), `tool-notes.md` (what other tools do, each line with its source) |
| 2026-12-17 | `probe-piped.ts`, `probe-piped.log`; `spike-pty.ts`, `spike-pty2.ts`, `spike-pty3.ts` and their logs; `flood-min.ts`, `flood-disc.ts`, `flood-final.ts` and their logs; `oracle-comint.el`, `oracle-comint.log`; `capture-early.txt`, `capture-late.txt`; a copy of `comint.el` and of `term.el` |
| 2026-12-18 | `matrix.ts`, `matrix.jsonl`, `matrix.log`, `matrix-show.ts`; `echo-trial.ts`, `echo-trial.log`; `oracle-echo.el`, `oracle-echo.log`; `osc133.ts`, `osc133.log`; `jupyter-trial.ts`, `jupyter-trial.log`, `jupyter-debug.log`; `codex-prompt.md`, `codex-out.log` |

The first text kept in section 10 its whole account of 2026-12-18. That account is now in the sections it corrected. Two
routes wait, and what was measured of them lives here.

**Markers (OSC 133).** Script `osc133.ts`, log `osc133.log`; also counted in every cell of the matrix.

- zsh 5.9 and bash 3.2, started as the script started them, sent **no marker of the two kinds it looks for**. That they
  send no marker under other configurations was not examined.
- zsh with the integration script of VS Code loaded sent markers of six codes: the log prints `633/A`, `633/B`, `633/E`,
  `633/C`, `633/D` and `633/P`. `tool-notes.md` documents OSC 633 as: prompt start, prompt end, the exact command line,
  before a command runs, after it ends, and additions of VS Code. It does not map each of the six printed codes to one
  meaning; the log prints the codes, not what they carry.
- No marker of the kind the matrix counts — OSC 133 — was detected in any of the 18 cells.

**A protocol: a Jupyter kernel, spoken to with no library.** Script `jupyter-trial.ts`, log `jupyter-trial.log`. The
client was written by hand on plain TCP sockets: the greeting of ZeroMQ, the framing and the signature of a message. No
package. It is 100 lines from the greeting to the end of the class of a channel (lines 14 to 113 of the script); the
notes of 2026-12-18 say 106. Three of the five sockets a kernel has were opened: commands, output and control.

- **The kernel of Python** (ipykernel 6.25.1, Python 3.11.11) answered: what language it is; an execution whose channel
  of output said, in order, busy, here is the input (`40+2`), here is the result (`42`), idle; a completion request
  (`math.sq` gave `sqrt`) with no terminal at all; and an interrupt asked on the channel of control, which it reported as
  `KeyboardInterrupt`, after which it answered `40+3` with `43`.
- **The kernel of Deno** answered the language, an execution and a completion. Of the interrupt it said `Interrupt
  request currently not supported`, and it dropped the client. No output carrying the number of the request was seen by
  this client for its execution.
- **Not measured there:** interactive input from a kernel and the full supervision of a kernel; the execution ran with
  `allow_stdin: false`.
- **What it takes on this machine** (`tool-notes.md`): ZeroMQ, which Bun does not have; a kernel by language (the kernel
  `python3` that is installed names a Python without ipykernel and cannot start; the program of the kernel of JavaScript
  is not on the PATH); no transport over stdin and stdout in jupyter_client 8.3.0.
- **The kernels the trial started stayed alive after the `kill()` of the script.** The notes record that five were found
  afterwards and stopped by their process numbers (starts between 01:22 and 01:31); no listing of the process table is
  kept.

## 11. The issues this design settles or keeps

Each open issue of comint, read on 2026-12-21. None is fixed by this RFC.

| Issue | What it says | With this design | Before this RFC is built |
|---|---|---|---|
| [#523](https://github.com/mekkamagnus/tmax/issues/523) | `node` with a pipe as its input is not a REPL: `M-x run-node` shows an empty buffer; `comint-eof` sends a byte that a pipe does not read as an end of file | **It goes away.** The starter of Node starts it on a pseudo-terminal with `TERM=dumb`, where the matrix shows a prompt, a result and a REPL that survives an interrupt (3.1). `comint-eof` ends the input the way of the channel (3.1) | It stays. It is exactly what the design changes; a fix before would be the design built in part |
| [#525](https://github.com/mekkamagnus/tmax/issues/525) | A prompt that has no end of line is held back: the prompt of `python3 -i` is not shown until the program writes a line | **It goes away.** The output path shows a line that has no end yet when its bytes arrive (3.2) | It stays. A smaller fix on the code of today is possible (show the held text after a short pause); the output path replaces it |
| [#528](https://github.com/mekkamagnus/tmax/issues/528) | Two files with the same name in two folders share one buffer name: the second run ends the first | **It goes away.** The name of the buffer of a live session is unique, and a second file of the same name starts a second session and ends nothing (3.1) | It stays. It is a limit of "an instance is the name of its buffer" |
| [#650](https://github.com/mekkamagnus/tmax/issues/650) | A buffer of comint has no major mode of its own. The issue also says that its commands are bound in the normal state for every buffer; the code does not: `normal.tlisp:109-110` loads the module and binds no key (1.10) | **It goes away.** The session turns on a comint major mode, and the keys are bound in the mode (3.5) | It stays. It is the unbuilt SPEC-100 |
| [#651](https://github.com/mekkamagnus/tmax/issues/651) | `comint-list` still names a buffer after `comint-kill` | **It goes away.** `comint-list` names the sessions that live, and a session that ended leaves its transcript in its buffer (3.1) | It stays. Whether a name after a kill was wanted was not read, the issue says; this design says it is not |
| [#623](https://github.com/mekkamagnus/tmax/issues/623) | `ComintManager.kill` sends `SIGTERM` alone and says "not alive" at once, and `destroyAll` is called by nothing under `src` | **It stays, and the design covers it.** A session ends the way #498 ends a shell, killing its buffer ends a live session, and an editor that stops ends its sessions (3.1; row 23 of section 6) | It stays, and it does not need this RFC. The way of #498 can be brought to `ComintManager` in a piece of its own, on the code of today |
