-- ADW.Run — what a run holds, said from its durable evidence (RFC-056, checkpoint 4):
-- `run show --id <workspace> [--run <run>] [--json]`.
-- Everything here is READ from the files of the run: the records of its ledger (the
-- journal), the reservations as they settled (the usage), the attempts by their folders.
-- Nothing is written, and nothing is counted twice: the usage is folded from the settled
-- records of the ledger, once by attempt, as `task status` folds it.
module ADW.Run
  ( showRun
  ) where

import Prelude

import Data.Argonaut.Core (Json)
import Data.Array (null, sortBy)
import Data.Either (Either(..))
import Data.Traversable (traverse)
import Data.String.Common (joinWith)
import Effect (Effect)
import Effect.Class.Console (log)
import Node.Process (setExitCode)

import ADW.Args (Flags, givenOrNothing, on, refuseWith, valueOf)
import ADW.Host (listDir)
import ADW.Json (enc, jArr, jInt, jStr, stringify)
import ADW.Workspace (Run, Workspace, attemptsOf, readWorkspace, resolveRun, runDir, stagesDir)

-- -- -- the summary

-- A stage of the run, with the numbers of its attempts.
type StageView =
  { stage :: String
  , attempts :: Array Int
  }

-- The stages of a run by their folders, and the attempts of each by its folders. Nothing is
-- guessed from the name of a run or of an attempt: only what was made is said.
stagesView :: String -> Effect (Array StageView)
stagesView stages = do
  names <- listDir stages
  views <- traverse (\x -> map (\numbers -> { stage: x, attempts: numbers }) (attemptsOf (stages <> "/" <> x))) names
  pure (sortBy (\a b -> compare a.stage b.stage) views)

showRun :: Flags -> Effect Unit
showRun flags = do
  let
    agents = valueOf "--agents-dir" "agents" flags

    id = valueOf "--id" "" flags
  if id == "" then refuseWith "adw-run" "no --id <workspace>" else pure unit
  wE <- readWorkspace agents id
  case wE of
    Left why -> do
      refuseWith "adw-run" why
      setExitCode 1
    Right w -> do
      rE <- resolveRun agents id (givenOrNothing (valueOf "--run" "" flags))
      case rE of
        Left why -> do
          refuseWith "adw-run" why
          setExitCode 1
        Right r -> do
          views <- stagesView (stagesDir agents id r.id)
          if on "--json" flags then log (stringify (jsonOf w r views))
          else do
            log ("the run " <> r.id <> " of the workspace " <> w.id <> " (" <> r.createdAt <> ", its run number " <> show r.sequence <> "): " <> saidDescription r)
            log ("its files: " <> runDir agents id r.id <> "/ (run.json, p2-task/, stages/)")
            log ("stages: " <> (if null views then "(none yet)" else joinWith "; " (map saidStage views)))
          setExitCode 0
  where
  saidDescription r = if r.description == "" then "(no description)" else r.description

  saidStage v = v.stage <> " (attempts " <> joinWith ", " (map show v.attempts) <> ")"

jsonOf :: Workspace -> Run -> Array StageView -> Json
jsonOf w r views =
  enc
    [ { k: "workspace", v: jStr w.id }
    , { k: "run", v: jStr r.id }
    , { k: "createdAt", v: jStr r.createdAt }
    , { k: "sequence", v: jInt r.sequence }
    , { k: "stages", v: jArr (map (\v -> enc [ { k: "stage", v: jStr v.stage }, { k: "attempts", v: jArr (map jInt v.attempts) } ]) views) }
    ]
