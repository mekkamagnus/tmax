-- Test.ADW.Limits — the limits of a job of a model from the committed ledgers (#555, #559), on uses
-- written here (the shapes of the pilot of #499): the limit from the most, the stages, the needs of
-- the runs of a recipe. The command, on ledgers written by a test, is test/unit/adw-flow.test.ts.
module Test.ADW.Limits (cases) where

import Prelude

import Data.Array (find, length)
import Data.Maybe (Maybe(..), fromMaybe)

import ADW.Flow.Limits (Need, Stage, Use, limitFor, limitOf, mostOf, needsOf, stagesOf)
import Test.Support (Case, describe, expectEq, failWith, it)

-- One record of use.
use :: String -> String -> String -> String -> Maybe Int -> Number -> Use
use workspace run kind stage tokens minutes = { workspace, run, kind, stage, tokens, minutes }

-- The jobs and the check of the two runs of #499, as `flow limits` reads their records.
jobs :: Array Use
jobs =
  [ use "d60f71f3" "6d74a91e" "delegate" "research" (Just 540431) 2.5
  , use "d60f71f3" "6d74a91e" "delegate" "fix" (Just 4098599) 21.5
  , use "d60f71f3" "b30cd8e3" "delegate" "research" (Just 610000) 3.25
  , use "d60f71f3" "b30cd8e3" "delegate" "fix" (Just 6994545) 17.5
  , use "d60f71f3" "b30cd8e3" "delegate" "correct" (Just 2000000) 9.0
  , use "d60f71f3" "b30cd8e3" "check" "verify" Nothing 5.25
  ]

-- The stage of that name among the stages of some uses: its jobs, its most and its longest minutes.
stageIn :: Array Use -> String -> { jobs :: Int, most :: Int, minutes :: Number }
stageIn uses name = case find (\s -> s.stage == name) (stagesOf uses) of
  Just s -> { jobs: s.jobs, most: s.most, minutes: s.minutes }
  Nothing -> { jobs: -1, most: -1, minutes: -1.0 }

-- The tokens of the need of a run.
tokensIn :: String -> Array Need -> Array Int
tokensIn run needs = fromMaybe [] (map (\n -> [ n.tokens ]) (find (\n -> n.run == run) needs))

cases :: Array Case
cases = describe "the limit of a job, measured from the committed ledgers (#555, #559)"
  [ it "a limit is the most a job used, times one and a half, rounded up to a thousand; nothing used gives nothing" do
      expectEq "the fix of run 2 of #499" 10492000 (limitOf 6994545)
      expectEq "a research" 1644000 (limitOf 1095681)
      expectEq "a coach" 298000 (limitOf 198366)
      expectEq "a review" 1708000 (limitOf 1138056)
      expectEq "exactly on a thousand" 600000 (limitOf 400000)
      expectEq "a thousand" 2000 (limitOf 1000)
      expectEq "nothing" 0 (limitOf 0)
  , it "by stage: the jobs that reported their usage, the most one used and the longest one took; a check is no job" do
      expectEq "the stages, in the order of their names" [ "correct", "fix", "research" ] (map (_.stage) (stagesOf jobs))
      -- the longest job of the stage is not the one that used the most: 21.5 minutes for 4,098,545 tokens
      expectEq "fix: two jobs, the most 6,994,545, the longest 21.5 minutes" { jobs: 2, most: 6994545, minutes: 21.5 } (stageIn jobs "fix")
      expectEq "research" { jobs: 2, most: 610000, minutes: 3.25 } (stageIn jobs "research")
      expectEq "a check makes no stage" { jobs: -1, most: -1, minutes: -1.0 } (stageIn jobs "verify")
      expectEq "a limit by its stage" (Just 10492000) (limitFor (stagesOf jobs) "fix")
      expectEq "no job of the stage: no limit" Nothing (limitFor (stagesOf jobs) "review")
  , it "a job that reported no usage is not counted" do
      let
        withUnreported =
          jobs <> [ use "d60f71f3" "b30cd8e3" "delegate" "review" Nothing 30.0, use "d60f71f3" "b30cd8e3" "delegate" "research" Nothing 99.0 ]
      expectEq "the research that reported none is not a job of the stage" { jobs: 2, most: 610000, minutes: 3.25 } (stageIn withUnreported "research")
      expectEq "no stage of review" Nothing (limitFor (stagesOf withUnreported) "review")
      expectEq "the stages" [ "correct", "fix", "research" ] (map (_.stage) (stagesOf withUnreported :: Array Stage))
  , it "what each run used, and the run of a recipe that used the most" do
      let
        recipes =
          [ { workspace: "d60f71f3", run: "6d74a91e", recipe: "bugfix" }
          , { workspace: "d60f71f3", run: "b30cd8e3", recipe: "bugfix" }
          ]

        needs = needsOf recipes jobs
      expectEq "two runs" 2 (length needs)
      expectEq "run 1: the tokens of its jobs, summed" [ 540431 + 4098599 ] (tokensIn "6d74a91e" needs)
      expectEq "run 2: its jobs, and not its check" [ 610000 + 6994545 + 2000000 ] (tokensIn "b30cd8e3" needs)
      case mostOf "bugfix" needs of
        Just m -> do
          expectEq "two runs of it" 2 m.runs
          expectEq "the run that used the most" "b30cd8e3" m.need.run
          expectEq "its tokens" (610000 + 6994545 + 2000000) m.need.tokens
          expectEq "its minutes, its check included" 35.0 m.need.minutes
        Nothing -> failWith "no run of `bugfix` in the needs"
      expectEq "no run of another recipe" Nothing (mostOf "patch" needs)
  ]
