-- Test.Main — the functional tests of the read-only replay (RFC-056 phase 1).
--   sh adws/engine/test.sh      (= `spago build` and `spago test`)
-- Every recording here is synthetic or read from the file fixtures/issue-452.json.
-- Nothing is started, written or sent. The gate stage's controller is run by
-- test/unit/adw-gate-stage.test.ts.
module Test.Main (main) where

import Prelude

import Effect (Effect)

import Test.ADW.Gate (cases) as Gate
import Test.ADW.Codex (cases) as Codex
import Test.ADW.Glm (cases) as Glm
import Test.ADW.Route (cases) as Route
import Test.ADW.Document (cases) as Document
import Test.ADW.Ledger (cases) as Ledger
import Test.ADW.Flow (cases, againCases) as Flow
import Test.ADW.Loop (cases) as Loop
import Test.ADW.Printed (cases) as Printed
import Test.ADW.Research (cases) as Research
import Test.ADW.Limits (cases) as Limits
import Test.ADW.Docs (cases) as Docs
import Test.ADW.JobReport (cases) as JobReport
import Test.ADW.Trigger (cases) as Trigger
import Test.ADW.Workspace (cases) as Workspace
import Test.ADW.Issue452 (cases) as Issue452
import Test.ADW.Recording (cases) as Recording
import Test.ADW.Task (cases) as Task
import Test.ADW.Rules (cases) as Rules
import Test.ADW.Baseline (cases) as Baseline
import Test.ADW.Private (cases) as Private
import Test.ADW.Launch (cases) as Launch
import Test.Support (run)

main :: Effect Unit
main = run (Rules.cases <> Issue452.cases <> Recording.cases <> Gate.cases <> Task.cases <> Glm.cases <> Codex.cases <> Route.cases <> Workspace.cases <> Document.cases <> Ledger.cases <> Flow.cases <> Flow.againCases <> Loop.cases <> Printed.cases <> Research.cases <> Limits.cases <> Docs.cases <> Trigger.cases <> JobReport.cases <> Baseline.cases <> Private.cases <> Launch.cases)
