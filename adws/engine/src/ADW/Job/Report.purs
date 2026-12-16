-- ADW.Job.Report — the live report of a job of a model (RFC-056, the reporting of a run
-- while it goes). Pure.
--
-- While a provider runs, the stage that started it looks at what the host sees (an
-- observation: ADW.Host) and keeps ONE small report of the job, written again at each look:
-- what was asked (the stage, the role, the model, the worktree), when it started, the pid
-- of the provider and whether it ended, when its deadline is, how much it wrote, and —
-- when the provider reports events while it runs — how many, of which KINDS, the first
-- and the last. What the report never holds: a prompt, an answer, a text of the output of
-- the provider, the content of an event. A kind is kept when it is a plain name; a line
-- that is not an event of that shape is counted and dropped.
--
-- What the report does not say, because nothing can: that the provider progresses (a
-- living pid says nothing; an event that does not come says nothing), what the job costs,
-- whether the provider answers.
module ADW.Job.Report
  ( Report
  , Events
  , Change(..)
  , Usage
  , endedCalls
  , sameSeeing
  , blank
  , observe
  , End
  , over
  , eventOf
  , changes
  , encodeReport
  , decodeReport
  , kindsKept
  ) where

import Prelude

import Data.Argonaut.Core (Json, toObject, toArray)
import Data.Array (all, elem, filter, foldl, length, mapMaybe, uncons)
import Data.Either (Either(..), either, note)
import Data.Int (floor, toNumber)
import Data.Number (log)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.Traversable (traverse)
import Data.String.Common (split)
import Data.String.Pattern (Pattern(..))
import Foreign.Object (Object, lookup)

import ADW.Host (Observation)
import ADW.Json (compact, decBool, decInt, decNum, decObj, decStr, enc, jArr, jBool, jInt, jNull, jNum, jStr, parse)

-- -- -- the kinds of events the most of: 16 kinds are kept apart, the rest is `other`.
kindsKept :: Int
kindsKept = 16

type Events =
  { count :: Int
  , byKind :: Array { kind :: String, n :: Int }
  , firstAt :: Number -- below 0: none yet
  , lastAt :: Number -- below 0: none yet
  , lastKind :: String
  , rejected :: Int -- lines that are not an event of the shape kept
  }

type Report =
  { v :: Int
  , stage :: String
  , role :: String
  , model :: String
  , worktree :: String
  , stagePid :: Int
  , startedAt :: Number
  , at :: Number -- the moment of the last look
  , state :: String -- running | over
  , provider :: { pid :: Int, state :: String, exitCode :: Int, signal :: String, startedAt :: Number, exitedAt :: Number }
  , deadlineAt :: Number -- below 0: none
  , endedByDeadline :: Boolean
  , stoppedBy :: String -- "" while nothing ended the command; "token-limit" once its limit of tokens did
  , output :: { bytes :: Int, errorBytes :: Int, firstAt :: Number }
  , events :: Maybe Events -- Nothing: the provider reports no events while it runs
  , usage :: Maybe Usage -- Nothing: the provider is not metered while it runs
  }

-- What the provider reported of its usage while it runs (RFC-056, the limit of tokens in
-- flight). TOKENS is a LOWER BOUND: what was counted of the messages that came whole; a
-- turn in flight, and a message whose usage could not be read, are not in it.
type Usage =
  { tokens :: Int
  , messages :: Int -- the messages whose usage was counted
  , unmetered :: Int -- the messages whose usage could not be read
  , limit :: Int -- the limit that ends the job; 0: metered and never stopped for its tokens
  }

-- What changed between two looks, for whoever reports the job as it goes.
data Change
  = FirstOutput Number -- the provider wrote its first byte, at
  | NewKind String Int -- the first event of a kind; how many events so far
  | ProviderOver Int Boolean Number -- the provider ended: its exit code, whether its deadline ended it, when
  | UsageAt Int Int -- the usage the provider reported reached a mark: its tokens so far (a lower bound), its limit
  | StoppedAtLimit Int -- the provider was told to end: it passed its limit of tokens (its tokens so far)
  | UsageSilent Int Int -- call(s) of the model ended and reported NO usage: how many ended, the limit (0: none): the limit holds nothing in flight

derive instance eqChange :: Eq Change

instance showChange :: Show Change where
  show (FirstOutput at) = "(FirstOutput " <> show at <> ")"
  show (NewKind kind n) = "(NewKind " <> show kind <> " " <> show n <> ")"
  show (ProviderOver code byDeadline at) = "(ProviderOver " <> show code <> " " <> show byDeadline <> " " <> show at <> ")"
  show (UsageAt tokens limit) = "(UsageAt " <> show tokens <> " " <> show limit <> ")"
  show (StoppedAtLimit tokens) = "(StoppedAtLimit " <> show tokens <> ")"
  show (UsageSilent came limit) = "(UsageSilent " <> show came <> " " <> show limit <> ")"

-- The report as it stands before the first look. EVENTS says the provider reports events
-- while it runs.
-- LIMITTOKENS is below 0 when the provider is not metered while it runs.
blank :: { stage :: String, role :: String, model :: String, worktree :: String, stagePid :: Int, startedAt :: Number, deadlineMs :: Int, events :: Boolean, limitTokens :: Int } -> Report
blank a =
  { v: 1
  , stage: a.stage
  , role: a.role
  , model: a.model
  , worktree: a.worktree
  , stagePid: a.stagePid
  , startedAt: a.startedAt
  , at: a.startedAt
  , state: "running"
  , provider: { pid: 0, state: "running", exitCode: -1, signal: "", startedAt: -1.0, exitedAt: -1.0 }
  , deadlineAt: if a.deadlineMs > 0 then a.startedAt + toNumber a.deadlineMs else -1.0
  , endedByDeadline: false
  , stoppedBy: ""
  , output: { bytes: 0, errorBytes: 0, firstAt: -1.0 }
  , events:
      if a.events then
        Just { count: 0, byKind: [], firstAt: -1.0, lastAt: -1.0, lastKind: "", rejected: 0 }
      else Nothing
  , usage:
      if a.limitTokens >= 0 then
        Just { tokens: 0, messages: 0, unmetered: 0, limit: a.limitTokens }
      else Nothing
  }

-- One look.
observe :: Report -> Observation -> Report
observe r o =
  let
    provider' =
      r.provider
        { pid = if o.pid > 0 then o.pid else r.provider.pid
        , startedAt = if o.pid > 0 && r.provider.startedAt < 0.0 then o.at else r.provider.startedAt
        }

    firstOut = if r.output.firstAt < 0.0 && (o.outBytes > 0 || o.errBytes > 0) then o.at else r.output.firstAt
  in
    r
      { at = o.at
      , provider = provider'
      , output = { bytes: o.outBytes, errorBytes: o.errBytes, firstAt: firstOut }
      , events = map (\e -> foldl (countAt o.at) e (map eventOf o.lines)) r.events
      , stoppedBy = o.stoppedBy
      -- the tokens said never go down: a message is counted once
      , usage = map (\u -> u { tokens = max u.tokens o.tokens, messages = o.messages, unmetered = o.unmetered }) r.usage
      }

-- Whether two reports say the same thing but for the moment of their look: the provider, its
-- output, its events, its usage in flight and what ended the command.
sameSeeing :: Report -> Report -> Boolean
sameSeeing a b =
  a.provider.pid == b.provider.pid && a.provider.state == b.provider.state && a.provider.exitCode == b.provider.exitCode
    && a.provider.signal == b.provider.signal && a.provider.startedAt == b.provider.startedAt && a.provider.exitedAt == b.provider.exitedAt
    && a.output.bytes == b.output.bytes && a.output.errorBytes == b.output.errorBytes && a.output.firstAt == b.output.firstAt
    && a.stoppedBy == b.stoppedBy
    && all identity
      ( case a.events, b.events of
          Nothing, Nothing -> [ true ]
          Just x, Just y -> [ x.count == y.count, x.rejected == y.rejected, all (\k -> any (\l -> l.kind == k.kind && l.n == k.n) y.byKind) x.byKind ]
          _, _ -> [ false ]
      )
    && all identity
      ( case a.usage, b.usage of
          Nothing, Nothing -> [ true ]
          Just x, Just y -> [ x.tokens == y.tokens, x.messages == y.messages, x.unmetered == y.unmetered, x.limit == y.limit ]
          _, _ -> [ false ]
      )

-- How a provider ended, as the host gives it at the last look.
type End =
  { at :: Number
  , pid :: Int -- 0: the provider never started
  , exitCode :: Int
  , signal :: String
  , byDeadline :: Boolean
  , stoppedBy :: String -- "" | token-limit
  }

-- The report as it stands (the last look is already in it) once the provider is over, or
-- is known never to have started. Nothing of the last look is counted again here.
over :: Report -> End -> Report
over r e =
  r
    { state = "over"
    , endedByDeadline = e.byDeadline
    , stoppedBy = e.stoppedBy
    , provider =
        r.provider
          { pid = e.pid
          , state = if e.pid <= 0 then "never started" else "exited"
          , exitCode = e.exitCode
          , signal = e.signal
          , exitedAt = e.at
          }
    }

-- One line of the stream at a look: an event of a kind is counted; a line that is not one
-- is counted as rejected. A kind apart is kept while there is room; then it is `other`.
countAt :: Number -> Events -> Maybe String -> Events
countAt _ e Nothing = e { rejected = e.rejected + 1 }
countAt at e (Just kind) =
  let
    known = any (\k -> k.kind == kind) e.byKind

    kept = if known || length e.byKind < kindsKept then kind else "other"

    hasOther = any (\k -> k.kind == "other") e.byKind

    byKind
      | known = map (\k -> if k.kind == kind then k { n = k.n + 1 } else k) e.byKind
      | kept == "other" && hasOther = map (\k -> if k.kind == "other" then k { n = k.n + 1 } else k) e.byKind
      | kept == "other" = e.byKind <> [ { kind: "other", n: 1 } ]
      | otherwise = e.byKind <> [ { kind, n: 1 } ]
  in
    e
      { count = e.count + 1
      , byKind = byKind
      , firstAt = if e.firstAt < 0.0 then at else e.firstAt
      , lastAt = at
      , lastKind = kind
      }

-- The KIND of one line of an event stream, or nothing: a JSON object whose `type` is a
-- plain name; for an item, the kind of the item too (`item.completed:agent_message`).
-- Nothing else of the line is read.
eventOf :: String -> Maybe String
eventOf line = case parse line >>= decObj "an event" of
  Left _ -> Nothing
  Right o -> case decStr "type" o of
    Left _ -> Nothing
    Right t
      | not (plainName t) -> Nothing
      -- a line of the user: the result of a tool is named so (`user/tool_result`); the first line of the
      -- user of a stream is the prompt itself, and ends no call
      | t == "user" ->
          case lookup "message" o >>= toObject >>= \m -> lookup "content" m >>= toArray >>= uncons of
            Just { head } ->
              let
                isToolResult = case toObject head of
                  Nothing -> false
                  Just block -> either (const false) (_ == "tool_result") (decStr "type" block)
              in
                Just (if isToolResult then "user/tool_result" else t)
            Nothing -> Just t
      -- a raw event of the API (the stream asked with `--include-partial-messages`): the kind of that event too
      | t == "stream_event" ->
          case lookup "event" o >>= toObject of
            Nothing -> Just t
            Just e -> case decStr "type" e of
              Right et | plainName et -> Just (t <> "/" <> et)
              _ -> Just t
      | elem t [ "item.started", "item.completed" ] ->
          case lookup "item" o >>= toObject of
            Nothing -> Just t
            Just item -> case decStr "type" item of
              Right it | plainName it -> Just (t <> ":" <> it)
              _ -> Just t
      | otherwise -> Just t

-- A name of letters, digits and underscores, in parts joined by a dot or a colon; short.
plainName :: String -> Boolean
plainName text =
  let
    n = length (split (Pattern "") text)
  in
    n > 0 && n <= 40 && all (\c -> elem c chars) (split (Pattern "") text)
  where
  chars = split (Pattern "") "abcdefghijklmnopqrstuvwxyz0123456789_.:"

-- What changed between two looks.
changes :: Report -> Report -> Array Change
changes before now =
  (if before.output.firstAt < 0.0 && now.output.firstAt >= 0.0 then [ FirstOutput now.output.firstAt ] else [])
    <> ( case now.events, before.events of
          Just e, Just b -> mapMaybe (\k -> if any (\x -> x.kind == k.kind) b.byKind then Nothing else Just (NewKind k.kind e.count)) e.byKind
          _, _ -> []
      )
    -- The usage said as it grows: at its first message, then at each tenth of the limit (with
    -- no limit: at each doubling of what was said).
    <> ( case now.usage, before.usage of
          Just n, Just b
            -- A call ended and no usage came with it: the provider reports none while the job runs.
            | endedCalls before.events == 0 && endedCalls now.events > 0 && n.tokens == 0 -> [ UsageSilent (endedCalls now.events) n.limit ]
            | b.tokens == 0 && n.tokens > 0 -> [ UsageAt n.tokens n.limit ]
            | n.tokens > b.tokens && markOf n.tokens n.limit > markOf b.tokens b.limit -> [ UsageAt n.tokens n.limit ]
            | otherwise -> []
          _, _ -> []
      )
    <> (if now.stoppedBy == "token-limit" && before.stoppedBy /= "token-limit" then [ StoppedAtLimit (fromMaybe 0 (map (_.tokens) now.usage)) ] else [])
    <> (if before.provider.state == "running" && now.provider.state /= "running" then [ ProviderOver now.provider.exitCode now.endedByDeadline now.provider.exitedAt ] else [])

-- How many calls of the model ENDED, as the kinds of the lines of the provider say. With the raw
-- events of the API (the stream asked with `--include-partial-messages`): one `message_stop` a
-- call. Without them: the result of a tool (`user/tool_result`) comes only after a call ended, and
-- how many ended is not to be known: one is said, which is all the reader needs. For a stream
-- WITHOUT raw events alone: in one that carries them the result of a tool can come before the
-- `message_stop` of its call (the recording of 2026-12-16: a tool result at its line 51, the first
-- `message_stop` at its 64), and its first raw event comes before any result of a tool.
endedCalls :: Maybe Events -> Int
endedCalls Nothing = 0
endedCalls (Just e) =
  let
    nOf kind = foldl (\n k -> if k.kind == kind then n + k.n else n) 0 e.byKind

    raw = nOf "stream_event/message_stop"

    anyRaw = any (\k -> length (split (Pattern "stream_event/") k.kind) > 1) e.byKind
  in
    if raw > 0 then raw
    else if not anyRaw && nOf "user/tool_result" > 0 then 1
    else 0

-- The mark a usage has reached: each tenth of the limit; with no limit (0), each doubling.
markOf :: Int -> Int -> Int
markOf tokens limit
  | limit <= 0 = if tokens <= 0 then 0 else floor (log (toNumber (max 1 tokens)) / log 2.0)
  | otherwise = min 10 ((max 0 tokens * 10 + limit - 1) / limit)

-- -- -- the file

encodeEvents :: Events -> Json
encodeEvents e =
  enc
    [ { k: "count", v: jInt e.count }
    , { k: "byKind", v: jArr (map (\k -> enc [ { k: "kind", v: jStr k.kind }, { k: "n", v: jInt k.n } ]) e.byKind) }
    , { k: "firstAt", v: jNum e.firstAt }
    , { k: "lastAt", v: jNum e.lastAt }
    , { k: "lastKind", v: jStr e.lastKind }
    , { k: "rejected", v: jInt e.rejected }
    ]

encodeReport :: Report -> String
encodeReport r =
  compact
    ( enc
        [ { k: "v", v: jInt r.v }
        , { k: "stage", v: jStr r.stage }
        , { k: "role", v: jStr r.role }
        , { k: "model", v: jStr r.model }
        , { k: "worktree", v: jStr r.worktree }
        , { k: "stagePid", v: jInt r.stagePid }
        , { k: "startedAt", v: jNum r.startedAt }
        , { k: "at", v: jNum r.at }
        , { k: "state", v: jStr r.state }
        , { k: "provider", v: enc
              [ { k: "pid", v: jInt r.provider.pid }
              , { k: "state", v: jStr r.provider.state }
              , { k: "exitCode", v: jInt r.provider.exitCode }
              , { k: "signal", v: jStr r.provider.signal }
              , { k: "startedAt", v: jNum r.provider.startedAt }
              , { k: "exitedAt", v: jNum r.provider.exitedAt }
              ]
          }
        , { k: "deadlineAt", v: jNum r.deadlineAt }
        , { k: "endedByDeadline", v: jBool r.endedByDeadline }
        , { k: "stoppedBy", v: jStr r.stoppedBy }
        , { k: "output", v: enc [ { k: "bytes", v: jInt r.output.bytes }, { k: "errorBytes", v: jInt r.output.errorBytes }, { k: "firstAt", v: jNum r.output.firstAt } ] }
        , { k: "events", v: fromMaybe jNull (map encodeEvents r.events) }
        , { k: "usage", v: fromMaybe jNull (map encodeUsage r.usage) }
        , { k: "privacy", v: jStr "pids, times, sizes and the KINDS of the events of the provider, and the COUNTS of its usage: no prompt, no answer, no text of its output" }
        ]
    )

encodeUsage :: Usage -> Json
encodeUsage u =
  enc
    [ { k: "tokens", v: jInt u.tokens }
    , { k: "messages", v: jInt u.messages }
    , { k: "unmetered", v: jInt u.unmetered }
    , { k: "limit", v: jInt u.limit }
    ]

-- The report as written. Refused when it is not one.
decodeReport :: String -> Either String Report
decodeReport text = do
  o <- parse text >>= decObj "not a report of a job"
  v <- decInt "v" o
  _ <- if v == 1 then Right unit else Left ("a report of version " <> show v)
  stage <- decStr "stage" o
  role <- decStr "role" o
  model <- decStr "model" o
  worktree <- decStr "worktree" o
  stagePid <- decInt "stagePid" o
  startedAt <- decNum "startedAt" o
  at <- decNum "at" o
  state <- decStr "state" o
  p <- objIn "provider" o
  pid <- decInt "pid" p
  pstate <- decStr "state" p
  exitCode <- decInt "exitCode" p
  signal <- decStr "signal" p
  pStarted <- decNum "startedAt" p
  pExited <- decNum "exitedAt" p
  deadlineAt <- decNum "deadlineAt" o
  endedByDeadline <- decBool "endedByDeadline" o
  out <- objIn "output" o
  bytes <- decInt "bytes" out
  errorBytes <- decInt "errorBytes" out
  firstAt <- decNum "firstAt" out
  events <- case lookup "events" o >>= toObject of
    Nothing -> Right Nothing
    Just e -> do
      count' <- decInt "count" e
      kinds <- note "`byKind` is not an array" (lookup "byKind" e >>= toArray)
      byKind <- traverse kindOf kinds
      firstAt' <- decNum "firstAt" e
      lastAt <- decNum "lastAt" e
      lastKind <- decStr "lastKind" e
      rejected <- decInt "rejected" e
      pure (Just { count: count', byKind, firstAt: firstAt', lastAt, lastKind, rejected })
  -- A report of before the limit of tokens in flight has no `usage` and no `stoppedBy`.
  usage <- case lookup "usage" o >>= toObject of
    Nothing -> Right Nothing
    Just u -> do
      tokens <- decInt "tokens" u
      messages <- decInt "messages" u
      unmetered <- decInt "unmetered" u
      limit <- decInt "limit" u
      pure (Just { tokens, messages, unmetered, limit })
  let
    stoppedBy = case decStr "stoppedBy" o of
      Right s -> s
      Left _ -> ""
  pure
    { v, stage, role, model, worktree, stagePid, startedAt, at, state
    , provider: { pid, state: pstate, exitCode, signal, startedAt: pStarted, exitedAt: pExited }
    , deadlineAt, endedByDeadline
    , stoppedBy
    , output: { bytes, errorBytes, firstAt }
    , events
    , usage
    }
  where
  kindOf j = do
    k <- decObj "a kind" j
    kind <- decStr "kind" k
    n <- decInt "n" k
    pure { kind, n }

objIn :: String -> Object Json -> Either String (Object Json)
objIn k o = note ("field `" <> k <> "`: missing, or not an object") (lookup k o >>= toObject)

any :: forall a. (a -> Boolean) -> Array a -> Boolean
any f xs = length (filter f xs) > 0
