-- ADW.Trigger — the local triggers of workflows (RFC-056, checkpoint 9). Pure.
--
-- A trigger is an entry of a TRUSTED configuration file the operator writes. It names a
-- workflow: the recipe, the grading, the criteria, the checks and their commands. An
-- EVENT (a delivery of GitHub, as a file) is not trusted: it is validated, and from it is
-- taken only data — a number, a title, a body, labels — never a command. The words of
-- the flow that starts are built from the configuration alone.
--
-- What is stored, and what is computed:
--   agents/triggers.json            the configuration (the operator's; not committed)
--   agents/triggers/<key>.json      one record by delivery or by period of a schedule,
--                                   made by an exclusive create BEFORE anything starts:
--                                   the same key never starts twice
module ADW.Trigger
  ( Workflow
  , Trigger
  , Config
  , Delivery
  , Input(..)
  , decodeConfig
  , validateDelivery
  , matches
  , inputOf
  , keyOf
  , fileKey
  , scheduleDue
  , flowWords
  , flowLine
  , triggerLine
  ) where

import Prelude

import Data.Argonaut.Core (Json, toArray, toObject, toString)
import Data.Bifunctor (lmap)
import Data.Array (all, any, concatMap, elem, filter, length, nub)
import Data.Either (Either(..), note)
import Data.Int (floor, fromString, toNumber)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.Number.Format (toString) as Num
import Data.String (drop, length, take) as Str
import Data.String (replaceAll) as StrR
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..), Replacement(..))
import Data.Traversable (traverse)
import Foreign.Object (Object, keys, lookup)

import ADW.Flow (checkNames, recipeOf)
import ADW.Json (compact, decArrStr, decBool, decInt, decObj, decStr, parse, jStr)
import ADW.Route (routeOf)

type Workflow =
  { recipe :: String
  , graded :: Boolean
  , docs :: Boolean
  , criteria :: Array String
  , route :: String
  , checks :: Array { name :: String, argv :: Array String }
  , calls :: Int
  , timeMs :: Int
  , tokens :: Int -- below zero: no allowance of tokens is given
  , glm :: String -- the executable of a job of GLM
  , codex :: String -- the executable of a job of Codex
  , quotaDeadlineMs :: Int
  }

type Trigger =
  { name :: String
  , on :: String -- github | schedule
  , event :: String -- issues | pull_request (GitHub)
  , action :: String
  , labels :: Array String -- every one of them has to be on the delivery
  , every :: String -- hour | day (a schedule)
  , at :: String -- HH:MM in the clock of Shanghai, for a day (a schedule)
  , input :: String -- the request of a schedule
  , workflow :: Workflow
  }

type Config =
  { enabled :: Boolean
  , repo :: String -- the source checkout the worktree is made from (as the command's folder sees it)
  , triggers :: Array Trigger
  }

-- A delivery of GitHub as the file of an event holds it, validated.
type Delivery =
  { id :: String -- the id of the delivery (X-GitHub-Delivery)
  , event :: String
  , action :: String
  , number :: Maybe Int -- the issue or the pull request
  , title :: String
  , body :: String
  , labels :: Array String
  }

-- What a trigger is given to start: a delivery, or the request of a schedule.
data Input
  = OfDelivery Delivery
  | OfSchedule String

-- -- -- the configuration

-- The object at a key of an object; `label` is how the refusal names the field.
objIn :: String -> String -> Object Json -> Either String (Object Json)
objIn label k o = note ("field `" <> label <> "`: missing, or not an object") (lookup k o >>= toObject)

-- The commands of a workflow: an object by the name of the check, each a command line
-- (its words, one space between them: no shell, no quoting).
checksIn :: Object Json -> Either String (Array { name :: String, argv :: Array String })
checksIn o = case lookup "checks" o of
  Nothing -> Right []
  Just j -> do
    c <- parse (compact j) >>= decObj "field `checks`: not an object"
    traverse
      ( \n -> do
          text <- decStr n c
          pure { name: n, argv: filter (\w -> w /= "") (split (Pattern " ") text) }
      )
      (keys c)

workflowIn :: Object Json -> Either String Workflow
workflowIn o = do
  recipe <- decStr "recipe" o
  graded <- decBool "graded" o
  docs <- decBool "docs" o
  criteria <- decArrStr "criteria" o
  route <- decStr "route" o
  checks <- checksIn o
  calls <- decInt "calls" o
  timeMs <- decInt "timeMs" o
  tokens <- decInt "tokens" o
  glm <- withDefault "glm" "claude" decStr o
  codex <- withDefault "codex" "codex" decStr o
  quotaDeadlineMs <- withDefault "quotaDeadlineMs" 20000 decInt o
  _ <- if glm /= "" && codex /= "" && quotaDeadlineMs > 0 then Right unit else Left "a workflow names its executables, and a deadline of its quota above 0"
  r <- recipeOf recipe
  _ <- routeOf route
  let
    extra = (if graded then [ "final" ] else []) <> (if docs then [ "docs" ] else [])
  _ <-
    if all (\c -> elem c.name (checkNames r <> extra) && length c.argv > 0) checks
      && all (\n -> elem n (map (_.name) checks)) (checkNames r)
    then Right unit
    else
      Left
        ( "the workflow of `" <> recipe <> "`: each check of the recipe (" <> joinWith ", " (checkNames r)
            <> ") has its command, and no other is given"
        )
  _ <-
    if not graded || length criteria > 0 then Right unit
    else Left "a graded run is held to at least one criterion (`criteria`)"
  _ <-
    if calls > 0 && timeMs > 0 then Right unit
    else Left "a workflow gives its allowances of calls and of time (both more than 0)"
  pure { recipe, graded, docs, criteria, route, checks, calls, timeMs, tokens, glm, codex, quotaDeadlineMs }

-- A name that is one word of a file name: letters, digits, `.` `_` `-`, and not long.
plainName :: Int -> String -> Boolean
plainName top text =
  Str.length text > 0 && Str.length text <= top
    && all (\c -> elem c plainChars) (split (Pattern "") text)
  where
  plainChars = split (Pattern "") "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-"

-- A field that may be absent: its default then. A field present of another kind is refused.
withDefault :: forall a. String -> a -> (String -> Object Json -> Either String a) -> Object Json -> Either String a
withDefault key fallback read o = case lookup key o of
  Nothing -> Right fallback
  Just _ -> read key o

-- A field of the payload, refused by its place in the event (`payload.issue.number`).
inField :: forall a. String -> (String -> Object Json -> Either String a) -> String -> Object Json -> Either String a
inField place read key o =
  lmap (\why -> StrR.replaceAll (Pattern ("`" <> key <> "`")) (Replacement ("`" <> place <> "." <> key <> "`")) why) (read key o)

-- `HH:MM`.
isClock :: String -> Boolean
isClock text =
  Str.length text == 5
    && Str.take 1 text /= ""
    && Str.take 1 (Str.drop 1 text) /= ""
    && Str.take 1 (Str.drop 2 text) == ":"
    && Str.take 1 (Str.drop 3 text) /= ""
    && Str.take 1 (Str.drop 4 text) /= ""
    && (fromMaybe (-1) (fromString (Str.take 2 text))) `range` 23
    && (fromMaybe (-1) (fromString (Str.drop 3 text))) `range` 59
  where
  range n top = n >= 0 && n <= top

triggerIn :: Object Json -> Either String Trigger
triggerIn o = do
  name <- decStr "name" o
  on <- decStr "on" o
  -- The fields of the other kind may be absent.
  event <- withDefault "event" "" decStr o
  action <- withDefault "action" "" decStr o
  labels <- withDefault "labels" [] decArrStr o
  every <- withDefault "every" "" decStr o
  at <- withDefault "at" "" decStr o
  input <- withDefault "input" "" decStr o
  w <- objIn "workflow" "workflow" o
  workflow <- workflowIn w
  _ <-
    if plainName 64 name && name /= "." && name /= ".." then Right unit
    else Left ("the trigger `" <> name <> "`: its name is a word of a file name (letters, digits, `.` `_` `-`; at most 64 characters)")
  case on of
    "github" ->
      if event /= "" && action /= "" then Right unit
      else Left ("the trigger `" <> name <> "` (on github): `event` and `action` are both named")
    "schedule" ->
      if every == "hour" || (every == "day" && isClock at) then
        if input /= "" then Right unit
        else Left ("the trigger `" <> name <> "` (a schedule): `input` is the request")
      else Left ("the trigger `" <> name <> "` (a schedule): `every` is hour or day, and a day has `at` as HH:MM")
    other -> Left ("the trigger `" <> name <> "`: `on` is github or schedule (not `" <> other <> "`)")
  pure { name, on, event, action, labels, every, at, input, workflow }

-- The configuration of the triggers, read strictly.
decodeConfig :: String -> Either String Config
decodeConfig text = do
  o <- parse text >>= decObj "not the configuration of the triggers"
  v <- decInt "v" o
  _ <-
    if v == 1 then Right unit
    else Left ("the configuration of the triggers is of version " <> show v <> ": this runner reads version 1")
  enabled <- decBool "enabled" o
  repo <- decStr "repo" o
  _ <- if repo /= "" then Right unit else Left "field `repo`: the source checkout the worktrees are made from"
  js <- note "field `triggers`: missing, or not an array" (lookup "triggers" o >>= toArray)
  triggers <- traverse (\j -> parse (compact j) >>= decObj "a trigger" >>= triggerIn) js
  _ <- if length (nub (map (_.name) triggers)) == length triggers then Right unit else Left "two triggers have one name"
  pure { enabled, repo, triggers }

-- -- -- an event: not trusted

-- One line of a text: the ends of lines, the tabs and the runs of spaces become one space.
oneLine :: String -> String
oneLine text =
  joinWith " "
    ( filter
        (\w -> w /= "")
        ( split
            (Pattern " ")
            ( StrR.replaceAll (Pattern "\n") (Replacement " ")
                (StrR.replaceAll (Pattern "\r") (Replacement " ") (StrR.replaceAll (Pattern "\t") (Replacement " ") text))
            )
        )
    )

-- A word as it is given on a command line: as it is when it is plain, between quotes of
-- JSON when it has a space, a quote or an end of line (so that what is shown can be run).
quoted :: String -> String
quoted w =
  if w == "" || any (\c -> elem c [ " ", "\t", "\n", "\r", "\"", "'" ]) (split (Pattern "") w) then compact (jStr w)
  else w

-- The first `n` characters, with a mark when more were cut.
cutTo :: Int -> String -> String
cutTo n text = if Str.length text <= n then text else Str.take n text <> "…"

-- The delivery of GitHub as the file of an event holds it, validated field by field. A
-- field of another kind refuses the delivery, by its name. From the issue (or the pull
-- request) is taken its number, its title, its body and the names of its labels: nothing
-- else of the payload is read, and no field of it is ever run.
validateDelivery :: String -> Either String Delivery
validateDelivery text = do
  o <- parse text >>= decObj "not an event"
  id <- decStr "delivery" o
  -- The id names the record of the start: nothing but a word of a file name is taken.
  _ <-
    if plainName 150 id && id /= "." && id /= ".." then Right unit
    else Left ("field `delivery`: the id of the delivery is a word of a file name (letters, digits, `.` `_` `-`; at most 150 characters)")
  event <- decStr "event" o
  _ <- if event /= "" then Right unit else Left "field `event`: the name of the event is missing"
  p <- objIn "payload" "payload" o
  -- The action and the title are data: a delivery may come without them (a `ping`).
  action <- withDefault "action" "" (inField "payload" decStr) p
  let
    subject = case lookup "issue" p of
      Just _ -> "issue"
      Nothing -> case lookup "pull_request" p of
        Just _ -> "pull_request"
        Nothing -> ""
  case subject of
    "" -> pure { id, event, action, number: Nothing, title: "", body: "", labels: [] }
    k -> do
      s <- objIn ("payload." <> k) k p
      n <- inField ("payload." <> k) decInt "number" s
      _ <- if n > 0 then Right unit else Left ("field `payload." <> k <> ".number`: not a number")
      title <- withDefault "title" "" (inField ("payload." <> k) decStr) s
      body <- case lookup "body" s of
        Nothing -> Right ""
        Just j -> note ("field `payload." <> k <> ".body`: not a string") (toString j)
      labels <- case lookup "labels" s of
        Nothing -> Right []
        Just j -> do
          ls <- note ("field `payload." <> k <> ".labels`: not an array") (toArray j)
          traverse
            ( \x -> do
                l <- parse (compact x) >>= decObj ("a label of `payload." <> k <> ".labels`: not an object")
                inField ("payload." <> k <> ".labels") decStr "name" l
            )
            ls
      pure { id, event, action, number: Just n, title: cutTo 300 (oneLine title), body: cutTo 4000 body, labels }

-- Whether a trigger of GitHub is set off by a delivery.
matches :: Trigger -> Delivery -> Boolean
matches t d =
  t.on == "github"
    && t.event == d.event
    && t.action == d.action
    && all (\l -> elem l d.labels) t.labels

-- The request a trigger starts with: the issue (its number, its title, its body), or the
-- request of the schedule.
inputOf :: Trigger -> Input -> { issue :: Maybe Int, text :: String }
inputOf _ (OfSchedule text) = { issue: Nothing, text }
inputOf _ (OfDelivery d) =
  { issue: d.number
  , text:
      (case d.number of
          Just n -> "#" <> show n <> ": "
          Nothing -> "")
        <> d.title
        <> (if d.body == "" then "" else "\n\n" <> d.body)
  }

-- What makes a start the same start: a delivery by the trigger and the id of the delivery.
keyOf :: Trigger -> Delivery -> String
keyOf t d = "github:" <> t.name <> ":" <> d.id

-- The name of the record of a key. A key is `github:<name>:<id>` or `schedule:<name>:<ms>`,
-- and a name and an id never hold `%`: the two colons are written `%3A`, so two keys never
-- give one name (`a-b` with the delivery `c` is not `a` with the delivery `b-c`).
fileKey :: String -> String
fileKey key = StrR.replaceAll (Pattern ":") (Replacement "%3A") (StrR.replaceAll (Pattern "%") (Replacement "%25") key)

-- The period of a schedule that is due at `now`, if one is: it began, and it began less
-- than an hour ago (a period missed for longer is not started in the dark). A day begins
-- at `HH:MM` in the clock of Shanghai (UTC+8, the clock of the plan), never in the zone of
-- the machine.
scheduleDue :: Trigger -> Number -> Maybe { key :: String, startMs :: Number }
scheduleDue t now = case t.every of
  "hour" -> due (hourStart now)
  "day" -> due (dayStart t.at now)
  _ -> Nothing
  where
  due start =
    if now >= start && now - start < 3600000.0 then Just { key: "schedule:" <> t.name <> ":" <> Num.toString start, startMs: start }
    else Nothing

hourStart :: Number -> Number
hourStart now = toNumber (floor (now / 3600000.0)) * 3600000.0

dayStart :: String -> Number -> Number
dayStart at now =
  let
    shift = 8.0 * 3600000.0

    local = now + shift

    day = toNumber (floor (local / 86400000.0)) * 86400000.0

    h = fromMaybe 0 (fromString (Str.take 2 at))

    m = fromMaybe 0 (fromString (Str.drop 3 at))
  in
    day + toNumber (h * 3600000 + m * 60000) - shift

-- The words of the flow that starts: from the configuration alone, and the data of the
-- input. No word comes from anywhere else.
flowWords :: Trigger -> Input -> Array String
flowWords t input =
  let
    w = t.workflow

    given = inputOf t input
  in
    [ "--recipe", w.recipe, "--input", given.text, "--route", w.route ]
      <> (case given.issue of
          Just n -> [ "--issue", show n ]
          Nothing -> [])
      <> (if w.graded then [ "--graded" ] else [])
      <> (if w.docs then [ "--docs" ] else [])
      <> concatMap (\c -> [ "--criterion", c ]) w.criteria
      <> concatMap (\c -> [ "--check-" <> c.name, joinWith " " c.argv ]) w.checks
      <> [ "--calls", show w.calls, "--time-ms", show w.timeMs ]
      <> (if w.tokens >= 0 then [ "--tokens", show w.tokens ] else [])
      <> [ "--glm", w.glm, "--codex", w.codex, "--quota-deadline-ms", show w.quotaDeadlineMs ]

-- What `check` shows: the command that would start, as it could be typed.
flowLine :: Trigger -> Input -> String
flowLine t input = "flow start " <> joinWith " " (map quoted (flowWords t input))

-- One line of the listing of the triggers.
triggerLine :: Trigger -> String
triggerLine t = case t.on of
  "github" ->
    t.name <> ": on github " <> t.event <> " " <> t.action
      <> (if length t.labels == 0 then "" else " with " <> joinWith ", " t.labels)
  _ -> t.name <> ": every " <> t.every <> (if t.every == "day" then " at " <> t.at <> " (Shanghai)" else "")
