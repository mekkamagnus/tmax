-- Test.ADW.Rules — one rule of ADW.Decide and ADW.State by case, on synthetic
-- streams. An acceptance in these streams is a hypothetical: the recording is
-- synthetic and says so; none of it is an observed event.
module Test.ADW.Rules (cases) where

import Prelude

import Data.Array (concatMap, filter, find, length, mapWithIndex)
import Data.Maybe (Maybe(..), isJust)

import ADW.Command (Action(..))
import ADW.Event (Observation(..), Subject(..))
import ADW.Policy (Policy, policy)
import ADW.Replay (Result, replay)
import ADW.State (LaunchStatus(..), statusOf)
import ADW.Workflow (CandidateChange(..), CheckKind(..), Variant(..), Verdict(..))
import Test.ADW.Fixture (requestIs, ruleOfRequest, saidOf)
import Test.ADW.Streams (base, coached, decision, finish, gradeOf, gradeOk, req, start, synthetic, unknownEnd)
import Test.Support (Case, describe, expectEq, expectNothing, expectTrue, it)

run :: Array Observation -> Result
run = runWith policy

runWith :: Policy -> Array Observation -> Result
runWith p os = replay p rec.basis rec.entries
  where
  rec = synthetic os

statusIn :: Result -> String -> Maybe LaunchStatus
statusIn r request = map statusOf (find (\l -> l.request == request) r.state.requests)

countAction :: Result -> Action -> String -> Int
countAction r action rule = length (filter (\i -> i.rule == rule && i.action == action) r.interventions)

-- Each head is a candidate and a round of `score`; every round but the last has its coach.
rounds :: Number -> Array String -> Array Observation
rounds score = roundsWith score (const NotMet)

roundsWith :: Number -> (Int -> Verdict) -> Array String -> Array Observation
roundsWith score verdict shas = concatMap one (mapWithIndex (\i sha -> { i, sha }) shas)
  where
  one { i, sha } =
    [ CandidateRecorded { sha, change: if i == 0 then FirstCandidate else SourceChanged }
    , GradeRecorded (gradeOf (i + 1) sha score [ { id: 1, verdict: verdict i } ] 0)
    ]
      <> (if i < length shas - 1 then [ coached (i + 1) ] else [])

cases :: Array Case
cases =
  describe "a request for a full check"
    [ it "before any acceptance is DENIED and names what is missing" do
        let
          r = run [ RunStarted { run: "s", variant: FullGraded }, req "u" UnitSuite "a" ]
        expectEq "the decision" (Just Deny) (requestIs r.state "u")
        expectEq "the rule" [ "full-check-before-acceptance" ] (ruleOfRequest r "u")
    , it "a focused check and a baseline run are allowed outside the final gate" do
        let
          r = run [ RunStarted { run: "s", variant: FullGraded }, req "f" FocusedTests "a", req "b" BaselineSuite "base" ]
        expectEq "focused" (Just Allow) (requestIs r.state "f")
        expectEq "baseline" (Just Allow) (requestIs r.state "b")
        expectEq "their rules" [ "focused-check", "baseline-diagnostic" ] (map (_.rule) r.interventions)
    ]
  <> describe "a request while the same check is not ended"
    [ it "a second request while the first is in flight is HELD, never allowed"
        (let
          r = run (base "a" <> [ req "u1" UnitSuite "a", start "u1", req "u2" UnitSuite "a" ])
         in
          do
            expectEq "the first is InFlight" (Just InFlight) (statusIn r "u1")
            expectEq "the decision" (Just Hold) (requestIs r.state "u2")
            expectEq "the rule" [ "check-in-flight" ] (ruleOfRequest r "u2"))
    , it "a second request while the first is pending is HELD"
        (let
          r = run (base "a" <> [ req "u1" UnitSuite "a", req "u2" UnitSuite "a" ])
         in
          do
            expectEq "the first is Pending" (Just Pending) (statusIn r "u1")
            expectEq "the decision" (Just Hold) (requestIs r.state "u2"))
    , it "a second request while the first is waiting is HELD"
        (let
          r = run
            ( base "a"
                <> [ req "u1" UnitSuite "a", CheckWaited { request: "u1", seconds: 30.0, result: "the gate" }, req "u2" UnitSuite "a" ]
            )
         in
          do
            expectEq "the first is Waiting" (Just Waiting) (statusIn r "u1")
            expectEq "the decision" (Just Hold) (requestIs r.state "u2"))
    , it "a request refused before a start does not hold the next one"
        (let
          r = run
            ( base "a"
                <> [ req "u1" UnitSuite "a", CheckRefused { request: "u1", by: "the wrapper" }, req "u2" UnitSuite "a" ]
            )
         in
          do
            expectEq "the first is Refused" (Just Refused) (statusIn r "u1")
            expectEq "the second is ALLOWED" (Just Allow) (requestIs r.state "u2"))
    , it "a request given up after its wait does not hold the next one"
        (let
          r = run
            ( base "a"
                <> [ req "u1" UnitSuite "a", CheckWaited { request: "u1", seconds: 30.0, result: "the gate" }
                  , CheckAbandoned { request: "u1", by: "the launcher" }, req "u2" UnitSuite "a"
                  ]
            )
         in
          do
            expectEq "the first is Abandoned" (Just Abandoned) (statusIn r "u1")
            expectEq "the next is ALLOWED" (Just Allow) (requestIs r.state "u2"))
    , it "after a launch ended the allowance is used and a new one is HELD for a renewal"
        (let
          r = run (base "a" <> [ req "u1" UnitSuite "a", start "u1", finish "u1", req "u2" UnitSuite "a" ])
         in
          do
            expectEq "the first is Finished" (Just Finished) (statusIn r "u1")
            expectEq "the decision" (Just Hold) (requestIs r.state "u2")
            expectEq "the rule" [ "allowance-used" ] (ruleOfRequest r "u2"))
    , it "a renewal on record for that request allows one more"
        (let
          r = run
            ( base "a"
                <> [ req "u1" UnitSuite "a", start "u1", finish "u1", decision "r" Renewal "u2", req "u2" UnitSuite "a" ]
            )
         in
          expectEq "the decision" (Just Allow) (requestIs r.state "u2"))
    ]
  <> describe "an outcome that is unknown"
    [ it "requires a reconciliation and holds every full check asked later"
        (let
          r = run (base "a" <> [ req "s1" E2eSweep "a", start "s1", unknownEnd "s1", req "u" UnitSuite "a" ])
         in
          do
            expectEq "awaiting" [ "s1" ] r.state.awaiting
            expectEq "the later request is HELD" (Just Hold) (requestIs r.state "u")
            expectEq "the rule" [ "unknown-outcome" ] (ruleOfRequest r "u"))
    , it "is Finished with no verdict: not a failure, and never a pass"
        (let
          r = run (base "a" <> [ req "s1" E2eSweep "a", start "s1", unknownEnd "s1", req "s2" E2eSweep "a" ])
         in
          do
            expectEq "the status" (Just Finished) (statusIn r "s1")
            expectEq "only the request made before the end was allowed" [ "s1" ] (saidOf Allow r.state)
            expectEq "the next is held" (Just Hold) (requestIs r.state "s2"))
    , it "a reconciliation on record ends the hold"
        (let
          r = run
            ( base "a"
                <> [ req "s1" E2eSweep "a", start "s1", unknownEnd "s1", Reconciled { about: "s1", text: "found" }
                  , req "u" UnitSuite "a"
                  ]
            )
         in
          do
            expectEq "awaiting" [] r.state.awaiting
            expectEq "the unit suite has its own allowance" (Just Allow) (requestIs r.state "u"))
    ]
  <> describe "a candidate after acceptance"
    [ it "the accepted candidate alone has the allowance"
        (let
          r = run (base "a" <> [ req "u" UnitSuite "a", req "s" E2eSweep "a" ])
         in
          expectEq "allowed" [ "u", "s" ] (saidOf Allow r.state))
    , it "a change of tests after the grade takes the eligibility away: nothing is inferred"
        (let
          r = run (base "a" <> [ CandidateRecorded { sha: "b", change: TestsChanged }, req "u" UnitSuite "b" ])
         in
          do
            expectEq "the request on b is HELD" (Just Hold) (requestIs r.state "u")
            expectEq "the rule" [ "candidate-not-eligible" ] (ruleOfRequest r "u")
            expectEq "the change is named as required to be disposed" 1 (countAction r Require "candidate-changed-after-acceptance"))
    , it "a change of source after the grade takes the eligibility away too"
        (let
          r = run (base "a" <> [ CandidateRecorded { sha: "b", change: SourceChanged }, req "u" UnitSuite "b" ])
         in
          do
            expectEq "the request on b is HELD" (Just Hold) (requestIs r.state "u")
            expectEq "the accepted candidate stays the one graded" (Just "a") (map (_.sha) r.state.accepted))
    , it "a change of prose alone keeps the eligibility"
        (let
          r = run (base "a" <> [ CandidateRecorded { sha: "b", change: ProseChanged }, req "u" UnitSuite "b" ])
         in
          expectEq "the request on b is ALLOWED" (Just Allow) (requestIs r.state "u"))
    , it "a disposition on record carries to the candidate it names, and to that one only"
        (let
          r = run
            ( base "a"
                <> [ CandidateRecorded { sha: "b", change: TestsChanged }, decision "d" CandidateDisposition "b"
                  , req "u" UnitSuite "b", req "v" UnitSuite "c"
                  ]
            )
         in
          expectEq "allowed" [ "u" ] (saidOf Allow r.state))
    ]
  <> describe "a scope change"
    [ it "takes the acceptance away: what was accepted before it accepts nothing after it"
        (let
          r = run
            ( base "a"
                <> [ decision "d" Scope "revision-2", ScopeChanged { revision: 2, added: [ 2 ], decision: "d" }
                  , req "u" UnitSuite "a"
                  ]
            )
         in
          do
            expectNothing "no candidate is accepted" r.state.accepted
            expectEq "the acceptance is kept as taken away" [ "a" ] (map (_.sha) r.state.invalidated)
            expectEq "the request after it is DENIED" (Just Deny) (requestIs r.state "u"))
    , it "without a decision on record is HELD"
        (let
          r = run (base "a" <> [ ScopeChanged { revision: 2, added: [ 2 ], decision: "no-such-decision" } ])
         in
          expectEq "the rule" 1 (countAction r Hold "scope-change-without-decision"))
    , it "with the decision on record (by its id) is a NOTE, and the revision moves"
        (let
          r = run (base "a" <> [ decision "d" Scope "revision-2", ScopeChanged { revision: 2, added: [ 2 ], decision: "d" } ])
         in
          do
            expectEq "the revision" 2 r.state.revision
            expectEq "the rule" 1 (countAction r Note "scope-change"))
    ]
  <> describe "a grade"
    [ it "at the bar with a criterion NOT MET is inconsistent: PAUSE, and nothing is accepted"
        (let
          r = run
            [ RunStarted { run: "s", variant: FullGraded }
            , CandidateRecorded { sha: "a", change: FirstCandidate }
            , GradeRecorded (gradeOf 1 "a" 9.0 [ { id: 1, verdict: NotMet } ] 0)
            ]
         in
          do
            expectNothing "accepted" r.state.accepted
            expectEq "paused by" (Just "score-with-unmet-criterion") r.state.paused)
    , it "at the bar with a HIGH finding is inconsistent: PAUSE, and nothing is accepted"
        (let
          r = run
            [ RunStarted { run: "s", variant: FullGraded }
            , CandidateRecorded { sha: "a", change: FirstCandidate }
            , GradeRecorded (gradeOf 1 "a" 9.0 [ { id: 1, verdict: Met } ] 1)
            ]
         in
          do
            expectNothing "accepted" r.state.accepted
            expectEq "paused by" (Just "score-with-blocking-finding") r.state.paused)
    , it "three identical scores under the bar PAUSE the run, and a full check asked after it is held"
        (let
          r = run ([ RunStarted { run: "s", variant: FullGraded } ] <> rounds 8.0 [ "a", "b", "c" ] <> [ req "u" UnitSuite "c" ])
         in
          do
            expectEq "paused by" (Just "stuck-grade") r.state.paused
            expectEq "the request is HELD" (Just Hold) (requestIs r.state "u")
            expectEq "the rule" [ "paused" ] (ruleOfRequest r "u"))
    , it "a decision to resume on record ends the pause"
        (let
          r = run
            ( [ RunStarted { run: "s", variant: FullGraded } ]
                <> rounds 8.0 [ "a", "b", "c" ]
                <> [ decision "d" Resume "stuck-grade", req "u" FocusedTests "c" ]
            )
         in
          do
            expectNothing "paused" r.state.paused
            expectEq "the focused check is allowed" (Just Allow) (requestIs r.state "u"))
    , it "the cap of rounds PAUSES the run"
        (let
          r = runWith policy { maxRounds = 2 } ([ RunStarted { run: "s", variant: FullGraded } ] <> rounds 7.0 [ "a", "b" ])
         in
          expectEq "paused by" (Just "round-cap") r.state.paused)
    , it "an unchanged candidate cannot enter another grade"
        (let
          r = run ([ RunStarted { run: "s", variant: FullGraded } ] <> rounds 8.0 [ "a", "a" ])
         in
          expectEq "the rule" 1 (countAction r Require "unchanged-candidate"))
    , it "a round under the bar without a coach cannot be followed by another grade"
        (let
          r = run
            ( [ RunStarted { run: "s", variant: FullGraded } ]
                <> [ CandidateRecorded { sha: "a", change: FirstCandidate }
                  , GradeRecorded (gradeOf 1 "a" 8.0 [ { id: 1, verdict: NotMet } ] 0)
                  , CandidateRecorded { sha: "b", change: SourceChanged }
                  , GradeRecorded (gradeOf 2 "b" 8.0 [ { id: 1, verdict: NotMet } ] 0)
                  ]
            )
         in
          expectEq "the rule" 1 (countAction r Require "missing-coach"))
    , it "a criterion NOT MET twice in one scope is a class for the coach, and not a reopening"
        (let
          r = run ([ RunStarted { run: "s", variant: FullGraded } ] <> roundsWith 8.0 (const NotMet) [ "a", "b" ])
         in
          do
            expectEq "criterion-fails-twice" 1 (countAction r Require "criterion-fails-twice")
            expectEq "reopened-criterion" 0 (countAction r Require "reopened-criterion"))
    , it "a criterion MET and then NOT MET is reopened"
        (let
          r = run ([ RunStarted { run: "s", variant: FullGraded } ] <> roundsWith 8.0 (\i -> if i == 0 then Met else NotMet) [ "a", "b" ])
         in
          do
            expectEq "reopened-criterion" 1 (countAction r Require "reopened-criterion")
            expectEq "criterion-fails-twice" 0 (countAction r Require "criterion-fails-twice"))
    , it "a grade after an acceptance is a PAUSE"
        (let
          r = run (base "a" <> [ CandidateRecorded { sha: "b", change: SourceChanged }, GradeRecorded (gradeOk 2 "b") ])
         in
          expectEq "paused by" (Just "grade-after-acceptance") r.state.paused)
    , it "a change of grader without a decision on record is a HOLD"
        (let
          g2 = (gradeOf 2 "b" 8.0 [ { id: 1, verdict: NotMet } ] 0) { grader = "other" }

          r = run ([ RunStarted { run: "s", variant: FullGraded } ] <> rounds 8.0 [ "a" ] <> [ CandidateRecorded { sha: "b", change: SourceChanged }, GradeRecorded g2 ])
         in
          do
            expectEq "HOLD" 1 (countAction r Hold "grader-change")
            expectEq "NOTE" 0 (countAction r Note "grader-change"))
    , it "a change of grader with the decision on record is a NOTE"
        (let
          g2 = (gradeOf 2 "b" 8.0 [ { id: 1, verdict: NotMet } ] 0) { grader = "other" }

          r = run
            ( [ RunStarted { run: "s", variant: FullGraded } ]
                <> rounds 8.0 [ "a" ]
                <> [ decision "d" GraderFallback "other", CandidateRecorded { sha: "b", change: SourceChanged }, GradeRecorded g2 ]
            )
         in
          do
            expectEq "NOTE" 1 (countAction r Note "grader-change")
            expectEq "HOLD" 0 (countAction r Hold "grader-change"))
    ]
  <> describe "an observation that cannot stand in the run"
    [ it "a grade of a head that is not a recorded candidate stops the replay"
        (let
          r = run [ RunStarted { run: "s", variant: FullGraded }, GradeRecorded (gradeOk 1 "a") ]
         in
          expectTrue "a violation" (isJust r.violation))
    , it "a round that is not after the last one"
        (let
          r = run ([ RunStarted { run: "s", variant: FullGraded } ] <> rounds 8.0 [ "a", "b" ] <> [ GradeRecorded (gradeOk 1 "b") ])
         in
          expectTrue "a violation" (isJust r.violation))
    , it "a criterion id there twice"
        (let
          r = run
            [ RunStarted { run: "s", variant: FullGraded }
            , CandidateRecorded { sha: "a", change: FirstCandidate }
            , GradeRecorded (gradeOf 1 "a" 8.0 [ { id: 1, verdict: Met }, { id: 1, verdict: Met } ] 0)
            ]
         in
          expectTrue "a violation" (isJust r.violation))
    , it "a score out of scale"
        (let
          r = run
            [ RunStarted { run: "s", variant: FullGraded }
            , CandidateRecorded { sha: "a", change: FirstCandidate }
            , GradeRecorded (gradeOf 1 "a" 11.0 [ { id: 1, verdict: Met } ] 0)
            ]
         in
          expectTrue "a violation" (isJust r.violation))
    , it "a request that names a request already there is one request"
        (let
          r = run (base "a" <> [ req "u" UnitSuite "a", req "u" UnitSuite "a" ])
         in
          expectEq "one request" 1 (length r.state.requests))
    , it "the same synthetic stream replays to the same state and interventions"
        (let
          os = base "a" <> [ req "u" UnitSuite "a", start "u", finish "u", req "u2" UnitSuite "a" ]

          a = run os

          b = run os
         in
          do
            expectEq "the same decisions" (saidOf Allow a.state) (saidOf Allow b.state)
            expectEq "the same number of interventions" (length a.interventions) (length b.interventions))
    ]
