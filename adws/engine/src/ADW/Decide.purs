-- ADW.Decide — the one place that judges an observation.
--   decide :: Policy -> RunState -> Observation -> Either Violation (Array Command)
-- A `Left` says the observation itself cannot stand in the run (RFC-056 §3:
-- reject missing, duplicate or unknown ids). A `Right` holds what the policy
-- proposes; phase 1 prints it and does nothing else.
--
-- Rules, by the section of RFC-056:
--   full-check-before-acceptance   §3 Final checks, §4 "Full suite or sweep requested early"
--   candidate-not-eligible         §3 "A changed candidate after acceptance loses its eligibility"
--   candidate-changed-after-acceptance   §3 "Source or test changes require a new linked candidate"
--   allowance-used                 §4 "Final failures": a new attempt needs a linked reason
--   check-in-flight                §4 "Same eligible check requested twice"
--   scope change                   §3 "A scope change ... invalidates dependent results" (ADW.State)
--   unknown-outcome                §5 "A crash between spawn and receipt is ambiguous"
--   grader-change                  §4 "a grader change requires review"
--   unchanged-candidate, missing-coach, criterion-fails-twice, reopened-criterion   §3 Grade and Coach
--   stuck-grade, round-cap         §4 "Three identical consecutive scores ... or ten valid rounds"
--   score-with-unmet-criterion, score-with-blocking-finding   §3 "A score of 9 with a blocking finding"
--   scope-change-without-decision  §3 "A scope change records the user's decision"
module ADW.Decide (decide) where

import Prelude

import Data.Array ((!!), all, any, concat, concatMap, elem, filter, find, length, nub, sortBy, take, takeEnd)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..), isJust)
import Data.String.Common (joinWith)

import ADW.Command (Action(..), Command, command)
import ADW.Event (CriterionVerdict, Entry, Grade, Observation(..), Subject(..))
import ADW.Policy (Policy)
import ADW.State (LaunchStatus(..), RunState, findDecision, findDecisionWithId, findRequest, statusOf)
import ADW.Workflow (CandidateChange(..), CheckKind(..), CheckOutcome(..), Verdict(..), changeName, checkName, isFullCheck)

decide :: Policy -> RunState -> Entry -> Either String (Array Command)
decide p s { at, o } = case o of
  RunStarted _ -> Right []
  DecisionRecorded _ -> Right []
  ScopeChanged { revision, added, decision } -> Right
    [ case findDecisionWithId s Scope decision of
        Just d ->
          command Note "scope-change" ("scope revision " <> show revision)
            ( "the scope is revision " <> show revision <> " and adds criterion " <> showIds added
                <> ": the decision " <> d.id <> " is on record (" <> d.text <> ")"
            )
        Nothing ->
          command Hold "scope-change-without-decision" ("scope revision " <> show revision)
            ( "the scope changed to revision " <> show revision <> " and adds criterion " <> showIds added
                <> ", and the decision " <> decision <> " is NOT on record: the run waits for it"
            )
    ]
  PolicyChanged { text } -> Right
    [ command Note "policy-change" "the rules of the loop" ("the rules changed in the middle of the run: " <> text) ]
  CandidateRecorded { sha, change } -> Right (candidateCommands s sha change)
  CheckRequested { request, check, sha } -> Right
    (if isJust (findRequest s request) then [] else requestCommands p s request check sha)
  CheckRefused { request, by } -> Right
    [ command Note "refused-before-start" request
        ("refused before a start by " <> by <> ": no launch, no worker minute")
    ]
  CheckAbandoned { request, by } -> Right
    [ command Note "abandoned-wait" request
        ("given up after its wait by " <> by <> ": no launch, no worker minute, nothing in flight")
    ]
  CheckStarted { request } -> Right $ case findRequest s request >>= _.decision of
    Just Deny -> [ command Note "started-anyway" request "a launch started although the policy would DENY the request" ]
    Just Hold -> [ command Note "started-anyway" request "a launch started although the policy would HOLD the request" ]
    _ -> []
  CheckWaited { request, seconds, result } -> Right
    [ command Note "wait-not-launch" request
        ("waited " <> show seconds <> " s and " <> result <> ": a wait, not a launch; no worker minute")
    ]
  CheckFinished { request, outcome, seconds } -> Right $ case outcome of
    Unknown _ ->
      [ command Require "unknown-outcome" request
          ( "the outcome is UNKNOWN after " <> show seconds
              <> " s: it requires a reconciliation; every full check asked later is held until one is recorded"
          )
      ]
    _ -> []
  CoachRecorded _ -> Right []
  GradeRecorded g -> decideGrade p s at g
  EvidenceReviewed _ -> Right []
  Reconciled { about, text } -> Right
    [ command Note "reconciled" about ("the unknown outcome is reconciled: " <> text) ]
  where
  showIds added = joinWith ", " (map (\i -> show i) added)

-- -- -- a request for a check

requestCommands :: Policy -> RunState -> String -> CheckKind -> String -> Array Command
requestCommands p s request check sha =
  if check == BaselineSuite then
    [ command Allow "baseline-diagnostic" request
        "the unit suite on a clean base: a diagnostic run with its own allowance, not a full check of the candidate"
    ]
  else if not (isFullCheck check) then
    [ command Allow "focused-check" request
        "a focused check: outside the final gate these are the checks offered"
    ]
  else if length blockers == 0 then [ allowance p s request check sha ]
  else blockers
  where
  what = checkName check <> " on " <> sha
  -- A pause is the one thing to say: nothing else is judged until it ends.
  blockers = case s.paused of
    Just _ -> pausedBlocker s request what
    Nothing -> awaitingBlockers s request what <> acceptanceBlockers p s request check sha

pausedBlocker :: RunState -> String -> String -> Array Command
pausedBlocker s request what = case s.paused of
  Just rule ->
    [ command Hold "paused" request
        (what <> ": the run is paused (" <> rule <> "); only a recorded user decision resumes it")
    ]
  Nothing -> []

-- An outcome that is unknown is neither a pass nor a failure: it is reconciled first.
awaitingBlockers :: RunState -> String -> String -> Array Command
awaitingBlockers s request what =
  if length s.awaiting == 0 then []
  else
    [ command Hold "unknown-outcome" request
        (what <> ": held until the outcome of " <> joinWith ", " s.awaiting <> " is reconciled")
    ]

acceptanceBlockers :: Policy -> RunState -> String -> CheckKind -> String -> Array Command
acceptanceBlockers p s request check sha = case s.accepted of
  Nothing ->
    [ command Deny "full-check-before-acceptance" request
        (what <> ": refused before any spawn; " <> bestSoFar p s)
    ]
  Just g ->
    (if sha /= g.sha && not (disposed s sha) then
      [ command Hold "candidate-not-eligible" request
          ( what <> ": the accepted candidate is " <> g.sha <> " (round " <> show g.round
              <> "); " <> sha <> " is another candidate: the eligibility is never inferred"
          )
      ]
      else [])
      <> (if not (renewed s request) && finished s check sha then
        [ command Hold "allowance-used" request
            ( what <> ": its allowance of " <> show p.finalAllowance
                <> " is used; a new attempt needs a linked reason and a renewed allowance"
            )
        ]
        else [])
      <> (if length (inFlight s check sha request) > 0 then
        [ command Hold "check-in-flight" request
            ( what <> ": the same check is already asked for and not ended ("
                <> joinWith ", " (inFlight s check sha request)
                <> "): the request joins it; a second launch is not started"
            )
        ]
        else [])
  where
  what = checkName check <> " on " <> sha

-- The one allowance of a full check on an eligible candidate.
allowance :: Policy -> RunState -> String -> CheckKind -> String -> Command
allowance p s request check sha = case s.accepted of
  Nothing ->
    command Deny "full-check-before-acceptance" request
      (checkName check <> " on " <> sha <> ": refused before any spawn; " <> bestSoFar p s)
  Just g ->
    command Allow rule request
      ( checkName check <> " on " <> sha <> ": one allowance on the "
          <> (if rule == "final-allowance" then "accepted" else "disposed")
          <> " candidate (graded at round " <> show g.round <> ")"
      )
    where
    rule =
      if g.sha == sha then "final-allowance"
      else "final-allowance-by-disposition"

-- What carries from the accepted candidate to `sha`: a disposition on record,
-- or a change of prose alone (RFC-056 §3: prose is regenerated without another
-- code grade).
disposed :: RunState -> String -> Boolean
disposed s sha = isJust (findDecision s CandidateDisposition sha) || elem sha s.carried

-- The allowance is used when a launch of that check on that candidate has an end.
finished :: RunState -> CheckKind -> String -> Boolean
finished s check sha = any (\l -> l.check == check && l.sha == sha && statusOf l == Finished) s.requests

-- The requests of that check on that candidate that are pending, waiting or in
-- flight (none refused, none finished): a second request joins them.
inFlight :: RunState -> CheckKind -> String -> String -> Array String
inFlight s check sha request = map (_.request)
  (filter (\l -> l.request /= request && l.check == check && l.sha == sha && statusOf l /= Finished && statusOf l /= Refused && statusOf l /= Abandoned) s.requests)

renewed :: RunState -> String -> Boolean
renewed s request = isJust (findDecision s Renewal request)

bestSoFar :: Policy -> RunState -> String
bestSoFar p s = case take 1 (sortBy (\a b -> compare b.g.score a.g.score) s.grades) of
  [ x ] ->
    "the best score so far is " <> show x.g.score <> " of 10 at round " <> show x.g.round <> " on "
      <> x.g.sha <> ", and the bar is " <> show p.bar
  _ -> "no round is graded yet, and the bar is " <> show p.bar

-- -- -- a candidate after acceptance

candidateCommands :: RunState -> String -> CandidateChange -> Array Command
candidateCommands s sha change = case s.accepted of
  Nothing -> []
  Just g ->
    if sha == g.sha then []
    else if change == ProseChanged then
      [ command Note "prose-only-change" sha
          ( "prose changed after the grade of round " <> show g.round <> " (" <> g.sha
              <> "): the eligibility carries to " <> sha <> "; no code grade and no disposition are needed"
          )
      ]
    else if isJust (findDecision s CandidateDisposition sha) then
      [ command Note "candidate-changed-after-acceptance" sha
          ( changeName change <> " after the grade of round " <> show g.round <> " (" <> g.sha
              <> "); the disposition on record carries to " <> sha
          )
      ]
    else
      [ command Require "candidate-changed-after-acceptance" sha
          ( changeName change <> " after the grade of round " <> show g.round <> " (" <> g.sha
              <> "): the verdict was given to that candidate; a new linked candidate and an explicit disposition of the prior acceptance are required, and no full check is allowed until they are on record"
          )
      ]

-- -- -- a grade

decideGrade :: Policy -> RunState -> String -> Grade -> Either String (Array Command)
decideGrade p s at g = validate at s g $> concat
  [ pausedNote
  , graderNote
  , candidateNote
  , coachNote
  , concatMap (criterionNote s subject) (filter (\c -> c.verdict == NotMet) g.criteria)
  , resultNote p s g subject
  ]
  where
  subject = "grade of round " <> show g.round
  previous = case s.grades of
    [] -> Nothing
    xs -> xs !! (length xs - 1)
  pausedNote = case s.paused of
    Just rule ->
      [ command Hold "paused" subject
          ("the run is paused (" <> rule <> "): a grade made now is held; only a recorded user decision resumes it")
      ]
    Nothing -> []
  graderNote = case previous of
    Nothing -> []
    Just x ->
      if x.g.grader == g.grader then []
      -- The decision names the grader that stands in: it covers the change to
      -- it and the return to the first grader.
      else case find (\d -> d.subject == GraderFallback && (d.about == x.g.grader || d.about == g.grader)) s.decisions of
        Just d ->
          [ command Note "grader-change" subject
              ( "the grader changed from " <> x.g.grader <> " to " <> g.grader
                  <> "; the decision " <> d.id <> " is on record (" <> d.text <> ")"
              )
          ]
        Nothing ->
          [ command Hold "grader-change" subject
              ( "the grader changed from " <> x.g.grader <> " to " <> g.grader
                  <> "; a change of grader requires a decision on record, and none is"
              )
          ]
  candidateNote = case previous of
    Just x | x.g.sha == g.sha ->
      [ command Require "unchanged-candidate" subject
          ( "the candidate " <> g.sha <> " was already graded at round " <> show x.g.round
              <> ": an unchanged candidate with unchanged unresolved findings cannot enter another grade"
          )
      ]
    _ -> []
  coachNote = case previous of
    Just x | x.g.score < p.bar && not (elem x.g.round s.coached) ->
      [ command Require "missing-coach" subject
          ( "round " <> show x.g.round <> " scored " <> show x.g.score
              <> ", under the bar, and has no coach on record: below the bar a coach result is required before a fix and another grade"
          )
      ]
    _ -> []

verdictOf :: Int -> Grade -> Maybe Verdict
verdictOf cid g = case find (\c -> c.id == cid) g.criteria of
  Just c -> Just c.verdict
  Nothing -> Nothing

-- A criterion NOT MET that was NOT MET before in the same scope revision makes
-- the coach compare every location of the class; one that was MET before is reopened.
criterionNote :: RunState -> String -> CriterionVerdict -> Array Command
criterionNote s subject c =
  (if any (\x -> x.revision == s.revision && verdictOf c.id x.g == Just NotMet) s.grades then
    [ command Require "criterion-fails-twice" subject
        ( "criterion " <> show c.id <> " is NOT MET and was NOT MET before in scope revision " <> show s.revision
            <> ": the coach compares every location of this class against the inventory, and a regression test must fail on the candidate before"
        )
    ]
    else [])
    <> (if any (\x -> verdictOf c.id x.g == Just Met) s.grades then
      [ command Require "reopened-criterion" subject
          ( "criterion " <> show c.id <> " is NOT MET and was MET at a round before: it is reopened, and its regression test joins every remaining focused run"
          )
      ]
      else [])

unmetOf :: Grade -> Int
unmetOf g = length (filter (\c -> c.verdict == NotMet) g.criteria)

-- This many identical scores under the bar, this round included.
stuckScore :: Policy -> RunState -> Grade -> Boolean
stuckScore p s g = length tailScores == p.identicalScores && all (\x -> x == g.score) tailScores
  where
  tailScores = takeEnd p.identicalScores (map (\x -> x.g.score) s.grades <> [ g.score ])

resultNote :: Policy -> RunState -> Grade -> String -> Array Command
resultNote p s g subject
  | isJust s.accepted =
      [ command Pause "grade-after-acceptance" subject
          "a candidate is already accepted: grading stops at the first eligible grade"
      ]
  | g.score >= p.bar && unmetOf g > 0 =
      [ command Pause "score-with-unmet-criterion" subject
          ( "the score " <> show g.score <> " reaches the bar with " <> show (unmetOf g)
              <> " criteria NOT MET: inconsistent; stop for adjudication"
          )
      ]
  | g.score >= p.bar && g.high > 0 =
      [ command Pause "score-with-blocking-finding" subject
          ( "the score " <> show g.score <> " reaches the bar with " <> show g.high
              <> " HIGH findings: inconsistent; stop for adjudication"
          )
      ]
  | g.score >= p.bar =
      [ command Note "accepted" subject
          ( "the candidate " <> g.sha <> " is accepted: score " <> show g.score
              <> ", no criterion NOT MET, no HIGH finding; grading stops here"
          )
      ]
  | stuckScore p s g =
      [ command Pause "stuck-grade" subject
          ( show p.identicalScores <> " identical scores under the bar (" <> show g.score
              <> "): pause with the score history, the outstanding findings and the spend; only a recorded user decision resumes"
          )
      ]
  | g.round >= p.maxRounds =
      [ command Pause "round-cap" subject
          (show g.round <> " rounds without acceptance: pause; only a recorded user decision resumes")
      ]
  | otherwise = []

-- An observation that cannot stand in the run stops the replay.
validate :: String -> RunState -> Grade -> Either String Grade
validate at s g
  | g.score < 0.0 || g.score > 10.0 = Left (whereMsg at g <> "the score " <> show g.score <> " is not between 0 and 10")
  | any (\x -> x.g.round >= g.round) s.grades = Left (whereMsg at g <> "its round is not after the last round on record")
  | not (any (\c -> c.sha == g.sha) s.candidates) = Left (whereMsg at g <> "no candidate is recorded with the head " <> g.sha)
  | length (map (\c -> c.id) g.criteria) /= length (nub (map (\c -> c.id) g.criteria)) = Left (whereMsg at g <> "a criterion id is there twice")
  | otherwise = Right g

whereMsg :: String -> Grade -> String
whereMsg at g = "grade of round " <> show g.round <> " at " <> at <> ": "
