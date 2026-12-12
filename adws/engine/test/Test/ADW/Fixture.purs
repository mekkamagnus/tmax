-- Test.ADW.Fixture — the record of #452 as the file holds it, and one way to
-- make a SYNTHETIC recording from it (the basis says so, and the tests say so).
module Test.ADW.Fixture
  ( fixture
  , issue452
  , replayRecording
  , syntheticWith
  , requestIs
  , ruleOfRequest
  , saidOf
  ) where

import Prelude

import Data.Argonaut.Parser (jsonParser)
import Data.Array (filter, find, uncons)
import Data.Either (Either)
import Data.Maybe (Maybe(..))

import ADW.Command (Action)
import ADW.Event (Entry, Observation)
import ADW.Policy (policy)
import ADW.Replay (Basis(..), Result, replay)
import ADW.Recording (Recording, decodeRecording)
import ADW.State (RunState)

-- `spago test` runs in the folder of the project.
fixture :: String
fixture = "fixtures/issue-452.json"

issue452 :: String -> Either String Recording
issue452 text = jsonParser text >>= decodeRecording

replayRecording :: Recording -> Result
replayRecording rec = replay policy rec.basis rec.entries

-- The observed entries with observations inserted before the first entry that
-- satisfies `before`, under the synthetic basis: a hypothetical, never a record.
syntheticWith :: (Entry -> Boolean) -> Array Observation -> Recording -> Recording
syntheticWith before added rec = rec
  { basis = Synthetic
  , entries = go rec.entries
  }
  where
  go entries = case uncons entries of
    Nothing -> []
    Just { head: x, tail: rest } ->
      if before x then map (\o -> { source: "hypothetical (a test)", at: x.at, o }) added <> entries
      else [ x ] <> go rest

-- What the policy said when a request came, by the name of the request.
requestIs :: RunState -> String -> Maybe Action
requestIs s request = case find (\l -> l.request == request) s.requests of
  Just l -> l.decision
  Nothing -> Nothing

-- The rules that spoke when a request came, in order.
ruleOfRequest :: Result -> String -> Array String
ruleOfRequest r request =
  map (_.rule)
    (filter (\i -> i.observation == "check-requested" && i.subject == request) r.interventions)

-- The requests on which the policy said `action`.
saidOf :: Action -> RunState -> Array String
saidOf action s = map (_.request) (filter (\l -> l.decision == Just action) s.requests)
