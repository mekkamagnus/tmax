# RECORD-505 — the record of the run of the four commands under the guard (#505)

The history of the rounds of `SPEC-505-four-commands-under-guard.md`. A section is added after
each round, and a line by finding in the table; nothing that is written is reworded, but for the
Status of a finding, which each round brings up to date. A correction is a new line that says what
it corrects. This file is never read whole in a round: a round reads the spec, the section of the
round before, and the table of findings. Rule: `rules/specs.md`.

## Findings

One line by finding. A finding that is fixed stays here with the round that closed it.

| ID | Round | Criterion | Severity | Finding | Status |
|---|---|---|---|---|---|
| F-1 | 1 | C-3 | HIGH | `bun src/server/sweep.ts -- --apply` passes the gate: `isFlagOnlyCall` stopped at `--`, the sweep's parser reads a verb anywhere | fixed `05f1146c` (this round), closed round 2 |
| F-2 | 1 | C-3 | HIGH | `tmax --sweep --force` stops the daemon of the default socket: `runSweep` reaped a canonical candidate under `force` alone; `--force` was a free modifier | fixed `05f1146c`, closed round 2 (`--force` in `FLAG_ONLY_FLAGS`; a canonical daemon is reaped under `apply && force`; the count of a dry run says the same) |
| F-3 | 1 | C-4 | HIGH | the bridge took `--not-private` out and judged the call without it: the bridge of a person was refused even with the flag in its config | fixed `05f1146c`, closed round 2 (the flag is read once and its answer kept; the judge is called only when there is no consent) |
| F-4 | 1 | C-4 | MEDIUM | the bridge passed its data (source, token, third argument) to the client's option parser: a source like `--socket /x` made the gate judge a socket the bridge never dials | fixed `05f1146c`, closed round 2 (the data is opaque; the judged socket is the dialed one) |
| F-5 | 1 | C-1, C-2 | LOW | the live rows that prove the flag also carried the three private settings: they could not establish that the flag alone admits | fixed `05f1146c`, closed round 2 (the flag rows run on `bareEnv`, the daemon named by the call's own `-s`) |
| F-6 | 1 | C-5 | LOW | the census of SPEC-502 said 15 guarded callers; its list holds 16 (stop-embedded was not counted) | fixed `05f1146c`, closed round 2 (16, in the spec and in the row) |
| F-7 | 1 | C-6 | MEDIUM | the row that proves the flag on stop-embedded accepted its absence (`indexOf` before `--stop` holds for -1) | fixed `05f1146c`, closed round 2 (the row reads the spawn array; it is seen to refuse a spawn without the flag) |
| F-8 | 1 (coach) | C-3 | HIGH | the launcher's gate: a flag-only verb behind `--` was judged by the settings | fixed `05f1146c`, closed round 2 |
| F-9 | 1 (coach) | C-3 | HIGH | the client's gate: the same, and consent is never read from the tail of `--` | fixed `05f1146c`, closed round 2 |
| F-10 | 1 (coach) | C-3 | MEDIUM | the count of a dry run did not name a canonical daemon under `--force`, while `runSweep` (before the fix) would have acted on it | fixed `05f1146c`, closed round 2 |
| F-11 | 1 (coach) | C-4 | HIGH | the bridge discarded its consent when a third argument named the socket | fixed `05f1146c`, closed round 2 |
| F-12 | 1 (coach) | C-4 | MEDIUM | a short spelling in the source position would have fabricated an endpoint | fixed `05f1146c`, closed round 2 (the data is opaque; a row sends `-s` and `--socket` as sources) |
| F-13 | 1 (coach) | C-4 | HIGH | a positional `--socket` overrode the explicit third argument during judgment alone | fixed `05f1146c`, closed round 2 (a row sends both; the judged socket is the dialed one) |
| F-14 | 1 (coach) | C-4 | MEDIUM | a source that matched a sweep verb would have invoked sweep-only policy | fixed `05f1146c`, closed round 2 (a row sends `--apply` as a source) |
| F-15 | 1 (coach) | C-4 | MEDIUM | an empty third argument: judgment fell back to the environment, the dial kept it empty | fixed `05f1146c`, closed round 2 (the bridge dials TMAX_SOCKET then, and the gate judges that one; rows for both) |
| F-16 | 1 (coach) | C-1 | LOW | the launcher's real stop row also supplied both admission conditions | fixed `05f1146c`, closed round 2 |
| F-17 | 1 (coach) | C-4 | LOW | the third-argument row of the bridge enabled both admission conditions | fixed `05f1146c`, closed round 2 (the row runs on the flag alone, no TMAX_SOCKET) |
| F-18 | 1 (coach) | C-6 | LOW | the flag check of the lifecycle script accepted a flag in a comment or a longer word | fixed `05f1146c`, closed round 2 (a word boundary; the check is seen to refuse both shapes) |
| F-19 | 1 (coach) | C-6 | LOW | the demo client's definition check accepted a flag only in a comment | fixed `05f1146c`, closed round 2 (the definition regex requires the flag outside a comment) |
| F-20 | 2 | C-4 | HIGH | the bridge still passed its data to the client's option parser beside the synthetic `--socket`: a source like `-s /x/s` moved the judged socket away from the dialed one; a relative socket was admitted | fixed `3e200e34`, closed round 3 (the socket is judged as ITSELF: `readSettings([], { …env, TMAX_SOCKET: socketPath })` — no synthetic argument carries it, and the data reaches no parser) |
| F-21 | 2 | C-1, C-2 | MEDIUM | the controls of the flag varied more than consent: the launcher's flag row ran on a private environment; the negative control removed the socket argument as well as the flag | fixed `3e200e34`, closed round 3 (each control keeps its environment and takes the flag out only; the launcher's control goes through the real door with the HOME the fixture names as the account's) |
| F-22 | 2 | C-3, C-5 | MEDIUM | the spec's C-3 called `--sweep --force` free and C-5 called it flag-only; the refusal suggested `--not-private --sweep --apply`, which changes a dry run into a sweep that acts | fixed `3e200e34`, closed round 3 (C-3 says `--force` is a verb of the same rule (the spec, this round); the refusal says "type the SAME command with --not-private first"; the sweep's dry-run line and usage say the same) |
| F-23 | 2 | C-3 | MEDIUM | the source-ordering proof could not tell a refusal that returns from one that only prints | fixed `3e200e34`, closed round 3 (the row runs the sweep's entry itself (`-- --force`, bare): exit 1, nothing on stdout, the refusal; and the source pins say `return 1`) |
| F-24 | 2 | C-4 | MEDIUM | the third-argument row never let the two sockets compete (the second listener was unreachable by construction) | fixed `3e200e34`, closed round 3 (both sockets are live listeners; the daemon of TMAX_SOCKET must see nothing while the daemon of the third argument answers) |
| F-25 | 2 | C-4 | LOW | the bridge printed the launcher's recovery lines verbatim (they send filenames to the editor) | fixed `3e200e34`, closed round 3 (the refusal now names no command: it says to type the SAME command with the flag first) |
| F-26 | 2 | C-5 | LOW | SPEC-502's client census said ONE flag-only verb while the next row and the code hold two | fixed `3e200e34`, closed round 3 (SPEC-502 says TWO (`--apply`, `--force`)) |
| F-27 | 2 | C-5 | LOW | the population of the scripts test counted `daemon-call-guard-505-live.test.ts` as outside the pieces AND in the census: the same file on both sides | fixed `3e200e34`, closed round 3 (`OF_THE_PIECE` names the whole #505 test family; the note is in the record) |
| F-28 | 2 | C-6 | LOW | the strengthened checks still accepted shapes that keep the counts (a `--not-private-extra`, a flag in a comment after another verb, a commented spawn beside an active one) | fixed `3e200e34`, closed round 3 (the word check runs on the part BEFORE the first verb; the spawn check enumerates the active spawn arrays; seen to refuse each shape) |
| F-29 | 3 | C-1, C-2 | MEDIUM | the flag rows of the live file run with private HOME and TMPDIR (the three settings complete there) and the negative controls switch environments: an entry that discarded the flag at the real client would pass both | fixed `fe3ec401`, judged round 4 (each pair is generated from ONE entry, environment, socket and argument vector; only the flag changes) |
| F-30 | 3 | C-1 | MEDIUM | stopsTheDaemon proves the socket and lock disappear and a connection fails; it never proves the daemon EXITED — a call that unlinks both and leaves the editor running passes | fixed `fe3ec401`, judged round 4 (the helper awaits the original child's exited promise (bounded) before its own cleanup, keeping the file and connection assertions) |
| F-31 | 3 | C-2 | LOW | the launcher's diagnostic pass-through admits `--status --workspace-new w` with a listening daemon: an admitted --workspace-new is not always rejected as an unsupported launcher verb | fixed `fe3ec401`, judged round 4 (the unsupported workspace verb is rejected after admission and before diagnostic delegation or argument consumption) |
| F-32 | 3 | C-3 | MEDIUM | the canonical protection under force-only is pinned by source fragments; an unconditional reap under opts.force would keep both fragments green | fixed `fe3ec401`, judged round 4 (the apply-by-force matrix over a planted canonical candidate, private scanRoot, a fake uid and recorded effects (all four combinations)) |
| F-33 | 3 | C-3 | LOW | the refusal's example (`tmax --not-private <the same arguments>`) changes the executable or the operation for the sweep's own entry and the client | fixed `fe3ec401`, judged round 4 (the example is gone: the refusal says to insert the consent before the same arguments on the same entry) |
| F-34 | 3 | C-4 | MEDIUM | the table exercises judgeDaemonCall with synthetic client arguments; the bridge judges judgeSettings(readSettings([], …)): a bridge that judged only the environment socket but dialed the third argument would pass | fixed `fe3ec401`, judged round 4 (the REAL bridge is exercised with competing endpoints and no consent, the selected endpoint unchanged between judgment and dialing) |
| F-35 | 3 | C-4 | MEDIUM | the bridge prints the launcher's recovery lines (they send the source and token to the editor as filenames); neither suggested command retries the bridge | fixed `fe3ec401`, judged round 4 (the problem lines are shared and the recovery is rendered for the actual entry: the bridge's refusal describes its own leading consent and private settings) |
| F-36 | 3 | C-4 | LOW | the spec's census names judgeDaemonCall as the bridge's gate and says the socket expression is unchanged; neither holds on this head | fixed `fe3ec401`, judged round 4 (the census names the actual judge and the missing/empty/explicit precedence explicitly) |
| F-37 | 3 | C-5 | LOW | the population counted a file of #505 on both sides (OF_THE_PIECE did not exclude the #505 family while TEST_FILES listed it) | fixed `fe3ec401`, judged round 4 (the complete #502 and #505 test families are excluded; ten external test files, seven settings tests and fifteen guarded callers are derived) |
| F-38 | 3 | C-6 | MEDIUM | the caller checks still accept a commented valid spawn beside an active unflagged one, a flag in a comment after another verb, and a --not-private-extra definition | fixed `fe3ec401`, judged round 4 (active calls and definitions are enumerated; the exact consent argument is validated within each command before its verb; every occurrence must pass) |
| F-39 | 4 | C-4 | LOW | the row "the consent is the FIRST word only" ran on an environment the settings admit: it could not tell `argv[0] ===` from a reader that consents to the word anywhere | fixed `ea898bef`, closed round 5 (a row on an environment only the consent could admit (no TMAX_SOCKET): the flag as a later word is data — refused, and a listener on the default socket counts no request) |
| F-40 | 4 | C-1 | LOW | the flagged side of the pair asserted neither the exit code nor the lock; the flag alone reached a daemon through the fixture door only, never through `bin/tmax` or `bin/tmaxclient` | fixed `ea898bef`, closed round 5 (the pair uses the same helper as the side of the settings (the WHOLE consequence: exit 0, the process ends, socket and lock gone, no connection); the same pair through the real entries with the settings incomplete (`TMPDIR` is the temp folder of the system)) |
| F-41 | 4 | C-1, C-2, C-4 | LOW | three titles named a thing their calls could not reach: a daemon on a socket the call did not name; "no private setting" where HOME and TMPDIR were private | fixed `ea898bef`, closed round 5 (the calls name the daemon through the real door (refused on HOME, the daemon named survives); the title of the bridge says what is missing (no TMAX_SOCKET)) |
| F-42 | 4 | C-1, C-2 | LOW | the pair environments carried no stand-in: the default socket of the fixture was the REAL one there, as a string | fixed `ea898bef`, closed round 5 (`throughDoor` puts the stand-in in EVERY environment; `systemTmpEnv` too) |
| F-43 | 4 | C-3, C-5 | LOW | two sentences false: the live file's header ("The sweep is NOT in this file") and the launcher's help ("with --sweep --force it is the ONLY way: both touch every daemon") | fixed `ea898bef`, closed round 5 (the header says what the file holds (refusals and one dry run with the consent); the help says --force alone is a dry run) |
| F-44 | 4 | C-4 | LOW | the consent must be the WHOLE first word: no row told `===` from a prefix (`--not-private=yes` is the source) | fixed `ea898bef`, closed round 5 (the same row: a first word that only begins like the flag, and a shorter spelling, are the source) |
| F-45 | 4 | C-2, C-3 | LOW | the flag alone on the real entries: `--workspace-new` against no daemon; `bin/tmax --not-private --sweep --force` run by no row | fixed `ea898bef`, closed round 5 (the workspace pair through `bin/tmaxclient` with the settings incomplete; the flagged dry run with --force through `bin/tmax` on the stand-in) |
| F-46 | 4 | C-1 | LOW | the live file's header said the temp folder of the user is named to the fixture: the file never names it | fixed `ea898bef`, closed round 5 (the header says what stands for a TMPDIR that is not private (the temp folder of the system)) |
| F-47 | 4 | C-3 | LOW | a title said "refused before anything is swept"; its witness (the empty folder of the stand-in) is empty after a dry run too | fixed `ea898bef`, closed round 5 (the row says what it tells apart (the refusal against the dry runs); that nothing was swept is the recorder's to prove) |
| F-48 | 4 | C-1 | LOW | the doors file: no stand-in — the launcher's own socket was the real default one when TMAX_SOCKET is unset, and the real stop deps stat it | fixed `ea898bef`, closed round 5 (the stand-in is reserved before the door is imported and its uid is in the environment; the stop deps are a recorder) |
| F-49 | 4 | C-3, C-5 | LOW | three sentences more where --force alone acts (two comments and the usage of the sweep) | fixed `ea898bef`, closed round 5 (each says: reaped only when the sweep applies AND --force is given) |
| F-50 | 5 | C-3 | HIGH | a FAILED or empty answer from the process that lists the owners of the canonical socket was taken for a proof that nobody owns it: a canonical daemon whose parent is gone was classed an orphan, and `--sweep --apply` signalled it and removed its files without `--force`; the matrix handed the sweep the right pid unconditionally | reopened as F-87 in round 6 (the witness had become an authority), closed in the fix of round 6 (the lock that names the canonical socket is a SECOND witness (an owner known by either witness is never an orphan, his lock never a stale one); the files of the canonical socket are removed by an authorized canonical reap only. Rows red first on the tree of round 4: lsof made to answer nothing, the process table listing the daemon or omitting it) |
| F-51 | 5 | C-2 | MEDIUM | the launcher exempted option values and words behind `--` from its check, then forwarded them unchanged on a diagnostic delegation, and the client reads `--workspace-new` anywhere: `tmax --not-private --status -- --workspace-new w` created the workspace (in round 3 the tab judged these two shapes safe and wrote so: that was wrong) | fixed `cdce49c7`, closed round 6 (on a line the launcher delegates, the word is refused wherever it stands; rows with a daemon listening: five shapes, none makes a workspace, the daemon survives) |
| F-52 | 5 | C-3 | MEDIUM | the flagged dry-run row expected the dry-run line, which the formatter does not print when nothing is found: red on a clean machine | fixed `cdce49c7`, closed round 6 (an empty report prints its summary too; the row uses one assertion for both dry runs; the formatter row covers the empty report) |
| F-53 | 5 | C-3 | LOW | the refusal said "a dry run needs --apply too": advice that turns the dry run into a sweep that acts | fixed `cdce49c7`, closed round 6 (the refusal says that without --apply every sweep is a dry run, and what --force adds) |
| F-54 | 5 | C-3 | LOW | the report called every reaped daemon an orphan | fixed `cdce49c7`, closed round 6 (the count says "daemon(s)") |
| F-55 | 5 | C-4 | LOW | no bridge row ran the shape the config of a private daemon produces (the consent first, no third argument, a populated TMAX_SOCKET) | fixed `cdce49c7`, closed round 6 (a row with that shape: the request reaches the daemon of TMAX_SOCKET and a listener on the default socket counts nothing) |
| F-56 | 5 | C-6 | LOW | the caller checks took a consent from another command (`;` with no space before it) and from a TypeScript comment | fixed `cdce49c7`, closed round 6 (a separator is a boundary wherever it stands; the comment of a line of TypeScript is taken out first; seen to refuse both shapes) |
| F-57 | 5 | C-1, C-2 | LOW | the daemons the live rows started got no stand-in | fixed `cdce49c7`, closed round 6 (they do) |
| F-58, F-59, F-60 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed with F-50 (the owner positively known is left out of the stale path; the canonical files are removed by an authorized reap only) |
| F-61 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed with F-51 (every diagnostic selector) |
| F-62, F-63, F-85 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | NOT changed: the pass-through and the TUI delegation read a verb wherever it stands, and the launcher stops the socket of its module: the sweep and the launcher as they were — Q-7 under Open of the spec |
| F-64 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed with F-52 (one assertion for both dry runs) |
| F-65, F-66 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed: the usage of the sweep and the help of the launcher say what --apply does, what --force adds, and that the three settings admit neither |
| F-67 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | NOT changed: the refusal of #502 names the launcher and its wrapper on the client's door too (its C-10, landed): Q-7 under Open |
| F-68 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | NOT changed: a probe that fails for another reason than "no such process": Q-7 under Open |
| F-69 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed with F-50 (a daemon that survives the signals keeps its files and is not counted as reaped) |
| F-70 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | NOT changed: a removal that fails leaves no trace in the report: Q-7 under Open |
| F-71, F-72, F-73 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed: rows for the empty third argument under the consent with TMAX_SOCKET unset and set, and two live listeners competing without the consent |
| F-74 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed with F-56 (a separator with or without spaces, pipelines, background) |
| F-75, F-78 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed with F-56 (EVERY call of a line is read on its own) |
| F-76, F-77, F-79, F-80, F-81, F-82 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | NOT changed: they ask for a parser of the shell and of TypeScript — Q-8 under Open |
| F-83 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed with F-56 (the comment of a line is taken out before the source is read) |
| F-84 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed (the ambient TMAX_SOCKET is taken away while the door is imported; the launcher's own socket is asserted to be the stand-in's) |
| F-86 | 5 (coach) | C-1 to C-6 | LOW | a member of a class of round 5 (the coach's line in `GRADE/guard2/505/round-5/COACH.md`) | closed (no child of the shim file inherits the environment of the account) |
| F-87 | 6 | C-3 | HIGH | the second witness of round 5 promoted a pid from a lock to a confirmed canonical daemon — authority to signal it, even when the process table showed another program on that pid | fixed `1c043147`, judged round 7 (a witness PROTECTS and never authorizes: only lsof's word authorizes a canonical reap; a recycled pid is signalled by nobody (row C of the witnesses)) |
| F-88 | 6 | C-3 | HIGH | when both witnesses failed (an unreadable sidecar, a silent lsof) the live canonical daemon had no socket attached, became an orphan, and --apply alone signalled it | fixed `1c043147`, judged round 7 (an orphan with no lock has an unknown socket: acted on only under --force (its own row)) |
| F-89 | 6 | C-6 | MEDIUM | the lifecycle script's fourth check was broken: a killed daemon's lock named the canonical socket, the witness of round 5 took the dead pid for an owner, and the flagged sweep left the stale files | fixed `1c043147`, judged round 7 (the sidecar is read by its path; a sidecar whose daemon is gone is a stale lock an ordinary --apply removes (row D); the script fails when its sweep fails (it swallowed the exit status)) |
| F-90 | 6 | C-3 | LOW | the dry-run count guessed at eligibility apart from the sweep | fixed `1c043147`, judged round 7 (ONE rule (isTarget) for the sweep and its count) |
| F-91 | 6 | C-3 | LOW | the witness row named a fixed canonical socket path outside its private folder: the claim that nothing real was read was false | fixed `1c043147`, judged round 7 (the rows assert that the canonical socket of their uid is there neither before nor after; the sidecar is planted by its path in the private scan root) |
| F-92 | 6 | C-2 | LOW | two rows meant to test the launcher's exceptions never reached them: the gate refused first | fixed `1c043147`, judged round 7 (no exception is left: the launcher refuses the word wherever it stands; rows through the real door with the consent and with the settings (the launcher's own refusal, nothing starts), and in the process of the door) |
| F-93 | 6 | C-4 | LOW | every real refusal of the bridge had a socket problem: nothing showed HOME or TMPDIR enforced on their own, nor two lines | fixed `1c043147`, judged round 7 (a row with a private socket named: HOME alone, TMPDIR alone, both (two lines); the daemon is never reached) |
| F-94 | 6 | C-6 | LOW | the command splitter truncated the line at its first redirection and missed operators with no space around them | fixed `1c043147`, judged round 7 (the redirections are taken out first, then the line is cut at every operator; seen to refuse three shapes) |
| F-95 | 6 | C-6 | LOW | flaggedStops read one substring per physical line: two spawns on one line passed | fixed `1c043147`, judged round 7 (each statement is read on its own; seen to refuse) |
| F-96, F-97, F-99, F-100 | 6 (coach) | C-2 to C-6 | LOW | a member of a class of round 6 (the coach's line in `GRADE/guard2/505/round-6/COACH.md`) | closed with F-87 and F-88 (the sidecar by its path; a witness never authorizes; an unreadable or absent sidecar leaves an unidentified orphan to --force) |
| F-98, F-103, F-105, F-106 | 6 (coach) | C-2 to C-6 | LOW | a member of a class of round 6 (the coach's line in `GRADE/guard2/505/round-6/COACH.md`) | closed: a lock's TEXT no longer names a file to remove — the sweep removes the socket beside a lock only (socketBeside); the count follows the one rule |
| F-101 | 6 (coach) | C-2 to C-6 | LOW | a member of a class of round 6 (the coach's line in `GRADE/guard2/505/round-6/COACH.md`) | closed (pidsListedByLsof: the pids printed are the evidence, whatever the exit status; a row) |
| F-102 | 6 (coach) | C-2 to C-6 | LOW | a member of a class of round 6 (the coach's line in `GRADE/guard2/505/round-6/COACH.md`) | closed (the lifecycle script fails when its sweep fails) |
| F-104 | 6 (coach) | C-2 to C-6 | LOW | a member of a class of round 6 (the coach's line in `GRADE/guard2/505/round-6/COACH.md`) | closed (SweepReport.survived; the report names the daemons it could not end; rows) |
| F-107, F-108 | 6 (coach) | C-2 to C-6 | LOW | a member of a class of round 6 (the coach's line in `GRADE/guard2/505/round-6/COACH.md`) | closed with F-92 (no exception is left; the settings-only delegation is among the rows of the door) |
| F-109, F-110, F-111 | 6 (coach) | C-2 to C-6 | LOW | a member of a class of round 6 (the coach's line in `GRADE/guard2/505/round-6/COACH.md`) | closed with F-93 and the rows of rounds 4 and 5 (two listeners compete in both consent states; HOME and TMPDIR alone; a request is sent before a refusal is read — the first-word row) |
| F-112 to F-120 | 6 (coach) | C-2 to C-6 | LOW | a member of a class of round 6 (the coach's line in `GRADE/guard2/505/round-6/COACH.md`) | NOT changed: they ask for a parser of the shell and of TypeScript (an option terminator in one invocation, a quoted verb, a closed block comment, another literal spelling): Q-8 under Open of the spec |

## Measured before round 1

One line by measure: what was measured, by what, what was observed. The branch starts from main
`1c4fd690`.

- **The tree before the piece, read for the census (2026-12-17, 09:00 to 13:20):** `--stop` was in
  `FREE_FLAGS` and `--apply` in `MODIFIER_FLAGS` (`src/cli/daemon-call-guard.ts`); `--workspace-new`
  was in `GUARDED_FLAGS`, which `isGuardedCall` reads on both doors; the bridge read no guard and
  dialed `socketOverride ?? defaultSocketPath()` (`bin/tmax-mcp-confirmation.ts`), and
  `defaultSocketPath()` reads `TMAX_SOCKET` first and the canonical socket after
  (`src/core/socket-path.ts`); the config
  planted `[bridge, "fikra", token]` and no socket (`backend-claude.tlisp`); the sweep scans the
  process table and every `tmax*` folder under `/tmp` (`src/server/sweep.ts`: `findLocks`,
  `discover`); `make-process` gives a child `process.env` of the daemon and the extras
  (`src/editor/tlisp-api.ts`).
- **The questions put to the user before round 1 (09:32), with the options recommended by the tab,
  and the answers (13:10):** Q-1, is a sweep admitted by the three private settings — (a) the same
  rule as the calls that evaluate (the text of the issue); (b) only `--not-private`. Recommended
  (b). Answered **"Only --not-private"**. Q-2, which socket the bridge dials — (a) the daemon's;
  (b) the default one always. Recommended (a). Answered **"The daemon's socket"**.
- **CORRECTION (13:50), of the premise of Q-2 as the tab put it:** the tab wrote that the bridge
  "always dials the default socket unless a third argument names one". That was read from the
  NAME of `defaultSocketPath()` and not from its body: it reads `TMAX_SOCKET` first. Measured
  by hand (`GRADE/guard2/505/bridge-by-hand.log`, the bridge of `1c4fd690` and the bridge of the
  piece, each with the three private settings and no third argument): on BOTH the request
  `confirmation/mediate` reached the listener on `TMAX_SOCKET`. **The bridge already dialed the
  daemon's socket; the piece changes nothing there.** The decision of the user is what the code
  held; the two rows of the socket are rows that were missing (the row "TMAX_SOCKET of the daemon"
  is green on the bridge of `1c4fd690` too: `GRADE/guard2/505/files/red/
  test_unit_mcp-confirmation-shim.505-on-old-bridge.log`).
- **The RED run on the tree before the piece** (`GRADE/guard2/505/files/red/`, the six files one
  at a time with private settings typed; `GRADE/guard2/run-files-505.sh red no-typecheck …`):
  - `test/unit/daemon-call-guard-505.test.ts`: 0 pass, 1 fail — the file cannot load: the exports
    `FLAG_ONLY_FLAGS`, `isFlagOnlyCall`, `flagOnlyRefusalText` and `gateOfSweep` are not there.
    Its rows were not seen red one by one before the change; the mutation run at the first 9 is
    what tells whether each row can fail.
  - `test/unit/daemon-call-guard-505-doors.test.ts`: 0 pass, 1 fail — the file cannot load
    (`flagOnlyRefusalText`).
  - `test/unit/daemon-call-guard-505-live.test.ts`: 6 pass, 2 fail — a bare `--stop` through
    `bin/tmax` answered exit 0 (the stop sequence ran on the stand-in: nothing was there) where the
    row expects exit 1; `--stop` with the HOME the fixture names as the account's stopped the
    private daemon of the row (the lock and the socket were gone) where the row expects a refusal.
    The six rows that must keep working were green before (the flag, the settings, `--workspace-new`,
    a dry run).
  - `test/unit/mcp-confirmation-shim.test.ts`: 3 pass, 5 fail — the bare bridge exited 0 and
    printed nothing where the row expects a refusal; the three old rows of #220 are red because
    the helper now starts the bridge with the flag, which the old bridge takes for its source.
    **The two rows of the socket timed out for a reason of the HARNESS, not of the bridge:** the
    row asked for the answer after it could arrive (the fake daemon answers at once; the helper
    gives a message to the waiter that is there, and there was none). A slip of the tab, found
    when the same two rows timed out on the tree of the piece; repaired (the waiter is registered
    before the question is sent). **Run again on the bridge of `1c4fd690` with the harness
    repaired** (`…red/test_unit_mcp-confirmation-shim.505-on-old-bridge.log`, the three rows of
    #505: 1 pass, 2 fail): the bare bridge is red (no refusal); the row "TMAX_SOCKET of the
    daemon" is GREEN (a row that was missing); the row of the third argument is red (the flag is
    taken for the source).
  - `test/unit/fikra-approvals.test.ts`: 38 pass, 1 fail — the args of the config were
    `["fikra", token]`.
  - `test/unit/daemon-call-guard-scripts.test.ts`: 0 pass, 1 fail — the file cannot load
    (`FLAG_ONLY_FLAGS`).
- **By hand, the bridge of `1c4fd690` and the bridge of the piece, on private folders**
  (`sh GRADE/guard2/measure-bridge-505.sh`, 13:52; the log `GRADE/guard2/505/bridge-by-hand.log`):
  bare (no flag, no `TMAX_SOCKET`, a private `HOME` and `TMPDIR`, the stand-in of the default
  socket in `SUDO_UID`) — the old bridge printed nothing and exited 0; the new one prints the
  refusal of #502 (`tmax: refused … TMAX_SOCKET is not set … scripts/run-tmax-private.ts …
  --not-private`) and exits 1. With the three private settings and no third argument — on both
  the request reached the listener on `TMAX_SOCKET` and the answer came back.
- **F-27, the population of the search (round 2):** `OF_THE_PIECE` (the files the scripts test does not count as "outside") names the whole test family of #505 (`daemon-call-guard-505*.test.ts`), not only the files of #502; the sentence "the eleven test files outside the pieces" and the count 16 are read from that population. The two agree. (In the first writing the family test of #505 was IN the population AND named in the census row: the same file counted on both sides.)
- **The rows of the piece green on the tree before round 1, the files one at a time, the four
  typechecks first** (`GRADE/guard2/505/files/green4/`; the counts read from the logs by
  `GRADE/guard2/summarize-run.ts green4`; typecheck exit 0): cli-launcher 8 pass, 0 fail;
  daemon-call-guard-505-doors 6 pass, 0 fail; daemon-call-guard-505-live 8 pass, 0 fail;
  daemon-call-guard-505 10 pass, 0 fail; daemon-call-guard-live 25 pass, 0 fail;
  daemon-call-guard-scripts 11 pass, 0 fail; daemon-call-guard 29 pass, 0 fail;
  fikra-approvals 39 pass, 0 fail; mcp-confirmation-shim 8 pass, 0 fail; server-sweep 18 pass,
  0 fail; stop-sequence-deps 4 pass, 0 fail; stop-sequence 26 pass, 0 fail;
  sweep-reap-escalation 2 pass, 0 fail. **In the run green2 three rows C-21 of the live file of
  #502 were red** (no lock where a row read one; a socket left): green in green3 and green4 with
  the same code on their path. The cause was not read.
- **Not run, and why:** `test/integration/stop-embedded.test.ts` (the real default socket); a
  sweep with `--apply` through a real entry (C-3 of the spec).

## Rounds

## Round 2 — 2026-12-17

- **Head:** `32cf6063`, "docs(specs): RECORD-505 — round 1: 1/10 by codex, its coach's nineteen lines, the fix by class".
- **Grader:** codex, at its default model (the probe answered OK).
- **Verdict:** C-1 NOT MET; C-2 NOT MET; C-3 NOT MET; C-4 NOT MET; C-5 NOT MET; C-6 NOT MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 2/10`.
- **Coach:** codex (the probe answered OK). 33 lines: the nine findings of the grader, each with its class, and twenty-four members the grader did not report. Its whole answer is `GRADE/guard2/505/round-2/COACH.md`.
- **Classes:** (1) the judged socket was carried by a SYNTHETIC command line the data could move (F-20, F-29 to F-31); (2) the controls varied more than consent (F-21, F-32 to F-34); (3) the refusal suggested a command that changed what was asked, and C-3 contradicted C-5 (F-3, F-22, F-35 to F-37); (4) a refusal that only printed passed the source-ordering proof (F-4, F-23, F-38, F-39); (5) the third-argument row had no competition and the refusal row had no listener (F-24, F-40 to F-42); (6) the census sentences said one flag-only verb and counted a file on both sides (F-26, F-27, F-44, F-45); (7) textual shapes that keep counts (F-28, F-46 to F-52).
- **Fix:** `3e200e34`, "fix(cli): #505 after round 2 …". By class: the judged call is `readSettings([], { …env, TMAX_SOCKET: socketPath })`; the controls vary consent alone (the account home through the door; the workspace refusal makes nothing); the refusal says "the SAME command with --not-private first" and the sweep's usage says the same; the entry is run by its row and must exit 1 with nothing on stdout; the third argument competes with a live TMAX_SOCKET and the refusal row reads a listener on the stand-in; the two census sentences; the word check before the first verb. The runs: r2fix (the typecheck refused `bareEnv`'s arity), r2fix2 (the four files of #505), r2fix3 (13 files behind the typecheck: all green).
- **Tokens (bytes / 4):** prompt 6577, spec 3482, verdict 1271, coach prompt 2838, coach 4543.

## Round 1 — 2026-12-17

- **Head:** `c8740a49`, "docs(specs): SPEC-502 — the census after #505: 13 and 18 guarded verbs, 16 free flags and 16 modifiers, 15 guarded callers".
- **Grader:** codex, at its default model (the probe answered OK).
- **Verdict:** C-1 MET; C-2 MET; C-1 MET; C-2 MET; C-3 NOT MET; C-4 NOT MET; C-5 NOT MET; C-6 NOT MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 1/10`.
- **Coach:** codex (the probe answered OK). Nineteen lines: the seven findings of the grader, each with its class and the door that closes it, and twelve members of those classes the grader did not report (F-8 to F-19 in the table). Its whole answer is `GRADE/guard2/505/round-1/COACH.md`.
- **Classes:** (1) a verb that only the flag admits is read by the guard over a SHORTER command line than the parser of the door reads (F-1, F-8, F-9): the door is `isFlagOnlyCall`, and it reads the command line whole; (2) `--force` alone authorized a destructive effect (F-2, F-10): the verb joins `FLAG_ONLY_FLAGS`, and the canonical daemon is reaped only under `apply && force`; (3) the bridge rebuilt a COMMAND LINE for the judge out of its data, and dropped its consent on the way (F-3, F-4, F-11 to F-15, F-17): the data stays opaque, the consent is read once and kept, and the judged socket is the dialed one; (4) rows whose two admission conditions are enabled together (F-5, F-16): the flag rows run on `bareEnv`; (5) census arithmetic (F-6): 16; (6) evidence that accepts what it is meant to refuse (F-7, F-18, F-19): the checks are seen to refuse.
The fix of round 1, by class, with the files:
- a verb that only the flag admits is read over the command line WHOLE (F-1, F-8, F-9): \`isFlagOnlyCall\` in \`src/cli/daemon-call-guard.ts\`; the rows of the table send \`--sweep -- --apply\`, \`-- --apply\` and \`-- --not-private --apply\` on both doors.
- \`--force\` joins \`FLAG_ONLY_FLAGS\` (F-2, F-10): out of the modifiers; a canonical daemon is reaped only under \`apply && force\` (\`src/server/sweep.ts\`, \`runSweep\`); the count of a dry run says the same (\`printReport\`); the refusal names both verbs; the rows: the gate on both doors, the doors file (the recorder is not reached), the live file (\`--force\` alone through \`bin/tmax\` is refused, the dry run is free), and two rows read in the source of the sweep.
- the data of the bridge stays opaque and its consent is kept (F-3, F-4, F-11 to F-15, F-17): the flag is read ONCE (\`takeNotPrivateFlag\`) and the judge runs only when there is no consent; the judged socket is the one the bridge dials, named as \`-s\` names it; an empty third argument dials \`TMAX_SOCKET\` and is judged as it; the rows: the table (the data opaque, the empty third argument on both environments), the shim test (a source like \`--socket\`, \`-s\`, \`--apply\`, or a socket spelling, is data, verbatim; the third-argument row runs on the flag alone, no \`TMAX_SOCKET\`).
- the flag rows of the live file admit by the FLAG ALONE (F-5, F-16): the daemon is named by the call's own \`-s\`/\`--socket\` on a \`bareEnv\`; a negative control row: the same calls WITHOUT the flag, in the same environment, are refused and the daemon survives.
- the census says 16 guarded callers (F-6): SPEC-502, the row of the scripts test (the count is derived from its lists).
- the evidence is seen to refuse (F-7, F-18, F-19): the flag row of the scripts test reads the spawn ARRAY of stop-embedded (seen to refuse a spawn without the flag); the flag of the lifecycle script is matched as a word (seen to refuse a flag in a comment and a longer word); the definition of the demo client requires the flag outside a comment.
- **Fix:** the commits of this round (the sha of each is named by its subject in `git log --grep`): the guard, the sweep and the bridge (`src/cli/daemon-call-guard.ts`, `src/server/sweep.ts`, `bin/tmax-mcp-confirmation.ts`); the rows (the three files of #505, the shim test, the scripts test, the table and the live file of #502); the census (SPEC-502, SPEC-505). The rows are written red-first where the fix is behaviour (the verb behind `--`, `--force` alone, the bridge without the flag): each was red on `c8740a49` before its fix (F-1 and F-2 in the red run of the piece; the others seen red in the run `fix2` on the tree after the first fix, before the row's fix landed).
- **A slip in the first fix, found by the run fix2 and repaired at once:** the bridge's new import
  named \`Either\` from \`daemon-call-guard.ts\`, which does not export it: every child of the
  shim test died at spawn and the file timed out for two minutes by row. The import is
  \`Either\` from \`src/utils/task-either.ts\` (where the type lives); the shim test passes whole
  (9 pass, 0 fail) after it.
- **Tokens (bytes / 4):** prompt 4292, spec 3410, verdict 831, coach prompt 1381, coach 2699.

## Round 3 — 2026-12-17

- **Head:** `3e200e34`, "fix(cli): #505 after round 2 — the judge judges the socket itself; the controls vary consent alone".
- **Grader:** codex, at its default model (the probe answered OK).
- **Verdict:** C-1 NOT MET; C-2 NOT MET; C-3 NOT MET; C-4 NOT MET; C-5 NOT MET; C-6 NOT MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 2/10`.
- **Coach:** codex (ended 15:28). 31 lines: the ten findings of the grader and 21 members. Its whole answer is `GRADE/guard2/505/round-3/COACH.md`.
- **Classes:** THE SAME THREE as rounds 1 and 2, plus the census: (1) the live rows confound consent with settings (F-29, F-39, F-40); (2) source pins and exit codes stand where behaviour must be observed (F-30, F-32, F-43, F-44); (3) sentences and census rows drift from the code (F-31, F-33, F-35, F-36, F-37, F-45 to F-54); (4) the caller checks still accept shapes that keep counts (F-38, F-55 to F-59).
- **The tab's judgement, written before round 4:** the loop is at its cap of ten; grades 1, 2, 2. The grader is consistent; the classes are real. The remaining work is rows (same-environment pairs; the exit witness; the dry-run count through the real formatter; the caller checks made executable) and text (the refusal per caller; the census). If rounds 4 and 5 hold at 2 or below with NO new class, the piece goes to the lead (a stuck grade is the user's).
- **Tokens (bytes / 4):** prompt 7896, spec 3482, verdict 1204, coach prompt 3516, coach 4753.
- **The user's word (17:52, in the order of the lead): "Its own fix"** — the tab does what it proposed above, and the rounds go on to 9 or the cap.
- **Fix:** `fe3ec401`, "fix(cli): #505 after round 3 — 'Its own fix' …". By class: (1) ONE pair by door through the real door — the same environment (the HOME the fixture names as the account's), socket and arguments; the flag the only difference; the daemon's PROCESS awaited on `--stop`; the same pair for `--workspace-new`; (2) the apply-by-force matrix over a planted canonical daemon with recorded signals through the real `runSweep`; the real `printReport`; the entry with a recorder in place of the sweep (`main` takes its sweep as a parameter); the launcher refuses `--workspace-new` before its diagnostic pass-through; (3) `judgeSocketCall` (the socket as a value), the consent as the first word, the bridge's own recovery, the refusal that names no command, the sweep's dry-run line and usage, the census (15 guarded callers; two flag-only verbs; the test files of the pieces are not callers from outside); (4) the caller checks read the command of each call and are seen to refuse. **Not changed:** F-41 and F-42 as the coach framed them (a file behind `--` and the value of an option are left to the gate of #502, which reads a verb wherever it stands: its C-20 — rows pin that they are not "unknown flag"); F-58 for the seven test files of the way "settings" reads the FILE, not each spawn (Q-6 under Open). The run: `GRADE/guard2/505/r3fix2.console.txt` — typecheck exit 0; the thirteen files and the compiled binary, all green.
- **Correction (the order of the sections):** the section of round 3 was first written before the section of round 2; it is moved after it, with no word changed.

## Round 4 — 2026-12-17

- **Head:** `73af9f19`, "docs(specs): RECORD-505 and SPEC-505 — the fix of round 3 named; the user's word 'Its own fix'".
- **Grader:** glm-5.4[1m]. Codex passed its probe and hit its USAGE LIMIT in the middle of the round (67,812 tokens, no verdict: `GRADE/guard2/505/round-4/grade.codex-limit.log`); the same prompt went at once to the separate read-only session on glm-5.4[1m] (the rule of the user of 2026-12-10).
- **Verdict:** C-1 MET; C-2 MET; C-3 MET; C-4 MET; C-5 MET; C-6 MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 8/10`.
- **Coach:** glm-5.4[1m] (codex at its limit). 11 lines: the five findings of the grader and 6 members. Its whole answer is `GRADE/guard2/505/round-4/COACH.md`.
- **Classes:** (1) a row that cannot tell two implementations apart (F-39, F-40, F-44, F-45); (2) a title wider than its assertions (F-41, F-46, F-47); (3) an environment without the stand-in, so the REAL default socket is a string in it (F-42, F-48); (4) sentences that say --force alone acts (F-43, F-49). **No HIGH, no MEDIUM: every criterion C-1 to C-6 is MET for the first time.**
- **Fix:** the commit that follows this record (its sha is in each row above). The flag isolated on the real entries by the one setting that can be made not private without naming a real folder of the account: `TMPDIR` is the temp folder of the system (the children of those rows write nothing).
- **Tokens (bytes / 4):** prompt 8166, spec 4733, verdict 1397, coach prompt 4585, coach 2809.

## Round 5 — 2026-12-17

- **Head:** `ee0d68b7`, "docs(specs): RECORD-505 — round 4: 8/10 by the glm verifier (codex at its limit), its coach's eleven lines".
- **Grader:** codex, at its default model (its limit lifted: the probe answered OK and the round ran to its end).
- **Verdict:** C-1 MET; C-2 NOT MET; C-3 NOT MET; C-4 MET; C-5 MET; C-6 NOT MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 4/10`.
- **Coach:** codex. 37 lines: the seven findings of the grader and 30 members. Its whole answer is `GRADE/guard2/505/round-5/COACH.md`.
- **Classes:** (1) an unknown taken for a known negative — the owner of the canonical socket not KNOWN was read as "nobody owns it" (F-50, F-58 to F-60, F-69: HIGH); (2) a delegation changes the role of a word — a value or a file becomes a verb in the client's parser (F-51, F-61); (3) evidence that depends on the machine (F-52, F-64); (4) texts narrower or wider than the code (F-53, F-54, F-65, F-66); (5) the shape a real caller produces, never run (F-55, F-71 to F-73, F-86); (6) a consent attributed to a line, not to one invocation (F-56, F-74, F-75, F-78, F-83).
- **The grade fell from 8 to 4:** round 4 was read by the glm verifier, round 5 by codex; and the HIGH is real — the piece's own criterion C-3 was false when the first witness fails.
- **Fix:** the commit that follows this record (its sha is in each row). Red first for the HIGH: the two rows of the witness and of the survivor were run on the tree of round 4 and failed on their assertions (the daemon classed `orphan`; the survivor counted as reaped). **Not changed, and why:** what belongs to the sweep and the launcher as they were before the piece (Q-7 under Open of the spec) and what asks for a real parser of two languages (Q-8).
- **Tokens (bytes / 4):** prompt 8698, spec 5362, verdict 922, coach prompt 5028, coach 5587.

## Round 6 — 2026-12-17

- **Head:** `fcc16bbc`, "docs(specs): RECORD-505 — the rows of round 4 are closed (the verdict of round 5 found none of them again)".
- **Grader:** codex, at its default model (the probe answered OK).
- **Verdict:** C-1 MET; C-2 NOT MET; C-3 NOT MET; C-4 NOT MET; C-5 MET; C-6 NOT MET; C-7 DEFERRED; C-8 DEFERRED. `GRADE: 2/10`.
- **Coach:** codex. 34 lines: the nine findings of the grader and 25 members. Its whole answer is `GRADE/guard2/505/round-6/COACH.md`.
- **Classes:** THE TWO HIGH AND THE MEDIUM ARE REGRESSIONS OF THE FIX OF ROUND 5 — it let a lock stand as AUTHORITY to treat a pid as the canonical daemon. (1) a witness taken for authority (F-87, F-96, F-97); (2) absence of evidence taken as evidence of absence (F-88, F-99, F-100); (3) a protection that broke a caller (F-89, F-102); (4) a report that guessed apart from the sweep (F-90, F-103, F-104); (5) a test whose claim was false or whose code was never reached (F-91, F-92, F-107, F-108); (6) settings never enforced alone (F-93, F-109 to F-111); (7) a consent attributed to a line, not to an invocation (F-94, F-95, F-112 to F-120).
- **Fix:** `1c043147`, "fix(cli): #505 after round 6 — a witness protects the canonical daemon and never authorizes a signal". THE RULE: a witness PROTECTS and never AUTHORIZES a signal. Only lsof's word authorizes a canonical reap; the sidecar by its path protects; a dead daemon's sidecar is a stale lock; an orphan with no lock waits for --force; a lock's text names no file to remove; one rule decides what a sweep acts on. One existing test changed with the rule and says why (`test/unit/sweep-reap-escalation.test.ts`: its lockless trapper is reached under --force).
- **Tokens (bytes / 4):** prompt 7505, spec 5580, verdict 1031, coach prompt 6381, coach 5579.
