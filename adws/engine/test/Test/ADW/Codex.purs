-- Test.ADW.Codex — what the stage of a job of Codex decides, on events written here
-- (RFC-056, checkpoint 3b): the command line it pins for each role, whether a turn
-- stands, and the usage it writes. The stage itself, through the dispatch of the task
-- controls with a stand-in for Codex, is test/unit/adw-auto-route.test.ts.
module Test.ADW.Codex (cases) where

import Prelude

import Data.Array (filter, length, zipWith)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))

import ADW.Codex (Job, Verdict(..), defaults, execArgs, judge, outcomeOf, providerCommand, readEvents)
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- A job as `task job` gives it: the folder, the model the ledger names, the sandbox of the role.
jobOf :: String -> Job
jobOf sandbox = defaults { cwd = Just "/work", out = "/job/j1", model = Just "gpt-x", sandbox = Just sandbox, promptFile = "/job/prompt.md" }

-- Every argument of the command line, from `exec` to the prompt on the input.
pinned :: String -> Array String
pinned sandbox =
  [ "exec", "--json", "--color", "never", "--ephemeral", "--ignore-user-config"
  , "-s", sandbox, "-C", "/work", "-m", "gpt-x"
  , "-c", "approval_policy=\"never\""
  , "-c", "web_search=\"disabled\""
  , "-c", "sandbox_workspace_write.network_access=false"
  , "-c", "sandbox_workspace_write.writable_roots=[]"
  , "--disable", "apps"
  , "--disable", "browser_use"
  , "--disable", "browser_use_external"
  , "--disable", "computer_use"
  , "--disable", "hooks"
  , "--disable", "image_generation"
  , "-o", "/job/j1/answer.md"
  , "-"
  ]

-- One item that completed.
item :: String -> String
item kind = "{\"type\":\"item.completed\",\"item\":{\"id\":\"item_" <> kind <> "\",\"type\":\"" <> kind <> "\"}}"

-- A turn that completed; `models` is what names the model ("" names none).
turn :: String -> String
turn models = "{\"type\":\"thread.started\",\"thread_id\":\"t1\"" <> models <> "}\n{\"type\":\"turn.started\"}\n" <> item "command_execution" <> "\n{\"type\":\"turn.completed\",\"usage\":{\"input_tokens\":1000,\"cached_input_tokens\":400,\"output_tokens\":200}}\n"

type Counts = { input :: Int, cached :: Int, output :: Int }

counts :: Maybe Counts -> Maybe Counts
counts Nothing = Nothing
counts (Just u) = Just { input: u.input, cached: u.cached, output: u.output }

tagOf :: Verdict -> String
tagOf Success = "success"
tagOf (Failed why) = "failed: " <> why
tagOf (OtherModel others) = "other-model " <> show others

-- The exit and the status of an outcome.
ended :: forall r. { exit :: Int, status :: String | r } -> { exit :: Int, status :: String }
ended o = { exit: o.exit, status: o.status }

isRefused :: forall a. Either String a -> Boolean
isRefused (Left _) = true
isRefused (Right _) = false

cases :: Array Case
cases =
  describe "the Codex stage: the job and its command line"
    [ it "the provider is the CLI on the path, or one executable file: never a command line" do
        expectEq "the default" (Right "codex") (providerCommand defaults)
        expectEq "one file" (Right "/tools/fake-codex") (providerCommand defaults { provider = "/tools/fake-codex" })
        expectTrue "a command line is refused" (isRefused (providerCommand defaults { provider = "codex --dangerously-bypass-approvals-and-sandbox" }))
        expectTrue "a word that is not the CLI is refused" (isRefused (providerCommand defaults { provider = "other" }))
    , it "the sandbox is read-only or workspace-write, and is never taken from a configuration" do
        expectTrue "danger-full-access is refused" (isRefused (execArgs (jobOf "danger-full-access")))
        expectTrue "no sandbox is refused" (isRefused (execArgs (jobOf "") { sandbox = Nothing }))
        expectTrue "no model is refused" (isRefused (execArgs (jobOf "read-only") { model = Nothing }))
        expectTrue "no folder is refused" (isRefused (execArgs (jobOf "read-only") { cwd = Nothing }))
    , it "the command line is pinned: non-interactive, the configuration of the user not loaded, the model named, no network" do
        expectEq "a review" (Right (pinned "read-only")) (execArgs (jobOf "read-only"))
        expectEq "a build" (Right (pinned "workspace-write")) (execArgs (jobOf "workspace-write"))
        expectEq "the two differ in the sandbox only" 1
          (length (filter (\differs -> differs) (zipWith (/=) (pinned "read-only") (pinned "workspace-write"))))
    ]
  <> describe "the Codex stage: whether a turn stands"
    [ it "a turn that completed stands; the usage is its counts" do
        let
          ev = readEvents (turn ",\"model\":\"gpt-x\"")
        expectEq "the verdict" "success" (tagOf (judge "gpt-x" ev))
        expectEq "the usage" (Just { input: 1000, cached: 400, output: 200 }) (counts ev.usage)
        expectEq "the items" [ "command_execution" ] ev.items
        expectEq "the model, named by the run" [ "gpt-x" ] ev.models
    , it "a limit reached is a failure said as what it is: nothing is retried, no other provider is started" do
        let
          text = "{\"type\":\"thread.started\",\"thread_id\":\"t1\"}\n" <> item "command_execution" <> "\n{\"type\":\"turn.failed\",\"error\":{\"message\":\"You've hit your usage limit. Try again in 2h.\"}}\n"
        expectEq "the verdict" "failed: Codex stopped: it reached a usage limit: the work it did is left as it is; nothing was retried, and no other provider was started"
          (tagOf (judge "gpt-x" (readEvents text)))
    , it "an error, no turn at all: none stands" do
        expectEq "an error event" "failed: Codex stopped: the turn failed (the response could not be read)"
          (tagOf (judge "gpt-x" (readEvents "{\"type\":\"error\",\"message\":\"the response could not be read\"}\n")))
        expectEq "no turn" "failed: no turn of Codex completed" (tagOf (judge "gpt-x" (readEvents (item "agent_message"))))
        expectEq "nothing at all" "failed: no turn of Codex completed" (tagOf (judge "gpt-x" (readEvents "")))
        expectEq "a line that is not JSON is not an event" false (readEvents "not json\n").completed
    , it "a run that names another model than the one reserved is not a success; one that names none rests on the command line" do
        expectEq "another model" "other-model [\"gpt-other\"]" (tagOf (judge "gpt-x" (readEvents (turn ",\"model\":\"gpt-other\""))))
        expectEq "none named" "success" (tagOf (judge "gpt-x" (readEvents (turn ""))))
    ]
  <> describe "the Codex stage: the outcome"
    [ it "success, with the identity said as far as the run tells" do
        let
          named = outcomeOf "gpt-x" 0 (turn ",\"model\":\"gpt-x\"") 20.0

          unnamed = outcomeOf "gpt-x" 0 (turn "") 20.0
        expectEq "named" { exit: 0, status: "success" } (ended named)
        expectEq "the identity, confirmed by the run" "confirmed: the run names the model `gpt-x`" named.identity
        expectEq "the identity, resting on the command line" "rests on the command line (`-m gpt-x`): the run does not say which model answered" unnamed.identity
        expectEq "the usage of the outcome" (Just { input: 1000, cached: 400, output: 200 }) (counts named.usage)
    , it "a failure, another model, a command that did not end well" do
        expectEq "a limit" { exit: 1, status: "failed" } (ended (outcomeOf "gpt-x" 0 "{\"type\":\"turn.failed\",\"error\":{\"message\":\"usage limit\"}}\n" 20.0))
        expectEq "another model" { exit: 3, status: "other-model" } (ended (outcomeOf "gpt-x" 0 (turn ",\"model\":\"gpt-y\"") 20.0))
        expectEq "not found" { exit: 127, status: "not-found" } (ended (outcomeOf "gpt-x" 127 "" 20.0))
        expectEq "the deadline" { exit: 124, status: "timed-out" } (ended (outcomeOf "gpt-x" 124 "" 20.0))
        expectEq "a command that crashed after its turn: the usage is kept, the job is no success" { exit: 70, status: "crashed", usage: Just { input: 1000, cached: 400, output: 200 } }
          (let o = outcomeOf "gpt-x" 70 (turn "") 20.0 in { exit: o.exit, status: o.status, usage: counts o.usage })
    ]
