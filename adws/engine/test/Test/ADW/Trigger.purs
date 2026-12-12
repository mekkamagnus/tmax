-- Test.ADW.Trigger — the rules of the local triggers (RFC-056; checkpoint 9) on a
-- configuration and an event written here: what a configuration must be to be read, what
-- an event may give, when a schedule is due, and what the words of a flow are made of.
-- The commands, with the stand-in of a provider, are test/unit/adw-trigger.test.ts.
module Test.ADW.Trigger (cases) where

import Prelude

import Data.Array (drop, range, take)
import Data.Either (Either, either)
import Data.Maybe (Maybe(..))
import Data.String (contains, length) as Str
import Data.String.Common (joinWith)
import Data.String.Pattern (Pattern(..), Replacement(..))
import Data.String (replaceAll) as StrR
import Effect (Effect)
import Effect.Exception (error, throwException)

import ADW.Trigger (Config, Input(..), Trigger, decodeConfig, fileKey, flowLine, flowWords, matches, scheduleDue, validateDelivery)
import Test.Support (Case, describe, expectEq, expectNothing, expectTrue, it)

refused :: forall a. Either String a -> String -> Boolean
refused result part = either (\why -> Str.contains (Pattern part) why) (const false) result

read :: forall a. Either String a -> Effect a
read = either (throwException <<< error) pure

configOf :: String -> Effect Config
configOf = read <<< decodeConfig

oneTrigger :: String -> Effect Trigger
oneTrigger text = do
  c <- configOf (config [ text ])
  case c.triggers of
    [ t ] -> pure t
    _ -> throwException (error "one trigger")

-- A workflow of the recipe `bugfix`, with its one check.
workflow :: String
workflow =
  "{\"recipe\":\"bugfix\",\"graded\":false,\"docs\":false,\"criteria\":[],\"route\":\"glm-auto\",\"checks\":{\"verify\":\"bun test x\"},\"calls\":12,\"timeMs\":3600000,\"tokens\":900000}"

-- A workflow with one part of it replaced (to write one that is not whole).
changed :: String -> String -> String -> String
changed from a b = StrR.replaceAll (Pattern a) (Replacement b) from

theGithub :: String
theGithub = "{\"name\":\"bug\",\"on\":\"github\",\"event\":\"issues\",\"action\":\"opened\",\"labels\":[\"bug\"],\"workflow\":" <> workflow <> "}"

theHourly :: String
theHourly = "{\"name\":\"hourly\",\"on\":\"schedule\",\"every\":\"hour\",\"input\":\"the hourly request\",\"workflow\":" <> workflow <> "}"

-- A trigger of a schedule with the workflow given.
hourlyWith :: String -> String
hourlyWith w = "{\"name\":\"a\",\"on\":\"schedule\",\"every\":\"hour\",\"input\":\"x\",\"workflow\":" <> w <> "}"

config :: Array String -> String
config triggers = "{\"v\":1,\"enabled\":true,\"repo\":\"/src\",\"triggers\":[" <> joinWith "," triggers <> "]}"

hour :: Number
hour = 1797091200000.0

delivery :: String
delivery =
  "{\"delivery\":\"d-1\",\"event\":\"issues\",\"payload\":{\"action\":\"opened\",\"issue\":{\"number\":402,\"title\":\"the count is one short\",\"body\":\"it says zero\",\"labels\":[{\"name\":\"bug\"}]}}}"

repeated :: Int -> String -> String
repeated n text = joinWith "" (map (const text) (range 1 n))

cases :: Array Case
cases =
  describe "the local triggers: a trusted configuration, an event that is not trusted"
    [ it "a configuration is read strictly: its version, its switch, its source, and each trigger whole" do
        c <- configOf (config [ theGithub, theHourly ])
        expectEq "the source" "/src" c.repo
        expectTrue "enabled" c.enabled
        case c.triggers of
          [ g, s ] -> do
            expectTrue "a trigger of GitHub: its event, its action, its labels; the command of its check is cut in words"
              ( g.on == "github" && g.event == "issues" && g.action == "opened" && g.labels == [ "bug" ]
                  && g.workflow.checks == [ { name: "verify", argv: [ "bun", "test", "x" ] } ]
              )
            expectTrue "a schedule: every hour, its request; the fields of the other kind are empty"
              (s.on == "schedule" && s.every == "hour" && s.input == "the hourly request" && s.event == "" && s.labels == [])
            expectEq "the executables and the deadline of the quota, when the workflow does not name them"
              { glm: "claude", codex: "codex", quotaDeadlineMs: 20000 }
              { glm: g.workflow.glm, codex: g.workflow.codex, quotaDeadlineMs: g.workflow.quotaDeadlineMs }
          _ -> throwException (error "two triggers")
        expectTrue "another version" (refused (decodeConfig "{\"v\":2,\"enabled\":true,\"repo\":\"/src\",\"triggers\":[]}") "version 2")
        expectTrue "no switch" (refused (decodeConfig "{\"v\":1,\"repo\":\"/src\",\"triggers\":[]}") "`enabled`")
        expectTrue "a switch of another kind" (refused (decodeConfig "{\"v\":1,\"enabled\":\"true\",\"repo\":\"/src\",\"triggers\":[]}") "`enabled`")
        expectTrue "no source" (refused (decodeConfig "{\"v\":1,\"enabled\":true,\"repo\":\"\",\"triggers\":[]}") "`repo`")
        expectTrue "two triggers of one name" (refused (decodeConfig (config [ theGithub, theGithub ])) "one name")
        expectTrue "not JSON" (refused (decodeConfig "{") "")
    , it "a trigger that is not whole is refused by its name: its kind, its event, its name, its workflow" do
        expectTrue "neither kind" (refused (decodeConfig (config [ "{\"name\":\"a\",\"on\":\"email\",\"workflow\":" <> workflow <> "}" ])) "`a`: `on` is github or schedule")
        expectTrue "of GitHub without its action"
          (refused (decodeConfig (config [ "{\"name\":\"a\",\"on\":\"github\",\"event\":\"issues\",\"workflow\":" <> workflow <> "}" ])) "`a` (on github)")
        expectTrue "a day without its hour"
          (refused (decodeConfig (config [ "{\"name\":\"a\",\"on\":\"schedule\",\"every\":\"day\",\"at\":\"9:30\",\"input\":\"x\",\"workflow\":" <> workflow <> "}" ])) "`at` as HH:MM")
        expectTrue "a schedule without its request"
          (refused (decodeConfig (config [ "{\"name\":\"a\",\"on\":\"schedule\",\"every\":\"hour\",\"workflow\":" <> workflow <> "}" ])) "`input` is the request")
        expectTrue "a name that is not a word of a file name"
          (refused (decodeConfig (config [ "{\"name\":\"../a\",\"on\":\"schedule\",\"every\":\"hour\",\"input\":\"x\",\"workflow\":" <> workflow <> "}" ])) "a word of a file name")
        expectTrue "a name with a space" (refused (decodeConfig (config [ "{\"name\":\"a b\",\"on\":\"schedule\",\"every\":\"hour\",\"input\":\"x\",\"workflow\":" <> workflow <> "}" ])) "a word of a file name")
        expectTrue "a check with no words" (refused (decodeConfig (config [ hourlyWith (changed workflow "bun test x" "   ") ])) "each check of the recipe")
        expectTrue "a check of the recipe without its command"
          (refused (decodeConfig (config [ hourlyWith (changed workflow "\"checks\":{\"verify\":\"bun test x\"}" "\"checks\":{}") ])) "each check of the recipe")
        expectTrue "a check the recipe has not"
          (refused (decodeConfig (config [ hourlyWith (changed workflow "\"verify\":\"bun test x\"" "\"verify\":\"bun test x\",\"final\":\"true\"") ])) "each check of the recipe")
        expectTrue "a recipe nobody knows" (refused (decodeConfig (config [ hourlyWith (changed workflow "bugfix" "nope") ])) "")
        expectTrue "a route nobody knows" (refused (decodeConfig (config [ hourlyWith (changed workflow "glm-auto" "gpt") ])) "codex-first, glm-auto")
        expectTrue "no allowance of calls" (refused (decodeConfig (config [ hourlyWith (changed workflow "\"calls\":12" "\"calls\":0") ])) "allowances")
        expectTrue "a graded run without a criterion"
          (refused (decodeConfig (config [ hourlyWith (changed workflow "\"graded\":false" "\"graded\":true") ])) "at least one criterion")
        expectTrue "a graded run with a criterion and its final check: read"
          ( not
              ( refused
                  (decodeConfig (config [ hourlyWith "{\"recipe\":\"bugfix\",\"graded\":true,\"docs\":false,\"criteria\":[\"C1: it works\"],\"route\":\"glm-auto\",\"checks\":{\"verify\":\"bun test x\",\"final\":\"bun test\"},\"calls\":12,\"timeMs\":3600000,\"tokens\":900000}" ]))
                  ""
              )
          )
    , it "an event is a delivery: its id names its record, so it is a word; its payload gives a number, a title, a body and labels, or nothing" do
        d <- read (validateDelivery delivery)
        expectEq "the delivery"
          { id: "d-1", event: "issues", action: "opened", number: Just 402, title: "the count is one short", body: "it says zero", labels: [ "bug" ] }
          d
        none <- read (validateDelivery "{\"delivery\":\"d-2\",\"event\":\"ping\",\"payload\":{}}")
        expectEq "a delivery without an issue and without a pull request" { id: "d-2", event: "ping", action: "", number: Nothing, title: "", body: "", labels: [] } none
        pr <- read (validateDelivery "{\"delivery\":\"d-3\",\"event\":\"pull_request\",\"payload\":{\"action\":\"opened\",\"pull_request\":{\"number\":7,\"labels\":[{\"name\":\"a\"},{\"name\":\"b\"}]}}}")
        expectEq "a pull request: its number, no title, no body" { id: "d-3", event: "pull_request", action: "opened", number: Just 7, title: "", body: "", labels: [ "a", "b" ] } pr
        expectTrue "no id" (refused (validateDelivery "{\"event\":\"issues\",\"payload\":{}}") "`delivery`")
        expectTrue "an id that is not a word" (refused (validateDelivery "{\"delivery\":\"../x\",\"event\":\"issues\",\"payload\":{}}") "`delivery`")
        expectTrue "an id with a slash" (refused (validateDelivery "{\"delivery\":\"a/b\",\"event\":\"issues\",\"payload\":{}}") "`delivery`")
        expectTrue "an id too long" (refused (validateDelivery ("{\"delivery\":\"" <> repeated 151 "a" <> "\",\"event\":\"issues\",\"payload\":{}}")) "`delivery`")
        expectTrue "no event" (refused (validateDelivery "{\"delivery\":\"d\",\"payload\":{}}") "`event`")
        -- The action and the title are data: a delivery may come without them (a `ping`).
        ping <- read (validateDelivery "{\"delivery\":\"d-4\",\"event\":\"ping\",\"payload\":{\"zen\":\"Only n00bs know what that means.\"}}")
        expectEq "a ping" { id: "d-4", event: "ping", action: "", number: Nothing, title: "", body: "", labels: [] } ping
        expectTrue "a payload of another kind" (refused (validateDelivery "{\"delivery\":\"d\",\"event\":\"issues\",\"payload\":1}") "`payload`")
        expectTrue "a number of another kind" (refused (validateDelivery "{\"delivery\":\"d\",\"event\":\"issues\",\"payload\":{\"action\":\"opened\",\"issue\":{\"number\":\"7\"}}}") "payload.issue.number")
        expectTrue "a label that is not an object" (refused (validateDelivery "{\"delivery\":\"d\",\"event\":\"issues\",\"payload\":{\"issue\":{\"number\":7,\"labels\":[\"bug\"]}}}") "payload.issue.labels")
        expectTrue "a body of another kind" (refused (validateDelivery "{\"delivery\":\"d\",\"event\":\"issues\",\"payload\":{\"issue\":{\"number\":7,\"body\":[]}}}") "payload.issue.body")
        expectTrue "not JSON" (refused (validateDelivery "{") "")
    , it "what an event gives is cut, and made one line where a line is needed" do
        long <-
          read
            ( validateDelivery
                ( "{\"delivery\":\"d\",\"event\":\"issues\",\"payload\":{\"issue\":{\"number\":7,\"title\":\"a\\r\\nb\\t" <> repeated 400 "x"
                    <> "\",\"body\":\""
                    <> repeated 5000 "y"
                    <> "\",\"labels\":[]}}}"
                )
            )
        expectEq "a title is one line: the ends of lines, the tabs and the runs of spaces are one space" ("a b " <> repeated 296 "x" <> "…") long.title
        expectEq "a body is cut to 4000 characters and a mark" (4000 + 1) (Str.length long.body)
    , it "a trigger of GitHub is set off by the event, the action and every label it names; a schedule never" do
        c <- configOf (config [ theGithub, theHourly ])
        d <- read (validateDelivery delivery)
        closed <- read (validateDelivery "{\"delivery\":\"d\",\"event\":\"issues\",\"payload\":{\"action\":\"closed\",\"issue\":{\"number\":7,\"labels\":[{\"name\":\"bug\"}]}}}")
        unlabeled <- read (validateDelivery "{\"delivery\":\"d\",\"event\":\"issues\",\"payload\":{\"action\":\"opened\",\"issue\":{\"number\":7,\"labels\":[]}}}")
        case c.triggers of
          [ g, s ] -> do
            expectTrue "set off" (matches g d)
            expectTrue "a schedule is never set off by a delivery" (not (matches s d))
            expectTrue "another action" (not (matches g closed))
            expectTrue "a label that is not there" (not (matches g unlabeled))
          _ -> throwException (error "two triggers")
    , it "the words of a flow come from the configuration, and the data of the event is one word among them" do
        g <- oneTrigger theGithub
        d <- read (validateDelivery delivery)
        let
          words = flowWords g (OfDelivery d)
        expectEq "the data of the issue is ONE word: nothing in it can be a flag"
          [ "--recipe", "bugfix", "--input", "#402: the count is one short\n\nit says zero", "--route", "glm-auto", "--issue", "402" ]
          (take 8 words)
        expectEq "the rest: the check and its words, the allowances, the executables and the deadline of the quota"
          [ "--check-verify", "bun test x", "--calls", "12", "--time-ms", "3600000", "--tokens", "900000", "--glm", "claude", "--codex", "codex", "--quota-deadline-ms", "20000" ]
          (drop 8 words)
        expectEq "what `check` shows can be typed: a word with an end of line, or several words, is between quotes of JSON"
          "flow start --recipe bugfix --input \"#402: the count is one short\\n\\nit says zero\" --route glm-auto --issue 402 --check-verify \"bun test x\" --calls 12 --time-ms 3600000 --tokens 900000 --glm claude --codex codex --quota-deadline-ms 20000"
          (flowLine g (OfDelivery d))
        h <- oneTrigger theHourly
        expectEq "a schedule gives its request, and no issue"
          [ "--recipe", "bugfix", "--input", "the hourly request", "--route", "glm-auto" ]
          (take 6 (flowWords h (OfSchedule h.input)))
        graded <-
          oneTrigger
            "{\"name\":\"g\",\"on\":\"schedule\",\"every\":\"hour\",\"input\":\"x\",\"workflow\":{\"recipe\":\"bugfix\",\"graded\":true,\"docs\":true,\"criteria\":[\"C1: it works\",\"C2: it is tested\"],\"route\":\"glm-auto\",\"checks\":{\"verify\":\"bun test x\",\"final\":\"bun test\"},\"calls\":12,\"timeMs\":3600000,\"tokens\":900000,\"glm\":\"/bin/glm\"}}"
        expectEq "a graded run that documents its change: its switch, its criteria, the check of every step"
          [ "--graded", "--docs", "--criterion", "C1: it works", "--criterion", "C2: it is tested", "--check-verify", "bun test x", "--check-final", "bun test", "--calls", "12" ]
          (take 12 (drop 6 (flowWords graded (OfSchedule "x"))))
        expectEq "and the executables the workflow names"
          [ "--glm", "/bin/glm", "--codex", "codex", "--quota-deadline-ms", "20000" ]
          (drop 22 (flowWords graded (OfSchedule "x")))
    , it "a schedule is due in the hour after its period began, by a key of its period; a day begins at its hour in the clock of Shanghai" do
        h <- oneTrigger theHourly
        expectEq "the hour that began five minutes ago" (Just { key: "schedule:hourly:1797091200000", startMs: hour }) (scheduleDue h (hour + 300000.0))
        expectEq "the last moment of the period" (Just { key: "schedule:hourly:1797091200000", startMs: hour }) (scheduleDue h (hour + 3599999.0))
        expectEq "the next period, at its first moment" (Just { key: "schedule:hourly:1797094800000", startMs: hour + 3600000.0 }) (scheduleDue h (hour + 3600000.0))
        d <-
          oneTrigger
            ( "{\"name\":\"daily\",\"on\":\"schedule\",\"every\":\"day\",\"at\":\"09:30\",\"input\":\"x\",\"workflow\":" <> workflow <> "}" )
        -- Monday 2026-12-14 09:30 in Shanghai is 01:30 UTC.
        expectEq "the day, at its hour and a minute" (Just { key: "schedule:daily:1797211800000", startMs: 1797211800000.0 }) (scheduleDue d 1797211860000.0)
        expectEq "the minute before its hour" Nothing (scheduleDue d 1797211740000.0)
        expectEq "missed by more than an hour" Nothing (scheduleDue d 1797216000000.0)
        g <- oneTrigger theGithub
        expectNothing "a trigger of GitHub is never due" (scheduleDue g hour)
    , it "a record is named by its key, and two keys never give one name" do
        expectEq "a delivery" "github%3Abug%3Ad-1" (fileKey "github:bug:d-1")
        expectEq "a period" "schedule%3Ahourly%3A1797091200000" (fileKey "schedule:hourly:1797091200000")
        expectTrue "a name with a dash is another trigger than a trigger whose delivery has one" (fileKey "github:a-b:c" /= fileKey "github:a:b-c")
    ]
