# SPEC-273 — bookmarks (Emacs bookmark.el architecture, `SPC b`)

## Goal

Named, file-backed bookmarks: set/jump/list/delete/rename on the user's
Emacs prefix (`SPC b j/m/l/d/r`), persisted at
`~/.config/tmax/bookmarks`.

## Normative

### Prompts

All free-form input uses the ASYNC completing-read path (SPEC-116
shape: prompt / table / predicate / require-match / initial / history /
accept-callback) — never a sync stub. `C-g` cancels every prompt (no
state change). Empty input per command: `set` → accept the default
(buffer base name); `rename`/`jump`/`delete` → cancel.

### Commands

- **bookmark-set** — current buffer + point. Non-file buffer → status
  `no file — bookmarks are file-backed`. Collision → overwrite (point
  updates) with a status note. TAB/NEWLINE in name or resolved path →
  refused (no record; a rejected rename leaves the old name).
- **bookmark-jump** — completing-read over names; opens file at
  line/col. Missing file → `bookmark target missing: <path>` (bookmark
  retained). Line beyond EOF → last line + `file shorter — landed at
  line N`. Column beyond line length → clamp to line end (silent).
- **bookmark-bmenu-list** — `*Bookmark List*` (name, file, line); `RET`
  jump, `d` delete (y/n read; empty cancels), `r` rename (empty
  cancels; collision → status, retry).
- **bookmark-delete / bookmark-rename** — per the above.

### Persistence

- One record per line: `name\tfile\tline\tcol` (TAB-separated, 4
  fields).
- **Path storage**: absolute via `file-realpath` when it resolves;
  ENOENT → the ABSOLUTE LEXICAL path (`buffer-filename` resolved
  against cwd — never relative); any OTHER realpath error → set
  refused (no ambiguous record).
- **Load**: absent file → empty set (silent). A line is malformed
  unless exactly 4 TAB-separated fields with integer `1 ≤ line`,
  `1 ≤ col`; malformed lines are skipped, counted, and reported
  (`*Messages*: N malformed bookmark lines skipped`).
- **Write**: write-through on mutation; failure → status
  `bookmark save FAILED: <err>` + `*Messages*`; in-memory state keeps
  the change; the next mutation retries.

## Completion criteria

- [ ] CRUD + list + jump with defaults/empty/C-g per command;
      collision, rename-collision, non-file refusal, rejected rename
      (tab/newline) leaves the old name
- [ ] Missing file, short file (line clamp), long line (col clamp);
      realpath-failure → absolute lexical (missing) vs refusal (other)
- [ ] Load validation per field-class; tab/newline refusal at set AND
      rename; write-failure path
- [ ] tmax-use playbook: set → real daemon restart → jump

## Boundary

IN: `src/tlisp/core/commands/bookmarks.tlisp`, the list buffer +
keymap, the completion table, the playbook. OUT: registers, cross-file
session persistence, annotations.
