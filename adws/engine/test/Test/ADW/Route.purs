-- Test.ADW.Route — where a job goes, on moments given and answers written here (RFC-056,
-- checkpoint 3b): the model by the clock at the boundaries of the peak hours; the reading
-- of the quota of Codex in every case that can be told apart; the refusal of what cannot
-- be concluded. The command itself, through the dispatch of the task controls with a
-- stand-in for Codex, is test/unit/adw-auto-route.test.ts.
module Test.ADW.Route (cases) where

import Prelude

import Data.String.Common (joinWith)
import Data.Either (Either(..))
import Data.Int (round)
import Data.Maybe (Maybe(..))
import Data.String (contains)
import Data.String.Pattern (Pattern(..))
import Effect (Effect)

import ADW.Route (Quota(..), Role(..), Route(..), Selection, autoModel, choose, codexModelOf, flash, flagship, quotaOf, replyOf, roleOf, routeOf, sandboxOf, shanghaiOf, utcMs, utcStamp)
import Test.Support (Case, describe, expectEq, expectTrue, failWith, it)

-- A time of day in Shanghai on Monday 2026-12-14 (UTC+8), in milliseconds.
mon :: Int -> Int -> Number
mon hour minute = utcMs 2026 12 14 (hour - 8) minute

-- The moment of every reading: Monday 14:00 in Shanghai.
now :: Number
now = mon 14 0

-- -- -- answers, as the app server writes them

-- One window; `used` is JSON as given (a number, or a quoted string for a bad answer).
window :: String -> Number -> String
window used resetsAt = "{\"usedPercent\":" <> used <> ",\"windowDurationMins\":300,\"resetsAt\":" <> show (resetsAt / 1000.0) <> "}"

-- The limits of Codex: the two windows, and what is said of credits after them.
snapshot :: Maybe String -> Maybe String -> String -> String
snapshot primary secondary credits =
  "{\"limitId\":\"codex\",\"planType\":\"plus\""
    <> (case primary of
        Just p -> ",\"primary\":" <> p
        Nothing -> "")
    <> (case secondary of
        Just s -> ",\"secondary\":" <> s
        Nothing -> "")
    <> credits
    <> "}"

-- The single set of limits (`rateLimits`: what this machine's server gives).
limits :: Maybe String -> Maybe String -> String -> String
limits primary secondary credits = "{\"ordinaryUsageAllowed\":true,\"rateLimits\":" <> snapshot primary secondary credits <> "}"

-- The limits by their id.
limitsById :: Maybe String -> Maybe String -> String -> String
limitsById primary secondary credits =
  "{\"ordinaryUsageAllowed\":true,\"rateLimitsByLimitId\":{\"codex\":"
    <> snapshot primary secondary credits
    <> ",\"other\":{\"limitId\":\"other\",\"primary\":"
    <> window "7" (now + 3600000.0)
    <> "}}}"

noCredits :: String
noCredits = ",\"credits\":{\"hasCredits\":false,\"unlimited\":false,\"balance\":\"0\"}"

creditsThere :: String
creditsThere = ",\"credits\":{\"hasCredits\":true,\"unlimited\":false,\"balance\":\"12.5\"}"

reply :: Int -> String -> String
reply n result = "{\"id\":" <> show n <> ",\"result\":" <> result <> "}"

configOk :: String
configOk = reply 3 "{\"config\":{\"model\":\"gpt-fake\",\"model_provider\":null,\"sandbox_mode\":\"danger-full-access\"}}"

-- What the host gives back when all went well.
probeOf :: String -> { text :: String, code :: Int }
probeOf result = { text: reply 1 "{\"userAgent\":\"fake\"}" <> "\n" <> reply 2 result <> "\n" <> configOk <> "\n", code: 0 }

tag :: Quota -> String
tag (Capacity _) = "capacity"
tag (Exhausted usedUp _) = "exhausted " <> joinWith "," (map (_.name) usedUp)
tag (Unreadable why) = "unreadable: " <> why

quotaIs :: String -> String -> String -> Effect Unit
quotaIs what result expected = expectEq what expected (tag (quotaOf now (probeOf result)))

whereItGoes :: Route -> Maybe { text :: String, code :: Int } -> Either String Selection -> String
whereItGoes _ _ (Left why) = "refused: " <> why
whereItGoes _ _ (Right s) = s.provider <> "/" <> s.model

isRefused :: forall a. Either String a -> Boolean
isRefused (Left _) = true
isRefused (Right _) = false

cases :: Array Case
cases =
  describe "the route: the model of GLM by the clock of Shanghai"
    [ it "the peak hours are Monday to Friday, 14:00 inclusive to 18:00 exclusive" do
        expectEq "Monday 13:59" flagship (autoModel (mon 13 59)).model
        expectEq "Monday 14:00" flash (autoModel (mon 14 0)).model
        expectEq "Monday 17:59" flash (autoModel (mon 17 59)).model
        expectEq "Monday 18:00" flagship (autoModel (mon 18 0)).model
        expectEq "Friday 17:59" flash (autoModel (utcMs 2026 12 18 9 59)).model
        expectEq "Friday 18:00" flagship (autoModel (utcMs 2026 12 18 10 0)).model
        expectEq "Saturday 14:00" flagship (autoModel (utcMs 2026 12 19 6 0)).model
        expectEq "Sunday 14:00" flagship (autoModel (utcMs 2026 12 20 6 0)).model
        expectEq "Sunday is 0, Monday is 1" { sun: 0, mon: 1 }
          { sun: (autoModel (utcMs 2026 12 20 6 0)).clock.weekday, mon: (autoModel now).clock.weekday }
        expectEq "said as peak, or not" { peak: true, off: false }
          { peak: (autoModel (mon 15 0)).peak, off: (autoModel (mon 12 0)).peak }
    , it "the clock is that of Shanghai, whatever the zone of the host: it is the zone by name" do
        expectEq "the stamp" "Sat 2026-12-12 17:40" (shanghaiOf (utcMs 2026 12 12 9 40)).stamp
        expectEq "the minutes of the day" 1060 (shanghaiOf (utcMs 2026 12 12 9 40)).minutes
        expectEq "the stamp in UTC" "2026-12-12T09:40:00.000Z" (utcStamp (utcMs 2026 12 12 9 40))
        -- A moment that is Sunday in UTC is already Monday in Shanghai.
        expectEq "Sunday 17:00 UTC is Monday 01:00 in Shanghai" { weekday: 1, model: flagship }
          { weekday: (autoModel (utcMs 2026 12 13 17 0)).clock.weekday, model: (autoModel (utcMs 2026 12 13 17 0)).model }
    , it "the routes, the roles and the sandbox: any other is refused" do
        expectEq "codex-first" (Right CodexFirst) (routeOf "codex-first")
        expectEq "glm-auto" (Right GlmAuto) (routeOf "glm-auto")
        expectTrue "another route" (isRefused (routeOf "codex"))
        expectEq "build" (Right Build) (roleOf "build")
        expectEq "review" (Right Review) (roleOf "review")
        expectTrue "explore is not a role of a job" (isRefused (roleOf "explore"))
        expectEq "a review reads; a build writes in its folder" { review: "read-only", build: "workspace-write" }
          { review: sandboxOf Review, build: sandboxOf Build }
    ]
  <> describe "the route: the quota of Codex"
    [ it "capacity: both windows read under 100 per cent, and their resets are ahead" do
        quotaIs "the shape of this machine" (limits (Just (window "89" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) noCredits) "capacity"
        quotaIs "99 per cent is not exhaustion" (limits (Just (window "99" (now + 3600000.0))) (Just (window "99" (now + 3600000.0))) noCredits) "capacity"
        quotaIs "near the limit, one minute to the reset" (limits (Just (window "99" (now + 60000.0))) (Just (window "0" (now + 60000.0))) "") "capacity"
    , it "exhaustion: a window at 100 per cent, whichever, with a reset still ahead" do
        quotaIs "the primary window" (limits (Just (window "100" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) noCredits) "exhausted primary"
        quotaIs "the secondary window" (limits (Just (window "40" (now + 3600000.0))) (Just (window "100" (now + 259200000.0))) noCredits) "exhausted secondary"
        quotaIs "both" (limits (Just (window "100" (now + 3600000.0))) (Just (window "100" (now + 259200000.0))) noCredits) "exhausted primary,secondary"
    , it "a purchased balance changes nothing: nothing is spent over the included quota" do
        quotaIs "credits there" (limits (Just (window "100" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) creditsThere) "exhausted primary"
        quotaIs "unlimited credits" (limits (Just (window "100" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) ",\"credits\":{\"hasCredits\":true,\"unlimited\":true}") "exhausted primary"
        quotaIs "no word of credits at all" (limits (Just (window "100" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) "") "exhausted primary"
        -- …and credits alone, with capacity left, are not exhaustion.
        quotaIs "credits with capacity" (limits (Just (window "50" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) ",\"credits\":{\"hasCredits\":true}") "capacity"
    , it "the limits by their id are read first; the single set otherwise" do
        quotaIs "by limit id" (limitsById (Just (window "100" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) noCredits) "exhausted primary"
        quotaIs "by limit id: capacity there" (limitsById (Just (window "10" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) noCredits) "capacity"
        quotaIs "no limits at all" "{\"ordinaryUsageAllowed\":true}" "unreadable: the answer has no rate limits"
    , it "a reading that cannot be trusted is refused: never capacity, never exhaustion" do
        quotaIs "stale: the window reset before now" (limits (Just (window "100" (now - 60000.0))) (Just (window "14" (now + 259200000.0))) noCredits)
          ("unreadable: the primary window reset at " <> utcStamp (now - 60000.0) <> ", before this reading: the reading is stale; read again")
        quotaIs "no reset time" (limits (Just "{\"usedPercent\":50,\"windowDurationMins\":300,\"resetsAt\":null}") (Just (window "14" (now + 259200000.0))) noCredits)
          "unreadable: the primary window has no reset time that can be read"
        quotaIs "not a percentage" (limits (Just (window "\"89\"" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) noCredits)
          "unreadable: the used percent of the primary window is not a number"
        quotaIs "over 100" (limits (Just (window "140" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) noCredits)
          "unreadable: the used percent of the primary window is not a percentage: 140.0"
        quotaIs "a window missing" (limits Nothing (Just (window "14" (now + 259200000.0))) noCredits)
          "unreadable: the primary window is not in the answer"
        quotaIs "usage not allowed and no window at 100: not a confirmed exhaustion"
          ("{\"ordinaryUsageAllowed\":false,\"rateLimits\":{\"primary\":" <> window "60" (now + 3600000.0) <> ",\"secondary\":" <> window "20" (now + 259200000.0) <> "}}")
          "unreadable: the server says ordinary usage is not allowed, and no window reads 100 per cent: that is not a confirmed exhaustion; the job goes nowhere"
    , it "no answer at all is refused, each in its own words" do
        expectEq "an error" "unreadable: the server answered an error (not logged in)"
          (tag (quotaOf now { text: reply 1 "{}\n{\"id\":2,\"error\":{\"code\":-32000,\"message\":\"not logged in\"}}\n", code: 0 }))
        expectEq "nothing that is a reply" "unreadable: no answer to the question of the quota is in what the server wrote"
          (tag (quotaOf now { text: "not json at all\n", code: 0 }))
        expectEq "the server ended first" "unreadable: the Codex app server ended before it answered the question of the quota"
          (tag (quotaOf now { text: reply 1 "{}\n", code: 1 }))
        expectEq "the deadline" "unreadable: the Codex app server did not answer in time" (tag (quotaOf now { text: "", code: 2 }))
        expectEq "not started" "unreadable: the Codex app server could not start" (tag (quotaOf now { text: "", code: 3 }))
        expectTrue "a notification is no reply" (case replyOf 2 "{\"method\":\"account/rateLimits/updated\",\"id\":\"codex\"}\n" of
          Nothing -> true
          Just _ -> false)
    , it "a reading is judged at ITS moment: the same answer is exhaustion before the reset and stale after" do
        let
          p = probeOf (limits (Just (window "100" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) noCredits)
        expectEq "before the reset" "exhausted primary" (tag (quotaOf now p))
        expectTrue "after the reset: refused" (case quotaOf (now + 7200000.0) p of
          Unreadable why -> contains (Pattern "stale") why
          _ -> false)
    ]
  <> describe "the route: the model of Codex and the decision"
    [ it "the model is the one the effective configuration names; none, or another provider, and no job goes to Codex" do
        expectEq "named" (Right "gpt-fake") (codexModelOf configOk)
        expectTrue "no model named" (isRefused (codexModelOf (reply 3 "{\"config\":{\"model\":null}}")))
        expectTrue "no config" (isRefused (codexModelOf (reply 3 "{}")))
        expectTrue "an error on the configuration" (isRefused (codexModelOf "{\"id\":3,\"error\":{\"message\":\"no config\"}}"))
        expectTrue "a provider that is not OpenAI's" (isRefused (codexModelOf (reply 3 "{\"config\":{\"model\":\"x\",\"model_provider\":\"openrouter\"}}")))
    , it "codex-first: Codex while it has capacity, GLM when a window reads 100 per cent" do
        let
          ok = probeOf (limits (Just (window "89" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) noCredits)

          usedUp = probeOf (limits (Just (window "100" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) creditsThere)
        expectEq "capacity" "codex/gpt-fake" (whereItGoes CodexFirst (Just ok) (choose CodexFirst now (Just ok)))
        expectEq "used up, at 14:00 on a Monday: flash" "glm/glm-5.3-flash" (whereItGoes CodexFirst (Just usedUp) (choose CodexFirst now (Just usedUp)))
        -- A later reading, with its reset still ahead at 18:00: the flagship then.
        let
          later = probeOf (limits (Just (window "100" (now + 18000000.0))) (Just (window "14" (now + 259200000.0))) noCredits)
        expectEq "used up, at 18:00 on a Monday: the flagship" "glm/glm-5.4" (whereItGoes CodexFirst (Just later) (choose CodexFirst (mon 18 0) (Just later)))
        -- The reading of 14:00 says nothing at 18:00: its window has reset, so it is refused, not switched on.
        expectTrue "a reading whose window reset is refused on the fallback path too" (case choose CodexFirst (mon 18 0) (Just usedUp) of
          Left why -> contains (Pattern "stale") why
          Right _ -> false)
        expectTrue "a reading that cannot be trusted refuses the job" (case choose CodexFirst now (Just { text: "", code: 2 }) of
          Left why -> contains (Pattern "no job goes anywhere") why
          Right _ -> false)
        expectTrue "no quota read: refused" (isRefused (choose CodexFirst now Nothing))
    , it "the reason names the window and its reset, and is kept for the ledger" do
        let
          usedUp = probeOf (limits (Just (window "100" (now + 3600000.0))) (Just (window "14" (now + 259200000.0))) creditsThere)
        case choose CodexFirst now (Just usedUp) of
          Right s -> do
            expectTrue "the window" (contains (Pattern "primary 100 % used") s.why)
            expectTrue "the reset, in seconds and as a stamp in UTC"
              (contains (Pattern ("resets at " <> show (round ((now + 3600000.0) / 1000.0)) <> " (" <> utcStamp (now + 3600000.0) <> ")")) s.why)
            expectTrue "the clock of the decision" (contains (Pattern "Mon 2026-12-14 14:00") s.why)
            expectTrue "what was said of credits, said again" (contains (Pattern "purchased credits: some") s.why)
          Left why -> failWith ("refused: " <> why)
    , it "glm-auto: no quota is read, and the model is by the clock" do
        expectEq "off peak" "glm/glm-5.4" (whereItGoes GlmAuto Nothing (choose GlmAuto (mon 9 0) Nothing))
        expectEq "peak" "glm/glm-5.3-flash" (whereItGoes GlmAuto Nothing (choose GlmAuto (mon 16 30) Nothing))
        expectEq "peak, with a probe given that says nothing: the probe is not looked at" "glm/glm-5.3-flash"
          (whereItGoes GlmAuto (Just { text: "", code: 3 }) (choose GlmAuto (mon 16 30) (Just { text: "", code: 3 })))
    ]
