# ADR-0331 — A folder is copied as a tree; links inside are not followed; a destination inside the source is refused

**Issue:** #369 · **Spec:** [SPEC-341](../specs/SPEC-341-copy-file-folder.md)
**Status:** accepted · **Date:** 2026-11-29

## Context

`file-copy` called `copyFileSync`, which fails on a folder. `C` in dired
and `M-x copy-file` on a folder said "failed to copy" and made nothing.
The issue asks for a recursive copy and for two rules to be written down
(links inside the folder; a folder inside its own destination).

## Decision

1. **A folder is copied as a tree** by the primitive (`fs.cpSync`,
   recursive). T-Lisp keeps the command: the prompts, the refusal of a
   taken destination, the report.
2. **A link inside the folder is copied as a link, not followed.** No
   loop can arise, and nothing outside the folder is pulled in. The
   target text of the link is copied as it is (`verbatimSymlinks`, as
   `cp -R` does). A link written with a RELATIVE target to something
   inside the folder leads to the copy. A link written with an absolute
   target keeps naming the file it named: the original. A relative link
   to something outside may lead elsewhere from a copy at another depth.
3. **A source that is a link to a folder is copied as the folder it
   leads to.** The source is read through its links; dired already
   treats a copy as following the link.
4. **A destination that is the source or inside it is refused**, with
   the message "the destination is inside the source". It is judged on
   the real paths (the links of the existing part resolved), so a link on
   the way cannot hide it.
5. **The destination is written where its path really leads**, read as
   the kernel reads it: the links of its parent folders are resolved and
   its own last name is kept as written. (Bun's folder copy reads
   `link/..` on the written characters and wrote into another folder.)
   A copy that fails half-way removes what it made.
6. **A path names what the kernel names** (the rule of #376): a link is
   read before a later `..`, so `a/link/..` is the parent of the folder
   the link leads to. Both the source and the inside-test are read that
   way (`realpathSync.native`); the JavaScript `realpathSync` folds `..`
   on the written characters and names another folder.
7. **The three protected folders are refused as a source.** `/`,
   `$HOME` and the working folder, judged by what the path names as
   `delete-directory` judges it (`file-ops-destructive-p`), are not
   copied: "a protected folder is not copied".

## Consequences

- A link cannot smuggle a destination into the source (rule 4 sees it),
   and a link cannot make a destination look inside the source when it
   leads to a different tree: that copy is allowed.
- A link inside the folder that points outside the folder with a
  relative target can lead elsewhere from a copy at another depth (the
  behaviour of `cp -R`). An absolute link into the source still names
  the original after the copy.
- The missing parent folders of a folder destination are made.
- `file-copy` returns `false` for a copy it could not make (as before,
   #361) and an error for the refusal of rule 4; `copy-file-do` turns the
   error into a message.
- The copy of a large tree is synchronous in the sync path of the
  primitive, like every other file primitive.
- Rule 7 keeps things as they were: those folders could not be copied
  before (no folder could). Whether a copy of the home folder should be
  allowed is a rule for the user (the report names it).
- The inside-test of rule 4 and the write use the same reading of the
  destination, so a destination that passes the test is the one written.
