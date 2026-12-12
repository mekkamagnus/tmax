-- ADW.Trigger.CLI — the `trigger` commands of bundle/adw-gate.js (RFC-056, checkpoint 9):
-- the local triggers of workflows, opt-in.
--
--   trigger list  --config <file>
--   trigger check --config <file> --event <file>          what a delivery would start; nothing is written
--   trigger run   --config <file> --event <file>          start what a delivery sets off, once by delivery
--   trigger tick  --config <file> [--now-ms <n>]          start what is due, once by period
--
-- The configuration is the operator's, and trusted: it names the workflows and every
-- command. An event is a file that holds a delivery of GitHub (its id, the name of the
-- event, the payload); it is not trusted, and from it is taken data only. Before anything
-- starts, the record of the start is taken by an exclusive create under
-- agents/triggers/: a delivery delivered twice, or two commands at once, start one run.
-- The flow that starts is `flow start`: in a worktree of its own, with the isolation,
-- the allowances and the ledger of the run. Nothing is installed here: no receiver of
-- webhooks, no scheduler, no message sent.
module ADW.Trigger.CLI
  ( trigger
  ) where

import Prelude

import Data.Array (concatMap, filter, length, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Data.Number (fromString) as Num
import Data.Foldable (for_)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Node.Process (setExitCode)

import ADW.Args (Flags, parse, refuseWith, valueOf)
import ADW.Flow.CLI (flow)
import ADW.Host (createExclusive, exitCodeIs, makeDirs, nowMs, pathExists, readText, realPath, writeAtomic)
import ADW.Json (enc, jInt, jStr, stringify)
import ADW.Route (utcStamp)
import ADW.Trigger (Config, Delivery, Input(..), Trigger, decodeConfig, fileKey, flowLine, flowWords, matches, scheduleDue, triggerLine, validateDelivery)
import ADW.Workspace (createRun, createWorkspace)

usage :: String
usage =
  "usage: bun adws/engine/bundle/adw-gate.js trigger <list|check|run|tick> [options]\n"
    <> "  The local triggers of workflows, opt-in (RFC-056, checkpoint 9).\n"
    <> "    list   --config <file>                        the triggers of the configuration\n"
    <> "    check  --config <file> --event <file>        what a delivery would start; nothing is written\n"
    <> "    run   --config <file> --event <file>         start what a delivery sets off, once by its id\n"
    <> "    tick   --config <file> [--now-ms <n>]        start what is due, once by period\n"
    <> "  --config <file>    the configuration of the triggers (default agents/triggers.json): the operator's, trusted\n"
    <> "  --event <file>     a delivery of GitHub as a file: { \"delivery\", \"event\", \"payload\" }; not trusted\n"
    <> "  --agents-dir <dir> (default agents)\n"
    <> "  exit: 0 done or nothing to start, 1 a started flow failed, 2 refused, 3 a started flow stopped, 4 denied by the task controls, 6 a started flow was held"

valueFlags :: Array String
valueFlags = [ "--config", "--event", "--now-ms", "--agents-dir" ]

trigger :: Array String -> Effect Unit
trigger words' = case uncons words' of
  Nothing -> refuseWith "adw-trigger" "no trigger command"
  Just { head, tail } -> case parse valueFlags tail of
    Left why -> do
      error ("adw-trigger: " <> why)
      error usage
      setExitCode 2
    Right flags -> case head of
      "list" -> withConfig false flags listOf
      "check" -> withConfig false flags (\cfg -> withEvent flags (checkOf cfg))
      "run" -> withConfig true flags (\cfg -> withEvent flags (runOf cfg flags))
      "tick" -> withConfig true flags (\cfg -> tickOf cfg flags)
      other -> refuseWith "adw-trigger" ("unknown trigger command `" <> other <> "`")

-- -- -- arguments

f :: String -> String -> Flags -> String
f key fallback flags = valueOf ("--" <> key) fallback flags

-- The configuration, read strictly. A command that starts refuses a configuration that
-- is not enabled: a trigger is explicit.
withConfig :: Boolean -> Flags -> (Config -> Effect Unit) -> Effect Unit
withConfig starts flags command = do
  text <- readText (f "config" "agents/triggers.json" flags)
  case decodeConfig text of
    Left why -> do
      error ("adw-trigger: the configuration cannot be read: " <> why)
      setExitCode 2
    Right cfg
      | starts && not cfg.enabled -> do
          error "adw-trigger: the triggers are not enabled in this configuration (`enabled` is false): nothing was started"
          setExitCode 2
      | otherwise -> command cfg

-- The delivery of an event, validated. Nothing of it runs.
withEvent :: Flags -> (Delivery -> Effect Unit) -> Effect Unit
withEvent flags command = case f "event" "" flags of
  "" -> refuseWith "adw-trigger" "no --event <file>"
  file -> do
    text <- readText file
    case validateDelivery text of
      Left why -> refuseWith "adw-trigger" ("the event " <> file <> " is refused: " <> why)
      Right d -> command d

-- The folder of the agents, as an absolute path (made when it is not there).
agentsDir :: String -> Effect String
agentsDir given = do
  there <- pathExists given
  if there then realPath given
  else do
    _ <- makeDirs given
    realPath given

-- -- -- list and check: read only

listOf :: Config -> Effect Unit
listOf cfg = do
  log
    ( (if cfg.enabled then "the triggers are enabled" else "the triggers are NOT enabled (`enabled` is false)")
        <> "; the source of the worktrees: "
        <> cfg.repo
        <> "; "
        <> show (length cfg.triggers)
        <> " trigger(s)"
    )
  for_ cfg.triggers (log <<< triggerLine)
  setExitCode 0

checkOf :: Config -> Delivery -> Effect Unit
checkOf cfg d = do
  let
    hit = filter (\t -> matches t d) cfg.triggers
  log
    ( "the delivery "
        <> d.id
        <> " of "
        <> d.event
        <> " "
        <> d.action
        <> (case d.number of
            Just n -> " #" <> show n
            Nothing -> "")
        <> ": "
        <> (if length hit == 0 then "no trigger is set off by it" else show (length hit) <> " trigger(s) are set off by it")
        <> (if cfg.enabled then "" else " — but the triggers are NOT enabled")
    )
  for_ hit \t -> log ("  the trigger `" <> t.name <> "` would start: " <> flowLine t (OfDelivery d))
  log "nothing was written and nothing was started"
  setExitCode 0

-- -- -- run and tick: start, once

runOf :: Config -> Flags -> Delivery -> Effect Unit
runOf cfg flags d = do
  let
    hit = filter (\t -> matches t d) cfg.triggers
  if length hit == 0 then do
    log ("no trigger is set off by the delivery " <> d.id <> ": nothing was started")
    setExitCode 0
  else
    startEach cfg flags
      ( map (\t -> { t, key: "github:" <> t.name <> ":" <> d.id, input: OfDelivery d }) hit )

tickOf :: Config -> Flags -> Effect Unit
tickOf cfg flags = case f "now-ms" "" flags of
  "" -> nowMs >>= tickAt cfg flags
  text -> case Num.fromString text of
    Just n | n >= 0.0 -> tickAt cfg flags n
    _ -> refuseWith "adw-trigger" ("--now-ms is a number of milliseconds, not `" <> text <> "`")

tickAt :: Config -> Flags -> Number -> Effect Unit
tickAt cfg flags clock = do
  let
    due =
      concatMap
        ( \t -> case t.on, scheduleDue t clock of
            "schedule", Just p -> [ { t, key: p.key, input: OfSchedule t.input } ]
            _, _ -> []
        )
        cfg.triggers
  log (show (length due) <> " schedule(s) due at " <> utcStamp clock)
  startEach cfg flags due

-- Starts a flow by each trigger given, each once by its key, one after another. The exit
-- code is the greatest of those of the flows started (0 when none was).
type Due = { key :: String, input :: Input, t :: Trigger }

startEach :: Config -> Flags -> Array Due -> Effect Unit
startEach cfg flags = go 0
  where
  go worst rest = case uncons rest of
    Nothing -> setExitCode worst
    Just { head: x, tail } -> do
      code <- startOnce cfg flags x.t x.key x.input
      go (if code > worst then code else worst) tail

-- The record of a start, by its key. It is written when the key is taken (nothing started
-- yet), when the flow starts, and when the flow's command is over.
recordOf :: Number -> String -> Trigger -> String -> Maybe { workspace :: String, run :: String } -> Maybe Int -> String
recordOf at key t state ids code =
  stringify
    ( enc
        ( [ { k: "v", v: jInt 1 }
          , { k: "key", v: jStr key }
          , { k: "trigger", v: jStr t.name }
          , { k: "at", v: jStr (utcStamp at) }
          , { k: "state", v: jStr state }
          ]
            <> ( case ids of
                Just x -> [ { k: "workspace", v: jStr x.workspace }, { k: "run", v: jStr x.run } ]
                Nothing -> []
              )
            <> ( case code of
                Just c -> [ { k: "exit-code", v: jInt c } ]
                Nothing -> []
              )
        )
    )

-- Starts one flow for a trigger, unless its key was taken already. The record of the key
-- is created before the workspace is, so nothing is started twice; a key is never
-- released by this command (the exit code of the flow is in its record). The exit code
-- the flow left is the result.
startOnce :: Config -> Flags -> Trigger -> String -> Input -> Effect Int
startOnce cfg flags t key input = do
  agents <- agentsDir (f "agents-dir" "agents" flags)
  let
    file = agents <> "/triggers/" <> fileKey key <> ".json"
  _ <- makeDirs (agents <> "/triggers")
  at <- nowMs
  made <- createExclusive file (recordOf at key t "taken" Nothing Nothing)
  if not made then do
    kept <- readText file
    log ("the key " <> key <> " was taken already: nothing was started again. Its record: " <> kept)
    pure 0
  else do
    wsE <- createWorkspace agents { description: "trigger " <> t.name, repository: cfg.repo, issues: [], parent: Nothing }
    case wsE of
      Left why -> do
        error ("adw-trigger: the trigger `" <> t.name <> "` could not make its workspace (" <> why <> "): nothing was started. Its record: " <> file)
        pure 2
      Right w -> do
        runE <- createRun agents w.id ("trigger " <> t.name)
        case runE of
          Left why -> do
            error ("adw-trigger: the trigger `" <> t.name <> "` could not make its run (" <> why <> "): nothing was started. Its record: " <> file)
            pure 2
          Right r -> do
            let
              ids = Just { workspace: w.id, run: r.id }
            writeAtomic file (recordOf at key t "started" ids Nothing)
            log ("the trigger `" <> t.name <> "` starts run " <> r.id <> " of the workspace " <> w.id <> " (" <> key <> ")")
            flow
              ( [ "start", "--id", w.id, "--run", r.id, "--agents-dir", agents, "--repo", cfg.repo, "--by", "trigger:" <> t.name ]
                  <> flowWords t input
              )
            code <- exitCodeIs
            writeAtomic file (recordOf at key t "over" ids (Just code))
            if code == 2 then
              log
                ( "the flow refused to start (exit 2). The key " <> key <> " is not released: to start this delivery again, remove its record "
                    <> file
                )
            else pure unit
            pure code
