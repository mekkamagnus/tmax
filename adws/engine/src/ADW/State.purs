-- ADW.State — the state of a run and its fold. Pure: `step` turns one
-- observation (and what the policy said of it) into the next state. The state
-- keeps the run AS IT HAPPENED, including what the policy would have stopped.
-- A later stage reads the same fold to reconstruct a run from its journal.
module ADW.State
  ( Launch
  , SeenGrade
  , RunState
  , LaunchStatus(..)
  , statusOf
  , statusName
  , initial
  , step
  , findRequest
  , findDecision
  , findDecisionWithId
  , decisionOf
  , hasCommand
  ) where

import Prelude

import Data.Array (any, filter, find)
import Data.Maybe (Maybe(..), isJust, isNothing)

import ADW.Command (Action(..), Command)
import ADW.Event (Decision, Entry, Grade, Observation(..), Subject(..))
import ADW.Policy (Policy, eligible)
import ADW.Workflow (CandidateChange(..), CheckKind, CheckOutcome(..), Variant(..))

type Launch =
  { request :: String
  , check :: CheckKind
  , sha :: String
  , at :: String
  , decision :: Maybe Action -- what the policy said when the request came
  , refused :: String -- by whom it was refused before a start ("" when nobody)
  , abandoned :: String -- given up after a wait, without a start ("" when not)
  , started :: Boolean
  , waited :: Number
  , waitResult :: String
  , outcome :: Maybe CheckOutcome
  , seconds :: Number -- worker time as the log of the launch gives it
  , passed :: Int
  , failed :: Int
  }

-- Where a request stands. They are kept apart everywhere: a request that was
-- refused, or given up after a wait, never launched; one that waits has not
-- launched yet; one in flight has launched and has no end; one finished has an end.
data LaunchStatus = Pending | Refused | Abandoned | Waiting | InFlight | Finished

derive instance eqLaunchStatus :: Eq LaunchStatus

statusName :: LaunchStatus -> String
statusName Pending = "Pending"
statusName Refused = "Refused"
statusName Abandoned = "Abandoned"
statusName Waiting = "Waiting"
statusName InFlight = "InFlight"
statusName Finished = "Finished"

instance showLaunchStatus :: Show LaunchStatus where
  show = statusName

statusOf :: Launch -> LaunchStatus
statusOf l
  | isJust l.outcome = Finished
  | l.refused /= "" = Refused
  | l.abandoned /= "" = Abandoned
  | l.started = InFlight
  | l.waited > 0.0 = Waiting
  | otherwise = Pending

type SeenGrade = { g :: Grade, revision :: Int }

type RunState =
  { run :: String
  , variant :: Variant
  , revision :: Int -- the scope revision the observations before it belong to
  , decisions :: Array Decision
  , candidates :: Array { sha :: String, change :: CandidateChange }
  , requests :: Array Launch
  , grades :: Array SeenGrade
  , coached :: Array Int
  , accepted :: Maybe Grade
  , invalidated :: Array Grade -- acceptances a scope change took away
  , carried :: Array String -- heads after the accepted one whose change is prose alone
  , awaiting :: Array String -- requests whose outcome is unknown
  , paused :: Maybe String -- the rule that paused the run
  }

initial :: RunState
initial =
  { run: ""
  , variant: FullGraded
  , revision: 1
  , decisions: []
  , candidates: []
  , requests: []
  , grades: []
  , coached: []
  , accepted: Nothing
  , invalidated: []
  , carried: []
  , awaiting: []
  , paused: Nothing
  }

hasCommand :: Action -> Array Command -> Boolean
hasCommand a cs = any (\c -> c.action == a) cs

-- What the policy said of a request when more than one rule spoke: a refusal
-- over a hold, a hold over an allowance.
decisionOf :: Array Command -> Maybe Action
decisionOf cs
  | hasCommand Deny cs = Just Deny
  | hasCommand Hold cs = Just Hold
  | hasCommand Allow cs = Just Allow
  | otherwise = Nothing

firstRule :: Action -> Array Command -> Maybe String
firstRule a cs = case find (\c -> c.action == a) cs of
  Just c -> Just c.rule
  Nothing -> Nothing

emptyLaunch :: String -> CheckKind -> String -> String -> Maybe Action -> Launch
emptyLaunch request check sha at decision =
  { request
  , check
  , sha
  , at
  , decision
  , refused: ""
  , abandoned: ""
  , started: false
  , waited: 0.0
  , waitResult: ""
  , outcome: Nothing
  , seconds: 0.0
  , passed: 0
  , failed: 0
  }

editRequest :: String -> (Launch -> Launch) -> Array Launch -> Array Launch
editRequest request f = map (\l -> if l.request == request then f l else l)

findRequest :: RunState -> String -> Maybe Launch
findRequest s request = find (\l -> l.request == request) s.requests

findDecision :: RunState -> Subject -> String -> Maybe Decision
findDecision s subject about = find (\d -> d.subject == subject && d.about == about) s.decisions

-- A scope change names its decision by id.
findDecisionWithId :: RunState -> Subject -> String -> Maybe Decision
findDecisionWithId s subject idText =
  find (\d -> d.subject == subject && d.id == idText) s.decisions

step :: Policy -> Array Command -> Entry -> RunState -> RunState
step p cmds { at, o } s = withPause (fold o)
  where
  resumed = case o of
    DecisionRecorded d | d.subject == Resume -> s.paused == Just d.about
    _ -> false
  paused = case firstRule Pause cmds of
    Just rule -> Just rule
    Nothing ->
      if resumed then Nothing
      else s.paused
  withPause r = r { paused = paused }

  fold (RunStarted { run, variant }) = s { run = run, variant = variant }
  fold (DecisionRecorded d) = s { decisions = s.decisions <> [ d ] }
  -- A scope change versions the criteria and invalidates what depended on them:
  -- an acceptance before it accepts nothing after it (RFC-056 §3).
  fold (ScopeChanged { revision }) = s
    { revision = revision
    , accepted = Nothing
    , invalidated = case s.accepted of
        Just g -> s.invalidated <> [ g ]
        Nothing -> s.invalidated
    }
  fold (PolicyChanged _) = s
  fold (CandidateRecorded { sha, change }) = s
    { candidates = s.candidates <> [ { sha: sha, change: change } ]
    , carried =
        if isJust s.accepted && change == ProseChanged then s.carried <> [ sha ]
        else s.carried
    }
  fold (CheckRequested { request, check, sha }) =
    if isJust (findRequest s request) then s
    else onRequests (\rs -> rs <> [ emptyLaunch request check sha at (decisionOf cmds) ]) s
  fold (CheckRefused { request, by }) = onRequests (editRequest request (\l -> l { refused = by })) s
  fold (CheckAbandoned { request, by }) = onRequests (editRequest request (\l -> l { abandoned = by })) s
  fold (CheckStarted { request }) = onRequests (editRequest request (\l -> l { started = true })) s
  fold (CheckWaited { request, seconds, result }) = onRequests
    (editRequest request (\l -> l { waited = l.waited + seconds, waitResult = result })) s
  fold (CheckFinished { request, outcome, seconds, passed, failed }) = onRequests
    ( editRequest request
        (\l -> l { outcome = Just outcome, seconds = l.seconds + seconds, passed = passed, failed = failed })
    )
    (if unknown then s { awaiting = s.awaiting <> [ request ] } else s)
    where
    unknown = case outcome of
      Unknown _ -> true
      _ -> false
  fold (CoachRecorded { round }) = s { coached = s.coached <> [ round ] }
  fold (GradeRecorded g) = s
    { grades = s.grades <> [ { g: g, revision: s.revision } ]
    , accepted = if isNothing s.paused && eligible p g then Just g else s.accepted
    }
  fold (EvidenceReviewed _) = s
  fold (Reconciled { about }) = s { awaiting = filter (\i -> about /= "" && i /= about) s.awaiting }

  onRequests f = \st -> st { requests = f st.requests }
