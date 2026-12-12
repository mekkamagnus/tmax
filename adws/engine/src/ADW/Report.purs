-- ADW.Report — what the replay prints: text for a person, JSON for a program.
-- Pure. The first lines say that nothing happened, and on what basis.
module ADW.Report (reportText, reportJson) where

import Prelude

import Data.Argonaut.Core (Json, fromArray, fromBoolean, fromNumber, fromObject, fromString, jsonNull, stringifyWithIndent)
import Data.Array (concatMap, filter, length)

import Data.Foldable (sum)
import Data.Int (round, toNumber)
import Data.Maybe (Maybe(..))
import Data.String (length) as Str
import Data.String.Common (joinWith)
import Foreign.Object (fromHomogeneous)
import Type.Row.Homogeneous (class Homogeneous)

import ADW.Command (Action(..), actionName)
import ADW.Event (subjectName)
import ADW.Policy (Policy)
import ADW.Replay (Basis(..), Intervention, Result, Violation, basisName)
import ADW.Recording (Recording)
import ADW.State (Launch, LaunchStatus(..), RunState, SeenGrade, statusOf)
import ADW.Workflow (CheckKind(..), CheckOutcome(..), Verdict(..), checkName, outcomeName, variantName)

type Tally =
  { denied :: Array Launch -- started although the policy would deny the request
  , held :: Array Launch -- started although the policy would hold the request
  , allowed :: Array Launch -- started with an allowance
  , unknown :: Array Launch -- no verdict: a reconciliation is required
  , never :: Array Launch -- waited and never started
  , refused :: Array Launch -- refused before a start
  }

tally :: Array Launch -> Tally
tally ls =
  { denied: keep (\l -> l.decision == Just Deny && l.started)
  , held: keep (\l -> l.decision == Just Hold && l.started)
  , allowed: keep (\l -> l.decision == Just Allow && l.started)
  , unknown: keep (\l -> case l.outcome of
      Just (Unknown _) -> true
      _ -> false)
  , never: keep (\l -> statusOf l == Abandoned)
  , refused: keep (\l -> l.refused /= "")
  }
  where
  keep f = filter f ls

-- Every request the table shows: the two full checks and the baseline diagnostic.
tableRows :: RunState -> Array Launch
tableRows s = filter (\l -> l.check /= FocusedTests && l.check /= Typecheck) s.requests

fullChecks :: RunState -> Array Launch
fullChecks s = filter (\l -> l.check == UnitSuite || l.check == E2eSweep) s.requests

-- Two decimals: the logs give hundredths, and a sum of them is printed as it is.
secs :: Number -> String
secs n = show (toNumber (round (n * 100.0)) / 100.0)

secondsOf :: Array Launch -> Number
secondsOf ls = sum (map (\l -> l.seconds) ls)

unmetOf :: SeenGrade -> Int
unmetOf x = length (filter (\c -> c.verdict == NotMet) x.g.criteria)

pad :: Int -> String -> String
pad n s
  | Str.length s >= n = s
  | otherwise = s <> spaces (n - Str.length s)
  where
  spaces 0 = ""
  spaces k = " " <> spaces (k - 1)

count :: Array Launch -> String
count ls = show (length ls)

reportText :: Policy -> Recording -> Result -> String
reportText p rec r = joinWith "\n"
  ( header
      <> map roundLine r.state.grades
      <> [ "" ]
      <> [ "Decisions on record:" ]
      <> map decisionLine r.state.decisions
      <> [ "" ]
      <> [ "Interventions (" <> count' r.interventions <> "): what the policy WOULD do. Nothing was done. The number is the observation." ]
      <> map interventionLine r.interventions
      <> [ "" ]
      <> [ "Full checks as recorded (a request is not a start; a wait is not a launch):" ]
      <> [ "  " <> joinWith "  " [ pad 15 "request", pad 15 "check", pad 10 "head", pad 7 "policy", pad 9 "started", pad 22 "outcome", "worker s" ] ]
      <> map launchLine (tableRows r.state)
      <> [ "" ]
      <> repeated
      <> [ "" ]
      <> [ "Unknowns of the record (kept, not filled):" ]
      <> map (\u -> "  - " <> u) rec.unknowns
      <> [ "" ]
      <> theEnd
  )
  where
  count' xs = show (length xs)
  header =
    [ "adw-replay — RFC-056 phase 1, policy " <> p.version <> ". READ-ONLY REPLAY."
    , "Nothing here happened: no worker was started, and nothing was allowed, denied or held in fact."
    , case r.basis of
        Observed -> "basis: OBSERVED — the record of a run; every observation names the file it was read from."
        Synthetic -> "basis: SYNTHETIC — not the record of any run; it shows what the policy would do."
    , "run: " <> r.state.run <> " (" <> variantName r.state.variant <> "), scope revision " <> show r.state.revision
        <> "; " <> show (length rec.entries) <> " observations."
    , "note of the record: " <> rec.note
    , ""
    , "Rounds as recorded:"
    , "  " <> joinWith "  " [ pad 6 "round", pad 10 "head", pad 12 "grader", pad 6 "score", pad 6 "H M L", "not met" ]
    ]
  roundLine x = "  " <> joinWith "  "
    [ pad 6 (show x.g.round)
    , pad 10 x.g.sha
    , pad 12 x.g.grader
    , pad 6 (show x.g.score)
    , pad 6 (show x.g.high <> " " <> show x.g.medium <> " " <> show x.g.low)
    , show (unmetOf x)
    ]
  decisionLine d = "  " <> d.id <> " by " <> d.by <> ": " <> subjectName d.subject <> " " <> d.about <> " — " <> d.text
  interventionLine i =
    "  " <> pad 5 (show i.seq <> ".")
      <> pad 21 (if i.at == "" then "(time not recorded)" else i.at)
      <> " [" <> actionName i.action <> "] " <> i.rule <> " — " <> i.subject <> ": " <> i.reason
      <> joinWith "" (map (\d -> "\n        - " <> d) i.detail)
  said l = case l.decision of
    Just a -> actionName a
    Nothing -> "-"
  outcome l = case statusOf l of
    Pending -> "pending: no start"
    Refused -> "refused before start"
    Waiting -> "waiting: no start yet"
    Abandoned -> "waited, then given up: no start"
    InFlight -> "in flight: no end"
    Finished -> case l.outcome of
      Just o -> "ended " <> outcomeName o <> " " <> show l.passed <> "/" <> show l.failed
      Nothing -> "ended"
  launchLine l = "  " <> joinWith "  "
    [ pad 15 l.request
    , pad 15 (checkName l.check)
    , pad 10 l.sha
    , pad 7 (said l)
    , pad 9 (if l.started then "yes" else "no")
    , pad 22 (outcome l)
    , secs l.seconds
    ]
  kinds = [ UnitSuite, E2eSweep ]
  lsOf c = filter (\l -> l.check == c) (fullChecks r.state)
  line label ls = "    " <> pad 52 label <> count ls <> (if length ls > 0 then "  (" <> secs (secondsOf ls) <> " s)" else "")
  perCheck c =
    let
      ls = lsOf c

      t = tally ls
    in
      [ "  " <> checkName c <> ": " <> count ls <> " requests, " <> count (filter (\l -> l.started) ls) <> " started" ]
      <> [ line "started although the policy would DENY" t.denied ]
      <> [ line "started although the policy would HOLD" t.held ]
      <> [ line "started with an allowance" t.allowed ]
      <> [ line "outcome unknown: a reconciliation is required" t.unknown ]
      <> [ line "refused before a start (no launch)" t.refused ]
      <> [ line "waited and never started (wait, no worker minute)" t.never ]
  allT = tally (fullChecks r.state)
  repeated =
    [ "Repeated work — counts read from the record. They are NOT a saving." ]
      <> concatMap perCheck kinds
      <> [ "  In all: " <> count allT.denied <> " launches the policy would have denied (" <> secs (secondsOf allT.denied)
          <> " s of worker time) and " <> count allT.held <> " it would have held (" <> secs (secondsOf allT.held)
          <> " s); " <> count allT.unknown <> " with no verdict (" <> secs (secondsOf allT.unknown) <> " s); "
          <> count allT.never <> " that waited " <> secs (sum (map (\l -> l.waited) allT.never)) <> " s and never started."
        , "  A launch denied is not work avoided: the same check may be needed at the final gate, and a finding an early launch made comes later."
        , "  Token cost: unknown. The logs of an observed recording hold none, and this tool estimates nothing."
        ]
  accepted = case r.state.accepted of
    Just g -> g.sha <> " (round " <> show g.round <> ", score " <> show g.score <> ", " <> g.grader <> "): the only candidate with a final allowance"
    Nothing -> "none"
  theEnd =
    [ "The state at the end of the record:"
    , "  accepted candidate: " <> accepted
    , "  awaiting a reconciliation: " <> (if length r.state.awaiting == 0 then "none" else joinWith ", " r.state.awaiting)
    , "  acceptances a scope change took away: "
        <> (if length r.state.invalidated == 0 then "none"
            else joinWith ", " (map (\g -> "round " <> show g.round <> " (" <> g.sha <> ")") r.state.invalidated))
    , "  paused: " <> (case r.state.paused of
        Just rule -> "yes, by " <> rule
        Nothing -> "no")
    ]
      <> case r.violation of
        Just v -> [ "", "VIOLATION at observation " <> show v.seq <> " (" <> v.observation <> ", " <> v.at <> ", " <> v.source <> "): " <> v.text <> " The replay stopped there." ]
        Nothing -> []

-- -- -- JSON (schema 1)

reportJson :: Policy -> Recording -> Result -> String
reportJson p rec r = stringifyWithIndent 2 (obj
  ({ "tool": fromString "adw-replay"
  , "schema": fromNumber 1.0
  , "readOnly": fromBoolean true
  , "basis": fromString (basisName r.basis)
  , "policy": fromString p.version
  , "run": fromString r.state.run
  , "observations": fromNumber (toNumber (length rec.entries))
  , "interventions": fromArray (map interventionJson r.interventions)
  , "fullChecks": fromArray (map launchJson (fullChecks r.state))
  , "repeatedWork": obj
      ({ "unitOfTime": fromString "seconds read from the logs of launches; not a saving"
      , "deniedThenStarted": launchesJson allT.denied
      , "heldThenStarted": launchesJson allT.held
      , "allowedThenStarted": launchesJson allT.allowed
      , "unknownOutcome": launchesJson allT.unknown
      , "neverStartedAfterWait": waitsJson allT.never
      , "refusedBeforeStart": launchesJson allT.refused
      , "tokenCost": fromString "unknown"
      })
  , "unknowns": fromArray (map fromString rec.unknowns)
  , "endState": obj
      ({ "acceptedCandidate": maybeJson (\g -> fromString g.sha) r.state.accepted
      , "awaitingReconciliation": fromArray (map fromString r.state.awaiting)
      , "acceptancesInvalidatedByScopeChange": fromArray
          (map (\g -> obj ({ "round": fromNumber (toNumber g.round), "head": fromString g.sha })) r.state.invalidated)
      , "pausedBy": maybeJson fromString r.state.paused
      , "scopeRevision": fromNumber (toNumber r.state.revision)
      })
  , "violation": maybeJson violationJson r.violation
  }))
  where
  allT = tally (fullChecks r.state)
  count' ls = fromNumber (toNumber (length ls))
  launchesJson ls = obj
    ({ "count": count' ls
    , "workerSeconds": fromNumber (secondsOf ls)
    , "requests": fromArray (map (\l -> fromString l.request) ls)
    })
  waitsJson ls = obj
    ({ "count": count' ls
    , "waitSeconds": fromNumber (sum (map (\l -> l.waited) ls))
    , "requests": fromArray (map (\l -> fromString l.request) ls)
    })

interventionJson :: Intervention -> Json
interventionJson i = obj
  ({ "seq": fromNumber (toNumber i.seq)
  , "at": fromString i.at
  , "source": fromString i.source
  , "observation": fromString i.observation
  , "action": fromString (actionName i.action)
  , "rule": fromString i.rule
  , "subject": fromString i.subject
  , "reason": fromString i.reason
  , "detail": fromArray (map fromString i.detail)
  })

launchJson :: Launch -> Json
launchJson l = obj
  ({ "request": fromString l.request
  , "check": fromString (checkName l.check)
  , "head": fromString l.sha
  , "policy": maybeJson (fromString <<< actionName) l.decision
  , "started": fromBoolean l.started
  , "refusedBy": fromString l.refused
  , "waitedSeconds": fromNumber l.waited
  , "status": fromString (case statusOf l of
      Pending -> "pending"
      Refused -> "refused"
      Abandoned -> "abandoned"
      Waiting -> "waiting"
      InFlight -> "in-flight"
      Finished -> "finished")
  , "outcome": maybeJson (\o -> fromString (outcomeName o)) l.outcome
  , "workerSeconds": fromNumber l.seconds
  })

violationJson :: Violation -> Json
violationJson v = obj
  ({ "seq": fromNumber (toNumber v.seq)
  , "at": fromString v.at
  , "source": fromString v.source
  , "observation": fromString v.observation
  , "text": fromString v.text
  })

maybeJson :: forall a. (a -> Json) -> Maybe a -> Json
maybeJson f (Just a) = f a
maybeJson _ Nothing = jsonNull

obj :: forall r. Homogeneous r Json => { | r } -> Json
obj r = fromObject (fromHomogeneous r)
