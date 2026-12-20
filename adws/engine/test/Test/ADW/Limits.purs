-- Test.ADW.Limits — the limits of a job of a model from the committed ledgers (#555, #559), on uses
-- written here (the shapes of the two runs of #499, as `flow limits` reads their records): the
-- limit from the most, the stages, the needs of the runs of a recipe. A time taken is the two
-- stamps of a unit, never the clock of its record (SPEC-560, round 1). The reading of the ledgers
-- as they are committed is test/unit/adw-flow.test.ts.
module Test.ADW.Limits (cases) where

import Prelude

import Data.Array (find, length)
import Data.Maybe (Maybe(..))

import ADW.Flow.Limits (Need, Use, latest, limitFor, limitOf, mostOf, needsOf, stagesOf)
import Test.Support (Case, describe, expectEq, failWith, it)

-- One record of use: what the job reported, the clock of the run at its settlement, and the time the unit took.
use :: String -> String -> String -> String -> Maybe Int -> Maybe Number -> Maybe Number -> Use
use workspace run kind stage tokens clock minutes = { workspace, run, kind, stage, tokens, clock, minutes }

-- Run 1 of #499 (6d74a91e) and run 2 (b30cd8e3), unit by unit as the ledgers hold them: the time each took from its
-- two stamps, and the clock of the run at its settlement (`wall-minutes`). A clock is not a time taken: the fix of run 1
-- ran 18.57 minutes and its record says 21.74; the correction of run 2 ran 8.48 and its record says 33.35.
jobs :: Array Use
jobs =
  [ use "d60f71f3" "6d74a91e" "delegate" "research" (Just 1095681) (Just 3.15) (Just (188.126 / 60.0))
  , use "d60f71f3" "6d74a91e" "delegate" "fix" (Just 4098599) (Just 21.74) (Just (1113.948 / 60.0))
  , use "d60f71f3" "b30cd8e3" "delegate" "research" (Just 540431) (Just 2.61) (Just (155.566 / 60.0))
  , use "d60f71f3" "b30cd8e3" "delegate" "fix" (Just 6994545) (Just 17.52) (Just (893.647 / 60.0))
  , use "d60f71f3" "b30cd8e3" "check" "build" Nothing (Just 17.62) (Just (5.384 / 60.0))
  , use "d60f71f3" "b30cd8e3" "check" "verify" Nothing (Just 24.85) (Just (631.631 / 60.0))
  , use "d60f71f3" "b30cd8e3" "delegate" "correct" (Just 2655768) (Just 33.35) (Just (508.795 / 60.0))
  , use "d60f71f3" "b30cd8e3" "check" "verify" Nothing (Just 45.75) (Just (743.833 / 60.0))
  ]

-- The stage of that name among the stages of some uses: its jobs, its most and its longest minutes.
stageIn :: Array Use -> String -> { jobs :: Int, most :: Int, timed :: Int, minutes :: Maybe Number }
stageIn uses name = case find (\s -> s.stage == name) (stagesOf uses) of
  Just s -> { jobs: s.jobs, most: s.most, timed: s.timed, minutes: s.minutes }
  Nothing -> { jobs: -1, most: -1, timed: -1, minutes: Nothing }

-- The tokens and the minutes of the need of a run.
needIn :: String -> Array Need -> Maybe { tokens :: Int, minutes :: Maybe Number }
needIn run needs = map (\n -> { tokens: n.tokens, minutes: n.minutes }) (find (\n -> n.run == run) needs)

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
  , it "by stage: the jobs that reported their usage, the most one used and the LONGEST ONE TOOK; a check is no job" do
      expectEq "the stages, in the order of their names" [ "correct", "fix", "research" ] (map (_.stage) (stagesOf jobs))
      -- the longest job of the stage is not the one that used the most (18.57 minutes for 4,098,599 tokens), and it is
      -- not the one whose record has the latest clock (21.74): the time each took, from its two stamps
      expectEq "fix: two jobs, the most 6994545, the longest 18.57 minutes" { jobs: 2, most: 6994545, timed: 2, minutes: Just (1113.948 / 60.0) } (stageIn jobs "fix")
      expectEq "research: the most 1095681, the longest 3.14 minutes" { jobs: 2, most: 1095681, timed: 2, minutes: Just (188.126 / 60.0) } (stageIn jobs "research")
      expectEq "correct: one job" { jobs: 1, most: 2655768, timed: 1, minutes: Just (508.795 / 60.0) } (stageIn jobs "correct")
      expectEq "a check makes no stage" { jobs: -1, most: -1, timed: -1, minutes: Nothing } (stageIn jobs "verify")
      expectEq "a limit by its stage" (Just 10492000) (limitFor (stagesOf jobs) "fix")
      expectEq "no job of the stage: no limit" Nothing (limitFor (stagesOf jobs) "review")
  , it "a job that reported no usage is not counted; a job whose start is not in the ledger has no time: the stage says the longest of the others, or that none is known" do
      let
        withUnreported =
          jobs <> [ use "d60f71f3" "b30cd8e3" "delegate" "review" Nothing (Just 40.0) (Just 30.0), use "d60f71f3" "b30cd8e3" "delegate" "research" Nothing (Just 50.0) (Just 99.0) ]
      expectEq "the research that reported none is not a job of the stage" { jobs: 2, most: 1095681, timed: 2, minutes: Just (188.126 / 60.0) } (stageIn withUnreported "research")
      expectEq "no stage of review" Nothing (limitFor (stagesOf withUnreported) "review")
      -- a usage given by hand: a settlement with no reservation before it
      let
        withUntimed =
          jobs <> [ use "2ea7fd08" "6a9032d4" "delegate" "coach" (Just 198366) (Just 12.0) Nothing, use "d60f71f3" "b30cd8e3" "delegate" "research" (Just 700000) (Just 5.0) Nothing ]
      expectEq "a stage of one job whose time is not known" { jobs: 1, most: 198366, timed: 0, minutes: Nothing } (stageIn withUntimed "coach")
      expectEq "the longest of those whose time is known" { jobs: 3, most: 1095681, timed: 2, minutes: Just (188.126 / 60.0) } (stageIn withUntimed "research")
      expectEq "a limit is of tokens alone" (Just 298000) (limitFor (stagesOf withUntimed) "coach")
      expectEq "the greater of two that are there" (Just 21.74) (latest (Just 3.15) (Just 21.74))
      expectEq "one that is not there" (Just 3.15) (latest Nothing (Just 3.15))
      expectEq "none" Nothing (latest Nothing Nothing)
  , it "what each run used: its tokens summed over its jobs; its minutes are its LENGTH, the clock of its last record since it opened, never a sum of clocks" do
      let
        recipes =
          [ { workspace: "d60f71f3", run: "6d74a91e", recipe: "bugfix" }
          , { workspace: "d60f71f3", run: "b30cd8e3", recipe: "bugfix" }
          ]

        needs = needsOf recipes jobs
      expectEq "two runs" 2 (length needs)
      expectEq "run 1: the tokens of its jobs, summed" (Just { tokens: 1095681 + 4098599, minutes: Just 21.74 }) (needIn "6d74a91e" needs)
      -- run 2: its jobs and not its checks (their tokens); its last record is at 45.75 minutes. A sum of its clocks would say 141.7
      expectEq "run 2: its jobs, and its length" (Just { tokens: 540431 + 6994545 + 2655768, minutes: Just 45.75 }) (needIn "b30cd8e3" needs)
      -- a run whose records say no clock has no length
      let
        noClock = needsOf recipes [ use "aa000000" "11111111" "delegate" "fix" (Just 5) Nothing (Just 2.0) ]
      expectEq "no clock: no length" (Just { tokens: 5, minutes: Nothing }) (needIn "11111111" noClock)
      case mostOf "bugfix" needs of
        Just m -> do
          expectEq "two runs of it" 2 m.runs
          expectEq "the run that used the most" "b30cd8e3" m.need.run
          expectEq "its tokens" (540431 + 6994545 + 2655768) m.need.tokens
          expectEq "its minutes: its length" (Just 45.75) m.need.minutes
        Nothing -> failWith "no run of `bugfix` in the needs"
      expectEq "no run of another recipe" Nothing (mostOf "patch" needs)
  ]
