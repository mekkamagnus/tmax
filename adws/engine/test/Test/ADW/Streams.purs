-- Test.ADW.Streams — short synthetic observations, so that a rule is tested
-- with a stream of five lines and not with the record of a run.
module Test.ADW.Streams
  ( e
  , synthetic
  , base
  , gradeOk
  , gradeOf
  , req
  , start
  , finish
  , unknownEnd
  , coached
  , decision
  ) where

import Prelude

import ADW.Event (CriterionVerdict, Entry, Grade, Observation(..), Subject)
import ADW.Replay (Basis(..))
import ADW.Recording (Recording)
import ADW.Workflow (CandidateChange(..), CheckKind, CheckOutcome(..), Variant(..), Verdict(..))

e :: Observation -> Entry
e o = { source: "hypothetical (a test)", at: "", o }

synthetic :: Array Observation -> Recording
synthetic os =
  { basis: Synthetic, run: "synthetic", note: "", unknowns: [], entries: map e os }

-- A run whose candidate is accepted at round 1 (score 9, one criterion MET).
base :: String -> Array Observation
base sha =
  [ RunStarted { run: "synthetic", variant: FullGraded }
  , CandidateRecorded { sha, change: FirstCandidate }
  , GradeRecorded (gradeOk 1 sha)
  ]

gradeOk :: Int -> String -> Grade
gradeOk round sha = gradeOf round sha 9.0 [ { id: 1, verdict: Met } ] 0

gradeOf :: Int -> String -> Number -> Array CriterionVerdict -> Int -> Grade
gradeOf round sha score criteria high =
  { round, sha, grader: "g", score, criteria, high, medium: 0, low: 0 }

req :: String -> CheckKind -> String -> Observation
req request check sha = CheckRequested { request, check, sha }

start :: String -> Observation
start request = CheckStarted { request, loads: [] }

finish :: String -> Observation
finish request = CheckFinished { request, outcome: Failed, seconds: 10.0, passed: 1, failed: 1 }

unknownEnd :: String -> Observation
unknownEnd request =
  CheckFinished { request, outcome: Unknown "no verdict", seconds: 5.0, passed: 0, failed: 0 }

coached :: Int -> Observation
coached round = CoachRecorded { round, reader: "c" }

decision :: String -> Subject -> String -> Observation
decision id subject about =
  DecisionRecorded { id, by: "user", subject, about, text: "the hypothetical decision of a test" }
