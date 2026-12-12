-- Test.ADW.Glm — what the builder stage decides, on answers written here (RFC-056
-- phase 2, checkpoint 3): the command line it pins, the model, whether an answer
-- stands, and the usage it writes. The stage itself, through the dispatch of the
-- task controls with a fake provider, is test/unit/adw-glm-builder.test.ts.
module Test.ADW.Glm (cases) where

import Prelude

import Data.Array (drop, elem, elemIndex, length, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..), isNothing)
import Data.String (contains)
import Data.String.Pattern (Pattern(..))

import ADW.GLM (Report, Verdict(..), defaults, parseJob, providerCommand, cliArgs, readReport, judge, outcomeOf)
import ADW.Task.Ledger (Attempt, Task, blank, findAttempt, foldLines)
import ADW.Task.Run (Receipt, readReceipt)
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- -- -- answers of a CLI in print mode, as texts

-- The result of a successful job; `models` is what names the model and the usage.
answer :: String -> String
answer models =
  "{ \"type\": \"result\", \"subtype\": \"success\", \"is_error\": false, \"duration_ms\": 1234, \"num_turns\": 3"
    <> ", \"result\": \"done\", \"session_id\": \"s1\""
    <> models
    <> " }"

-- One model: its usage and what it cost.
oneModel :: String -> String -> String
oneModel model cost =
  ", \"total_cost_usd\": " <> cost
    <> ", \"usage\": { \"input_tokens\": 100, \"cache_creation_input_tokens\": 50, \"cache_read_input_tokens\": 200, \"output_tokens\": 300 }"
    <> ", \"modelUsage\": { \"" <> model <> "\": { \"inputTokens\": 100, \"outputTokens\": 300, \"cacheReadInputTokens\": 200"
    <> ", \"cacheCreationInputTokens\": 50, \"costUSD\": " <> cost <> ", \"contextWindow\": 200000 } }"

usageOf :: Report -> Maybe { input :: Int, output :: Int, cacheRead :: Int, cacheCreation :: Int }
usageOf r = case r.usage of
  Just u -> Just { input: u.input, output: u.output, cacheRead: u.cacheRead, cacheCreation: u.cacheCreation }
  Nothing -> Nothing

attemptOf :: Task -> String -> Maybe Attempt
attemptOf t request = case findAttempt t request of
  Just a -> Just a
  Nothing -> Nothing

-- A field of the one attempt of the task.
fieldOf :: forall a. (Attempt -> a) -> Task -> Maybe a
fieldOf f t = map f (attemptOf t "b1")

isRefused :: forall a. Either String a -> Boolean
isRefused (Left _) = true
isRefused (Right _) = false

reportOf :: Either String Report -> Maybe Report
reportOf (Right a) = Just a
reportOf (Left _) = Nothing

receiptOf :: Either String Receipt -> Maybe Receipt
receiptOf (Right a) = Just a
receiptOf (Left _) = Nothing

taskOf :: Either String Task -> Maybe Task
taskOf (Right a) = Just a
taskOf (Left _) = Nothing

-- The words that follow a flag, up to the next one.
after :: String -> Array String -> Array String
after flag args = case elemIndex flag args of
  Just i -> case uncons (drop (i + 1) args) of
    Just { head, tail } -> [ head ] <> keepValues tail
    Nothing -> []
  Nothing -> []
  where
  keepValues ws = case uncons ws of
    Just { head, tail } | not (contains (Pattern "--") head) -> [ head ] <> keepValues tail
    _ -> []

cases :: Array Case
cases =
  describe "the builder stage: the job and its command line"
    [ it "the provider is the CLI on the path, or one executable file: never a command line" do
        expectEq "the default" (Right "claude") (providerCommand defaults)
        expectEq "one file" (Right "/tools/fake-claude") (providerCommand defaults { provider = "/tools/fake-claude" })
        expectTrue "a command line is refused" (isRefused (providerCommand defaults { provider = "claude --tools Task" }))
        expectTrue "a word that is not the CLI is refused" (isRefused (providerCommand defaults { provider = "other" }))
    , it "the arguments taken: a deadline, a budget; anything else is refused" do
        expectEq "the defaults" (Right defaults) (parseJob [])
        expectEq "a deadline of 0 and a budget" (Right defaults { deadlineMs = 0, budget = Just 250 })
          (parseJob [ "--deadline-ms", "0", "--max-budget-milli-usd", "250" ])
        expectTrue "no pass-through to the CLI" (isRefused (parseJob [ "--claude-arg", "--tools" ]))
        expectTrue "no widening of the tools" (isRefused (parseJob [ "--allow", "Bash" ]))
        expectEq "a deadline that is not a whole number keeps the default" (Right defaults)
          (parseJob [ "--deadline-ms", "soon" ])
    , it "the command line of the CLI is pinned: four tools, the model named, no session, no skill, no server of tools" do
        let
          args = cliArgs "glm-x" Nothing
        expectEq "every argument: 3 of the mode, 2 of the model, 3 of what is kept out, 2 of the tools, 5 of what runs, 8 of what is refused"
          23 (length args)
        expectEq "the tools" [ "Read,Edit,Grep,Glob" ] (after "--tools" args)
        expectEq "what may run without a question" [ "Read", "Grep", "Glob", "Edit" ] (after "--allowedTools" args)
        expectEq "what is refused" [ "Write", "Bash", "Task", "Agent", "Skill", "WebFetch", "WebSearch" ] (after "--disallowedTools" args)
        expectEq "the model" [ "glm-x" ] (after "--model" args)
        expectTrue "no session is kept" (elem "--no-session-persistence" args)
        expectTrue "no skill" (elem "--disable-slash-commands" args)
        expectEq "a budget is given to the CLI as dollars" [ "0.25" ] (after "--max-budget-usd" (cliArgs "glm-x" (Just 250)))
        expectEq "without a budget the CLI is not asked for one" [] (after "--max-budget-usd" args)
    ]
  <> describe "the builder stage: whether an answer stands"
    [ it "the answer of the CLI names one model and its usage" do
        let
          good = readReport (answer (oneModel "glm-x" "0.0123"))
        expectEq "the subtype" (Just "success") (map (_.subtype) (reportOf good))
        expectEq "the model it names" (Just [ "glm-x" ]) (map (\r -> map (_.model) r.models) (reportOf good))
        expectEq "the tokens: input, cache creation and cache read as input; the output; the cached among them"
          (Just { input: 350, output: 300, cacheRead: 200, cacheCreation: 50 })
          (reportOf good >>= usageOf)
        expectEq "the cost" (Just (Just 0.0123)) (map (_.costUsd) (reportOf good))
    , it "one model with a price and one without: the cost is unknown, the tokens are not" do
        let
          two = readReport (answer
            (", \"modelUsage\": { \"a\": { \"inputTokens\": 10, \"outputTokens\": 5, \"cacheReadInputTokens\": 0, \"cacheCreationInputTokens\": 0, \"costUSD\": 0.01 }"
              <> ", \"b\": { \"inputTokens\": 20, \"outputTokens\": 6, \"cacheReadInputTokens\": 0, \"cacheCreationInputTokens\": 0 } }"))
        expectEq "the tokens of both" (Just { input: 30, output: 11, cacheRead: 0, cacheCreation: 0 })
          (reportOf two >>= usageOf)
        expectEq "the cost" (Just Nothing) (map (_.costUsd) (reportOf two))
    , it "an answer that is not a result, or not JSON, is no answer" do
        expectTrue "not JSON" (isRefused (readReport "not json"))
        expectTrue "another type" (isRefused (readReport "{ \"type\": \"system\", \"subtype\": \"init\" }"))
        expectEq "no model and no usage" true
          (case readReport (answer "") of
            Right r -> length r.models == 0 && isNothing r.usage
            Left _ -> false)
    , it "the judge: an error, a job out of turns, or another model never stands" do
        let
          judged text = judge "glm-x" <$> readReport text

          failed = "{ \"type\": \"result\", \"subtype\": \"error_during_execution\", \"is_error\": true, \"result\": \"\" }"

          turns = "{ \"type\": \"result\", \"subtype\": \"error_max_turns\", \"is_error\": false, \"result\": \"\" }"
        expectEq "one model, a success" (Right Success) (judged (answer (oneModel "glm-x" "0.0123")))
        expectEq "an error" true (isAFailure (judged failed))
        expectEq "out of turns" true (isAFailure (judged turns))
        expectEq "another model" (Right (OtherModel [ "glm-y" ])) (judged (answer (oneModel "glm-y" "0.01")))
        expectEq "no model named" (Right (OtherModel [])) (judged (answer ""))
    , it "the outcome: what the request ends with, and the usage written for its receipt" do
        let
          success = outcomeOf "glm-x" 0 (answer (oneModel "glm-x" "0.0123")) 20.0

          counts o = map (\u -> { inputTokens: u.inputTokens, outputTokens: u.outputTokens, cachedTokens: u.cachedTokens, estimateMilli: u.estimateMilli }) o.usage
        expectEq "success" { exit: 0, status: "success" } { exit: success.exit, status: success.status }
        expectTrue "the identity is confirmed" (contains (Pattern "confirmed") success.identity)
        -- The dollars of the CLI are an ESTIMATE, kept apart: they are never the credits of the task.
        expectEq "the tokens, and the estimate of the CLI in thousandths of a dollar"
          (Just { inputTokens: 350, outputTokens: 300, cachedTokens: 200, estimateMilli: Just 12 })
          (counts success)
        expectEq "an estimate of 0 for tokens used is no price" (Just Nothing)
          (map (\u -> u.estimateMilli) (outcomeOf "glm-x" 0 (answer (oneModel "glm-x" "0")) 20.0).usage)
        let
          none = outcomeOf "glm-x" 0 (answer "") 20.0
        expectEq "no usage reported: none" Nothing none.usage
        expectEq "and the identity is not confirmed" 3 none.exit
        expectEq "an invalid answer" { exit: 2, status: "invalid-response" }
          (let o = outcomeOf "glm-x" 0 "not json" 20.0 in { exit: o.exit, status: o.status })
        expectEq "a command that cannot be found" { exit: 127, status: "not-found" }
          (let o = outcomeOf "glm-x" 127 "" 20.0 in { exit: o.exit, status: o.status })
        expectEq "a command past its deadline" { exit: 124, status: "timed-out" }
          (let o = outcomeOf "glm-x" 124 "" 20.0 in { exit: o.exit, status: o.status })
        expectEq "a command that crashed after an answer: the answer's usage is kept, the job is no success"
          { exit: 70, status: "crashed", tokens: Just 650 }
          (let o = outcomeOf "glm-x" 70 (answer (oneModel "glm-x" "0.02")) 20.0 in
            { exit: o.exit, status: o.status, tokens: map (\u -> u.inputTokens + u.outputTokens) o.usage })
    ]
  <> describe "the ledger: the model of the usage is the model reserved"
    [ it "a receipt names the model of its usage; the ledger refuses a settlement under another model" do
        let
          receipt = readReceipt
            "{ \"pid\": 5, \"exitCode\": 0, \"startedAt\": 1, \"endedAt\": 5, \"tokens\": 650, \"model\": \"glm-y\" }"
        expectEq "the receipt" (Just { model: "glm-y", source: "", tokens: 650 })
          (map (\r -> { model: r.model, source: r.costSource, tokens: r.tokens }) (receiptOf receipt))
        let
          other = ledgerOf "glm-y"

          same = ledgerOf "glm-x"

          unnamed = ledgerOf ""
        expectTrue "another model settles nothing" (isRefused other)
        expectEq "the same model: settled, with its tokens" (Just 650)
          (taskOf same >>= fieldOf _.tokens)
        expectEq "no model named in the receipt: the one reserved stands" (Just "glm-x")
          (taskOf unnamed >>= fieldOf _.model)
        expectEq "the receipt named no source of credits: none is kept" (Just "")
          (taskOf same >>= fieldOf _.costSource)
    ]
  where
  isAFailure (Right (Failed _)) = true
  isAFailure _ = false

  -- A task with one reserved request under `glm-x`, and a settlement whose receipt names `model`.
  ledgerOf model = foldLines
    [ (blank { seq = 0, at = 1.0, kind = "task-opened" }) { calls = 4, timeMs = 60000, tokens = 1000 }
    , (blank { seq = 1, at = 2.0, kind = "reserved" })
        { request = "b1", rkind = "delegate", question = "the row", role = "build", provider = "glm", model = "glm-x", calls = 1, timeMs = 60, tokens = 500 }
    , (blank { seq = 2, at = 3.0, kind = "settled" })
        { request = "b1", timeMs = 5, tokens = 650, credits = -1.0, costSource = "", model = model, exitCode = 0 }
    ]
