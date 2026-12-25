-- ADW.Task.Ledger — the durable, shared record of a task's investigation
-- (RFC-056 §4.1 and §5). One record a file, named by its number and made by an
-- exclusive create: workers of one task write it at once and never the same
-- number twice. A reservation is a record written BEFORE any launch; what was
-- actually used is settled by a later record. Nothing is rewritten.
-- Pure: reading the folder is ADW.Task.Run's.
module ADW.Task.Ledger
  ( Line
  , Attempt
  , Task
  , emptyTask
  , knownKinds
  , requestKinds
  , knownResources
  , usedValues
  , unknownTokens
  , unknownCredits
  , blank
  , encodeLine
  , decodeLine
  , foldLines
  , foldFrom
  , findAttempt
  , withAttempt
  , attemptOf
  ) where

import Prelude

import Data.Array (any, elem, find, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..), isJust)
import Foreign.Object (member)

import ADW.Json (compact, decBool, decInt, decNum, decObj, decStr, enc, jBool, jInt, jNum, jStr, parse)

-- A token count the provider did not report.
unknownTokens :: Int
unknownTokens = -1

-- A credit count the provider did not report.
unknownCredits :: Number
unknownCredits = -1.0

-- One record. A field holds what its kind needs and its empty value otherwise.
type Line =
  { seq :: Int
  , at :: Number
  , kind :: String
  , request :: String
  , rkind :: String -- the kind of the request it speaks of
  , question :: String
  , role :: String
  , provider :: String
  , model :: String
  , calls :: Int
  , timeMs :: Int
  , tokens :: Int
  , cached :: Int
  , credits :: Number
  , costSource :: String -- who says what the credits are (the CLI, a report, a receipt)
  , exitCode :: Int
  , rule :: String
  , reason :: String
  , by :: String
  , note :: String
  , why :: String -- why a coach was asked (#738); kept since that day: a record written before reads with ""
  , used :: String
  , counted :: Boolean
  , how :: String
  , resource :: String
  -- Where an execution belongs (RFC-056, checkpoint 4). A record written before these
  -- were kept reads with their empty values.
  , workspace :: String -- the workspace; an id of the old layout for a task of the old layout
  , run :: String -- the run of the workspace; empty in a task of the old layout
  , stage :: String -- the stage of the run the execution belongs to; empty when none
  , attempt :: Int -- the number of that stage's attempt; 0 when none
  , deadlineMs :: Int -- the deadline of its job, as the reservation of its request names it (SPEC-886: the record of a run says which deadline each job had); 0 for none, and for a record written before
  }

blank :: Line
blank =
  { seq: 0
  , at: 0.0
  , kind: ""
  , request: ""
  , rkind: ""
  , question: ""
  , role: ""
  , provider: ""
  , model: ""
  , calls: 0
  , timeMs: 0
  , tokens: 0
  , cached: 0
  , credits: 0.0
  , costSource: ""
  , exitCode: 0
  , rule: ""
  , reason: ""
  , by: ""
  , note: ""
  , why: ""
  , used: ""
  , counted: false
  , how: ""
  , resource: ""
  , workspace: ""
  , run: ""
  , stage: ""
  , attempt: 0
  , deadlineMs: 0
  }

knownKinds :: Array String
knownKinds =
  [ "task-opened"
  , "reserved"
  , "settled"
  , "denied"
  , "warned"
  , "held"
  , "extended"
  , "delegation"
  , "approved"
  , "reported"
  , "resumed"
  , "run-ended"
  ]

requestKinds :: Array String
requestKinds = [ "search", "read", "delegate", "tool", "check" ]

knownResources :: Array String
knownResources = [ "calls", "time", "tokens" ]

usedValues :: Array String
usedValues = [ "used", "unused", "unknown" ]

-- A request as the ledger knows it: open (reserved, not settled), settled, or denied.
type Attempt =
  { request :: String
  , rkind :: String
  , question :: String
  , role :: String
  , provider :: String
  , model :: String
  , calls :: Int
  , timeMs :: Int -- the time settled; the time reserved while it is open
  , tokens :: Int -- the usage as it is charged: the reservation while open or not reported, what the provider reported otherwise
  , reservedTokens :: Int -- the estimate the reservation charged; unknownTokens when the task has no allowance of tokens
  , reservedMs :: Int -- the time the reservation charged
  , cached :: Int
  , credits :: Number
  , costSource :: String -- empty while the credits are unknown
  , exitCode :: Int
  , state :: String -- open | settled | denied
  , reported :: Boolean -- the tokens are what the provider reported, not a charge kept back
  , used :: String -- a delegation: used | unused | unknown, or "" while not said
  , stage :: String -- the stage of the run (empty in a task of the old layout)
  , attempt :: Int -- the number of that stage's attempt (0 when none)
  , deadlineMs :: Int -- the deadline its job had, as its reservation names it (0: none)
  , why :: String -- why the request was asked (kept since SPEC-886: "asked again by the engine: …" for a try the engine asked again; "" for any other, and for every record written before)
  }

type Task =
  { opened :: Boolean
  , calls :: Int -- the allowance, extensions included
  , timeMs :: Int
  , tokens :: Int -- unknownTokens when the task has no token allowance
  , baseCalls :: Int -- the allowance at the opening: the extensions double it at most
  , baseTimeMs :: Int
  , baseTokens :: Int
  , extensions :: Int
  , holds :: Int -- the hold records, extensions ended some of them
  , attempts :: Array Attempt
  , held :: Maybe { request :: String, rule :: String, gap :: String, reason :: String }
  , warned :: Array String
  , denials :: Array { rule :: String, reason :: String }
  , approved :: Array { request :: String, gap :: String } -- a new tool, for the gap named
  , reportsNotCounted :: Int -- reports of a usage that was counted already
  , seqOf :: Int -- the number of the last record: -1 when the task is not opened
  , lastAt :: Number
  }

emptyTask :: Task
emptyTask =
  { opened: false
  , calls: 0
  , timeMs: 0
  , tokens: 0
  , baseCalls: 0
  , baseTimeMs: 0
  , baseTokens: 0
  , extensions: 0
  , holds: 0
  , attempts: []
  , held: Nothing
  , warned: []
  , denials: []
  , approved: []
  , reportsNotCounted: 0
  , seqOf: -1
  , lastAt: 0.0
  }

findAttempt :: Task -> String -> Maybe Attempt
findAttempt t request = find (\a -> a.request == request) t.attempts

withAttempt :: Task -> String -> (Attempt -> Attempt) -> Task
withAttempt t request f = t { attempts = map (\a -> if a.request == request then f a else a) t.attempts }

-- The request of a reservation as the ledger keeps it.
attemptOf :: Line -> Attempt
attemptOf l =
  { request: l.request
  , rkind: l.rkind
  , question: l.question
  , role: l.role
  , provider: l.provider
  , model: l.model
  , calls: l.calls
  , timeMs: l.timeMs
  , tokens: l.tokens
  , reservedTokens: l.tokens
  , reservedMs: l.timeMs
  , cached: l.cached
  , credits: l.credits
  , exitCode: l.exitCode
  , state: "open"
  , costSource: ""
  , reported: false
  , used: ""
  , stage: l.stage
  , attempt: l.attempt
  , deadlineMs: l.deadlineMs
  , why: l.why
  }

-- -- -- one record, to and from its file

encodeLine :: Line -> String
encodeLine l = compact
  ( enc
      [ { k: "v", v: jInt 1 }
      , { k: "seq", v: jInt l.seq }
      , { k: "at", v: jNum l.at }
      , { k: "kind", v: jStr l.kind }
      , { k: "request", v: jStr l.request }
      , { k: "rkind", v: jStr l.rkind }
      , { k: "question", v: jStr l.question }
      , { k: "role", v: jStr l.role }
      , { k: "provider", v: jStr l.provider }
      , { k: "model", v: jStr l.model }
      , { k: "calls", v: jInt l.calls }
      , { k: "timeMs", v: jInt l.timeMs }
      , { k: "tokens", v: jInt l.tokens }
      , { k: "cached", v: jInt l.cached }
      , { k: "credits", v: jNum l.credits }
      , { k: "costSource", v: jStr l.costSource }
      , { k: "exitCode", v: jInt l.exitCode }
      , { k: "rule", v: jStr l.rule }
      , { k: "reason", v: jStr l.reason }
      , { k: "by", v: jStr l.by }
      , { k: "note", v: jStr l.note }
      , { k: "why", v: jStr l.why }
      , { k: "used", v: jStr l.used }
      , { k: "counted", v: jBool l.counted }
      , { k: "how", v: jStr l.how }
      , { k: "resource", v: jStr l.resource }
      , { k: "workspace", v: jStr l.workspace }
      , { k: "run", v: jStr l.run }
      , { k: "stage", v: jStr l.stage }
      , { k: "attempt", v: jInt l.attempt }
      , { k: "deadlineMs", v: jInt l.deadlineMs }
      ]
  ) <> "\n"

decodeLine :: Int -> String -> Either String Line
decodeLine number text = do
  o <- parse text >>= decObj "not a record"
  v <- decInt "v" o
  _ <- ctx (if v == 1 then Right unit else Left ("version " <> show v <> " is not 1"))
  seq <- decInt "seq" o
  at <- decNum "at" o
  kind <- decStr "kind" o
  _ <- ctx (if elem kind knownKinds then Right unit else Left ("unknown kind `" <> kind <> "`"))
  request <- decStr "request" o
  rkind <- decStr "rkind" o
  question <- decStr "question" o
  role <- decStr "role" o
  provider <- decStr "provider" o
  model <- decStr "model" o
  calls <- decInt "calls" o
  timeMs <- decInt "timeMs" o
  tokens <- decInt "tokens" o
  cached <- decInt "cached" o
  credits <- decNum "credits" o
  costSource <- decStr "costSource" o
  exitCode <- decInt "exitCode" o
  rule <- decStr "rule" o
  reason <- decStr "reason" o
  by <- decStr "by" o
  note <- decStr "note" o
  used <- decStr "used" o
  counted <- decBool "counted" o
  how <- decStr "how" o
  resource <- decStr "resource" o
  -- Kept since checkpoint 4: a record written before reads with the empty values.
  workspace <- keptStr "workspace" o
  run <- keptStr "run" o
  stage <- keptStr "stage" o
  attempt <- keptInt "attempt" o
  -- Kept since SPEC-886 (2026-12-25): the deadline of the job, on a reservation.
  deadlineMs <- keptInt "deadlineMs" o
  -- Kept since #738 (2026-12-21): why a coach was asked.
  why <- keptStr "why" o
  pure
    { seq, at, kind, request, rkind, question, role, provider, model, calls, timeMs, tokens, cached, credits, costSource
    , exitCode, rule, reason, by, note, used, counted, how, resource, workspace, run, stage, attempt, deadlineMs, why
    }
  where
  ctx (Left why) = Left ("record " <> show number <> ": " <> why)
  ctx (Right a) = Right a

  -- A field a record written before it was kept does not have: its empty value. A field
  -- that is there and cannot be read is refused.
  keptStr key o = if member key o then decStr key o else Right ""

  keptInt key o = if member key o then decInt key o else Right 0

-- -- -- the fold

-- The records, by their numbers, folded into the task. A record that cannot
-- stand refuses the ledger whole.
foldLines :: Array Line -> Either String Task
foldLines = foldFrom emptyTask

-- The records after a task already folded.
foldFrom :: Task -> Array Line -> Either String Task
foldFrom = go
  where
  go t records = case uncons records of
    Nothing -> Right t
    Just { head, tail } -> do
      t' <- step t head
      go t' tail

  step t l =
    let
      bad why = Left ("record " <> show l.seq <> " (" <> l.kind <> "): " <> why)

      next t' = t' { seqOf = l.seq, lastAt = l.at }
    in
      if l.kind == "task-opened" then
        if l.seq /= 0 then bad "the task is opened at another number than 0"
        else if t.opened then bad "the task is opened twice"
        else if l.calls < 0 || l.timeMs < 0 || l.tokens < unknownTokens then bad "an allowance is missing or negative"
        else Right emptyTask
          { opened = true
          , calls = l.calls
          , timeMs = l.timeMs
          , tokens = l.tokens
          , baseCalls = l.calls
          , baseTimeMs = l.timeMs
          , baseTokens = l.tokens
          , seqOf = 0
          , lastAt = l.at
          }
      else if not t.opened then bad "the task is not opened"
      else if l.seq /= t.seqOf + 1 then bad ("its number is not " <> show (t.seqOf + 1))
      else if l.at < t.lastAt then bad "its time is before the time of the record before it"
      else if l.kind == "reserved" then reserve t l
      else if l.kind == "settled" then case findAttempt t l.request of
        Just a ->
          if a.state /= "open" then bad "that request is not open"
          else if l.timeMs < 0 then bad "the time settled is negative"
          -- A receipt that says less than "unknown" is malformed: the reservation stays open.
          else if l.tokens < unknownTokens || l.credits < unknownCredits then
            bad "the tokens or the credits settled are below unknown: the receipt is malformed"
          -- The usage belongs to the model that was reserved. A receipt that names another
          -- model is no receipt of this reservation: it settles nothing.
          else if l.model /= "" && l.model /= a.model then
            bad ("the receipt names the model `" <> l.model <> "`, and the reservation names `" <> a.model <> "`")
          -- A settlement as abandoned ends a hold that waited for it.
          else if l.how == "abandoned" && (case t.held of
            Just h -> h.request == l.request
            Nothing -> false) then Right (next (unheld (withAttempt t l.request (\a' -> a'
            { state = "settled", timeMs = l.timeMs, tokens = l.tokens, cached = l.cached, credits = l.credits, exitCode = l.exitCode }))))
          else Right (next (withAttempt t l.request (\a' -> a'
            -- Tokens the provider did not report are not zero: the reserved tokens stay charged
            -- until a report replaces them (a conservative charge, shown as not reported).
            { state = "settled", timeMs = l.timeMs, tokens = if l.tokens == unknownTokens then a.tokens else l.tokens
            , cached = l.cached, credits = l.credits
            , costSource =
                if l.credits == unknownCredits then ""
                else if l.costSource /= "" then l.costSource
                else "receipt"
            , exitCode = l.exitCode, reported = l.tokens /= unknownTokens })))
        Nothing -> bad "no reservation of that request is there to settle"
      -- A run worked in again: said in the journal, and it changes one thing only. A hold for the
      -- window of the plan (`quota-window`) ends with it: the launch that writes it reads the window
      -- again at that very moment, and holds the task anew if it still has no room.
      else if l.kind == "resumed" then Right (next (unheldOnQuota t))
      -- The end of a run, written by `ledger end` (its summary is in the note). Nothing is
      -- dispatched in a run after it (ADW.Task.Run looks for it before any dispatch).
      else if l.kind == "run-ended" then Right (next t)
      else if l.kind == "denied" then
        if l.rule == "" || l.reason == "" then bad "a denial names its rule and its reason"
        else Right (next
          ( t
              { denials = t.denials <> [ { rule: l.rule, reason: l.reason } ]
              , attempts = case findAttempt t l.request of
                  Just _ -> t.attempts
                  Nothing -> t.attempts <>
                    [ (attemptOf l) { state = "denied", calls = 0, timeMs = 0, tokens = unknownTokens, credits = unknownCredits } ]
              }
          ))
      else if l.kind == "warned" then
        if not (elem l.resource knownResources) then bad ("unknown resource `" <> l.resource <> "`")
        else if elem l.resource t.warned then bad ("the " <> l.resource <> " allowance was warned already")
        else Right (next t { warned = t.warned <> [ l.resource ] })
      else if l.kind == "held" then
        if l.rule == "" || l.reason == "" then bad "a hold names its rule and its reason"
        else if isJust t.held then bad "the task is held already"
        else Right (next t { held = Just { request: l.request, rule: l.rule, gap: l.question, reason: l.reason }, holds = t.holds + 1 })
      else if l.kind == "extended" then
        if l.by == "" || l.reason == "" then bad "an extension names who gave it and why"
        else if l.calls < 0 || l.timeMs < 0 || l.tokens < 0 then bad "an extension adds calls, time or tokens"
        else if l.calls == 0 && l.timeMs == 0 && l.tokens == 0 then bad "an extension adds calls, time or tokens"
        else if l.tokens > 0 && t.tokens == unknownTokens then bad "the task has no token allowance: tokens cannot be extended"
        -- Overflow-safe: a whole number is 32 bits here. The room that is left is the
        -- opening allowance less what was added since (never negative, never added
        -- past the bound), so neither `2 * base` nor a sum wraps around.
        else if l.calls > room t.baseCalls t.calls then
          bad ("the extension goes past twice the calls at the opening (room left: " <> show (room t.baseCalls t.calls) <> ")")
        else if l.timeMs > room t.baseTimeMs t.timeMs then
          bad ("the extension goes past twice the time at the opening (room left: " <> show (room t.baseTimeMs t.timeMs) <> " ms)")
        else if l.tokens > 0 && l.tokens > room t.baseTokens t.tokens then
          bad ("the extension goes past twice the tokens at the opening (room left: " <> show (room t.baseTokens t.tokens) <> ")")
        -- A hold ends only by an extension of the allowance it ran out of. A hold for an
        -- outcome nobody knows, or for an approval, is not an extension's to end; and an
        -- extension takes no approval away.
        else Right (next t
          { calls = t.calls + l.calls
          , timeMs = t.timeMs + l.timeMs
          , tokens =
              if t.tokens == unknownTokens then t.tokens
              else t.tokens + l.tokens
          , extensions = t.extensions + 1
          , held = case t.held of
              Just h
                | h.rule == "limit-calls" && l.calls > 0 -> Nothing
                | h.rule == "limit-time" && l.timeMs > 0 -> Nothing
                | h.rule == "limit-tokens" && l.tokens > 0 -> Nothing
                | otherwise -> Just h
              nothingElse -> nothingElse
          })
      else if l.kind == "delegation" then case findAttempt t l.request of
        Just a ->
          if a.rkind /= "delegate" then bad "that request is not a delegation"
          else if not (elem l.used usedValues) then bad ("unknown outcome `" <> l.used <> "`")
          else if a.used /= "" then bad "that delegation has an outcome already"
          else Right (next (withAttempt t l.request (\a' -> a' { used = l.used })))
        Nothing -> bad "no delegation of that request is there"
      else if l.kind == "approved" then
        if l.request == "" || l.by == "" || l.note == "" then bad "an approval names the request, the gap it approves and who gave it"
        else if elem { request: l.request, gap: l.note } t.approved then bad "that gap of that request is approved already"
        -- The approval ends a hold that waited for it, and only when it approves the gap
        -- the hold is about: an approval of another gap ends nothing.
        else Right (next t
          { approved = t.approved <> [ { request: l.request, gap: l.note } ]
          , held = case t.held of
              Just h | h.request == l.request && h.rule == "tooling-approval" && h.gap == l.note -> Nothing
              _ -> t.held
          })
      else if l.kind == "reported" then case findAttempt t l.request of
        Just a ->
          if a.state /= "settled" then bad "that request is not settled"
          -- Counted only when nothing counted that usage before.
          else if l.counted && l.tokens < 0 then bad "a report that is counted names its tokens (0 or more): none were given"
          else if l.counted && (a.reported || l.tokens == unknownTokens) then
            Right (next t { reportsNotCounted = t.reportsNotCounted + 1 })
          else if l.counted then Right (next (unheldOnTokens (withAttempt t l.request
            (\a' -> a' { tokens = l.tokens, cached = l.cached, credits = l.credits, reported = true }))))
          else Right (next t { reportsNotCounted = t.reportsNotCounted + 1 })
        Nothing -> bad "no settled request of that name is there"
      else bad "unknown kind"

  reserve t l =
    let
      bad why = Left ("record " <> show l.seq <> " (" <> l.kind <> "): " <> why)
    in
      if l.request == "" then bad "no request is named"
      else if not (elem l.rkind requestKinds) then bad ("unknown kind of request `" <> l.rkind <> "`")
      else if reservedAlready t l.request then bad ("the request `" <> l.request <> "` is reserved already")
      else if l.calls /= 1 then bad "a request reserves one call"
      else if l.timeMs < 0 || l.tokens < unknownTokens then bad "a reservation is negative"
      -- A new tool is reserved only under an approval of ITS gap: an approval given for
      -- another gap, or another request, approves nothing here.
      else if l.rkind == "tool" && l.note == "new-tool" && l.question == "" then bad "a new tool names its gap"
      else if l.rkind == "tool" && l.note == "new-tool" && not (elem { request: l.request, gap: l.question } t.approved) then
        bad "a new tool is reserved without the approval of the coordinator on record, for its gap"
      else Right t { seqOf = l.seq, lastAt = l.at, attempts = replaceAttempt l.request (attemptOf l) t.attempts }

-- A request refused before is asked again under its id: the refusal was not a reservation.
reservedAlready :: Task -> String -> Boolean
reservedAlready t request = case findAttempt t request of
  Just a -> a.state /= "denied"
  Nothing -> false

replaceAttempt :: String -> Attempt -> Array Attempt -> Array Attempt
replaceAttempt request a xs =
  if any (\x -> x.request == request) xs then map (\x -> if x.request == request then a else x) xs
  else xs <> [ a ]

unheld :: Task -> Task
unheld t = t { held = Nothing }

-- A run worked in again ends a hold for the window of the plan: the launch reads the
-- window again at that very moment. No other hold ends with it.
unheldOnQuota :: Task -> Task
unheldOnQuota t = case t.held of
  Just h | h.rule == "quota-window" -> t { held = Nothing }
  _ -> t

-- A usage reported over a charge kept back may leave room again: a hold on the
-- tokens ends with it. No other hold does.
unheldOnTokens :: Task -> Task
unheldOnTokens t = case t.held of
  Just h | h.rule == "limit-tokens" -> t { held = Nothing }
  _ -> t

-- The room an extension has: the opening allowance less what extensions added
-- since. It is never negative (an allowance never passed twice its opening) and
-- it is never computed as a sum, so it cannot wrap around.
room :: Int -> Int -> Int
room base current = base - (current - base)
