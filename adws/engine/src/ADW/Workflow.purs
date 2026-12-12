-- ADW.Workflow — the vocabulary of a run: RFC-056 §2 (algebraic data types for
-- states, events, check results and commands). Nothing here does anything.
module ADW.Workflow
  ( Variant(..)
  , CheckKind(..)
  , CheckOutcome(..)
  , CandidateChange(..)
  , Verdict(..)
  , isFullCheck
  , variantName
  , checkName
  , outcomeName
  , changeName
  , verdictName
  ) where

import Prelude

data Variant = PlanOnly | PlanReviewBuild | FullGraded

derive instance eqVariant :: Eq Variant

data CheckKind = FocusedTests | Typecheck | UnitSuite | E2eSweep | BaselineSuite

derive instance eqCheckKind :: Eq CheckKind

data CheckOutcome = Passed | Failed | Unknown String

-- What a candidate changed against the candidate before it. A change of prose
-- alone keeps the eligibility of the candidate before it; source and tests do not.
data CandidateChange = FirstCandidate | SourceChanged | TestsChanged | ProseChanged

derive instance eqCandidateChange :: Eq CandidateChange

instance showCandidateChange :: Show CandidateChange where
  show = changeName

data Verdict = Met | NotMet | NotChecked | NotJudged

derive instance eqVerdict :: Eq Verdict
derive instance ordVerdict :: Ord Verdict

-- A full check is the complete unit suite or the complete e2e sweep (RFC-056 §3,
-- "Final checks"). A baseline suite is the unit suite on a clean base, a
-- diagnostic run with its own allowance (§4, "Final failures"). Everything else
-- is a focused check.
isFullCheck :: CheckKind -> Boolean
isFullCheck UnitSuite = true
isFullCheck E2eSweep = true
isFullCheck _ = false

variantName :: Variant -> String
variantName PlanOnly = "plan-only"
variantName PlanReviewBuild = "plan-review-build"
variantName FullGraded = "full-graded"

checkName :: CheckKind -> String
checkName FocusedTests = "focused-tests"
checkName Typecheck = "typecheck"
checkName UnitSuite = "unit-suite"
checkName E2eSweep = "e2e-sweep"
checkName BaselineSuite = "baseline-suite"

outcomeName :: CheckOutcome -> String
outcomeName Passed = "passed"
outcomeName Failed = "failed"
outcomeName (Unknown _) = "unknown"

changeName :: CandidateChange -> String
changeName FirstCandidate = "first candidate"
changeName SourceChanged = "source changed"
changeName TestsChanged = "tests changed"
changeName ProseChanged = "prose changed"

instance showVerdict :: Show Verdict where
  show = verdictName

verdictName :: Verdict -> String
verdictName Met = "MET"
verdictName NotMet = "NOT MET"
verdictName NotChecked = "NOT CHECKED"
verdictName NotJudged = "not judged"
