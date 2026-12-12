-- ADW.Replay — folds a recording through `decide` and keeps, for each
-- observation, what the policy said of it. Pure.
module ADW.Replay
  ( Basis(..)
  , Intervention
  , Violation
  , Result
  , basisName
  , replay
  ) where

import Prelude

import Data.Array (reverse, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))

import ADW.Command (Action, Command)
import ADW.Decide (decide)
import ADW.Event (Entry, observationName)
import ADW.Policy (Policy)
import ADW.State (RunState, initial, step)

-- An observed recording is the record of a run: every observation names the
-- file it was read from. A synthetic recording claims nothing about any run.
data Basis = Observed | Synthetic

derive instance eqBasis :: Eq Basis

basisName :: Basis -> String
basisName Observed = "observed"
basisName Synthetic = "synthetic"

instance showBasis :: Show Basis where
  show = basisName

type Intervention =
  { seq :: Int
  , at :: String
  , source :: String
  , observation :: String
  , action :: Action
  , rule :: String
  , subject :: String
  , reason :: String
  , detail :: Array String
  }

type Violation =
  { seq :: Int
  , at :: String
  , source :: String
  , observation :: String
  , text :: String
  }

type Result =
  { basis :: Basis
  , state :: RunState
  , interventions :: Array Intervention
  , violation :: Maybe Violation
  }

replay :: Policy -> Basis -> Array Entry -> Result
replay p basis = go 1 initial []
  where
  go n s acc entries = case uncons entries of
    Nothing -> { basis, state: s, interventions: reverse acc, violation: Nothing }
    Just { head: e, tail: rest } -> case decide p s e of
      Left text ->
        { basis
        , state: s
        , interventions: reverse acc
        , violation: Just
            { seq: n, at: e.at, source: e.source, observation: observationName e.o, text }
        }
      Right cmds -> go (n + 1) (step p cmds e s) (reverse (ofCommands n e cmds) <> acc) rest

ofCommands :: Int -> Entry -> Array Command -> Array Intervention
ofCommands n e cmds = map (\c ->
  { seq: n
  , at: e.at
  , source: e.source
  , observation: observationName e.o
  , action: c.action
  , rule: c.rule
  , subject: c.subject
  , reason: c.reason
  , detail: c.detail
  }) cmds
