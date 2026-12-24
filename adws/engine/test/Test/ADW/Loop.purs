-- Test.ADW.Loop — the rules of the bounded loop of build, verify, review and correct
-- (RFC-056 §3 and §4, checkpoint 7), on answers and journals written here: what a verdict
-- must be to stand, what the plan of the coach must cover, what each event of the journal
-- makes of the next, and the recipe with its loop. The commands, with the stand-in of a
-- provider, are test/unit/adw-flow.test.ts.
module Test.ADW.Loop (cases) where

import Prelude

import Data.Array ((!!), length, mapWithIndex, take)
import Data.Either (Either(..), either)
import Data.Int (even)
import Data.Maybe (Maybe(..))
import Effect (Effect)
import Effect.Exception (throwException, error)
import Data.String (contains, replace) as Str
import Data.String.Pattern (Pattern(..), Replacement(..))
import Data.Traversable (traverse)

import ADW.Flow (Criterion, Recipe, StepKind(..), parseCriterion, recipeOf)
import ADW.Flow.Loop (Event, Loop, Phase(..), Verdict, afterFinalChecks, askId, baseId, blankEvent, decodeEvent, emptyLoop, foldEvents, parseCoach, parseVerdict, requestId, ruleSaid, withLoop)
import Test.Support (Case, describe, expectEq, expectTrue, failWith, it)

c1 :: Criterion
c1 = { id: "C1", text: "the file says version two" }

c2 :: Criterion
c2 = { id: "C2", text: "nothing else changed" }

pinned :: Array Criterion
pinned = [ c1, c2 ]

-- The journal of run `b30cd8e3` of the workspace `d60f71f3` (run 2 of #499), as the rule before SPEC-560 wrote
-- it: seven lines, copied from `agents/d60f71f3/runs/b30cd8e3/loop.jsonl` on 2026-12-20, the two candidates
-- shortened to their first eight signs. It was blocked by `verify-failed-twice`, a rule the fold computed:
-- the journal holds no event of it.
journalOfB30cd8e3 :: Array String
journalOfB30cd8e3 =
  [ "{\"v\":1,\"seq\":0,\"at\":1797607705093,\"kind\":\"build\",\"round\":1,\"request\":\"build.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":1,\"at\":1797607705319,\"kind\":\"round\",\"round\":1,\"request\":\"\",\"exitCode\":0,\"candidate\":\"452b4e50\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":2,\"at\":1797608138983,\"kind\":\"verify\",\"round\":1,\"request\":\"verify.1\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":3,\"at\":1797608649043,\"kind\":\"corrected\",\"round\":1,\"request\":\"correct.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":4,\"at\":1797608649267,\"kind\":\"build\",\"round\":2,\"request\":\"build.2\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":5,\"at\":1797608649386,\"kind\":\"round\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"d55035ae\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":6,\"at\":1797609393252,\"kind\":\"verify\",\"round\":2,\"request\":\"verify.2\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  ]

-- The journal of run `b30cd8e3` as the engine left it on 2026-12-21 at 04:05:37 (#739): seventeen events, seq 0 to 16, copied from
-- `agents/d60f71f3/runs/b30cd8e3/loop.jsonl`, the two candidates shortened to their first eight signs. Its two last
-- lines of the rule before: at seq 7 and at seq 16 the engine BLOCKED the loop on a coach whose limit of tokens in
-- flight ended it (`coach-failed`, exit code 125); between them a reopening the tab wrote by hand (seq 8).
journalOfB30cd8e3At0405 :: Array String
journalOfB30cd8e3At0405 =
  [ "{\"v\":1,\"seq\":0,\"at\":1797607705093,\"kind\":\"build\",\"round\":1,\"request\":\"build.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":1,\"at\":1797607705319,\"kind\":\"round\",\"round\":1,\"request\":\"\",\"exitCode\":0,\"candidate\":\"452b4e50\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":2,\"at\":1797608138983,\"kind\":\"verify\",\"round\":1,\"request\":\"verify.1\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":3,\"at\":1797608649043,\"kind\":\"corrected\",\"round\":1,\"request\":\"correct.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":4,\"at\":1797608649267,\"kind\":\"build\",\"round\":2,\"request\":\"build.2\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":5,\"at\":1797608649386,\"kind\":\"round\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"d55035ae\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":6,\"at\":1797609393252,\"kind\":\"verify\",\"round\":2,\"request\":\"verify.2\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":7,\"at\":1797795845896,\"kind\":\"over\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"blocked\",\"rule\":\"coach-failed\",\"why\":\"the request `coach.2` ended with exit code 125\"}"
  , "{\"v\":1,\"seq\":8,\"at\":1797796038912,\"kind\":\"reopened\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":9,\"at\":1797796039146,\"kind\":\"build\",\"round\":3,\"request\":\"build.3\",\"exitCode\":0,\"candidate\":\"0b86cbd4\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":10,\"at\":1797796039230,\"kind\":\"round\",\"round\":3,\"request\":\"\",\"exitCode\":0,\"candidate\":\"0b86cbd4\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":11,\"at\":1797796399302,\"kind\":\"verify\",\"round\":3,\"request\":\"verify.3\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":12,\"at\":1797796735174,\"kind\":\"corrected\",\"round\":3,\"request\":\"correct.3\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":13,\"at\":1797796737937,\"kind\":\"build\",\"round\":4,\"request\":\"build.4\",\"exitCode\":0,\"candidate\":\"055d289d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":14,\"at\":1797796738032,\"kind\":\"round\",\"round\":4,\"request\":\"\",\"exitCode\":0,\"candidate\":\"055d289d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":15,\"at\":1797797093651,\"kind\":\"verify\",\"round\":4,\"request\":\"verify.4\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":16,\"at\":1797797136461,\"kind\":\"over\",\"round\":4,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"blocked\",\"rule\":\"coach-failed\",\"why\":\"the request `coach.4` ended with exit code 125\"}"
  ]
-- The journal of run `b30cd8e3` as the engine left it on 2026-12-21 at 09:39:28: twenty-five events, seq 0 to 24, copied from
-- `agents/d60f71f3/runs/b30cd8e3/loop.jsonl`, the candidates shortened to their first eight signs. After the seventeen
-- lines of 04:05: the coach asked again (`coach.4.2`, seq 18) answered, its correction was made (seq 19), round 5 was built,
-- pinned, checked (exit code 0), reviewed at 9 (seq 23) and its final checks FAILED (seq 24: `final.5`, exit code 1): the
-- engine then ended the loop `failed` (`final-checks-failed`), for good. One reopening was spent before (seq 8).
journalOfB30cd8e3At0939 :: Array String
journalOfB30cd8e3At0939 =
  [ "{\"v\":1,\"seq\":0,\"at\":1797607705093,\"kind\":\"build\",\"round\":1,\"request\":\"build.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":1,\"at\":1797607705319,\"kind\":\"round\",\"round\":1,\"request\":\"\",\"exitCode\":0,\"candidate\":\"452b4e50\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":2,\"at\":1797608138983,\"kind\":\"verify\",\"round\":1,\"request\":\"verify.1\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":3,\"at\":1797608649043,\"kind\":\"corrected\",\"round\":1,\"request\":\"correct.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":4,\"at\":1797608649267,\"kind\":\"build\",\"round\":2,\"request\":\"build.2\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":5,\"at\":1797608649386,\"kind\":\"round\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"d55035ae\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":6,\"at\":1797609393252,\"kind\":\"verify\",\"round\":2,\"request\":\"verify.2\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":7,\"at\":1797795845896,\"kind\":\"over\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"blocked\",\"rule\":\"coach-failed\",\"why\":\"the request `coach.2` ended with exit code 125\"}"
  , "{\"v\":1,\"seq\":8,\"at\":1797796038912,\"kind\":\"reopened\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":9,\"at\":1797796039146,\"kind\":\"build\",\"round\":3,\"request\":\"build.3\",\"exitCode\":0,\"candidate\":\"0b86cbd4\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":10,\"at\":1797796039230,\"kind\":\"round\",\"round\":3,\"request\":\"\",\"exitCode\":0,\"candidate\":\"0b86cbd4\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":11,\"at\":1797796399302,\"kind\":\"verify\",\"round\":3,\"request\":\"verify.3\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":12,\"at\":1797796735174,\"kind\":\"corrected\",\"round\":3,\"request\":\"correct.3\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":13,\"at\":1797796737937,\"kind\":\"build\",\"round\":4,\"request\":\"build.4\",\"exitCode\":0,\"candidate\":\"055d289d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":14,\"at\":1797796738032,\"kind\":\"round\",\"round\":4,\"request\":\"\",\"exitCode\":0,\"candidate\":\"055d289d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":15,\"at\":1797797093651,\"kind\":\"verify\",\"round\":4,\"request\":\"verify.4\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":16,\"at\":1797797136461,\"kind\":\"over\",\"round\":4,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"blocked\",\"rule\":\"coach-failed\",\"why\":\"the request `coach.4` ended with exit code 125\"}"
  , "{\"v\":1,\"seq\":17,\"at\":1797806439116,\"kind\":\"extended\",\"round\":4,\"request\":\"coach.4\",\"exitCode\":125,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"limit-tokens\",\"why\":\"it is asked again as `coach.4.2`, bounded at 1451000 tokens\",\"limit\":1451000}"
  , "{\"v\":1,\"seq\":18,\"at\":1797806518881,\"kind\":\"coach\",\"round\":4,\"request\":\"coach.4.2\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"verify-failed\",\"limit\":0}"
  , "{\"v\":1,\"seq\":19,\"at\":1797806557741,\"kind\":\"corrected\",\"round\":4,\"request\":\"correct.4\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":20,\"at\":1797806557975,\"kind\":\"build\",\"round\":5,\"request\":\"build.5\",\"exitCode\":0,\"candidate\":\"b92a9883\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":21,\"at\":1797806558068,\"kind\":\"round\",\"round\":5,\"request\":\"\",\"exitCode\":0,\"candidate\":\"b92a9883\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":22,\"at\":1797806951515,\"kind\":\"verify\",\"round\":5,\"request\":\"verify.5\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":23,\"at\":1797807150947,\"kind\":\"verdict\",\"round\":5,\"request\":\"review.5\",\"exitCode\":0,\"candidate\":\"\",\"score\":9,\"blocking\":0,\"major\":0,\"minor\":1,\"unmet\":0,\"findings\":[\"F1\"],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":24,\"at\":1797817168357,\"kind\":\"final\",\"round\":5,\"request\":\"final.5\",\"exitCode\":1,\"candidate\":\"b92a9883\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  ]
-- A verdict as a review may write it: at a score, about both criteria met, with one finding
-- The journal of run `b30cd8e3` as the engine left it on 2026-12-21 at 19:01:03: thirty-two events, seq 0 to 31, copied from
-- `agents/d60f71f3/runs/b30cd8e3/loop.jsonl`, the candidates shortened to their first eight signs. After the twenty-five
-- lines of 09:39: the loop opened again after final checks that failed (#797: `reopened` at seq 25), one correction made
-- (seq 26), round 6 built, pinned, checked (exit code 0), reviewed at 9 (seq 30) and its final checks FAILED AGAIN (seq 31:
-- `final.6`, exit code 1). The engine then ended the loop `failed` (`final-checks-failed`) a second time. Two reopenings
-- were spent (seq 8 and seq 25). Its final checks named 25 failures: 22 in the baseline of the run and 3 that main has
-- not there; each of the three is green alone in the worktree of the run (measured 2026-12-22 at 00:40).
-- The journal of the pilot run `698e9b04` of the workspace `ae8c1582` (#499, the third run; the first the engine ended
-- VERIFIED by itself), as the engine left it on 2026-12-23 at 11:43:47: forty events, seq 0 to 39, copied line for line.
-- It holds the defect of #882 as the engine wrote it: seq 23 is the correction that opened round 5 after the final checks of
-- round 4 failed (`reopened` at seq 22), and seq 27 is the `corrected` the loop wrote when the check of round 5 failed —
-- the same request, `correct.5`, with no correction between the two. A journal is read as it was written: the fold
-- names no id of its own for an event that is there already.
journalOf698e9b04At1143 :: Array String
journalOf698e9b04At1143 =
  [ "{\"v\":1,\"seq\":0,\"at\":1797957344187,\"kind\":\"build\",\"round\":1,\"request\":\"build.1\",\"exitCode\":0,\"candidate\":\"e8efb70e07dd9bf9a655f14311d30bf58df8894e\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":1,\"at\":1797957344286,\"kind\":\"round\",\"round\":1,\"request\":\"\",\"exitCode\":0,\"candidate\":\"e8efb70e07dd9bf9a655f14311d30bf58df8894e\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":2,\"at\":1797958935273,\"kind\":\"verify\",\"round\":1,\"request\":\"verify.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":3,\"at\":1797959095089,\"kind\":\"verdict\",\"round\":1,\"request\":\"review.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":5,\"blocking\":1,\"major\":2,\"minor\":1,\"unmet\":2,\"findings\":[\"F1\",\"F2\",\"F3\",\"F4\"],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":4,\"at\":1797959409674,\"kind\":\"coach\",\"round\":1,\"request\":\"coach.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"below-the-bar\",\"limit\":0}"
  , "{\"v\":1,\"seq\":5,\"at\":1797960001243,\"kind\":\"corrected\",\"round\":1,\"request\":\"correct.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":6,\"at\":1797960001600,\"kind\":\"build\",\"round\":2,\"request\":\"build.2\",\"exitCode\":0,\"candidate\":\"6e08cf3a4c828797ff5ee37196d1221eaa05c576\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":7,\"at\":1797960001738,\"kind\":\"round\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"6e08cf3a4c828797ff5ee37196d1221eaa05c576\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":8,\"at\":1797960525073,\"kind\":\"verify\",\"round\":2,\"request\":\"verify.2\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":9,\"at\":1797960579210,\"kind\":\"corrected\",\"round\":2,\"request\":\"correct.2\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":10,\"at\":1797960579595,\"kind\":\"build\",\"round\":3,\"request\":\"build.3\",\"exitCode\":0,\"candidate\":\"10edec91e89bed2f3977787a6a97b0b5ce398293\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":11,\"at\":1797960579731,\"kind\":\"round\",\"round\":3,\"request\":\"\",\"exitCode\":0,\"candidate\":\"10edec91e89bed2f3977787a6a97b0b5ce398293\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":12,\"at\":1797961109927,\"kind\":\"verify\",\"round\":3,\"request\":\"verify.3\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":13,\"at\":1797961313650,\"kind\":\"verdict\",\"round\":3,\"request\":\"review.3\",\"exitCode\":0,\"candidate\":\"\",\"score\":9,\"blocking\":0,\"major\":0,\"minor\":1,\"unmet\":0,\"findings\":[\"F1\"],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":14,\"at\":1797990009402,\"kind\":\"final\",\"round\":3,\"request\":\"final.3\",\"exitCode\":1,\"candidate\":\"10edec91e89bed2f3977787a6a97b0b5ce398293\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":15,\"at\":1797990214213,\"kind\":\"reopened\",\"round\":3,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":16,\"at\":1797990287866,\"kind\":\"corrected\",\"round\":4,\"request\":\"correct.4\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":17,\"at\":1797990288206,\"kind\":\"build\",\"round\":4,\"request\":\"build.4\",\"exitCode\":0,\"candidate\":\"984513c340aeeed23cc72eb95da273c4c1ce043d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":18,\"at\":1797990288304,\"kind\":\"round\",\"round\":4,\"request\":\"\",\"exitCode\":0,\"candidate\":\"984513c340aeeed23cc72eb95da273c4c1ce043d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":19,\"at\":1797990615734,\"kind\":\"verify\",\"round\":4,\"request\":\"verify.4\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":20,\"at\":1797990941345,\"kind\":\"verdict\",\"round\":4,\"request\":\"review.4\",\"exitCode\":0,\"candidate\":\"\",\"score\":9,\"blocking\":0,\"major\":0,\"minor\":2,\"unmet\":0,\"findings\":[\"F1\",\"F2\"],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":21,\"at\":1797992723668,\"kind\":\"final\",\"round\":4,\"request\":\"final.4\",\"exitCode\":1,\"candidate\":\"984513c340aeeed23cc72eb95da273c4c1ce043d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":22,\"at\":1797992905091,\"kind\":\"reopened\",\"round\":4,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":23,\"at\":1797993087997,\"kind\":\"corrected\",\"round\":5,\"request\":\"correct.5\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":24,\"at\":1797993088338,\"kind\":\"build\",\"round\":5,\"request\":\"build.5\",\"exitCode\":0,\"candidate\":\"43bd5c70e057dff8822345741e7cdddca65da4d6\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":25,\"at\":1797993088475,\"kind\":\"round\",\"round\":5,\"request\":\"\",\"exitCode\":0,\"candidate\":\"43bd5c70e057dff8822345741e7cdddca65da4d6\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":26,\"at\":1797993514460,\"kind\":\"verify\",\"round\":5,\"request\":\"verify.5\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":27,\"at\":1797993514518,\"kind\":\"corrected\",\"round\":5,\"request\":\"correct.5\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":28,\"at\":1797993514845,\"kind\":\"build\",\"round\":6,\"request\":\"build.6\",\"exitCode\":0,\"candidate\":\"43bd5c70e057dff8822345741e7cdddca65da4d6\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":29,\"at\":1797993514975,\"kind\":\"round\",\"round\":6,\"request\":\"\",\"exitCode\":0,\"candidate\":\"43bd5c70e057dff8822345741e7cdddca65da4d6\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":30,\"at\":1797994611356,\"kind\":\"reopened\",\"round\":6,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":31,\"at\":1797994611861,\"kind\":\"build\",\"round\":7,\"request\":\"build.7\",\"exitCode\":0,\"candidate\":\"5871d9bf9af5e7324470e772e2f440ed06cb6710\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":32,\"at\":1797994611990,\"kind\":\"round\",\"round\":7,\"request\":\"\",\"exitCode\":0,\"candidate\":\"5871d9bf9af5e7324470e772e2f440ed06cb6710\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":33,\"at\":1797994996787,\"kind\":\"verify\",\"round\":7,\"request\":\"verify.7\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":34,\"at\":1797995253334,\"kind\":\"corrected\",\"round\":7,\"request\":\"correct.7\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":35,\"at\":1797995253641,\"kind\":\"build\",\"round\":8,\"request\":\"build.8\",\"exitCode\":0,\"candidate\":\"6a69ad10eee6b62281a7bb1291e83d68a4b2bd5b\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":36,\"at\":1797995253740,\"kind\":\"round\",\"round\":8,\"request\":\"\",\"exitCode\":0,\"candidate\":\"6a69ad10eee6b62281a7bb1291e83d68a4b2bd5b\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":37,\"at\":1797995650567,\"kind\":\"verify\",\"round\":8,\"request\":\"verify.8\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":38,\"at\":1797995853624,\"kind\":\"verdict\",\"round\":8,\"request\":\"review.8\",\"exitCode\":0,\"candidate\":\"\",\"score\":9,\"blocking\":0,\"major\":0,\"minor\":1,\"unmet\":0,\"findings\":[\"F1\"],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":39,\"at\":1797997413243,\"kind\":\"final\",\"round\":8,\"request\":\"final.8\",\"exitCode\":0,\"candidate\":\"6a69ad10eee6b62281a7bb1291e83d68a4b2bd5b\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"93 failures: 91 in the baseline of main, 2 green alone (rows of chance): the receipt says exit code 1\",\"limit\":0}"
  ]
journalOfB30cd8e3At1901 :: Array String
journalOfB30cd8e3At1901 =
  [ "{\"v\":1,\"seq\":0,\"at\":1797607705093,\"kind\":\"build\",\"round\":1,\"request\":\"build.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":1,\"at\":1797607705319,\"kind\":\"round\",\"round\":1,\"request\":\"\",\"exitCode\":0,\"candidate\":\"452b4e50\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":2,\"at\":1797608138983,\"kind\":\"verify\",\"round\":1,\"request\":\"verify.1\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":3,\"at\":1797608649043,\"kind\":\"corrected\",\"round\":1,\"request\":\"correct.1\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":4,\"at\":1797608649267,\"kind\":\"build\",\"round\":2,\"request\":\"build.2\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":5,\"at\":1797608649386,\"kind\":\"round\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"d55035ae\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":6,\"at\":1797609393252,\"kind\":\"verify\",\"round\":2,\"request\":\"verify.2\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":7,\"at\":1797795845896,\"kind\":\"over\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"blocked\",\"rule\":\"coach-failed\",\"why\":\"the request `coach.2` ended with exit code 125\"}"
  , "{\"v\":1,\"seq\":8,\"at\":1797796038912,\"kind\":\"reopened\",\"round\":2,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":9,\"at\":1797796039146,\"kind\":\"build\",\"round\":3,\"request\":\"build.3\",\"exitCode\":0,\"candidate\":\"0b86cbd4\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":10,\"at\":1797796039230,\"kind\":\"round\",\"round\":3,\"request\":\"\",\"exitCode\":0,\"candidate\":\"0b86cbd4\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":11,\"at\":1797796399302,\"kind\":\"verify\",\"round\":3,\"request\":\"verify.3\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":12,\"at\":1797796735174,\"kind\":\"corrected\",\"round\":3,\"request\":\"correct.3\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":13,\"at\":1797796737937,\"kind\":\"build\",\"round\":4,\"request\":\"build.4\",\"exitCode\":0,\"candidate\":\"055d289d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":14,\"at\":1797796738032,\"kind\":\"round\",\"round\":4,\"request\":\"\",\"exitCode\":0,\"candidate\":\"055d289d\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":15,\"at\":1797797093651,\"kind\":\"verify\",\"round\":4,\"request\":\"verify.4\",\"exitCode\":1,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\"}"
  , "{\"v\":1,\"seq\":16,\"at\":1797797136461,\"kind\":\"over\",\"round\":4,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"blocked\",\"rule\":\"coach-failed\",\"why\":\"the request `coach.4` ended with exit code 125\"}"
  , "{\"v\":1,\"seq\":17,\"at\":1797806439116,\"kind\":\"extended\",\"round\":4,\"request\":\"coach.4\",\"exitCode\":125,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"limit-tokens\",\"why\":\"it is asked again as `coach.4.2`, bounded at 1451000 tokens\",\"limit\":1451000}"
  , "{\"v\":1,\"seq\":18,\"at\":1797806518881,\"kind\":\"coach\",\"round\":4,\"request\":\"coach.4.2\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"verify-failed\",\"limit\":0}"
  , "{\"v\":1,\"seq\":19,\"at\":1797806557741,\"kind\":\"corrected\",\"round\":4,\"request\":\"correct.4\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":20,\"at\":1797806557975,\"kind\":\"build\",\"round\":5,\"request\":\"build.5\",\"exitCode\":0,\"candidate\":\"b92a9883\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":21,\"at\":1797806558068,\"kind\":\"round\",\"round\":5,\"request\":\"\",\"exitCode\":0,\"candidate\":\"b92a9883\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":22,\"at\":1797806951515,\"kind\":\"verify\",\"round\":5,\"request\":\"verify.5\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":23,\"at\":1797807150947,\"kind\":\"verdict\",\"round\":5,\"request\":\"review.5\",\"exitCode\":0,\"candidate\":\"\",\"score\":9,\"blocking\":0,\"major\":0,\"minor\":1,\"unmet\":0,\"findings\":[\"F1\"],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":24,\"at\":1797817168357,\"kind\":\"final\",\"round\":5,\"request\":\"final.5\",\"exitCode\":1,\"candidate\":\"b92a9883\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":25,\"at\":1797848732941,\"kind\":\"reopened\",\"round\":5,\"request\":\"\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":26,\"at\":1797848898355,\"kind\":\"corrected\",\"round\":6,\"request\":\"correct.6\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":27,\"at\":1797848898674,\"kind\":\"build\",\"round\":6,\"request\":\"build.6\",\"exitCode\":0,\"candidate\":\"1284583f\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":28,\"at\":1797848898774,\"kind\":\"round\",\"round\":6,\"request\":\"\",\"exitCode\":0,\"candidate\":\"1284583f\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":29,\"at\":1797849264295,\"kind\":\"verify\",\"round\":6,\"request\":\"verify.6\",\"exitCode\":0,\"candidate\":\"\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":30,\"at\":1797849491819,\"kind\":\"verdict\",\"round\":6,\"request\":\"review.6\",\"exitCode\":0,\"candidate\":\"\",\"score\":9,\"blocking\":0,\"major\":0,\"minor\":1,\"unmet\":0,\"findings\":[\"F1\"],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  , "{\"v\":1,\"seq\":31,\"at\":1797850863277,\"kind\":\"final\",\"round\":6,\"request\":\"final.6\",\"exitCode\":1,\"candidate\":\"1284583f\",\"score\":0,\"blocking\":0,\"major\":0,\"minor\":0,\"unmet\":0,\"findings\":[],\"state\":\"\",\"rule\":\"\",\"why\":\"\",\"limit\":0}"
  ]
-- of a severity (none when the severity is empty).
verdictText :: Int -> String -> String
verdictText score severity =
  "{\"verdict\":{\"score\":" <> show score
    <> ",\"criteria\":[{\"id\":\"C1\",\"met\":true,\"evidence\":\"the file says so\"},{\"id\":\"C2\",\"met\":true,\"evidence\":\"the diff is one file\"}]"
    <> ",\"findings\":"
    <> ( if severity == "" then "[]"
        else "[{\"id\":\"F1\",\"criterion\":\"C1\",\"severity\":\"" <> severity <> "\",\"location\":\"made.txt:1\",\"what\":\"what is wrong\",\"evidence\":\"line 1 reads so\"}]"
      )
    <> "}}"

-- A plan of the coach with the entries given.
coachText :: String -> String
coachText entries = "{\"coach\":[" <> entries <> "]}"

oneCoach :: String
oneCoach = "{\"finding\":\"F1\",\"class\":\"old-version\",\"locations\":[\"made.txt:1\"],\"correction\":\"write the next version\"}"

-- Whether a reading was refused, saying a part of why.
refused :: forall a. Either String a -> String -> Boolean
refused (Left why) part = Str.contains (Pattern part) why
refused (Right _) _ = false

-- The event of number `n`, of a kind, with what else it carries.
at :: Int -> String -> (Event -> Event) -> Event
at n kind fill = (fill blankEvent) { seq = n, kind = kind }

-- One round that ends below the bar: the candidate pinned, the check passed, the review at
-- `score` with a finding, the coach, the correction. `from` is the number of its first event.
roundBelow :: Int -> Int -> Int -> String -> Array Event
roundBelow from round score cand =
  [ at from "round" (_ { round = round, candidate = cand })
  , at (from + 1) "verify" (_ { round = round, request = "verify." <> show round })
  , at (from + 2) "verdict" (_ { round = round, request = "review." <> show round, score = score, major = 1 })
  , at (from + 3) "coach" (_ { round = round, request = "coach." <> show round, why = "below-the-bar" })
  , at (from + 4) "corrected" (_ { round = round, request = "correct." <> show round })
  ]

-- A round that is accepted: pinned, checked, reviewed at 9 with a minor finding.
roundAccepted :: Int -> Int -> String -> Array Event
roundAccepted from round cand =
  [ at from "round" (_ { round = round, candidate = cand })
  , at (from + 1) "verify" (_ { round = round, request = "verify." <> show round })
  , at (from + 2) "verdict" (_ { round = round, request = "review." <> show round, score = 9, minor = 1 })
  ]

-- The phase a journal folds to.
phaseOf :: Array Event -> Effect Phase
phaseOf events = case foldEvents events of
  Right l -> pure l.phase
  Left why -> throwException (error ("the journal cannot stand: " <> why))

-- Whether a journal is refused, saying a part of why.
refusedJournal :: Array Event -> String -> Boolean
refusedJournal events part = case foldEvents events of
  Left why -> Str.contains (Pattern part) why
  Right _ -> false

-- The loop a journal folds to, or the test fails.
folded :: Array Event -> Effect Loop
folded events = case foldEvents events of
  Right l -> pure l
  Left why -> throwException (error ("the journal cannot stand: " <> why))

-- The verdict of a text that stands, or the test fails.
verdictOf :: String -> Effect Verdict
verdictOf text = case parseVerdict pinned text of
  Right v -> pure v
  Left why -> throwException (error ("refused: " <> why))

-- A recipe by name, or the test fails.
recipe :: String -> Effect Recipe
recipe name = case recipeOf name of
  Right r -> pure r
  Left why -> throwException (error why)

cases :: Array Case
cases =
  describe "the loop: a verdict that stands"
    [ it "a criterion is `<id>: <text>`: the text may hold colons; an id that is not one, or an empty text, is refused" do
        case parseCriterion "C1: the count is right: one, not zero" of
          Right c -> do
            expectEq "the id" "C1" c.id
            expectEq "the text" "the count is right: one, not zero" c.text
          Left why -> failWith ("refused: " <> why)
        expectTrue "no colon" (refused (parseCriterion "C1 the count") "--criterion is")
        expectTrue "an empty text" (refused (parseCriterion "C1:   ") "says nothing")
        expectTrue "an id that is not one" (refused (parseCriterion "C 1: the count") "is not 1 to 32")
    , it "read strictly: the criteria pinned, each once; a finding about one of them, with a severity that is known" do
        expectTrue "a verdict that stands" (not (refused (parseVerdict pinned (verdictText 8 "major")) ""))
        expectTrue "prose around the JSON is allowed" (not (refused (parseVerdict pinned ("Here is my verdict:\n" <> verdictText 8 "minor" <> "\nDone.")) ""))
        expectTrue "no JSON" (refused (parseVerdict pinned "the change is fine") "no JSON object")
        expectTrue "a score out of scale" (refused (parseVerdict pinned (verdictText 11 "minor")) "not between 0 and 10")
        expectTrue "a criterion missing"
          (refused (parseVerdict pinned "{\"verdict\":{\"score\":5,\"criteria\":[{\"id\":\"C1\",\"met\":false,\"evidence\":\"x\"}],\"findings\":[]}}") "not about the criteria pinned")
        expectTrue "a criterion that is not pinned"
          (refused (parseVerdict pinned "{\"verdict\":{\"score\":5,\"criteria\":[{\"id\":\"C1\",\"met\":false,\"evidence\":\"x\"},{\"id\":\"C2\",\"met\":true,\"evidence\":\"y\"},{\"id\":\"C9\",\"met\":true,\"evidence\":\"z\"}],\"findings\":[]}}") "not about the criteria pinned")
        expectTrue "a criterion twice"
          (refused (parseVerdict pinned "{\"verdict\":{\"score\":5,\"criteria\":[{\"id\":\"C1\",\"met\":false,\"evidence\":\"x\"},{\"id\":\"C1\",\"met\":true,\"evidence\":\"y\"},{\"id\":\"C2\",\"met\":true,\"evidence\":\"z\"}],\"findings\":[]}}") "twice")
        expectTrue "a severity that is not known" (refused (parseVerdict pinned (verdictText 8 "huge")) "is not one of blocking")
        expectTrue "a finding without evidence is a claim, not a finding"
          (refused (parseVerdict pinned (Str.replace (Pattern ",\"evidence\":\"line 1 reads so\"") (Replacement "") (verdictText 8 "major"))) "has no evidence")
        expectTrue "a finding whose evidence is blank"
          (refused (parseVerdict pinned (Str.replace (Pattern "line 1 reads so") (Replacement "  ") (verdictText 8 "major"))) "has no evidence")
        expectTrue "a finding about no criterion of the verdict"
          (refused (parseVerdict pinned "{\"verdict\":{\"score\":8,\"criteria\":[{\"id\":\"C1\",\"met\":true,\"evidence\":\"x\"},{\"id\":\"C2\",\"met\":true,\"evidence\":\"y\"}],\"findings\":[{\"id\":\"F1\",\"criterion\":\"C9\",\"severity\":\"minor\",\"location\":\"a:1\",\"what\":\"w\",\"evidence\":\"read so\"}]}}") "names no criterion")
    , it "a score that does not agree with the rest is refused: a 9 with a blocking or major finding, a 9 with a criterion not met, a low score with nothing found" do
        expectTrue "a 9 with a blocking finding is not a 9" (refused (parseVerdict pinned (verdictText 9 "blocking")) "inconsistent")
        expectTrue "a 9 with a major finding" (refused (parseVerdict pinned (verdictText 9 "major")) "inconsistent")
        expectTrue "a 9 with a minor finding stands" (not (refused (parseVerdict pinned (verdictText 9 "minor")) "inconsistent"))
        expectTrue "a 10 with nothing found stands" (not (refused (parseVerdict pinned (verdictText 10 "")) ""))
        expectTrue "a 5 with everything met and nothing found" (refused (parseVerdict pinned (verdictText 5 "")) "inconsistent")
        expectTrue "an 8 with a major finding stands" (not (refused (parseVerdict pinned (verdictText 8 "major")) "inconsistent"))
    , it "the plan of the coach covers every finding once, each with a class, a location and a correction" do
        v <- verdictOf (verdictText 8 "major")
        expectTrue "a plan that covers the finding" (not (refused (parseCoach v (coachText oneCoach)) ""))
        expectTrue "no entry" (refused (parseCoach v (coachText "")) "does not cover")
        expectTrue "an id that is not a finding"
          (refused (parseCoach v (coachText (Str.replace (Pattern "\"finding\":\"F1\"") (Replacement "\"finding\":\"F9\"") oneCoach))) "does not cover")
        expectTrue "the finding twice" (refused (parseCoach v (coachText (oneCoach <> "," <> oneCoach))) "twice")
        expectTrue "no location"
          (refused (parseCoach v (coachText "{\"finding\":\"F1\",\"class\":\"old-version\",\"locations\":[],\"correction\":\"x\"}")) "names no location")
        expectTrue "no class"
          (refused (parseCoach v (coachText "{\"finding\":\"F1\",\"class\":\" \",\"locations\":[\"a:1\"],\"correction\":\"x\"}")) "`class` is empty")
    ]
  <> describe "the loop: the journal"
    [ it "nothing begun: the opening of round 1" do
        expectEq "empty" (OpenRound 1) emptyLoop.phase
    , it "a journal folds from the opening through two corrected rounds to the verified end, with the scores in order" do
        l <- folded (roundBelow 0 1 8 "aaaa" <> roundBelow 5 2 8 "bbbb" <> roundAccepted 10 3 "cccc" <> [ at 13 "final" (_ { request = "final.1" }) ])
        expectEq "the end" (Over "verified" "verified") l.phase
        expectEq "the scores" [ 8, 8, 9 ] l.scores
        expectEq "the rounds" 3 l.round
        expectEq "the candidate last pinned" "cccc" l.candidate
    , it "the loop takes one step at a time: the check runs once the round is pinned; a verdict at 9 leads to the final checks" do
        l0 <- folded [ at 0 "round" (_ { round = 1, candidate = "a" }) ]
        expectEq "the check of the round" VerifyRound l0.phase
        l1 <- folded (roundAccepted 0 1 "a")
        expectEq "the final checks" FinalChecks l1.phase
    , it "a check that fails is told by ONE correction (#560, the user 2026-12-20); the SECOND time in a row the coach is asked and one correction follows its plan; the THIRD time the loop is blocked" do
        let
          failed =
            [ at 0 "round" (_ { round = 1, candidate = "aaaa" })
            , at 1 "verify" (_ { round = 1, exitCode = 1 })
            , at 2 "corrected" (_ { round = 1 })
            , at 3 "round" (_ { round = 2, candidate = "bbbb" })
            , at 4 "verify" (_ { round = 2, exitCode = 1 })
            ]

          coached = failed <> [ at 5 "coach" (_ { round = 2, request = "coach.2", why = "verify-failed" }) ]

          blocked = coached <> [ at 6 "corrected" (_ { round = 2 }), at 7 "round" (_ { round = 3, candidate = "cccc" }), at 8 "verify" (_ { round = 3, exitCode = 1 }) ]
        expectEq "the first failure: the correction, told by the check" (CorrectRound "verify-failed") =<< phaseOf (take 2 failed)
        expectEq "the second failure: the coach" (CoachRound "verify-failed") =<< phaseOf failed
        -- The event of the coach names the reason it was asked; one of another reason refuses the journal.
        expectTrue "a coach event of another reason" (refusedJournal (failed <> [ at 5 "coach" (_ { round = 2, request = "coach.2", why = "below-the-bar" }) ]) "asked for verify-failed")
        l <- folded coached
        expectEq "one correction follows the plan" (CorrectRound "verify-failed") l.phase
        expectEq "the loop remembers what the coach was asked for" (Just { round: 2, why: "verify-failed" }) l.coach
        expectEq "the third failure: blocked" (Over "blocked" "verify-failed-thrice") =<< phaseOf blocked
        expectTrue "what the rule says" (Str.contains (Pattern "three times in a row") (ruleSaid "verify-failed-thrice"))
        -- One failure, then a pass: the run goes on to the review, and no coach is asked.
        expectEq "at the review" ReviewRound =<< phaseOf (take 4 failed <> [ at 4 "verify" (_ { round = 2 }) ])
    , it "the build of a round (the user, 2026-12-17: \"A build step in the engine\"): it comes before the round pins its candidate, once by round; one that fails sends the round to a correction, the second time to the coach, and the third time blocks the loop (#560)" do
        -- It ends well: the round opens as it would have, and pins its candidate after it.
        l1 <- folded [ at 0 "build" (_ { round = 1, request = "build.1" }), at 1 "round" (_ { round = 1, candidate = "aaaa" }) ]
        expectEq "the round is pinned after its build" VerifyRound l1.phase
        expectEq "the round that was built" 1 l1.built
        -- The journal is refused what does not stand: a second build for one round, the build of another round.
        expectTrue "a second build for one round" (refusedJournal [ at 0 "build" (_ { round = 1 }), at 1 "build" (_ { round = 1 }) ] "a second build")
        expectTrue "the build of a round not being opened" (refusedJournal [ at 0 "build" (_ { round = 2 }) ] "waited for")
        -- It fails: the round goes to a correction, and it is the round being opened.
        l2 <- folded [ at 0 "build" (_ { round = 1, request = "build.1", exitCode = 2 }) ]
        expectEq "the correction" (CorrectRound "build-failed") l2.phase
        expectEq "the round is the one being opened" 1 l2.round
        let
          twice = [ at 0 "build" (_ { round = 1, exitCode = 2 }), at 1 "corrected" (_ { round = 1 }), at 2 "build" (_ { round = 2, exitCode = 2 }) ]

          thrice = twice <> [ at 3 "coach" (_ { round = 2, request = "coach.2", why = "build-failed" }), at 4 "corrected" (_ { round = 2 }), at 5 "build" (_ { round = 3, exitCode = 2 }) ]
        expectEq "the second failure: the coach" (CoachRound "build-failed") =<< phaseOf twice
        expectEq "the third: blocked" (Over "blocked" "build-failed-thrice") =<< phaseOf thrice
        expectEq "the rule before this one is said by none" "a request of the loop did not end well" (ruleSaid "build-failed-twice")
        -- It fails once, then ends well: the next round opens after its own build.
        p2 <- phaseOf [ at 0 "build" (_ { round = 1, exitCode = 2 }), at 1 "corrected" (_ { round = 1 }), at 2 "build" (_ { round = 2 }), at 3 "round" (_ { round = 2, candidate = "bbbb" }) ]
        expectEq "at the check of round 2" VerifyRound p2
    , it "a BLOCKED loop is opened again, IN PLACE (#519, #559): `reopened` opens one round more on the candidate that is there, the counts of failures start again and the cap of rounds is raised by one; at most three times, and never a loop that is verified (a loop that FAILED its final checks is opened again at its correction: #797, the case after this one)" do
        let
          blocked = roundBelow 0 1 8 "same" <> [ at 5 "round" (_ { round = 2, candidate = "same" }) ] -- the correction changed nothing
          reopen k from = [ at from "reopened" (_ { round = k }), at (from + 1) "round" (_ { round = k + 1, candidate = "same" }) ]
          again = blocked <> reopen 2 6 <> reopen 3 8 <> reopen 4 10
        expectEq "blocked before" (Over "blocked" "candidate-unchanged") =<< phaseOf blocked
        l1 <- folded (blocked <> [ at 6 "reopened" (_ { round = 2 }) ])
        expectEq "one round more, at the opening" (OpenRound 3) l1.phase
        expectEq "the candidate is kept" "same" l1.candidate
        expectEq "reopened once" 1 l1.reopened
        expectEq "a candidate that did not change is not entered again" (Over "blocked" "candidate-unchanged") =<< phaseOf (blocked <> reopen 2 6)
        l3 <- folded again
        expectEq "three times" 3 l3.reopened
        expectTrue "a fourth is refused by the journal" (refusedJournal (again <> [ at 12 "reopened" (_ { round = 5 }) ]) "3 times in this run already")
        -- Not opened again: a loop that is over as verified, and a loop that is not over.
        expectTrue "verified" (refusedJournal (roundAccepted 0 1 "a" <> [ at 3 "final" (_ { request = "final.1" }), at 4 "reopened" (_ { round = 1 }) ]) "not opened again")
        expectTrue "in progress" (refusedJournal [ at 0 "round" (_ { round = 1, candidate = "a" }), at 1 "reopened" (_ { round = 1 }) ] "waited for")
        -- The counts of failures start again: a check that failed twice before the block fails once after
        -- the reopening, and it is a correction that follows, not the coach.
        let
          thrice =
            [ at 0 "round" (_ { round = 1, candidate = "a" }), at 1 "verify" (_ { round = 1, exitCode = 1 }), at 2 "corrected" (_ { round = 1 })
            , at 3 "round" (_ { round = 2, candidate = "b" }), at 4 "verify" (_ { round = 2, exitCode = 1 })
            , at 5 "coach" (_ { round = 2, request = "coach.2", why = "verify-failed" }), at 6 "corrected" (_ { round = 2 })
            , at 7 "round" (_ { round = 3, candidate = "c" }), at 8 "verify" (_ { round = 3, exitCode = 1 })
            ]
        expectEq "a correction again, not the block" (CorrectRound "verify-failed") =<< phaseOf (thrice <> [ at 9 "reopened" (_ { round = 3 }), at 10 "round" (_ { round = 4, candidate = "d" }), at 11 "verify" (_ { round = 4, exitCode = 1 }) ])
        -- The cap of rounds is raised by one by each reopening: after one, the tenth round is reviewed
        -- below the bar and the coach is asked, where a loop never reopened would be over.
        let
          after =
            roundBelow 0 1 8 "a"
              <> [ at 5 "round" (_ { round = 2, candidate = "a" }) ]
              <> [ at 6 "reopened" (_ { round = 2 }) ]
              <> join (map (\k -> roundBelow (7 + 5 * k) (3 + k) (if even k then 7 else 8) (show k)) (range 0 7))
        l10 <- folded after
        -- The tenth round was reviewed below the bar, its coach was asked and its correction made: the
        -- eleventh is to open. Without the reopening the tenth verdict would have ended the loop.
        expectEq "after the tenth round, reopened once" (OpenRound 11) l10.phase
        expectEq "ten rounds" 10 l10.round
        expectEq "reopened once" 1 l10.reopened
    , it "#797 (2026-12-21): final checks that fail on a failure that main has NOT do not end the run for good: `reopened` on a loop that FAILED stands it at ONE CORRECTION, in the next round; that round opens from its correction, under the ids of that round; a correction that changed nothing does not enter it; bounded by the three reopenings, ONE count with those of a blocked loop" do
        let
          -- A round `r` accepted at 9 whose final checks fail: three events, then the final one.
          failedFinal r cand =
            roundAccepted (3 * r - 3) r cand
              <> [ at (3 * r) "final" (_ { round = r, request = "final." <> show r, exitCode = 1, candidate = cand }) ]

          -- What one reopening writes and what follows it, with their numbers left to `numbered`: the reopening after
          -- the round `r` that failed, the correction of round `r + 1`, and that round, accepted and failed in its turn.
          once r cand =
            [ at 0 "reopened" (_ { round = r })
            , at 0 "corrected" (_ { round = r + 1, request = "correct." <> show (r + 1) })
            ]
              <> roundAccepted 0 (r + 1) cand
              <> [ at 0 "final" (_ { round = r + 1, request = "final." <> show (r + 1), exitCode = 1, candidate = cand }) ]

          numbered = mapWithIndex (\k e -> e { seq = k })

          first = failedFinal 1 "aaaa"

          second =
            [ at 6 "build" (_ { round = 2, request = "build.2", candidate = "bbbb" })
            , at 7 "round" (_ { round = 2, candidate = "bbbb" })
            , at 8 "verify" (_ { round = 2, request = "verify.2" })
            , at 9 "verdict" (_ { round = 2, request = "review.2", score = 9, minor = 1 })
            , at 10 "final" (_ { round = 2, request = "final.2", candidate = "bbbb" })
            ]

          thrice = numbered (first <> once 1 "bbbb" <> once 2 "cccc" <> once 3 "dddd")
        expectEq "failed before the reopening" (Over "failed" "final-checks-failed") =<< phaseOf first
        l1 <- folded (first <> [ at 4 "reopened" (_ { round = 1 }) ])
        expectEq "one correction, for the failures main has not" (CorrectRound "final-checks-failed") l1.phase
        expectEq "in the next round" 2 l1.round
        expectEq "reopened once" 1 l1.reopened
        -- The id it asks under says what it follows (#882): `correct.<round>` is the correction after a review or a coach, and may be
        -- taken in this round already; this one is `correct.<round>.after-final`.
        expectEq "the id of the correction" "correct.2.after-final" (requestId l1)
        expectEq "the candidate that failed is kept" "aaaa" l1.candidate
        -- The correction is a job of the loop: asked again when its limit of tokens in flight ends it (#739).
        l1' <- folded (first <> [ at 4 "reopened" (_ { round = 1 }), at 5 "extended" (_ { round = 2, request = "correct.2.after-final", exitCode = 125, limit = 9000 }) ])
        expectEq "asked again once" 1 l1'.again
        expectEq "at the limit the event names" 9000 l1'.limit
        expectEq "under the id of that asking" "correct.2.after-final.2" (requestId l1')
        -- The correction made: the NEXT round opens (not the one after it), from its build.
        let
          correction = [ at 4 "reopened" (_ { round = 1 }), at 5 "corrected" (_ { round = 2, request = "correct.2.after-final" }) ]
        expectEq "the opening of round 2" (OpenRound 2) =<< phaseOf (first <> correction)
        -- A journal the engine wrote BEFORE #882 names that correction `correct.2`: the event is read as it was written.
        expectEq "an old journal's event for the same correction" (OpenRound 2) =<< phaseOf (first <> [ at 4 "reopened" (_ { round = 1 }), at 5 "corrected" (_ { round = 2, request = "correct.2" }) ])
        expectEq "after the build of round 2, before its pin" (OpenRound 2) =<< phaseOf (first <> correction <> take 1 second)
        l2 <- folded (first <> correction <> second)
        expectEq "verified at last, in round 2" (Over "verified" "verified") l2.phase
        expectEq "both rounds are reviewed" [ 9, 9 ] l2.scores
        expectEq "the candidate verified is that of round 2" "bbbb" l2.candidate
        -- A correction that changed nothing: the next round is not entered, as after any correction.
        expectEq "blocked: the correction changed nothing" (Over "blocked" "candidate-unchanged") =<< phaseOf (first <> correction <> [ at 6 "round" (_ { round = 2, candidate = "aaaa" }) ])
        -- Three times at most, counted with the reopenings of a blocked loop.
        l4 <- folded thrice
        expectEq "failed a fourth time, after three reopenings" (Over "failed" "final-checks-failed") l4.phase
        expectEq "four rounds" 4 l4.round
        expectEq "reopened three times" 3 l4.reopened
        expectEq "reviewed four times, at 9" [ 9, 9, 9, 9 ] l4.scores
        expectTrue "a fourth is refused by the journal" (refusedJournal (thrice <> [ at 22 "reopened" (_ { round = 4 }) ]) "3 times in this run already")
        -- ONE count for both kinds: a reopening of a BLOCKED loop and those after final checks that fail are counted
        -- together, and the fourth of either kind is refused.
        let
          mixed =
            numbered
              ( first
                  <> [ at 0 "reopened" (_ { round = 1 }) -- after final checks that failed: 1
                     , at 0 "corrected" (_ { round = 2, request = "correct.2" })
                     , at 0 "round" (_ { round = 2, candidate = "aaaa" }) -- the correction changed nothing: blocked
                     , at 0 "reopened" (_ { round = 2 }) -- the reopening of a BLOCKED loop: 2
                     ]
                  <> roundAccepted 0 3 "bbbb"
                  <> [ at 0 "final" (_ { round = 3, request = "final.3", exitCode = 1, candidate = "bbbb" }) ]
                  <> once 3 "cccc" -- 3
              )

        l3 <- folded mixed
        -- three reopenings in all (1, 2 and 3 above); four rounds, three of them reviewed (the second entered none)
        expectEq "one of a blocked loop and two after failed final checks" [ 3, 4, 3 ] [ l3.reopened, l3.round, length l3.scores ]
        expectTrue "the fourth, of either kind, is refused" (refusedJournal (mixed <> [ at 18 "reopened" (_ { round = 4 }) ]) "3 times in this run already")
        expectEq "what the rule says" "the final checks failed on the candidate that was accepted" (ruleSaid "final-checks-failed")
    , it "the journal of run 2 of #499 (b30cd8e3) as the engine left it on 2026-12-21 at 09:39: FAILED at the final checks of round 5, after one reopening; under this rule a `reopened` after it stands the loop at the correction of round 6, and two reopenings are left" do
        events <-
          either (\why -> throwException (error ("a line of the journal cannot be read: " <> why))) pure
            (traverse decodeEvent journalOfB30cd8e3At0939)
        expectEq "twenty-five events" 25 (length events)
        l <- folded events
        expectEq "failed at the final checks of round 5" (Over "failed" "final-checks-failed") l.phase
        expectEq "round 5, reopened once" [ 5, 1 ] [ l.round, l.reopened ]
        expectEq "reviewed once, at 9" [ 9 ] l.scores
        expectEq "the candidate that was accepted" "b92a9883" l.candidate
        -- `flow resume --retry` writes the event that follows: the loop stands at its correction, in round 6.
        let
          next = at 25 "reopened" (_ { round = 5 })

        opened <- folded (events <> [ next ])
        expectEq "one correction more, for the failures main has not" (CorrectRound "final-checks-failed") opened.phase
        expectEq "in round 6" 6 opened.round
        expectEq "the id of the correction, a free one: it says what it follows (#882)" "correct.6.after-final" (requestId opened)
        expectEq "the candidate is kept" "b92a9883" opened.candidate
        expectEq "reopened twice: one is left" 2 opened.reopened
        expectEq "the coach asked last is still on record" (Just { round: 4, why: "verify-failed" }) opened.coach
    , it "a failure that main has not is measured ALONE before the loop is said to have failed (the word of the user of 2026-12-22 on question 11, #829): the journal of run 2 of #499 (b30cd8e3) as the engine left it on 2026-12-21 at 19:01 takes ONE event more, `rejudged`, when `--retry` runs each of those failures alone in the worktree of the run: every one green makes the loop VERIFIED (`rejudged`), in the round that failed, with no correction and no reopening spent; one that stayed red leaves the loop FAILED at the way of #797; anywhere else the event refuses the journal" do
        events <-
          either (\why -> throwException (error ("a line of the journal cannot be read: " <> why))) pure
            (traverse decodeEvent journalOfB30cd8e3At1901)
        expectEq "thirty-two events" 32 (length events)
        l <- folded events
        expectEq "failed at the final checks of round 6" (Over "failed" "final-checks-failed") l.phase
        expectEq "round 6, reopened twice: one is left" [ 6, 2 ] [ l.round, l.reopened ]
        expectEq "reviewed twice, at 9" [ 9, 9 ] l.scores
        expectEq "the candidate that was accepted" "1284583f" l.candidate
        -- The event `flow resume --retry` writes when every name is green alone: the exit code says that none stayed red.
        let
          rejudged n exit = at n "rejudged" (_ { round = 6, request = "final.6", exitCode = exit, why = "3 names run alone: 3 green, 0 red" })
        allGreen <- folded (events <> [ rejudged 32 0 ])
        expectEq "verified by the re-judgement" (Over "verified" "rejudged") allGreen.phase
        expectEq "the round that failed, and no reopening spent" [ 6, 2 ] [ allGreen.round, allGreen.reopened ]
        expectEq "the candidate kept" "1284583f" allGreen.candidate
        expectTrue "verified: the loop is over, and no event follows" (refusedJournal (events <> [ rejudged 32 0, at 33 "reopened" (_ { round = 6 }) ]) "over as verified")
        -- One name red alone: the loop stays where it stood, FAILED, and the way of #797 is its way.
        stillRed <- folded (events <> [ rejudged 32 1 ])
        expectEq "still failed" (Over "failed" "final-checks-failed") stillRed.phase
        let
          thenCorrected = events <> [ rejudged 32 1, at 33 "reopened" (_ { round = 6 }) ]
        expectEq "then one correction more, as before" (CorrectRound "final-checks-failed") =<< phaseOf thenCorrected
        -- Refused: the final checks of another round; before the final checks; twice.
        expectTrue "another request" (refusedJournal (events <> [ (rejudged 32 0) { request = "final.5" } ]) "final.6")
        expectTrue "before the final checks" (refusedJournal (roundAccepted 0 1 "a" <> [ at 3 "rejudged" (_ { round = 1, request = "final.1" }) ]) "waited for")
        expectTrue "twice" (refusedJournal (events <> [ rejudged 32 0, rejudged 33 0 ]) "the loop is over")
        expectEq "what the rule says" "the final checks failed on failures that pass alone in the worktree of the run (rows of chance): the candidate was accepted and stands verified" (ruleSaid "rejudged")
    , it "the same score three rounds in a row, below the bar, stalls the grade" do
        p <- phaseOf (roundBelow 0 1 8 "a" <> roundBelow 5 2 8 "b" <> [ at 10 "round" (_ { round = 3, candidate = "c" }), at 11 "verify" (_ { round = 3 }), at 12 "verdict" (_ { round = 3, score = 8, major = 1 }) ])
        expectEq "stalled" (Over "blocked" "grade-stalled") p
        -- 8, 7, 8 is not three in a row: the coach is asked.
        p7 <- phaseOf (roundBelow 0 1 8 "a" <> [ at 5 "round" (_ { round = 2, candidate = "b" }), at 6 "verify" (_ { round = 2 }), at 7 "verdict" (_ { round = 2, score = 7, major = 1 }) ])
        expectEq "the plan of the coach" (CoachRound "below-the-bar") p7
    , it "ten rounds without acceptance end the loop" do
        let
          nine = join (map (\k -> roundBelow (k * 5) (k + 1) (if even k then 8 else 7) (show k)) (range 0 8))

          tenth = [ at 45 "round" (_ { round = 10, candidate = "t" }), at 46 "verify" (_ { round = 10 }), at 47 "verdict" (_ { round = 10, score = 8, minor = 1 }) ]
        expectEq "the tenth round" (Over "blocked" "rounds-exhausted") =<< phaseOf (nine <> tenth)
    , it "a correction that changed nothing does not enter another round" do
        p <- phaseOf (roundBelow 0 1 8 "same" <> [ at 5 "round" (_ { round = 2, candidate = "same" }) ])
        expectEq "blocked" (Over "blocked" "candidate-unchanged") p
    , it "the final checks that fail end the loop as failed" do
        p <- phaseOf (roundAccepted 0 1 "a" <> [ at 3 "final" (_ { exitCode = 1 }) ])
        expectEq "failed" (Over "failed" "final-checks-failed") p
    , it "an event that the phase does not wait for refuses the journal: the numbers follow each other, and nothing is guessed" do
        expectTrue "a verdict before a check" (refusedJournal ([ at 0 "round" (_ { round = 1, candidate = "a" }), at 1 "verdict" (_ { round = 1, score = 9 }) ]) "waited for")
        expectTrue "a number skipped" (refusedJournal ([ at 0 "round" (_ { round = 1, candidate = "a" }), at 2 "verify" (_ { round = 1 }) ]) "does not follow")
        expectTrue "a round without a candidate" (refusedJournal ([ at 0 "round" (_ { round = 1 }) ]) "pins a candidate")
        expectTrue "the end, twice" (refusedJournal ([ at 0 "over" (_ { state = "blocked", rule = "x" }), at 1 "over" (_ { state = "blocked", rule = "y" }) ]) "over already")
        expectTrue "an end without its rule" (refusedJournal ([ at 0 "over" (_ { state = "blocked" }) ]) "names its state and its rule")
        expectTrue "what the driver found ends the loop" (not (refusedJournal ([ at 0 "round" (_ { round = 1, candidate = "a" }), at 1 "over" (_ { state = "blocked", rule = "verdict-invalid", why = "not a verdict" }) ]) ""))
    , it "a journal written under the RULE BEFORE is read as this rule reads its own (SPEC-560, round 1, F-1): the coach was asked then for a review below the bar alone, and its event says no reason" do
        let
          -- The rule before wrote `why` as "" on every event.
          before = map (\e -> e { why = "" }) (roundBelow 0 1 8 "aaaa")
        l <- folded (take 4 before)
        expectEq "the correction after the coach" (CorrectRound "below-the-bar") l.phase
        expectEq "the reason is remembered" (Just { round: 1, why: "below-the-bar" }) l.coach
        -- with its correction, the journal stands where any journal of this rule stands
        expectEq "then the opening of round 2" (OpenRound 2) =<< phaseOf before
        -- A whole run that landed under the rule before: a round below the bar, its coach and its correction, a round accepted, the final checks.
        landed <-
          folded
            ( map (\e -> e { why = "" })
                ( roundBelow 0 1 7 "aaaa"
                    <> [ at 5 "round" (_ { round = 2, candidate = "bbbb" })
                       , at 6 "verify" (_ { round = 2 })
                       , at 7 "verdict" (_ { round = 2, score = 9, minor = 1 })
                       , at 8 "final" (_ { round = 2, request = "final.1" })
                       ]
                )
            )
        expectEq "verified, as it ended then" (Over "verified" "verified") landed.phase
        expectEq "its scores" [ 7, 9 ] landed.scores
        -- A coach that says no reason where the coach was asked for a FAILED CHECK is refused: the rule before never wrote one (it blocked at the second failure).
        expectTrue "no reason at the coach of a failed check"
          ( refusedJournal
              [ at 0 "round" (_ { round = 1, candidate = "aaaa" })
              , at 1 "verify" (_ { round = 1, exitCode = 1 })
              , at 2 "corrected" (_ { round = 1 })
              , at 3 "round" (_ { round = 2, candidate = "bbbb" })
              , at 4 "verify" (_ { round = 2, exitCode = 1 })
              , at 5 "coach" (_ { round = 2, request = "coach.2", why = "" })
              ]
              "asked for verify-failed"
          )
    , it "the journal of run 2 of #499 (b30cd8e3), as the rule before wrote it: blocked then at its second failed check; under this rule it stands at the coach of round 2, and no coach was asked yet (SPEC-560, Q-3)" do
        events <-
          either (\why -> throwException (error ("a line of the journal cannot be read: " <> why))) pure
            (traverse decodeEvent journalOfB30cd8e3)
        expectEq "seven events" 7 (length events)
        l <- folded events
        expectEq "at the coach of round 2, for a check that failed twice" (CoachRound "verify-failed") l.phase
        expectEq "two checks failed in a row" 2 l.verifyFails
        expectEq "no coach yet" Nothing l.coach
        expectEq "round 2" 2 l.round
    , it "#739 (2026-12-21): a job of the loop whose limit of tokens in flight ended it is ASKED AGAIN: the event `extended` keeps the phase, counts the asking and names the limit of the next one; the asking has its own id; a phase that changes starts from its first asking; no other phase takes the event" do
        let
          -- two rounds whose check failed: the second failure in a row asks the coach (round 3)
          failed =
            roundBelow 0 1 8 "aaaa"
              <> [ at 5 "round" (_ { round = 2, candidate = "bbbb" })
                 , at 6 "verify" (_ { round = 2, request = "verify.2", exitCode = 1 })
                 , at 7 "corrected" (_ { round = 2, request = "correct.2" })
                 , at 8 "round" (_ { round = 3, candidate = "cccc" })
                 , at 9 "verify" (_ { round = 3, request = "verify.3", exitCode = 1 })
                 ]

          extended n req limit = at n "extended" (_ { round = 3, request = req, exitCode = 125, rule = "limit-tokens", limit = limit })
        l <- folded (failed <> [ extended 10 "coach.3" 5000, extended 11 "coach.3.2" 15000 ])
        expectEq "the phase is still that of the coach" (CoachRound "verify-failed") l.phase
        expectEq "asked again twice" 2 l.again
        expectEq "the limit of the last asking" 15000 l.limit
        expectEq "the id of the next asking" "coach.3.3" (requestId l)
        expectEq "its base id" "coach.3" (baseId l)
        l2 <- folded (failed <> [ extended 10 "coach.3" 5000, at 11 "coach" (_ { round = 3, request = "coach.3.2", why = "verify-failed" }) ])
        expectEq "the coach answered: the correction follows" (CorrectRound "verify-failed") l2.phase
        expectEq "a phase that changes starts from its first asking" [ 0, 0 ] [ l2.again, l2.limit ]
        expectEq "the ids of the askings" [ "coach.3", "coach.3.2", "coach.3.3" ] [ askId "coach.3" 0, askId "coach.3" 1, askId "coach.3" 2 ]
        expectTrue "where a check is waited for, the event is refused" (refusedJournal [ at 0 "round" (_ { round = 1, candidate = "aaaa" }), at 1 "extended" (_ { round = 1, request = "verify.1" }) ] "where the loop waited for")
        expectTrue "where the opening is waited for, the event is refused" (refusedJournal [ at 0 "extended" (_ { round = 1 }) ] "where the loop waited for")
        before <-
          either (\why -> throwException (error ("a line of a journal cannot be read: " <> why))) pure
            (traverse decodeEvent journalOfB30cd8e3)
        expectEq "an event of a journal written before #739 has no limit" [ 0, 0, 0 ] (map (_.limit) (take 3 before))
    , it "the journal of run 2 of #499 (b30cd8e3) as the engine left it on 2026-12-21 at 04:05: two ends written on a coach whose limit of tokens ended it (`coach-failed`, exit code 125) and a reopening between them; under this rule the loop stands at the coach of round 4, not blocked" do
        events <-
          either (\why -> throwException (error ("a line of the journal cannot be read: " <> why))) pure
            (traverse decodeEvent journalOfB30cd8e3At0405)
        expectEq "seventeen events" 17 (length events)
        l <- folded events
        expectEq "at the coach of round 4, for the two failed checks" (CoachRound "verify-failed") l.phase
        expectEq "round 4" 4 l.round
        expectEq "the reopening the engine wrote then is read as one" 1 l.reopened
        expectEq "asked again not yet" [ 0, 0 ] [ l.again, l.limit ]
        expectEq "the id of the coach to ask" "coach.4" (requestId l)
        -- an end of another kind on a job still ends the loop, and so does an end by exit code 125 that is not the failure of a job
        other <- folded [ at 0 "over" (_ { round = 1, state = "blocked", rule = "coach-failed", why = "the request `coach.1` ended with exit code 2" }) ]
        expectEq "a coach that failed otherwise" (Over "blocked" "coach-failed") other.phase
        notJob <- folded [ at 0 "over" (_ { round = 1, state = "blocked", rule = "verify-failed", why = "the request `verify.1` ended with exit code 125" }) ]
        expectEq "not the failure of a job" (Over "blocked" "verify-failed") notJob.phase
    , it "what the rules that end the loop say: the cap of rounds is ten, one more by each reopening" do
        expectTrue "rounds-exhausted" (Str.contains (Pattern "ten rounds, and one more by each time the loop was opened again") (ruleSaid "rounds-exhausted"))
    ]
  <> describe "the loop: the recipe"
    [ it "where a check is followed by a review, the two are one step, the loop; the rest of the recipe stands" do
        patch <- recipe "patch"
        expectEq "the names" [ "patch", "loop" ] (map (_.name) (withLoop patch).steps)
        case (withLoop patch).steps !! 1 of
          Just s -> expectEq "the kind of the loop" (Right unit) (case s.kind of
            Loop "verify" -> Right unit
            _ -> Left "not a loop on `verify`")
          Nothing -> failWith "no second step"
        bugfix <- recipe "bugfix"
        expectEq "a recipe with the pair at its end" [ "research", "fix", "loop" ] (map (_.name) (withLoop bugfix).steps)
        research <- recipe "research"
        expectEq "a recipe without the pair keeps its steps" (map (_.name) research.steps) (map (_.name) (withLoop research).steps)
    ]
  <> describe "the loop: a correction has a free id (#882, 2026-12-24)"
    [ it "the correction that follows a review or a coach of a round keeps the id every journal has held for it; the correction that opens a round after the final checks failed says what it follows"
        do
          let
            atRound n why = emptyLoop { round = n, phase = CorrectRound why }
          expectEq "after a coach" "correct.4" (baseId (atRound 4 "below-the-bar"))
          expectEq "after a failed check" "correct.4" (baseId (atRound 4 "verify-failed"))
          expectEq "after the final checks" "correct.4.after-final" (baseId (atRound 4 afterFinalChecks))
          expectEq "asked again, still free" "correct.4.after-final.2" (askId (baseId (atRound 4 afterFinalChecks)) 1)
    , it "the journal of the pilot run 698e9b04 as the engine left it folds as it stands: VERIFIED at round 8, opened again three times; and the two `corrected` of round 5 name one request, as the engine wrote them"
        do
          events <-
            either (\why -> throwException (error ("a line of the journal cannot be read: " <> why))) pure
              (traverse decodeEvent journalOf698e9b04At1143)
          expectEq "forty events" 40 (length events)
          l <- folded events
          expectEq "verified" (Over "verified" "verified") l.phase
          expectEq "round 8" 8 l.round
          expectEq "opened again three times" 3 l.reopened
          expectEq "the four reviews at 9" [ 5, 9, 9, 9 ] l.scores
          -- seq 23 and seq 27 are the record of the defect: one id for two corrections.
          expectEq "seq 23: the correction that opened round 5 after the final checks" (Just "correct.5") (map (_.request) (events !! 23))
          expectEq "seq 27: the `corrected` written when the check of round 5 failed — no correction between" (Just "correct.5") (map (_.request) (events !! 27))
    -- A GUARD, green under the rule before too: the second correction was `correct.5` then as well — that sameness IS the defect. What tells
    -- the two rules apart is the case above (the reopening's own correction is `.after-final` now). This one holds the loop to its phase.
    , it "the same journal cut at seq 26 — the check of round 5 has failed, no correction was launched — stands at the correction round 5 needs, under `correct.5` (a guard: the rule before gave the same id, and that sameness is the defect; the case above tells them apart)"
        do
          whole <-
            either (\why -> throwException (error ("a line of the journal cannot be read: " <> why))) pure
              (traverse decodeEvent journalOf698e9b04At1143)
          let
            cut = take 27 whole -- seq 0 to 26: the last is the failed `verify.5`
          l <- folded cut
          expectEq "at the correction of round 5" (CorrectRound "verify-failed") l.phase
          expectEq "round 5" 5 l.round
          expectEq "the id it asks under: the ledger holds `correct.5.after-final` (seq 23) and not this" "correct.5" (requestId l)
    ]
  where
  range from upto = if from > upto then [] else [ from ] <> range (from + 1) upto
