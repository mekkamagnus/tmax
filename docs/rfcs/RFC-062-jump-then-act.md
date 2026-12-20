# RFC-062: `dart`, then act — a jump to a visible place, and `totem`, to act on a thing under the cursor

**Status:** PROPOSED on 2026-12-21 at 05:05 (the clock was read at 05:00); the words of the user of about 05:41 added at
05:44 (the clock was read at 05:43). Proposed by the lead, at the word of the user. The pull request that holds it (#744) is merged at the word of
the user ("Merge it now"): the STATUS stays PROPOSED until the user accepts the two pieces.
**Tracking issues:** #743 (`dart`, the jump: MADE FIRST) and #702 (`totem`: it waits for #743).

This RFC is asked for by the user so that "we can have a trail of the provenance": where each idea of the two pieces
comes from, what was taken from each source, and what was left. What the user decided is quoted with its date. The rest
is a proposal of the lead.

## The words of the user (the trail)

| When | The word of the user | What it fixes |
|---|---|---|
| 2026-12-20, the evening | "I want to be able to do things with the links files or directories that are listed in the history of the coding agent" | The need: act on things named in the output of a program |
| 2026-12-20, the evening | "the action under the cursor will be in seperate development. Like Emacs 'embark' and 'hyperbolye'something. These packages can recognize regex patterns under the curosor." | The piece is apart from the view of a program (#681); its models are Embark and Hyperbole |
| 2026-12-21 at about 02:10 | "SPC ., as in my Emacs" | The key that opens the actions is `SPC .` |
| 2026-12-21 at about 02:20 | "let's brainstorm on this a bit perhaps something like token or symbol but not those words" | The name is to be chosen; not `token`, not `symbol` |
| 2026-12-21 at about 02:27 | "'term' is too generic. what about something similar to 'rune' or another synonym" | Not `term` |
| 2026-12-21 at about 04:30 | "let's go with totem" | The name of the feature is `totem` |
| 2026-12-21, between 04:33 and 04:39 | "Well the idea is to 'act' on a 'totem' which could be many things includes not only text, urls, file locations, but also images, videos, etc" | The two words (`act`, `totem`); a totem has many kinds, not only text |
| 2026-12-21 at about 04:55 | "yes. Also include write up in the rfc about these other workflow patterns that were used as inspiration so that we can have a trail of the providence" | The shape `act` / `act-dwim` is the proposed shape; this RFC |
| 2026-12-21 at about 04:57 | "We also need a name and a ticket for the avy 'jump to any key' functionality that I have set to [SPC '] in emacs. This functionality needs to be made before the act functionality" | The jump is a piece of its own (#743), made FIRST |
| 2026-12-21 at about 05:00 | "also know that act should also work on minibuffer selections." | `act` works on a row chosen in the minibuffer |
| 2026-12-21 at about 05:41 | A dialog of the lead: "dart" (for the name of the jump), "SPC ', as in my Emacs" (for its key), "Choose it later" (for the key of `act-dwim`) | The jump is named `dart` and starts on `SPC '`; no key is given to `act-dwim` now |

## Problem

1. **A thing named on the screen cannot be acted on.** A path, a link or a name in the output of a program, in a note,
   or in code can be seen and not used: the editor has three private ways to find a thing under the cursor
   (`browse-url-at-point`, `markdown-link-at-point`, `symbol-at-cursor`) and no shared one; each command that needs
   "the thing here" finds it its own way, or asks the user to type it again.
2. **Reaching the thing costs arrow keys or a mouse.** The lines of a long buffer are reached by a search, a motion
   or scrolling. There is no way to say "there", on a word that is on the screen.
3. **The history of a coding agent is where the need is sharpest.** Since #681 the screen of a program can be read in
   the normal state. What it names (files, folders, links) is still only text.

## The two pieces, in the order of the user

### Piece 1 — `dart`, the jump (#743)

Type a few characters; a short label appears at each visible match; press the keys of a label and the cursor lands
there. Escape cancels. By lines and by words as well.

- **Decided by the user:** it is made before piece 2; its name is `dart`; its key is `SPC '`, as in the Emacs of the
  user. (`rune`, the recommendation of the lead, was not taken; the candidates and what was read are in #743.)
- **Proposed by the lead:** the commands named from it (`dart`, `dart-line`, `dart-word`); the labels from a short
  list of keys; a timer as in Avy; the buffer shown only in this piece; the actions after the jump are left to piece 2.

### Piece 2 — `totem`: act on a thing (#702)

A **totem** is the thing the cursor is on, the row chosen in a list, or the selected text. A totem has a **kind**.
To **act** is to run one of the commands that fit that kind.

- **Decided by the user:** the name (`totem`); the verb (`act`); the kinds are many and not only text (text, URLs,
  file locations, images, videos, …); the key `SPC .`; `act` works also on a selection in the minibuffer.
- **What a kind is (proposal of the lead):** one rule that recognises the kind, and one list of actions for it. A new
  kind is added by those two entries and nothing else. The list of kinds is open.
- **An image or a video is a totem where the editor shows a reference to it:** a path, a link, or a name in the output
  of a program.

## The sources of inspiration (the provenance)

Each row says what was read, where, and when. The words between quotes are those of the source.

| Source | What was read, where, when | Taken | Left |
|---|---|---|---|
| **Embark** (Omar Antolín Camarena, `oantolin/embark`) | Its README (2026-12-20); the copy of the user `embark-20250127.1315` (2026-12-20 and 21) | The target and its type; one keymap of actions by type; an action is an ordinary command; the target is fed to the command's first prompt; in the minibuffer the target is the top candidate; `embark-dwim` | Its name; the keymap of every type (tmax has its own commands) |
| **Hyperbole** (Bob Weiner, `rswgnu/hyperbole`) | Its README, version 9.3.4 (2026-12-21), through a reader of the page | Things recognised by PATTERN in any buffer, whatever its mode; its list of patterns; the Assist key that shows what a button will do | One action only, with no menu; its outliner, its window control, its notes manager |
| **Avy** (Oleh Krehel, `abo-abo/avy`) | The copy of the user `avy-20241101.1357` and its README (2026-12-20 and 21) | Piece 1 whole: the jump by characters and labels | Its name; its action keys after the jump (piece 2 offers the actions) |
| **Emacs** | `comment-dwim` is in tmax; `thing-at-point` is a function of Emacs (from memory, not read on these days) | The suffix `-dwim` for "do what I mean" | — |
| **Neovim and Emacs terminals** | Read on 2026-12-20 for #681: `<C-\><C-N>` leaves the insert state of a terminal; the copy mode of `vterm` | The view of a program in the normal state (#681, landed) | — |
| **Articles of Karthik Chikmagalur** (karthinks.com) | "Fifteen ways to use Embark" (2021-10-06) and "ELMO" (2021-10-27), read on 2026-12-21 | The uses of a menu of actions on a thing in a buffer and on a row of a list | — |

### Embark: what it says

- "Embark makes it easy to choose a command to run based on what is near point."
- The targets are "the region if active, or else the file, symbol, URL, s-expression or defun at point".
- `embark-keymap-alist` "associates target types with variables containing keymaps". The key "acts like prefix-key for a
  keymap of actions (commands) relevant to the target around point"; after a short delay it shows the list of actions.
- "Embark actions are normal Emacs commands", and "you can use any command that reads from the minibuffer as an action".
- "In the minibuffer, the target is the current top completion candidate."
- `embark-dwim` (its docstring, read in the copy of the user on 2026-12-21): "Run the default action on the current
  target." For a thing in a buffer "the default action is given by whatever binding RET has in the action keymap for the
  target's type".
- `embark-cycle`: when several targets are at one place, the key is pressed again to move to the next.

### Hyperbole: what it says

- It is "The Everyday Hypertextual Information Manager" and "is like Markdown for hypertext": it recognizes "dozens of
  common, pre-existing patterns in any buffer regardless of mode".
- The patterns its README names: "email addresses, URLs, grep -n outputs, programming backtraces, sequences of Emacs keys,
  programming identifiers, Texinfo and Info cross-references, Org links, Markdown links", and a thing like `bug#24568`.
- "You press a single key, {M-RET} by default, on any kind of Hyperbole button to activate it", and "{C-u M-RET} shows you
  what any button will do in any context before you activate it."
- It says nothing of a jump to a visible place or of the rows of a list.

### Avy: what it says

- "jumping to visible text using a char-based decision tree".
- `avy-goto-char-timer`: "Read one or many consecutive chars and jump to the first one".
- After the labels, `avy-dispatch-alist` lets an action key do an action from the place chosen.

### How the three meet

Hyperbole and Embark both find what kind of thing is at the cursor: Hyperbole by pattern, in any buffer, with the
output of programs among its patterns; Embark by mode and selection, and best inside lists. Avy only brings the cursor
to a place. So the order of the user is also the order of use: jump to the place, then act on what is there.

## The workflow: `act` and `act-dwim` (proposal of the lead; the user said yes to proposing it)

**One table by kind, read by two commands.** The default action of a kind is what Enter does in its menu. Nothing else
defines a default.

| Command | What it does | Key |
|---|---|---|
| `act` | Opens the menu of actions for the totem. Enter runs the default action. | `SPC .` (decided by the user) |
| `act-dwim` | Runs the default action with no menu, only where the default is harmless (a link, a file path, an image, a video: open). On any other totem it shows the menu. | NO KEY for now (decided by the user: "Choose it later"). `SPC RET` stays a proposal of the lead, to pick when the piece is tried |

Four rules keep it safe:

1. The menu appears at once, so `SPC .` then Enter is the usual way to do the default action: one key more than
   `act-dwim`, and nothing is guessed.
2. After a default action ran, the status line says how many other actions the same totem has.
3. After an action ran, `act` offers the same totem again: open a file, then copy its path, without moving the cursor.
4. A prefix on `act-dwim` prints the action it would run and asks yes or no (the idea of the Assist key of Hyperbole).

Where `act` finds its totem:

| The totem is | `act` offers |
|---|---|
| the thing under the cursor in a buffer | the actions for its kind |
| the selected text | the actions for a selection (no default: the menu opens) |
| **a row chosen in the minibuffer**, or the row at the top of the list | the actions for the kind of that row; the action gets the row as its argument (decided by the user) |
| a line of the screen of a program (#681) | the actions for what the line names (a path, a link, …) |

## Alternatives considered

| Alternative | Why not |
|---|---|
| A default that learns from what was used last, by kind | The same key would do different things on different days |
| A default action only, with no menu (the way of Hyperbole) | One thing could only ever do one thing |
| `act-dwim` on every kind | A wrong guess costs more than a key press, and some actions cannot be undone |
| Actions bound after the jump, as in Avy | Two places would define the actions of a thing; the user said the action is a development of its own |
| A name of another developer (`embark`, `ace`, `leap`, `hop`) | The user does not want that branding in tmax |

## Open questions

**For the user**

- The key of `act-dwim`, when the piece is tried (the user chose "Choose it later" on 2026-12-21).
- The acceptance of the two pieces (the status of this RFC).

**For the tabs that build the pieces** (each is posted as a question with its recommended option)

- The names of the commands of `dart` (`dart`, `dart-line`, `dart-word`).
- The names of the commands of `totem` and of the function that answers a totem and its kind.
- The kinds of the first version, and the default action of each.
- Where an image or a video opens.
- What the labels of the jump are, and whether more than one window is searched.
- Whether several totems at one place are told apart, and how the next one is reached.

## Out of these pieces

- The view of a program itself (#681, landed).
- The buffer index (#691) and the list of headings (#690): a jump by names, not by what is on the screen.
- The outliner, the window control and the notes manager of Hyperbole.
- The other fifteen points of the landing of #681 (#703 to #712).

## Related

#743, #702, #701, #690, #691, #681; RFC-003 (the parity with Emacs); `rules/machine.md` for the runs of the tabs.
