-- ADW.Event — an observation: one fact of a run, as it was recorded. An
-- observation says what happened or what someone decided. It never says what
-- the policy thinks of it (that is ADW.Decide).
module ADW.Event
  ( Subject(..)
  , Decision
  , CriterionVerdict
  , Grade
  , Observation(..)
  , Entry
  , subjectName
  , observationName
  ) where

import Prelude

import ADW.Workflow (CandidateChange, CheckKind, CheckOutcome, Variant, Verdict)

-- What a recorded decision is about.
data Subject
  = GraderFallback -- the rounds go to another grader while the first cannot answer
  | Scope -- the scope of the piece changes
  | Policy -- the rules of the loop change
  | CandidateDisposition -- what carries from an accepted candidate to the one after it
  | Renewal -- a new allowance for a full check
  | Resume -- the run goes on after a pause

derive instance eqSubject :: Eq Subject

type Decision =
  { id :: String
  , by :: String
  , subject :: Subject
  , about :: String
  , text :: String
  }

type CriterionVerdict = { id :: Int, verdict :: Verdict }

type Grade =
  { round :: Int
  , sha :: String
  , grader :: String
  , score :: Number
  , criteria :: Array CriterionVerdict
  , high :: Int
  , medium :: Int
  , low :: Int
  }

data Observation
  = RunStarted { run :: String, variant :: Variant }
  | DecisionRecorded Decision
  | ScopeChanged { revision :: Int, added :: Array Int, decision :: String }
  | PolicyChanged { text :: String }
  | CandidateRecorded { sha :: String, change :: CandidateChange }
  | CheckRequested { request :: String, check :: CheckKind, sha :: String }
  | CheckRefused { request :: String, by :: String }
  | CheckAbandoned { request :: String, by :: String } -- given up after a wait: no launch, nothing in flight
  | CheckStarted { request :: String, loads :: Array Number }
  | CheckWaited { request :: String, seconds :: Number, result :: String }
  | CheckFinished { request :: String, outcome :: CheckOutcome, seconds :: Number, passed :: Int, failed :: Int }
  | CoachRecorded { round :: Int, reader :: String }
  | GradeRecorded Grade
  | EvidenceReviewed { verdict :: String, reader :: String }
  | Reconciled { about :: String, text :: String }

-- One line of a recording: an observation, the time it was written down (an
-- empty string when the record does not hold the time) and the file it was
-- read from (empty only in a synthetic recording).
type Entry = { source :: String, at :: String, o :: Observation }

instance showSubject :: Show Subject where
  show = subjectName

subjectName :: Subject -> String
subjectName GraderFallback = "grader-fallback"
subjectName Scope = "scope"
subjectName Policy = "policy"
subjectName CandidateDisposition = "candidate-disposition"
subjectName Renewal = "renewal"
subjectName Resume = "resume"

observationName :: Observation -> String
observationName (RunStarted _) = "run-started"
observationName (DecisionRecorded _) = "decision-recorded"
observationName (ScopeChanged _) = "scope-changed"
observationName (PolicyChanged _) = "policy-changed"
observationName (CandidateRecorded _) = "candidate-recorded"
observationName (CheckRequested _) = "check-requested"
observationName (CheckRefused _) = "check-refused"
observationName (CheckAbandoned _) = "check-abandoned"
observationName (CheckStarted _) = "check-started"
observationName (CheckWaited _) = "check-waited"
observationName (CheckFinished _) = "check-finished"
observationName (CoachRecorded _) = "coach-recorded"
observationName (GradeRecorded _) = "grade-recorded"
observationName (EvidenceReviewed _) = "evidence-reviewed"
observationName (Reconciled _) = "reconciled"
