-- ADW.Policy — the limits of the graded variant (RFC-056 §3 and §4), versioned.
-- A change here changes what a replay decides, so the version is printed with
-- every report. These are the proposed defaults of the RFC; none is approved.
module ADW.Policy (Policy, policy, eligible) where

import Prelude

import Data.Array (filter, length)

import ADW.Event (CriterionVerdict, Grade)
import ADW.Workflow (Verdict(..))

type Policy =
  { version :: String
  , bar :: Number -- the score of acceptance, out of 10
  , identicalScores :: Int -- this many identical scores under the bar pause the run
  , maxRounds :: Int -- this many valid rounds without acceptance pause the run
  , finalAllowance :: Int -- full checks of one kind allowed on one candidate
  }

policy :: Policy
policy =
  { version: "rfc056-draft-1"
  , bar: 9.0
  , identicalScores: 3
  , maxRounds: 10
  , finalAllowance: 1
  }

unmet :: Array CriterionVerdict -> Array CriterionVerdict
unmet cs = filter (\c -> c.verdict == NotMet) cs

-- A grade accepts its candidate when the score reaches the bar, no criterion is
-- NOT MET and no finding is HIGH (RFC-056 §3: "A score of 9 with a blocking
-- finding is inconsistent"). A criterion NOT CHECKED or not judged is not a
-- failure here and is listed by the report.
eligible :: Policy -> Grade -> Boolean
eligible p g = g.score >= p.bar && length (unmet g.criteria) == 0 && g.high == 0
