-- ADW.Ledger.CLI — the `ledger` commands of bundle/adw-gate.js (RFC-036; RFC-056,
-- checkpoint 5): the durable, committed record of the opt-in PureScript ADW runs.
--
--   ledger sync  --id <workspace> [--run <run>] [--agents-dir <dir>] [--ledger-dir <dir>]
--   ledger link  --id <workspace> --run <run> --sha <commit> [--repo <folder>] [--agents-dir <dir>] [--ledger-dir <dir>]
--   ledger end   --id <workspace> --run <run> --by <who> [--agents-dir <dir>] [--ledger-dir <dir>]
--   ledger show  --adw <workspace> [--run <run>] [--ledger-dir <dir>] [--json]
--   ledger search [--adw <workspace>] [--run <run>] [--issue <number>] [--doc <path>] [--commit <sha>] [--result <result>] [--ledger-dir <dir>] [--json]
--
-- The ledger of agents is `agents/ledger/` (the folder of the RFC-036 run ledgers, the
-- one committed part of `agents/`); its files of an ADW are `adw-<workspace>-<run>.jsonl`
-- and `adw-<workspace>.jsonl`. `sync`, `link` and `end` write there, append-only, under
-- the lock of the workspace; `show` and `search` only read, and they work from the
-- committed files alone: the workspace itself may be gone.
-- Nothing is committed by these commands: the files are staged and committed like any
-- other artifact.
module ADW.Ledger.CLI
  ( ledger
  , usage
  ) where

import Prelude

import Data.Array (all, concat, elem, filter, length, sortBy, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Data.String (drop, indexOf, length, singleton, take, takeWhile) as Str
import Data.String.Common (joinWith, trim)
import Data.String.Pattern (Pattern(..))
import Effect (Effect)
import Effect.Class.Console (error, log)
import Node.Process (setExitCode)

import ADW.Args (Flags, givenOrNothing, on, parse, refuseWith, valueOf)
import ADW.Host (gitIn, nowMs)
import ADW.Ledger (LedgerRecord, appendIn, endedRecord, linkEntry, linksOf, recordsOf, runFileOf, syncRun, withLock)
import ADW.Task.Run (ctxOf, readLedgerLines, record)
import ADW.Workspace (Run, Workspace, isHexOf, readRelationships, readWorkspace, resolveRun)

usage :: String
usage =
  "usage: bun adws/engine/bundle/adw-gate.js ledger <command> …\n"
    <> "  sync   --id <workspace> [--run <run>]                  write what the ledger of agents lacks (append-only)\n"
    <> "  link   --id <workspace> --run <run> --sha <commit>     link a commit of the repository to a run (checked to be there)\n"
    <> "  end    --id <workspace> --run <run> --by <who>         end a run: nothing more is dispatched in it\n"
    <> "  show   --adw <workspace> [--run <run>] [--json]       its records, from the committed files alone\n"
    <> "  search [--adw <id>] [--run <run>] [--issue <number>] [--doc <path>] [--commit <sha>] [--result <result>] [--json]\n"
    <> "  --agents-dir <dir> (default agents), --ledger-dir <dir> (default <agents-dir>/ledger)\n"
    <> "  exit: 0 done, 1 nothing found or not there, 2 refused"

-- -- -- arguments

-- The flags that take a value; `--json` takes none.
valueFlags :: Array String
valueFlags = [ "--agents-dir", "--ledger-dir", "--id", "--run", "--sha", "--repo", "--by", "--adw", "--issue", "--doc", "--commit", "--result" ]

ledger :: Array String -> Effect Unit
ledger words' = case uncons words' of
  Nothing -> refuseWith "adw-ledger" "no ledger command"
  Just { head, tail } -> case parse valueFlags tail of
    Left why -> refuseWith "adw-ledger" why
    Right flags -> do
      let
        agents = valueOf "--agents-dir" "agents" flags

        dir = valueOf "--ledger-dir" (agents <> "/ledger") flags
      case head of
        "sync" -> withWorkspace agents flags (syncOf agents dir flags)
        "link" -> withWorkspace agents flags (linkOf agents dir flags)
        "end" -> withWorkspace agents flags (endOf agents dir flags)
        "show" -> showOf dir flags
        "search" -> searchOf dir flags
        other -> refuseWith "adw-ledger" ("unknown ledger command `" <> other <> "`")

-- The workspace of `--id`, read: a command that writes needs it.
withWorkspace :: String -> Flags -> (Workspace -> Effect Unit) -> Effect Unit
withWorkspace agents flags command = case givenOrNothing (valueOf "--id" "" flags) of
  Nothing -> refuseWith "adw-ledger" "no --id <workspace>"
  Just id -> do
    wE <- readWorkspace agents id
    case wE of
      Left why -> do
        error ("adw-ledger: " <> why)
        setExitCode 1
      Right w -> command w

-- The run of `--run`, or the latest one.
withRun :: String -> Flags -> Workspace -> (Run -> Effect Unit) -> Effect Unit
withRun agents flags w command = do
  rE <- resolveRun agents w.id (givenOrNothing (valueOf "--run" "" flags))
  case rE of
    Left why -> do
      error ("adw-ledger: " <> why)
      setExitCode 1
    Right r -> command r

-- -- -- sync

syncOf :: String -> String -> Flags -> Workspace -> Effect Unit
syncOf agents dir flags w = do
  out <- syncRun { ledgerDir: dir, agentsDir: agents, workspace: w.id, run: givenOrNothing (valueOf "--run" "" flags) }
  case out of
    Left why -> refuseWith "adw-ledger" why
    Right { appended, said } -> do
      if appended == 0 then log "nothing to append: the ledger of agents holds every record of the workspace" else pure unit
      log (joinWith "\n" said)
      log (show appended <> " record(s) appended under " <> dir)
      setExitCode 0

-- -- -- link

-- Links a commit of the repository to a run: its full name, checked against git before
-- anything is written. Nothing of the commit's message is copied.
linkOf :: String -> String -> Flags -> Workspace -> Effect Unit
linkOf agents dir flags w = withRun agents flags w \run -> do
  rE <- readRelationships agents w.id
  case rE of
    Left why -> refuseWith "adw-ledger" why
    Right r -> do
      let
        sha = valueOf "--sha" "" flags

        repo = valueOf "--repo" "." flags
      if not (isHexOf 40 sha) then
        refuseWith "adw-ledger" "--sha is a full 40-character lowercase commit id, as `git rev-parse` gives it"
      else do
        kind <- gitIn repo [ "cat-file", "-t", sha ]
        if kind.code /= 0 || trim kind.out /= "commit" then
          refuseWith "adw-ledger" ("`" <> sha <> "` is not a commit in the repository " <> repo <> ": nothing was linked")
        else do
          now <- nowMs
          out <- withLock (agents <> "/" <> w.id <> "/ledger.lock") (appendIn (runFileOf dir w.id run.id) (linkEntry run (linksOf w r) now sha))
          case out of
            Left why -> refuseWith "adw-ledger" why
            Right true -> do
              log ("linked the commit " <> sha <> " to the run " <> run.id <> " of the workspace " <> w.id)
              log ("its record is in " <> runFileOf dir w.id run.id)
              setExitCode 0
            Right false -> do
              log ("the commit " <> sha <> " is linked to the run " <> run.id <> " already: nothing was written")
              setExitCode 0

-- -- -- end

-- Ends a run: a record of its own ledger says so (with the totals of that moment), and
-- from then on the task controls dispatch nothing in it. The record is then written to
-- the ledger of agents, like every record. A run that was ended is not ended again.
endOf :: String -> String -> Flags -> Workspace -> Effect Unit
endOf agents dir flags w = withRun agents flags w \run -> do
  let
    by = valueOf "--by" "" flags
  if by == "" then refuseWith "adw-ledger" "no --by <who ended the run>" else pure unit
  ctxE <- ctxOf agents w.id (Just run.id)
  case ctxE of
    Left why -> refuseWith "adw-ledger" why
    Right ctx -> do
      recordsE <- readLedgerLines ctx
      case recordsE of
        Left why -> refuseWith "adw-ledger" why
        Right records
          | length (filter (\l -> l.kind == "run-ended") records) > 0 ->
              refuseWith "adw-ledger"
                ( "the run " <> run.id <> " of the workspace " <> w.id
                    <> " was ended already: its record of the end stands, and nothing was written"
                )
          | otherwise -> endNow ctx run by records
  where
  endNow ctx run by records = do
    now <- nowMs
    case endedRecord run now by records of
      Left why -> refuseWith "adw-ledger" why
      Right line -> do
        rE <- record ctx 16 (\_ -> pure (Right line))
        case rE of
          Left why -> refuseWith "adw-ledger" ("the end of the run was not recorded: " <> why)
          Right { line: written } -> do
            log
              ( "the run " <> run.id <> " of the workspace " <> w.id <> " is ended (record " <> show written.seq
                  <> " of its ledger): nothing more is dispatched in it"
              )
            syncOf agents dir flags w

-- -- -- show and search: read only

showOf :: String -> Flags -> Effect Unit
showOf dir flags = case givenOrNothing (valueOf "--adw" "" flags) of
  Nothing -> refuseWith "adw-ledger" "no --adw <workspace>"
  Just adw -> do
    foundE <- recordsOf dir
    case foundE of
      Left why -> refuseWith "adw-ledger" ("the ledgers cannot be read: " <> why)
      Right files -> do
        let
          run = valueOf "--run" "" flags

          found = filter (\r -> r.workspace == adw && (run == "" || r.run == run)) (concat (map (_.records) files))
        if length found == 0 then do
          -- Nothing found is said, and in JSON it is an empty list: a reader parses it all the same.
          if on "--json" flags then log "[]"
          else error ("adw-ledger: no record of the workspace " <> adw <> " under " <> dir)
          setExitCode 1
        else print found flags

searchOf :: String -> Flags -> Effect Unit
searchOf dir flags = do
  foundE <- recordsOf dir
  case foundE of
    Left why -> refuseWith "adw-ledger" ("the ledgers cannot be read: " <> why)
    Right files -> do
      let
        found = filter (matches flags) (concat (map (_.records) files))
      if noneGiven flags then refuseWith "adw-ledger" "give at least one of --adw, --run, --issue, --doc, --commit, --result"
      else if length found == 0 then do
        if on "--json" flags then log "[]" else log "(no record matches)"
        setExitCode 1
      else print found flags

-- The keys a search can look by.
searchKeys :: Array String
searchKeys = [ "--adw", "--run", "--issue", "--doc", "--commit", "--result" ]

-- Whether none of the keys of a search was given.
noneGiven :: Flags -> Boolean
noneGiven flags = all (\key -> givenOrNothing (valueOf key "" flags) == Nothing) searchKeys

-- `f v` when the flag was given with `v`; true when it was not.
given :: String -> (String -> Boolean) -> Flags -> Boolean
given key f flags = case givenOrNothing (valueOf key "" flags) of
  Nothing -> true
  Just v -> f v

-- An issue number with or without its `#`.
withoutHash :: String -> String
withoutHash text = if Str.take 1 text == "#" then Str.drop 1 text else text

-- What a record is looked for by. Each criterion given must hold.
matches :: Flags -> LedgerRecord -> Boolean
matches flags r =
  given "--adw" (\v -> r.workspace == v) flags
    && given "--run" (\v -> r.run == v) flags
    && given "--issue" (\v -> elem (withoutHash v) (map withoutHash r.issues)) flags
    && given "--doc" (\v -> elem v r.documents) flags
    && given "--commit" (\v -> Str.length v >= 7 && Str.take (Str.length v) r.sha == v) flags
    && given "--result" (\v -> r.result == v) flags

-- The records found, for a reader or as JSON (the lines as they are in the files), in
-- the order of their time: the files are read one after another, and the records of a run
-- and those of its workspace belong side by side.
print :: Array LedgerRecord -> Flags -> Effect Unit
print read flags = do
  if on "--json" flags then log ("[\n" <> joinWith ",\n" (map (_.line) found) <> "\n]")
  else log (joinWith "\n" (map human found))
  setExitCode 0
  where
  found = sortBy (\a b -> compare (quoted "ts" a.line) (quoted "ts" b.line)) read

  human :: LedgerRecord -> String
  human r =
    let
      rest =
        if r.event == "commit-link" then "  " <> r.sha
        else case quoted "unit" r.line of
          "" -> ""
          unit -> "  " <> unit
    in
      quoted "ts" r.line <> "  " <> r.event <> "  adw=" <> r.workspace <> (if r.run == "" then "" else " run=" <> r.run) <> "  " <> r.result <> rest

-- The string value of a key in a line of JSON, as the records are written (one line, no
-- spaces): what follows `"key":"` up to its closing quote.
quoted :: String -> String -> String
quoted key line = case Str.indexOf (Pattern ("\"" <> key <> "\":\"")) line of
  Nothing -> ""
  Just i -> Str.takeWhile (\c -> Str.singleton c /= "\"") (Str.drop (i + Str.length key + 4) line)
