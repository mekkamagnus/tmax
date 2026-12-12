-- ADW.Workspace.CLI — the `ws` and `run` commands of bundle/adw-gate.js (RFC-056,
-- checkpoint 4):
--   ws new     --agents-dir <dir> --description "<text>" [--repository <text>] [--issue <n>]… [--parent <id>]
--   ws show    --id <workspace> [--json]
--   ws issue   --id <workspace> --issue <n>
--   ws relate  --id <workspace> (--artifact <path in the repository> [--kind <kind>] | --parent <id> | --child <id> | --related <id>)
--   ws stamp   --id <workspace> --path <document in the repository> [--repo <folder>] [--issue <n>]
--              the mark of the workspace on a document made outside the runner (ADW.Document);
--              a document a job of the workflow made is stamped when the job ends
--   run new    --id <workspace> [--description "<text>"]
--   run show   --id <workspace> [--run <run>] [--json]      the journal, the usage, the summary (ADW.Run)
-- Opt-in: nothing under adws/*.ts calls these.
module ADW.Workspace.CLI
  ( runCommand
  , usage
  , ws
  ) where

import Prelude

import Data.Array (filter, length, nub, null, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Data.String.Common (joinWith)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Node.Process (setExitCode)

import ADW.Args (Flags, givenOrNothing, on, parse, refuseWith, valueOf, valuesOf)
import ADW.Document (stampFile)
import ADW.Host (writeAtomic)
import ADW.Json (enc, jArr, jStr, stringify)
import ADW.Run (showRun)
import ADW.Workspace (Workspace, createRun, createWorkspace, encodeArtifact, encodeWorkspace, kindOfPath, linkParent, linkRelated, readRelationships, readWorkspace, recordArtifact, runsOf, workspaceFile)

usage :: String
usage =
  "usage: bun adws/engine/bundle/adw-gate.js ws|run <command> …\n"
    <> "  ws new    --agents-dir <dir> --description \"<text>\" [--repository <text>] [--issue <n>]… [--parent <workspace>]\n"
    <> "  ws show   --id <workspace> [--json]\n"
    <> "  ws issue  --id <workspace> --issue <n>\n"
    <> "  ws relate --id <workspace> (--artifact <path in the repository> [--kind <kind>] | --parent <id> | --child <id> | --related <id>)\n"
    <> "  run new   --id <workspace> [--description \"<text>\"]\n"
    <> "  run show  --id <workspace> [--run <run>] [--json]\n"
    <> "  ws stamp  --id <workspace> --path <document in the repository> [--repo <folder>] [--issue <n>]\n"
    <> "  exit: 0 done, 1 the workspace or the run is not there, 2 refused"

-- Reads a workspace for a command of `ws` and `run`: `--id` is given, and it is there.
workspaceOf :: String -> String -> Flags -> Effect (Either String Workspace)
workspaceOf tool agents flags
  | valueOf "--id" "" flags == "" = do
      refuseWith tool "no --id <workspace>"
      pure (Left "no --id <workspace>")
  | otherwise = do
      rE <- readWorkspace agents (valueOf "--id" "" flags)
      case rE of
        Left why -> do
          error (tool <> ": " <> why)
          setExitCode 1
          pure (Left why)
        Right w -> pure (Right w)

-- -- -- ws

ws :: Array String -> Effect Unit
ws words' = case uncons words' of
  Nothing -> refuseWith "adw-ws" "no ws command"
  Just { head, tail } -> case parse [ "--agents-dir", "--id", "--description", "--repository", "--issue", "--parent", "--child", "--related", "--artifact", "--kind", "--path", "--repo" ] tail of
    Left why -> refuseWith "adw-ws" why
    Right flags -> case head of
      "new" -> newWorkspace flags
      "show" -> showWorkspace flags
      "issue" -> addIssue flags
      "relate" -> relate flags
      "stamp" -> stampDocument flags
      other -> refuseWith "adw-ws" ("unknown ws command `" <> other <> "`")

newWorkspace :: Flags -> Effect Unit
newWorkspace flags
  | valueOf "--description" "" flags == "" = refuseWith "adw-ws" "no --description \"<text>\""
  | otherwise = do
      let
        agents = valueOf "--agents-dir" "agents" flags
      rE <- createWorkspace agents
        { description: valueOf "--description" "" flags
        , repository: valueOf "--repository" "" flags
        , issues: valuesOf "--issue" flags
        , parent: givenOrNothing (valueOf "--parent" "" flags)
        }
      case rE of
        Left why -> refuseWith "adw-ws" why
        Right w -> do
          log ("the workspace " <> w.id <> " is created (" <> w.createdAt <> "): " <> w.description)
          log ("its files: " <> agents <> "/" <> w.id <> "/ (workspace.json, relationships.json, runs/)")
          log ("to work in it: `run new --id " <> w.id <> "`, then `task … --id " <> w.id <> "`; the trailer of its commits: ADW-ID: " <> w.id)
          setExitCode 0

showWorkspace :: Flags -> Effect Unit
showWorkspace flags = do
  let
    agents = valueOf "--agents-dir" "agents" flags

    id = valueOf "--id" "" flags
  wE <- workspaceOf "adw-ws" agents flags
  case wE of
    Left _ -> pure unit
    Right w -> do
      rE <- readRelationships agents id
      runsE <- runsOf agents id
      case rE, runsE of
        Right r, Right runs -> do
          if on "--json" flags then
            log
              ( stringify
                  ( enc
                      [ { k: "id", v: jStr w.id }
                      , { k: "createdAt", v: jStr w.createdAt }
                      , { k: "description", v: jStr w.description }
                      , { k: "repository", v: jStr w.repository }
                      , { k: "issues", v: jArr (map jStr w.issues) }
                      , { k: "parents", v: jArr (map jStr r.parents) }
                      , { k: "children", v: jArr (map jStr r.children) }
                      , { k: "related", v: jArr (map jStr r.related) }
                      , { k: "artifacts", v: jArr (map encodeArtifact r.artifacts) }
                      , { k: "runs", v: jArr (map (\x -> jStr x.id) runs) }
                      ]
                  )
              )
          else do
            log ("the workspace " <> w.id <> " (created " <> w.createdAt <> "): " <> w.description)
            log ("repository: " <> (if w.repository == "" then "(not said)" else w.repository))
            log ("known issues: " <> said (w.issues))
            log ("parents: " <> said (r.parents) <> "; children: " <> said (r.children) <> "; related: " <> said (r.related))
            log ("documents: " <> said (map saidArtifact r.artifacts))
            log ("runs, by the time they were made: " <> said (map (\x -> x.id <> " (" <> x.createdAt <> ")") runs))
            log ("the trailer of its commits: ADW-ID: " <> w.id)
          setExitCode 0
        Left why, _ -> refuseWith "adw-ws" why
        _, Left why -> refuseWith "adw-ws" why
  where
  said xs = if null xs then "(none)" else joinWith ", " xs

  saidArtifact a = a.path <> " (" <> a.kind <> (if a.origin then ", made by this workspace" else "") <> ")"

addIssue :: Flags -> Effect Unit
addIssue flags = do
  let
    agents = valueOf "--agents-dir" "agents" flags

    issueText = valueOf "--issue" "" flags
  if issueText == "" then refuseWith "adw-ws" "no --issue <n>" else pure unit
  wE <- workspaceOf "adw-ws" agents flags
  case wE of
    Left _ -> pure unit
    Right w -> do
      -- The metadata of a workspace is not a ledger: the later reading replaces the earlier.
      writeAtomic (workspaceFile agents w.id) (encodeWorkspace w { issues = nub (w.issues <> [ issueText ]) })
      log ("the workspace " <> w.id <> " knows the issue " <> issueText)
      setExitCode 0

-- -- -- relate

relate :: Flags -> Effect Unit
relate flags = do
  let
    agents = valueOf "--agents-dir" "agents" flags

    artifact = valueOf "--artifact" "" flags

    parent = valueOf "--parent" "" flags

    child = valueOf "--child" "" flags

    related = valueOf "--related" "" flags
  case uncons (filter (\x -> x /= "") [ artifact, parent, child, related ]) of
    Nothing -> refuseWith "adw-ws" "give one of --artifact, --parent, --child, --related"
    Just { tail: others }
      | length others > 0 -> refuseWith "adw-ws" "one link at a time"
      | otherwise -> do
          wE <- workspaceOf "adw-ws" agents flags
          case wE of
            Left _ -> pure unit
            Right w -> do
              outE <- if artifact /= "" then registerArtifact agents w.id artifact (valueOf "--kind" "" flags)
                else if parent /= "" then linkParent agents w.id parent
                else if child /= "" then linkParent agents child w.id
                else linkRelated agents w.id related
              case outE of
                Left why -> refuseWith "adw-ws" why
                Right _ -> do
                  log
                    ( if artifact /= "" then "the document " <> artifact <> " is an artifact of the workspace " <> w.id <> " (" <> kindOfPath artifact <> ")"
                      else if parent /= "" then "the workspace " <> parent <> " drives the workspace " <> w.id
                      else if child /= "" then "the workspace " <> w.id <> " drives the workspace " <> child
                      else "the workspaces " <> w.id <> " and " <> related <> " are related"
                  )
                  setExitCode 0

-- A document of the repository, kept as an artifact of the workspace: once by its path.
-- What was said of its origin before is kept (only `ws stamp` and a job can say it).
registerArtifact :: String -> String -> String -> String -> Effect (Either String Unit)
registerArtifact agents id path kindGiven = recordArtifact agents id path kindGiven false

-- -- -- stamp

-- The mark of the workspace on one document made outside the runner: `adw_id` when the
-- document has no origin (it becomes this workspace's), or this workspace among its
-- `related_adws` when another made it. The parents of the workspace go among the related
-- ones. The document is then an artifact of the workspace; a known issue can be kept with it.
stampDocument :: Flags -> Effect Unit
stampDocument flags = do
  let
    agents = valueOf "--agents-dir" "agents" flags
  wE <- workspaceOf "adw-ws" agents flags
  case wE of
    Left _ -> pure unit
    Right w -> case givenOrNothing (valueOf "--path" "" flags) of
      Nothing -> refuseWith "adw-ws" "no --path <document in the repository>"
      Just path -> do
        rE <- readRelationships agents w.id
        case rE of
          Left why -> refuseWith "adw-ws" why
          Right r -> do
            sE <- stampFile { repo: valueOf "--repo" "." flags, path, id: w.id, related: r.parents }
            case sE of
              Left why -> refuseWith "adw-ws" why
              Right s -> do
                kept <- recordArtifact agents w.id path s.kind s.origin
                case kept of
                  Left why -> refuseWith "adw-ws" why
                  Right _ -> do
                    case givenOrNothing (valueOf "--issue" "" flags) of
                      Just issueText -> do
                        freshE <- readWorkspace agents w.id
                        _ <- case freshE of
                          Right fresh -> writeAtomic (workspaceFile agents w.id) (encodeWorkspace fresh { issues = nub (fresh.issues <> [ issueText ]) })
                          Left _ -> pure unit
                        pure unit
                      Nothing -> pure unit
                    log
                      ( (if s.changed then "stamped " else "already marked, nothing to add: ") <> path <> " (" <> s.kind <> "): "
                          <> (if s.origin then "this workspace is its origin (`adw_id: " <> w.id <> "`)" else "another workspace is its origin: this one is among its `related_adws`")
                          <> (if length r.parents > 0 then "; among its related workspaces: " <> joinWith ", " r.parents else "")
                      )
                    log ("it is a document of the workspace " <> w.id <> "; the trailer of its commits: ADW-ID: " <> w.id)
                    setExitCode 0

-- -- -- run

runCommand :: Array String -> Effect Unit
runCommand words' = case uncons words' of
  Nothing -> refuseWith "adw-run" "no run command"
  Just { head, tail } -> case parse [ "--agents-dir", "--id", "--run", "--description" ] tail of
    Left why -> refuseWith "adw-run" why
    Right flags -> case head of
      "new" -> newRun flags
      "show" -> showRun flags
      other -> refuseWith "adw-run" ("unknown run command `" <> other <> "`")

newRun :: Flags -> Effect Unit
newRun flags = do
  let
    agents = valueOf "--agents-dir" "agents" flags
  wE <- workspaceOf "adw-run" agents flags
  case wE of
    Left _ -> pure unit
    Right w -> do
      rE <- createRun agents w.id (valueOf "--description" "" flags)
      case rE of
        Left why -> refuseWith "adw-run" why
        Right r -> do
          log ("the run " <> r.id <> " of the workspace " <> w.id <> " is made (" <> r.createdAt <> "): it starts fresh")
          log ("to work in it: `task … --id " <> w.id <> " --run " <> r.id <> "` (or no --run: the latest run is taken)")
          setExitCode 0
