-- ADW.Route — where a job goes, decided BEFORE it is reserved, so that the ledger names
-- the real provider and model (RFC-056, checkpoint 3b: the quota fallback).
--
-- Two routes, and both are for a NEW job only (a request the ledger knows is never
-- selected again):
--   codex-first  Codex while its plan has capacity. When a window of its included quota
--                reads 100 per cent used, the job goes to GLM: nothing is spent over the
--                included quota, and no purchased balance is looked at. The quota is read
--                fresh each time.
--   glm-auto     GLM, with the model by the clock: flash in the peak hours of the plan
--                (Monday to Friday, 14:00 inclusive to 18:00 exclusive, Asia/Shanghai),
--                the flagship otherwise. No quota is read.
-- Everything here is pure: the moment is a number given, never the zone or the clock of
-- the host (the calendar is that of the runtime: ADW/Route.js).
module ADW.Route
  ( Route(..)
  , Role(..)
  , Window
  , Reading
  , Quota(..)
  , Selection
  , Probe
  , Shanghai
  , flagship
  , flash
  , routeOf
  , roleOf
  , sandboxOf
  , hello
  , rest
  , replyIds
  , utcMs
  , utcStamp
  , stampMs
  , shanghaiOf
  , isPeak
  , autoModel
  , replyOf
  , quotaOf
  , codexModelOf
  , choose
  ) where

import Prelude

import Data.Argonaut.Core (Json)
import Data.Array (catMaybes, filter, length)
import Data.Either (Either(..), either)
import Data.Int (round)
import Data.Maybe (Maybe(..))
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..))
import Foreign.Object (Object, lookup, member)

import ADW.Json (compact, decBool, decInt, decNum, decObj, decStr, enc, jInt, jStr, parse)

data Route
  = CodexFirst
  | GlmAuto

derive instance eqRoute :: Eq Route

instance showRoute :: Show Route where
  show CodexFirst = "CodexFirst"
  show GlmAuto = "GlmAuto"

-- The two roles a job supports. Any other role is refused: a job fails closed.
data Role
  = Build
  | Review

derive instance eqRole :: Eq Role

instance showRole :: Show Role where
  show Build = "Build"
  show Review = "Review"

routeOf :: String -> Either String Route
routeOf text = case text of
  "codex-first" -> Right CodexFirst
  "glm-auto" -> Right GlmAuto
  other -> Left ("--route is one of codex-first, glm-auto (not `" <> other <> "`)")

roleOf :: String -> Either String Role
roleOf text = case text of
  "build" -> Right Build
  "review" -> Right Review
  other -> Left ("--role is one of build, review (not `" <> other <> "`): a job supports no other role; give task ask for one")

-- The sandbox a role runs Codex in. It is always passed on the command line: never taken
-- from the configuration of the user, which may say `danger-full-access`.
sandboxOf :: Role -> String
sandboxOf Build = "workspace-write"
sandboxOf Review = "read-only"

-- The models of the automatic route of GLM. The peak hours are for flash, to keep the
-- quota of the plan (https://docs.z.ai/devpack/overview: the exact saving of this plan
-- is not known).
flagship :: String
flagship = "glm-5.4"

flash :: String
flash = "glm-5.3-flash"

-- -- -- the clock (the primitives of the runtime; nothing of the zone of the host)

-- Milliseconds since the epoch of a date and a time of day, UTC.
foreign import utcMs :: Int -> Int -> Int -> Int -> Int -> Number

-- `2026-12-12T09:40:05.000Z`
foreign import utcStamp :: Number -> String

-- The milliseconds of such a stamp; NaN when the text is no stamp.
foreign import stampMs :: String -> Number

-- The clock of Shanghai (UTC+8, no saving time) at a moment.
type Shanghai =
  { weekday :: Int -- 0 Sunday … 6 Saturday
  , minutes :: Int -- of the day
  , stamp :: String -- `Mon 2026-12-14 14:00`
  }

foreign import shanghaiOf :: Number -> Shanghai

-- The peak hours of the plan: Monday to Friday, 14:00 inclusive to 18:00 exclusive.
isPeak :: Shanghai -> Boolean
isPeak c = c.weekday >= 1 && c.weekday <= 5 && c.minutes >= 840 && c.minutes < 1080

-- The model of the automatic route of GLM at a moment.
autoModel :: Number -> { model :: String, peak :: Boolean, clock :: Shanghai }
autoModel ms =
  let
    c = shanghaiOf ms

    peak = isPeak c
  in
    { model: if peak then flash else flagship, peak, clock: c }

peakSaid :: Boolean -> String
peakSaid peak =
  if peak then "peak hours: Monday to Friday 14:00 to 18:00 Asia/Shanghai" else "outside the peak hours"

-- -- -- what the Codex app server is asked

-- The first message: the handshake. The rest is written after the server answered it.
hello :: String
hello =
  compact
    ( enc
        [ { k: "id", v: jInt 1 }
        , { k: "method", v: jStr "initialize" }
        , { k: "params", v: enc [ { k: "clientInfo", v: enc [ { k: "name", v: jStr "tmax_adw_route" }, { k: "version", v: jStr "1" } ] } ] }
        ]
    )
    <> "\n"

-- Then: the quota of the account, and the configuration as Codex reads it (for its model).
rest :: String
rest =
  joinWith
    "\n"
    [ compact (enc [ { k: "method", v: jStr "initialized" }, { k: "params", v: enc [] } ])
    , compact (enc [ { k: "id", v: jInt 2 }, { k: "method", v: jStr "account/rateLimits/read" }, { k: "params", v: enc [] } ])
    , compact (enc [ { k: "id", v: jInt 3 }, { k: "method", v: jStr "config/read" }, { k: "params", v: enc [] } ])
    ]
    <> "\n"

replyIds :: Array Int
replyIds = [ 2, 3 ]

-- What the host gave back: everything the server wrote, and how the wait ended.
type Probe =
  { text :: String
  , code :: Int
  }

-- A field of an object, gone into as an object.
inner :: String -> Object Json -> Maybe (Object Json)
inner key o = case lookup key o of
  Just j -> eitherToMaybe (parse (compact j) >>= decObj key)
  Nothing -> Nothing

-- The reply to a request, among the lines the server wrote (a notification is no reply).
replyOf :: Int -> String -> Maybe (Object Json)
replyOf wanted text =
  case filter isIt (catMaybes (map maybeObject (split (Pattern "\n") text))) of
    [ o ] -> Just o
    _ -> Nothing
  where
  maybeObject line = eitherToMaybe (parse line >>= decObj "a line")

  isIt o = decInt "id" o == Right wanted && not (member "method" o)

messageOf :: Object Json -> String
messageOf o = case inner "error" o >>= \e -> eitherToMaybe (decStr "message" e) of
  Just m -> m
  Nothing -> "no message"

-- -- -- the quota of Codex

type Window =
  { name :: String
  , usedPercent :: Number
  , durationMins :: Maybe Number
  , resetsAt :: Number -- seconds since the epoch, as the server gives it
  }

type Reading =
  { windows :: Array Window
  , credits :: Maybe String -- what the answer says of purchased credits, when it says
  }

data Quota
  = Capacity Reading
  -- The windows named read 100 per cent used: the included quota is used up.
  | Exhausted (Array Window) Reading
  -- Nothing can be concluded: the reading is refused, and no job goes anywhere.
  | Unreadable String

windowSaid :: Window -> String
windowSaid w = w.name <> " " <> show (round w.usedPercent) <> " % used, resets at " <> show (round w.resetsAt) <> " (" <> utcStamp (w.resetsAt * 1000.0) <> ")"

readingSaid :: Reading -> String
readingSaid r = joinWith "; " (map windowSaid r.windows) <> case r.credits of
  Just said -> "; " <> said
  Nothing -> ""

-- The reading of the quota, from what the server wrote, at a moment. Only one thing makes
-- a job leave Codex: a window of the plan at 100 per cent, with a reset time still ahead.
-- What would be paid with purchased credits is not spent: no balance is looked at to let
-- a job stay. A reading that is stale (its window reset before now), invalid or missing is
-- refused: it is never read as capacity, and never as exhaustion.
quotaOf :: Number -> Probe -> Quota
quotaOf now probe
  | probe.code == 3 = Unreadable "the Codex app server could not start"
  | probe.code == 2 = Unreadable "the Codex app server did not answer in time"
  | probe.code == 1 = Unreadable "the Codex app server ended before it answered the question of the quota"
  | otherwise = case replyOf 2 probe.text of
      Nothing -> Unreadable "no answer to the question of the quota is in what the server wrote"
      Just reply
        | member "error" reply -> Unreadable ("the server answered an error (" <> messageOf reply <> ")")
        | otherwise -> case inner "result" reply of
            Nothing -> Unreadable "the answer of the quota has no result"
            Just result -> either Unreadable identity (readingOf now result)

readingOf :: Number -> Object Json -> Either String Quota
readingOf now result = do
  snapshot <- snapshotOf result
  primary <- windowOf now "primary" snapshot
  secondary <- windowOf now "secondary" snapshot
  let
    reading =
      { windows: [ primary, secondary ]
      , credits: case inner "credits" snapshot of
          Just c -> Just
            ( "purchased credits: "
                <> (if decBool "hasCredits" c == Right true then "some" else "none")
                <> (if decBool "unlimited" c == Right true then ", unlimited" else "")
            )
          Nothing -> Nothing
      }

    usedUp = filter (\w -> w.usedPercent >= 100.0) reading.windows

    notAllowed = decBool "ordinaryUsageAllowed" result == Right false
  if length usedUp > 0 then Right (Exhausted usedUp reading)
  else if notAllowed then
    Left "the server says ordinary usage is not allowed, and no window reads 100 per cent: that is not a confirmed exhaustion; the job goes nowhere"
  else Right (Capacity reading)

-- The limits of Codex: by its id when the server gives them so, the single set otherwise.
snapshotOf :: Object Json -> Either String (Object Json)
snapshotOf result = case lookup "rateLimitsByLimitId" result of
  Just byId -> case parse (compact byId) >>= decObj "rateLimitsByLimitId" of
    Left why -> Left ("rateLimitsByLimitId: " <> why)
    Right o -> case inner "codex" o of
      Just snapshot -> Right snapshot
      Nothing -> legacy
  Nothing -> legacy
  where
  legacy = case lookup "rateLimits" result of
    Just j -> parse (compact j) >>= decObj "rateLimits"
    Nothing -> Left "the answer has no rate limits"

windowOf :: Number -> String -> Object Json -> Either String Window
windowOf now name snapshot = case inner name snapshot of
  Nothing -> Left ("the " <> name <> " window is not in the answer")
  Just w -> do
    used <- either (\_ -> Left ("the used percent of the " <> name <> " window is not a number")) Right (decNum "usedPercent" w)
    resetSeconds <- either (\_ -> Left ("the " <> name <> " window has no reset time that can be read")) Right (decNum "resetsAt" w)
    let
      reset = resetSeconds * 1000.0
    if used < 0.0 || used > 100.0 then Left ("the used percent of the " <> name <> " window is not a percentage: " <> show used)
    else if reset <= now then Left ("the " <> name <> " window reset at " <> utcStamp reset <> ", before this reading: the reading is stale; read again")
    else Right { name, usedPercent: used, resetsAt: resetSeconds, durationMins: eitherToMaybe (decNum "windowDurationMins" w) }

-- The model Codex would use: the one its effective configuration names. Nothing here
-- names a model: it is read. No model named, or a provider other than OpenAI's, and no
-- job goes to Codex: the quota of the plan says nothing about another provider.
codexModelOf :: String -> Either String String
codexModelOf text = case replyOf 3 text of
  Nothing -> Left "no answer to the question of the configuration is in what the server wrote"
  Just reply
    | member "error" reply -> Left ("the server answered an error on the configuration (" <> messageOf reply <> ")")
    | otherwise -> case inner "result" reply >>= inner "config" of
        Nothing -> Left "the answer of the configuration has no config"
        Just config -> case either (\_ -> "") identity (decStr "model_provider" config) of
          provider
            | provider /= "" && provider /= "openai" -> Left ("the effective configuration of Codex names the provider `" <> provider <> "`: the quota of the plan says nothing about it")
            | otherwise -> case decStr "model" config of
                Right model
                  | model /= "" -> Right model
                _ -> Left "the effective configuration of Codex names no model: the ledger could not name the one that answers"

-- -- -- the decision

-- Where a job goes, and why: said to the caller, and kept in the note of its reservation.
type Selection =
  { provider :: String
  , model :: String
  , why :: String
  }

-- The decision for a NEW job at a moment (sampled after the quota was read). `Nothing`
-- for the probe when no quota was asked (glm-auto). `Left` is a refusal: the job goes
-- nowhere, under no provider.
choose :: Route -> Number -> Maybe Probe -> Either String Selection
choose GlmAuto now _ = Right (toGlm now "route glm-auto")
choose CodexFirst now (Just probe) = case quotaOf now probe of
  Unreadable why -> Left ("the quota of Codex cannot be read, so no job goes anywhere: " <> why)
  Exhausted _ reading ->
    Right (toGlm now ("route codex-first: Codex is passed over, its included quota used up: " <> readingSaid reading))
  Capacity reading -> case codexModelOf probe.text of
    Left why -> Left ("Codex is not dispatched: " <> why)
    Right model ->
      Right
        { provider: "codex"
        , model
        , why: "route codex-first: Codex/" <> model <> "; quota read at " <> utcStamp now <> ": " <> readingSaid reading
        }
choose CodexFirst _ Nothing = Left "the quota of Codex was not read"

-- A job that goes to GLM: the model by the clock, at the moment of the decision.
toGlm :: Number -> String -> Selection
toGlm now said =
  let
    m = autoModel now
  in
    { provider: "glm"
    , model: m.model
    , why: said <> "; glm/" <> m.model <> " (" <> peakSaid m.peak <> ", " <> m.clock.stamp <> ")"
    }

-- -- -- small helpers

eitherToMaybe :: forall a b. Either a b -> Maybe b
eitherToMaybe (Left _) = Nothing
eitherToMaybe (Right b) = Just b
