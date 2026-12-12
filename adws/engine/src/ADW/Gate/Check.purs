-- ADW.Gate.Check — the identity of a workspace and the state a controller may
-- take over. Pure. The workspace is the one of the TypeScript runner
-- (agents/{id}/adw-state.json); the journal and the lease are its own. What is
-- refused here: a workspace of another run, a journal of another run, stage or
-- policy, a journal that cannot stand, a lease of a generation behind the
-- journal (stale) or beyond it (a conflict).
module ADW.Gate.Check
  ( Lease
  , Checked
  , Inputs
  , knownStatuses
  , encodeLease
  , decodeLease
  , check
  , statusFor
  , outcomeOf
  , codeOf
  , projectState
  , projection
  , foldFields
  ) where

import Prelude

import Data.Argonaut.Core (Json, fromObject)
import Data.Array (elem, foldl)
import Data.Either (Either(..), note)
import Data.Maybe (Maybe(..))
import Data.String.Common (joinWith)
import Foreign.Object (Object, insert, lookup)

import ADW.Gate.Journal (Position, emptyPosition, readJournal)
import ADW.Gate.Plan (deadlineMs)
import ADW.Json (compact, decInt, decNum, decObj, decStr, enc, jArr, jInt, jNull, jNum, jStr, parse, stringify)
import ADW.Policy (policy)

-- The owner lease: who owns the stage, under which generation (RFC-056 §5).
type Lease = { gen :: Int, owner :: Int, at :: Number }

type Checked =
  { status :: Maybe String -- the status of adw-state.json
  , position :: Position
  , lease :: Maybe Lease
  }

type Inputs =
  { id :: String
  , state :: Maybe String
  , journal :: Maybe String
  , lease :: Maybe Lease -- the newest lease on disk, already read
  }

-- The statuses adw-state.json knows (WorkspaceState of adws-modules/dispatcher-runtime.ts).
knownStatuses :: Array String
knownStatuses = [ "running", "completed", "failed", "planned", "setup" ]

encodeLease :: Lease -> String
encodeLease l = compact (enc [ { k: "gen", v: jInt l.gen }, { k: "owner", v: jInt l.owner }, { k: "at", v: jNum l.at } ]) <> "\n"

decodeLease :: String -> Either String Lease
decodeLease text = do
  o <- parse text >>= decObj "the lease file"
  gen <- decInt "gen" o
  owner <- decInt "owner" o
  at <- decNum "at" o
  _ <- if gen >= 1 then Right unit else Left "field `gen`: a lease is of generation 1 or later"
  _ <- if owner > 0 then Right unit else Left "field `owner`: not a pid"
  pure { gen, owner, at }

check :: Inputs -> Either String Checked
check i = do
  stateText <- note ("no workspace agents/" <> i.id <> "/adw-state.json: nothing to run") i.state
  o <- parse stateText >>= decObj ("agents/" <> i.id <> "/adw-state.json")
  runId <- decStr "adw_id" o
  _ <- if runId == i.id then Right unit
    else Left ("agents/" <> i.id <> "/adw-state.json names the run `" <> runId <> "`, not `" <> i.id <> "`")
  status <- case lookup "status" o of
    Nothing -> Right Nothing
    Just _ -> do
      s <- decStr "status" o
      _ <- if elem s knownStatuses then Right unit
        else Left ("field `status`: `" <> s <> "` is not one of " <> joined knownStatuses)
      pure (Just s)
  position <- case i.journal of
    Nothing -> Right emptyPosition
    Just text -> readJournal text
  _ <- if position.run == "" || position.run == i.id then Right unit
    else Left ("the journal is of the run `" <> position.run <> "`, not `" <> i.id <> "`")
  _ <- if position.stage == "" || position.stage == "gate" then Right unit
    else Left ("the journal is of the stage `" <> position.stage <> "`, not of the gate")
  _ <- if position.policy == "" || position.policy == policy.version then Right unit
    else Left ("the journal is under the policy `" <> position.policy <> "`; this controller is " <> policy.version)
  lease <- case i.lease of
    Nothing -> Right Nothing
    Just l -> do
      -- The newest lease is never behind the journal: a lease-taken is written
      -- after its lease file. It may be ahead: an owner that died before it
      -- wrote its lease-taken.
      _ <- if l.gen >= position.gen then Right unit
        else Left ("stale lease: the newest is of generation " <> show l.gen <> " and the journal is at " <> show position.gen)
      pure (Just l)
  pure { status, position, lease }
  where
  joined xs = "`" <> joinWith "`, `" xs <> "`"

statusFor :: Position -> String
statusFor p = case p.lastOutcome of
  Just { outcome }
    | outcome == "passed" -> "completed"
    | otherwise -> "failed"
  Nothing -> "running"

outcomeOf :: Int -> String
outcomeOf exitCode =
  if exitCode == 0 then "passed"
  else "failed"

-- The exit code of the controller when the stage is over.
codeOf :: String -> Int
codeOf outcome =
  if outcome == "passed" then 0
  else 1

-- What the journal says, as adw-state.json carries it under `p2_gate`.
projection :: Position -> Array { k :: String, v :: Json }
projection p =
  [ { k: "stage", v: jStr p.stage }
  , { k: "policy", v: jStr p.policy }
  , { k: "generation", v: jInt p.gen }
  , { k: "journal_seq", v: jInt p.seq }
  , { k: "commands", v: jArr (map jStr p.commands) }
  , { k: "attempts", v: jInt p.attempts }
  , { k: "pending", v: case p.pending of
      Nothing -> jNull
      Just pend -> enc
        (
            [ { k: "command", v: jStr pend.command }
            , { k: "attempt", v: jInt pend.attempt }
            , { k: "cmd", v: jArr (map jStr pend.cmd) }
            , { k: "child_pid", v: case pend.attached of
                Nothing -> jNull
                Just { pid } -> jInt pid }
            , { k: "exit_code", v: case pend.ended of
                Nothing -> jNull
                Just { exitCode } -> jInt exitCode }
            ]
        ) }
  , { k: "outcome", v: case p.lastOutcome of
      Nothing -> jNull
      Just { command, outcome, exitCode } -> enc
        [ { k: "command", v: jStr command }, { k: "outcome", v: jStr outcome }, { k: "exitCode", v: jInt exitCode } ] }
  , { k: "held", v: case p.held of
      Nothing -> jNull
      Just { command, reason } -> enc [ { k: "command", v: jStr command }, { k: "reason", v: jStr reason } ] }
  , { k: "reconciled", v: jArr (map jStr p.reconciled) }
  , { k: "deadline_ms", v: jNum deadlineMs }
  ]

-- adw-state.json as it is written after a step: the fields of the TypeScript
-- runner stay, the status follows the journal, and `p2_gate` is the projection.
-- A failed stage names the stage, as the TypeScript runner does.
projectState :: String -> Position -> Either String String
projectState old p = do
  o <- parse old >>= decObj "adw-state.json"
  let
    updated = foldFields
      ( [ { k: "status", v: jStr (statusFor p) }, { k: "p2_gate", v: enc (projection p) } ]
          <> (if statusFor p == "failed" then [ { k: "failed_stage", v: jStr "gate" } ] else [])
      )
      o
  pure (stringify (fromObject updated) <> "\n")

foldFields :: Array { k :: String, v :: Json } -> Object Json -> Object Json
foldFields fields o = foldl (\acc f -> insert f.k f.v acc) o fields
