-- Test.ADW.Flow — the rules of the workflows (RFC-056, checkpoint 6), on records written
-- here: the recipes, what the scope of a flow refuses, the record of a flow to and from
-- its text, where a run stands in its recipe, and what the prompt of a step passes on and
-- never asks. The commands, with a worktree and the stand-in of a provider, are
-- test/unit/adw-flow.test.ts.
module Test.ADW.Flow (cases, againCases) where

import Prelude

import Data.Array ((!!), all, any, drop, elem, filter, find, length, nub, take, uncons)
import Data.Either (Either(..), either)
import Data.Maybe (Maybe(..))
import Data.String (contains, length, replace, take) as Str
import Data.String.Pattern (Pattern(..), Replacement(..))
import Data.String.Common (split)
import Effect (Effect)
import Effect.Exception (throwException, error)

import ADW.Flow (Check, Flow, Recipe, StepKind(..), TryEnd(..), againMark, againSaid, againWhy, askedAgain, attemptCap, checkAgain, checkNames, decodeFlow, encodeFlow, endSaid, extraChecks, flowOf, hasCheck, keptJobFlags, keptJobOf, killed, killedAgain, knownChecks, plan, promptText, recipes, recipeOf, researchAgain, tryEndOf, withKeptJob)
import ADW.Args (on, valueOf)
import ADW.Flow.Loop (withLoop)
import ADW.Route (Role(..))
import ADW.Task.Ledger (Line, blank, foldLines, unknownCredits, unknownTokens)
import ADW.Workspace (checkStage)
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- A text of `n` times a word.
repeated :: Int -> String -> String
repeated n word = go n
  where
  go k = if k <= 0 then "" else word <> go (k - 1)

base :: String
base = "0123456789abcdef0123456789abcdef01234567"

verifyCheck :: Check
verifyCheck = { name: "verify", argv: [ "bun", "test", "a.test.ts" ] }

given :: { recipe :: String, request :: String, spec :: String, issues :: Array String, checks :: Array Check, base :: String, by :: String, route :: String, codex :: String, glm :: String, graded :: Boolean, docs :: Boolean, criteria :: Array String }
given =
  { recipe: "bugfix"
  , request: "the count is one short"
  , spec: ""
  , issues: [ "402" ]
  , checks: [ verifyCheck ]
  , base
  , by: "coordinator"
  , route: "glm-auto"
  , codex: "codex"
  , glm: "claude"
  , graded: false
  , criteria: []
  , docs: false
  }

-- Whether a refusal says a part of what it should.
refused :: Either String Flow -> String -> Boolean
refused (Left why) part = Str.contains (Pattern part) why
refused (Right _) _ = false

has :: String -> String -> Boolean
has part text = Str.contains (Pattern part) text

-- The task is opened with no token allowance.
opened :: Array Line
opened = [ blank { seq = 0, kind = "task-opened", calls = 12, timeMs = 100000, tokens = unknownTokens } ]

-- A reservation of one call, a delegation.
reserved :: Int -> String -> Line
reserved seq request = blank { seq = seq, kind = "reserved", request = request, rkind = "delegate", calls = 1, timeMs = 100, tokens = unknownTokens }

settled :: Int -> String -> Int -> Line
settled seq request exit = blank { seq = seq, kind = "settled", request = request, exitCode = exit, timeMs = 50, tokens = unknownTokens, credits = unknownCredits }

-- A refusal of a request.
denied :: Int -> String -> Line
denied seq request = blank { seq = seq, kind = "denied", request = request, rule = "duplicate-assignment", reason = "x" }

-- The steps of a recipe as the plan sees them, for the task folded from the records.
-- Records that cannot stand fail the test.
states :: Recipe -> Array Line -> Effect (Array { name :: String, state :: String, attempts :: Int, request :: String })
states r records = case foldLines (opened <> records) of
  Right t -> pure (map (\s -> { name: s.name, state: s.state, attempts: s.attempts, request: s.request }) (plan r t { loop: "", docs: "" }).steps)
  Left why -> throwException (error ("the records cannot stand: " <> why))

-- The request of the first step that did not end well ("" when every step did).
currentRequest :: Array { name :: String, state :: String, attempts :: Int, request :: String } -> String
currentRequest seen = case uncons (filter (\s -> s.state /= "ok") seen) of
  Just { head } -> head.request
  Nothing -> ""

framing :: { workspace :: String, run :: String, worktree :: String, branch :: String }
framing = { workspace: "0f0e0d0c", run: "aaaaaaaa", worktree: "/private/src.adw-aaaaaaaa", branch: "adw/0f0e0d0c-aaaaaaaa" }

cases :: Array Case
cases =
  describe "the workflows: the recipes"
    [ it "eight recipes, each named once; every step is a stage of a run, named once in its recipe; every check is named once" do
        expectEq "eight" 8 (length recipes)
        expectTrue "named once" (length (nub (map (_.name) recipes)) == length recipes)
        expectTrue "every step is a stage, named once in its recipe"
          ( all
              (\r -> length (nub (map (_.name) r.steps)) == length r.steps && all (\s -> checkStage s.name == Right unit) r.steps)
              recipes
          )
        expectTrue "every check is one of the recipe, once" (all (\r -> length (nub (checkNames r)) == length (checkNames r)) recipes)
    , it "a recipe nobody knows is refused, and the eight are named in the refusal" do
        expectTrue "refused" (case recipeOf "nope" of
          Left why -> has "research, rfc, planning, implement, bugfix, patch, docs, delivery" why
          Right _ -> false)
    ]
  <> describe "the workflows: the scope of a flow"
    [ it "what a start is held to: every check has its command, the route is one the job knows, the executables are named" do
        expectTrue "the scope stands" (not (refused (flowOf given) ""))
        expectTrue "a check without its command" (refused (flowOf given { checks = [] }) "the check `verify`")
        expectTrue "a command for a check the recipe has not" (refused (flowOf given { checks = [ verifyCheck, { name: "docs", argv: [ "true" ] } ] }) "has no such check")
        expectTrue "a route the job does not know" (refused (flowOf given { route = "cheapest" }) "codex-first, glm-auto")
        expectTrue "an issue that is not a number" (refused (flowOf given { issues = [ "four" ] }) "--issue is a number")
        expectTrue "no request" (refused (flowOf given { request = "  " }) "no --input")
        expectTrue "a base that is not a commit" (refused (flowOf given { base = "HEAD" }) "not the full id")
    , it "an executable given by a relative path is refused: a job runs in the worktree, where it would not be found" do
        expectTrue "relative" (refused (flowOf given { glm = "fixtures/flow/fake-model" }) "an absolute path")
        expectTrue "a name of the PATH" (not (refused (flowOf given { glm = "claude" }) ""))
        expectTrue "an absolute path" (not (refused (flowOf given { glm = "/usr/local/bin/claude" }) ""))
    , it "the record of a flow, to and from its text; a record that cannot be read refuses the flow" do
        case flowOf given of
          Left why -> throwException (error ("refused: " <> why))
          Right fl -> do
            case decodeFlow (encodeFlow fl) of
              Right back -> expectEq "the same flow" fl back
              Left why -> throwException (error ("not read back: " <> why))
            expectTrue "not a record" (refused (decodeFlow "not json") "")
            expectTrue "another version"
              (refused (decodeFlow (Str.replace (Pattern "\"v\": 2") (Replacement "\"v\": 3") (encodeFlow fl))) "versions 1 and 2")
            expectTrue "a record whose route is not one the job knows"
              (refused (decodeFlow (Str.replace (Pattern "\"route\": \"glm-auto\"") (Replacement "\"route\": \"\"") (encodeFlow fl))) "--route is one of")
            expectTrue "a record without its executables"
              (refused (decodeFlow (Str.replace (Pattern "\"glm\": \"claude\"") (Replacement "\"glm\": \"\"") (encodeFlow fl))) "no executable")
    , it "the flags of a job the run keeps (SPEC-886, #910): only those the start was GIVEN, among the list; a version 1 record keeps none; a version 2 record without `job` is refused" do
        let
          flags =
            [ { k: "--deadline-ms", v: "3600000" }
            , { k: "--route", v: "glm-auto" } -- the run's, not a job's
            , { k: "--no-quota", v: "" }
            , { k: "--calls", v: "40" } -- an allowance: the task keeps it
            , { k: "--max-tokens", v: "900000" }
            ]
        expectEq "the given ones, in their order"
          [ { k: "--deadline-ms", v: "3600000" }, { k: "--no-quota", v: "" }, { k: "--max-tokens", v: "900000" } ]
          (keptJobOf flags)
        expectEq "the twelve names a resume reads again" 12 (length keptJobFlags)
        expectTrue "every name is read by a job of the engine" (all (\n -> elem n keptJobFlags) [ "--deadline-ms", "--quota-deadline-ms", "--max-tokens", "--quota-url", "--quota-settings", "--quota-limit", "--estimate-ms", "--estimate-tokens", "--final-estimate-ms", "--heavy-lock-dir", "--no-token-limit", "--no-quota" ])
        case flowOf given of
          Left why -> throwException (error ("refused: " <> why))
          Right fl -> do
            -- A record of version 1, as the runs before this piece were started: no `job` in it, version 1.
            let
              -- The line of `job` as the record prints it, with the comma of the line before.
              jobLine = ",\n  \"job\": []"

              v1 = Str.replace (Pattern jobLine) (Replacement "") (Str.replace (Pattern "\"v\": 2") (Replacement "\"v\": 1") (encodeFlow fl))
            expectTrue "the record of version 1 has no `job`" (not (Str.contains (Pattern "\"job\"") v1))
            case decodeFlow v1 of
              Left why -> throwException (error ("a record of version 1 was refused: " <> why))
              Right back -> expectEq "no flag of a job kept" [] back.job
            -- The same record with flags kept: written as version 2 and read back.
            let
              kept = fl { job = keptJobOf flags }
            expectTrue "the record prints the kept flags" (Str.contains (Pattern "\"v\": \"3600000\"") (encodeFlow kept))
            case decodeFlow (encodeFlow kept) of
              Left why -> throwException (error ("not read back: " <> why))
              Right back -> expectEq "the same flow, with its flags of a job" kept back
            -- Version 2 without `job`: a record that cannot be read refuses the flow whole.
            expectTrue "version 2 without `job`" (refused (decodeFlow (Str.replace (Pattern jobLine) (Replacement "") (encodeFlow fl))) "field `job`")
    , it "a resume reads the kept flags where its command line gives none; a flag of the command line wins; one given nowhere is the engine's default" do
        case flowOf given of
          Left why -> throwException (error ("refused: " <> why))
          Right plain -> do
            let
              fl = plain { job = [ { k: "--deadline-ms", v: "3600000" }, { k: "--no-quota", v: "" } ] }

              typed = [ { k: "--id", v: "0f0e0d0c" }, { k: "--deadline-ms", v: "1200000" } ]

              merged = withKeptJob fl typed
            expectEq "the kept deadline is not given twice" 1 (length (filter (\g -> g.k == "--deadline-ms") merged))
            expectEq "the command line wins" "1200000" (valueOf "--deadline-ms" "" merged)
            expectEq "the one it does not give is kept" true (on "--no-quota" merged)
            expectEq "nothing typed: all kept" fl.job (withKeptJob fl [])
            expectEq "a run started before the piece: nothing to keep" typed (withKeptJob plain typed)
    ]
  <> describe "the workflows: where a run stands"
    [ it "nothing done: every step is pending, and the first is the current one" do
        bugfix <- recipeOf' "bugfix"
        seen <- states bugfix []
        expectEq "pending" [ "pending", "pending", "pending", "pending" ] (map (_.state) seen)
        expectEq "no request yet" [ "", "", "", "" ] (map (_.request) seen)
    , it "what ended well is behind the run; the first step that did not is where it stands, and the rest is not begun" do
        bugfix <- recipeOf' "bugfix"
        let
          records = [ reserved 1 "research.1", settled 2 "research.1" 0, reserved 3 "fix.1", settled 4 "fix.1" 0, reserved 5 "verify.1", settled 6 "verify.1" 1 ]
        seen <- states bugfix records
        expectEq "ok, ok, failed, pending" [ "ok", "ok", "failed", "pending" ] (map (_.state) seen)
        expectEq "the tries and the requests" [ "1 research.1", "1 fix.1", "1 verify.1", "0 " ] (map (\s -> show s.attempts <> " " <> s.request) seen)
        expectEq "the run stands at the check, by the request that failed" "verify.1" (currentRequest seen)
    , it "an open reservation is open (it is looked up, never launched again); a refusal is denied; the tries are counted and the last one said" do
        patch <- recipeOf' "patch"
        isOpen <- states patch [ reserved 1 "patch.1" ]
        expectEq "open, and the two steps after it not begun" [ "open", "pending", "pending" ] (map (_.state) isOpen)
        isDenied <- states patch [ denied 1 "patch.1" ]
        expectEq "denied, and the two steps after it not begun" [ "denied", "pending", "pending" ] (map (_.state) isDenied)
        twice <- states patch [ reserved 1 "patch.1", settled 2 "patch.1" 1, reserved 3 "patch.2", settled 4 "patch.2" 2 ]
        expectEq "two tries, the last one said, failed" [ "2 patch.2 failed" ]
          (map (\s -> show s.attempts <> " " <> s.request <> " " <> s.state) (take 1 twice))
        expectEq "the run stands at the step tried twice" "patch.2" (currentRequest twice)
        expectEq "a step is tried at most three times in a run" 3 attemptCap
    ]
  <> describe "the workflows: the prompt of a step"
    [ it "what came before is passed on by the path of its answer; the request and the issue are in it; a build is asked to commit nothing" do
        bugfix <- recipeOf' "bugfix"
        fl <- flowOf' "bugfix"
        research <- stepAt bugfix 0
        fix <- stepAt bugfix 1
        let
          answer = "REVIEW-MARKER: 2 findings, both minor"

          before = [ { step: "research", attempt: 1, answer } ]

          prompt1 = promptText framing fl bugfix research "attempt 1 of 3" []

          prompt2 = promptText framing fl bugfix fix "attempt 2 of 3" before
        expectTrue "the first step is told nothing came before" (has "Nothing: this is the first step." prompt1)
        -- The TEXT of the answer travels in the prompt: a job reads its prompt where it may not
        -- read the folder of the run.
        expectTrue "the answer of the research, as its text" (has ("### The answer of `research`\n\n" <> answer) prompt2)
        expectTrue "a long answer is cut, and the prompt says so"
          (has "(the answer is cut here: " (promptText framing fl bugfix fix "attempt 2 of 3" [ { step: "research", attempt: 1, answer: repeated 4010 "xxxxx" } ]))
        expectTrue "the work" (has "the count is one short" prompt2)
        expectTrue "the issue" (has "The issue: 402." prompt2)
        expectTrue "the worktree and the branch" (has "checkout `/private/src.adw-aaaaaaaa` (branch `adw/0f0e0d0c-aaaaaaaa`" prompt2)
        expectTrue "a build commits nothing, and no instruction asks it to" (has "Change the checkout and commit nothing" prompt2 && not (has "Commit the work" prompt2) && not (has "Commit it" prompt2))
        expectTrue "the attempt is in the prompt, so no two tries ask the same thing" (has "attempt 2 of 3" prompt2 && not (has "attempt 2 of 3" prompt1))
    , it "a review is asked to change nothing" do
        bugfix <- recipeOf' "bugfix"
        fl <- flowOf' "bugfix"
        review <- stepAt bugfix 3
        expectTrue "change nothing" (has "Change nothing: not a file, not a commit" (promptText framing fl bugfix review "attempt 1 of 3" []))
        expectTrue "a review reads only" (case review.kind of
          Model Review _ -> true
          _ -> false)
    , it "no recipe that has a loop keeps another step named as a request of its loop (SPEC-560, round 4, F-28): one id, one request" do
        let
          requests = [ "build", "verify", "review", "coach", "correct", "final" ]

          hasALoop r = any (isALoop <<< _.kind) (withLoop r).steps

          isALoop (Loop _) = true
          isALoop _ = false

          offender r = case find (\x -> elem x.name requests) (withLoop r).steps of
            Just x
              | hasALoop r -> r.name <> ": `" <> x.name <> "` is named as a request of the loop"
              | otherwise -> ""
            Nothing -> ""
        expectEq "no recipe offends" [] (filter (\t -> t /= "") (map offender recipes))
        -- the two recipes that once had a step named `build` name it `implement` now
        implement <- recipeOf' "implement"
        delivery <- recipeOf' "delivery"
        expectEq "the steps of `implement`" [ "implement", "verify", "review" ] (map (_.name) implement.steps)
        expectEq "the steps of `delivery` end as `patch` does" [ "rfc", "rfc-check", "spec", "implement", "verify", "review" ] (drop 1 (map (_.name) delivery.steps))
    ]  where
  recipeOf' name = case recipeOf name of
    Right r -> pure r
    Left why -> throwException (error why)

  flowOf' name = case flowOf given { recipe = name } of
    Right fl -> pure fl
    Left why -> throwException (error ("refused: " <> why))

  stepAt r i = case r.steps !! i of
    Just s -> pure s
    Nothing -> throwException (error ("no step " <> show i))

-- The classes of the end of a try of a job of a model, what the engine asks again, and which recipes take
-- a row alone (SPEC-886).
againCases :: Array Case
againCases = describe "the classes of the end of a try, and what the engine asks again (SPEC-886)"
  [ it "nine exit codes, each in one class; asked again: a deadline, a failure, an unreadable answer, a crash; stays: the limit of tokens, another model, a provider that cannot start or be found, a signal" do
        expectEq "the deadline" ByDeadline (tryEndOf 124)
        expectEq "the CLI said failed" JobFailed (tryEndOf 1)
        expectEq "unreadable" Unreadable (tryEndOf 2)
        expectEq "a crash" Crashed (tryEndOf 7)
        expectEq "the limit of tokens" TokenLimit (tryEndOf 125)
        expectEq "another model" OtherModel (tryEndOf 3)
        expectEq "not started" NotStarted (tryEndOf 126)
        expectEq "not found" NotFound (tryEndOf 127)
        expectEq "a signal" Signalled (tryEndOf 129)
        expectEq "asked again" [ true, true, true, true, false, false, false, false, false ] (map askedAgain [ 124, 1, 2, 7, 125, 3, 126, 127, 129 ])
        -- A check: killed by a signal (128 and the number of the signal, as 137) or by its deadline.
        expectEq "killed" [ true, true, false, false, false ] (map killed [ 137, 124, 1, 0, 128 - 1 ])
    , it "each class in words, and the name its reservation keeps: a rule name as the committed ledger takes them" do
        expectEq "the deadline" "its deadline ended it (exit code 124)" (endSaid 124)
        expectEq "a crash names its code" "it crashed (exit code 7)" (endSaid 7)
        expectEq "the names" [ "asked-again-deadline", "asked-again-failed", "asked-again-unreadable", "asked-again-crashed", "", "" ]
          (map againWhy [ 124, 1, 2, 7, 125, 129 ])
        -- A JOB killed by a kill (137, as a shell reports a SIGKILL) is asked again too: nothing bounds it.
        expectEq "a job killed by a kill" "asked-again-crashed" (againWhy 137)
        expectEq "the name of a research" "asked-again-answer" researchAgain
        expectEq "the name of a check killed" "asked-again-killed" killedAgain
        expectEq "the name of a check that failed untold" "asked-again-check" checkAgain
        let
          names = map againWhy [ 124, 1, 2, 7 ] <> [ researchAgain, killedAgain, checkAgain ]

          letters = split (Pattern "") "abcdefghijklmnopqrstuvwxyz-"

          isRule n = Str.length n <= 48 && all (\c -> elem c letters) (split (Pattern "") n)
        expectTrue "each begins with the mark" (all (\n -> Str.take (Str.length againMark) n == againMark) names)
        expectTrue "each is a rule name" (all isRule names)
        expectEq "in words"
          [ "the try before it was ended by its deadline", "the try before it failed", "the answer of the try before it does not stand", "the check before it was killed before it ended" ]
          (map againSaid [ "asked-again-deadline", "asked-again-failed", researchAgain, killedAgain ])
    , it "a row alone goes to every recipe that HAS a check, graded or not; a recipe without one is refused it; the build, the final checks and the proof stay with a loop" do
        expectEq "six recipes with a check" 6 (length (filter hasCheck recipes))
        expectTrue "`research` and `planning` have none" (all (not <<< hasCheck) (map recipeOr [ "research", "planning" ]))
        expectEq "bugfix, not graded: a row alone" [ "alone" ] (extraChecks "bugfix" false false)
        expectEq "graded: all four" [ "build", "final", "prove", "alone" ] (extraChecks "implement" true false)
        expectEq "planning: none" [] (extraChecks "planning" false false)
        let
          alone = { name: "alone", argv: [ "x", "{pattern}" ] }
        case knownChecks (extraChecks "research" false false) "research" [ alone ] of
          Left why -> expectTrue "refused by its cause" (has "has no check: --check-alone is refused there" why)
          Right _ -> throwException (error "a row alone was accepted by `research`, which has no check")
        case knownChecks (extraChecks "bugfix" false false) "bugfix" [ alone ] of
          Left why -> throwException (error ("a row alone was refused by `bugfix`: " <> why))
          Right _ -> pure unit
        case knownChecks (extraChecks "research" false false) "research" [ { name: "build", argv: [ "x" ] } ] of
          Left why -> expectTrue "a build to a recipe without a loop names build, final and prove alone" (has "--check-build, --check-final and --check-prove are refused there" why)
          Right _ -> throwException (error "a build was accepted by `research`")
  ]

  where
  -- A recipe of the eight by its name; one nobody knows reads as a recipe with no step (and no check).
  recipeOr name = either (\_ -> { name: "", said: "", steps: [] }) identity (recipeOf name)
