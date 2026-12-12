-- Test.ADW.Issue452 — the record of #452 as the file holds it (observed), and
-- what a SYNTHETIC recording made from it shows. The observed cases assert what
-- the policy would have said; the synthetic cases assert what it says when a
-- hypothetical decision is added. The two are never mixed: a synthetic case
-- says so in its name.
module Test.ADW.Issue452 (cases) where

import Prelude

import Data.Array (filter, foldl, length, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Data.Number (abs)
import Data.String (contains)
import Data.String.Pattern (Pattern(..))
import Effect (Effect)
import Node.Encoding (Encoding(UTF8))
import Node.FS.Sync (readTextFile)

import ADW.Command (Action(..))
import ADW.Event (Entry, Observation(..), Subject(..))
import ADW.Policy (Policy, policy)
import ADW.Replay (Result, replay)
import ADW.Recording (Recording)
import ADW.Report (reportJson, reportText)
import ADW.State (Launch, LaunchStatus(..), statusOf)
import ADW.Workflow (CheckKind(..), isFullCheck)
import Test.ADW.Fixture (fixture, issue452, replayRecording, requestIs, ruleOfRequest, syntheticWith)
import Test.Support (Case, describe, expectEq, expectNothing, expectTrue, failWith, it)

-- The observed record, read from the file.
load :: (Recording -> Effect Unit) -> Effect Unit
load check = do
  text <- readTextFile UTF8 fixture
  case issue452 text of
    Left why -> failWith ("the fixture is refused: " <> why)
    Right rec -> check rec

textOf :: Policy -> Recording -> String
textOf p rec = reportText p rec (replay p rec.basis rec.entries)

jsonOf :: Policy -> Recording -> String
jsonOf p rec = reportJson p rec (replay p rec.basis rec.entries)

has :: String -> String -> Boolean
has needle hay = contains (Pattern needle) hay

-- The full checks the policy would allow, in the order of their requests.
allowedFull :: Result -> Array String
allowedFull r = map (_.request)
  (filter (\l -> isFullCheck l.check && l.decision == Just Allow) r.state.requests)

countAction :: Result -> Action -> String -> Int
countAction r action rule = length (filter (\i -> i.rule == rule && i.action == action) r.interventions)

requestsOf :: CheckKind -> Result -> Array Launch
requestsOf check r = filter (\l -> l.check == check) r.state.requests

statusIn :: Result -> String -> Maybe LaunchStatus
statusIn r request = map statusOf (findIn (\l -> l.request == request) r.state.requests)

findIn :: forall a. (a -> Boolean) -> Array a -> Maybe a
findIn p xs = go xs
  where
  go xs' = case uncons xs' of
    Nothing -> Nothing
    Just { head: y, tail: rest } ->
      if p y then Just y
      else go rest

isRequest :: String -> Entry -> Boolean
isRequest request entry = case entry.o of
  CheckRequested { request: q } -> q == request
  _ -> false

isDecision :: String -> Entry -> Boolean
isDecision idText entry = case entry.o of
  DecisionRecorded d -> d.id == idText
  _ -> false

-- The worker seconds of the launches that started although the policy would deny.
deniedSeconds :: Result -> Number
deniedSeconds r = foldl add 0.0 r.state.requests
  where
  add acc l =
    if l.decision == Just Deny && l.started then acc + l.seconds
    else acc

disposition :: String -> Observation
disposition sha = DecisionRecorded
  { id: "hypothetical-disposition", by: "a test", subject: CandidateDisposition, about: sha, text: "hypothetical" }

cases :: Array Case
cases =
  describe "the observed record of #452"
    [ it "replays whole: 61 observations, no violation"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "observations" 61 (length rec.entries)
          expectNothing "violation" r.violation))
    , it "the three early unit suites are DENIED, and so is the request the wrapper refused"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "unit-1, unit-3, unit-4" [ Just Deny, Just Deny, Just Deny ]
            (map (requestIs r.state) [ "unit-1", "unit-3", "unit-4" ])
          expectEq "unit-2" (Just Deny) (requestIs r.state "unit-2")
          expectEq "the rule" [ "full-check-before-acceptance" ] (ruleOfRequest r "unit-3")))
    , it "no full check on the head after the 9 is allowed: round 6 graded d2932a41 and nothing carries to 535bfeaf"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "allowed full checks" [] (allowedFull r)
          expectEq "accepted" (Just "d2932a41") (map (_.sha) r.state.accepted)
          expectEq "why unit-5 is held" [ "candidate-not-eligible" ] (ruleOfRequest r "unit-5")))
    , it "the change of tests after the 9 is named as needing a disposition"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "the rule" 1 (countAction r Require "candidate-changed-after-acceptance")))
    , it "the change of grader has the decision of 2026-12-10 on record: a NOTE, there and back"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "NOTE" 2 (countAction r Note "grader-change")
          expectEq "HOLD" 0 (countAction r Hold "grader-change")))
    , it "without that decision the change of grader is a HOLD"
        (load (\rec -> do
          let
            without = rec { entries = filter (\e -> not (isDecision "word-2026-12-10-grader" e)) rec.entries }

            r = replay policy without.basis without.entries
          expectEq "HOLD" 2 (countAction r Hold "grader-change")))
    , it "requests and starts are kept apart: the unit suite was asked for 5 times, started 4, refused once"
        (load (\rec -> do
          let
            r = replayRecording rec

            unit = requestsOf UnitSuite r

            sweep = requestsOf E2eSweep r
          expectEq "unit: requests" 5 (length unit)
          expectEq "unit: started" 4 (length (filter (_.started) unit))
          expectEq "unit: refused" 1 (length (filter (\l -> statusOf l == Refused) unit))
          expectEq "sweep: requests" 6 (length sweep)
          expectEq "sweep: started" 5 (length (filter (_.started) sweep))))
    , it "a wait is not a launch: sweep-5 waited 6000 s, was given up and never started"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "status" (Just Abandoned) (statusIn r "sweep-5")
          expectEq "waited" 6000.0 (foldl (\a l -> a + l.waited) 0.0 (requestsOf E2eSweep r))
          expectEq "waited and never started" [ "sweep-5" ]
            (map (_.request) (filter (\l -> not l.started && l.waited > 0.0) r.state.requests))))
    , it "an outcome that is unknown requires a reconciliation, and holds the sweeps asked later"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "awaiting" [ "sweep-4" ] r.state.awaiting
          expectEq "sweep-4 is Finished, not a failure" (Just Finished) (statusIn r "sweep-4")
          expectTrue "sweep-5 is held for it" (contains (Pattern "unknown-outcome") (showRules r "sweep-5"))
          expectTrue "sweep-6 is held for it" (contains (Pattern "unknown-outcome") (showRules r "sweep-6"))))
    , it "the baseline run on a clean export of main is a diagnostic with its own allowance"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "baseline-1" (Just Allow) (requestIs r.state "baseline-1")
          expectEq "its rule" [ "baseline-diagnostic" ] (ruleOfRequest r "baseline-1")))
    , it "the scope decision of 2026-12-11 is on record and the scope is revision 2"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "revision" 2 r.state.revision
          expectEq "NOTE" 1 (countAction r Note "scope-change")
          expectEq "HOLD" 0 (countAction r Hold "scope-change-without-decision")))
    , it "a criterion NOT MET twice in a scope is a class for the coach; one MET then NOT MET is reopened"
        (load (\rec -> do
          let
            r = replayRecording rec
          expectEq "criterion-fails-twice: 15 at round 2, 14 at round 3, 9, 14 and 19 at round 5" 5
            (countAction r Require "criterion-fails-twice")
          expectEq "reopened-criterion: 11 at round 2; 14 at rounds 3, 4, 5; 9 at rounds 4, 5" 6
            (countAction r Require "reopened-criterion")))
    , it "the report says that it is read-only, on what basis, and that its counts are not a saving"
        (load (\rec -> do
          let
            text = textOf policy rec
          expectTrue "read-only" (has "READ-ONLY REPLAY" text)
          expectTrue "nothing happened" (has "Nothing here happened: no worker was started" text)
          expectTrue "basis" (has "basis: OBSERVED" text)
          expectTrue "not a saving" (has "They are NOT a saving" text)
          expectTrue "tokens unknown" (has "Token cost: unknown" text)
          expectTrue "the accepted head" (has "accepted candidate: d2932a41 (round 6" text)))
    , it "the worker seconds of the launches it would have denied are those of the logs"
        (load (\rec -> do
          let
            r = replayRecording rec

            got = deniedSeconds r
          expectTrue ("2967.88 = 684.33 + 662.53 + 656.02 + 321 + 319 + 325, got " <> show got)
            (abs (got - 2967.88) < 0.001)))
    , it "the JSON names the tool, its schema, the basis and that it is read-only"
        (load (\rec -> do
          let
            json = jsonOf policy rec
          expectTrue "tool" (has "\"tool\": \"adw-replay\"" json)
          expectTrue "schema" (has "\"schema\": 1" json)
          expectTrue "basis" (has "\"basis\": \"observed\"" json)
          expectTrue "read-only" (has "\"readOnly\": true" json)
          expectTrue "no allowance" (has "\"allowedThenStarted\": {\n      \"count\": 0" json)))
    ]
  <> describe "a SYNTHETIC recording made from the record of #452"
    [ it "with a hypothetical disposition of 535bfeaf, that head alone receives an allowance"
        (load (\rec -> do
          let
            syn = syntheticWith (isRequest "unit-5") [ disposition "535bfeaf" ] rec

            r = replay policy syn.basis syn.entries
          expectEq "allowed" [ "unit-5", "sweep-4" ] (allowedFull r)
          expectEq "by disposition" [ "final-allowance-by-disposition" ] (ruleOfRequest r "unit-5")
          expectEq "the early suites are still denied"
            [ Just Deny, Just Deny, Just Deny ]
            (map (requestIs r.state) [ "unit-1", "unit-3", "unit-4" ])
          expectEq "the accepted head is the one graded" (Just "d2932a41") (map (_.sha) r.state.accepted)
          expectTrue "the text says synthetic" (has "basis: SYNTHETIC" (textOf policy syn))
          expectTrue "the JSON says synthetic" (has "\"basis\": \"synthetic\"" (jsonOf policy syn))))
    , it "a disposition about another head allows nothing"
        (load (\rec -> do
          let
            syn = syntheticWith (isRequest "unit-5") [ disposition "00000000" ] rec

            r = replay policy syn.basis syn.entries
          expectEq "allowed" [] (allowedFull r)
          expectEq "unit-5" (Just Hold) (requestIs r.state "unit-5")))
    , it "after an outcome unknown, a new sweep is allowed only with a reconciliation and a renewal on record"
        (load (\rec -> do
          let
            syn = syntheticWith (isRequest "sweep-5")
              [ Reconciled { about: "sweep-4", text: "hypothetical" }
              , disposition "535bfeaf"
              , DecisionRecorded
                  { id: "hypothetical-renewal", by: "a test", subject: Renewal, about: "sweep-6", text: "hypothetical" }
              ]
              rec

            r = replay policy syn.basis syn.entries
          expectEq "sweep-5 has no renewal: HELD" (Just Hold) (requestIs r.state "sweep-5")
          expectEq "sweep-6 is allowed once, and alone: what came before had no disposition" [ "sweep-6" ]
            (allowedFull r)
          expectEq "unit-5, asked before the disposition, is still HELD" (Just Hold) (requestIs r.state "unit-5")))
    ]
  where
  showRules r request = show (ruleOfRequest r request)
