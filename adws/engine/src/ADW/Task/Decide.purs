-- ADW.Task.Decide — whether a request for investigation may be dispatched, and
-- what it reserves (RFC-056 §4.1). Pure: ADW.Task.Run reads the ledger, calls
-- this, and writes the reservation before any launch.
--
--   search    needs a question and a target (search narrowly first)
--   read      a broad read needs, besides, why it is broad: the question not
--             answered, the result of the targeted search, the added scope
--   delegate  needs a distinct question, a reason the worker cannot answer it,
--             a bounded scope, an expected result and a stop condition; an
--             assignment given before is refused
--   tool      names the existing option tried; a new tool waits for the approval
--             of the coordinator, on record before the launch
--   check     a check: nothing more is asked
--
-- Every request reserves one call, an estimate of time and, where the task has
-- a token allowance, an estimate of tokens. At the limit the task is held with
-- a checkpoint; 80 per cent of an allowance warns once.
module ADW.Task.Decide
  ( Request
  , Decision(..)
  , Group
  , normalize
  , decide
  , used
  , usageOf
  , decisionName
  , warningsAfter
  ) where

import Prelude

import Data.Array ((!!), any, elem, filter, foldl, length, nub)
import Data.Int (toNumber)
import Data.Maybe (Maybe(..), fromMaybe, isJust)
import Data.String.Common (joinWith, split, trim)
import Data.String.Pattern (Pattern(..))

import ADW.Task.Ledger (Task, findAttempt, unknownCredits, unknownTokens)

type Request =
  { id :: String
  , kind :: String
  , question :: String
  , target :: String
  , whyBroad :: String
  , after :: String -- a broad read: the targeted search of this task that ended before it
  , reason :: String
  , scope :: String
  , expect :: String
  , stop :: String
  , checked :: String
  , newTool :: Boolean
  , estimateMs :: Int
  , estimateTokens :: Int
  , role :: String
  , provider :: String
  , model :: String
  , note :: String -- why the request goes to that provider and that model (a job of `task job`): kept in the note of its reservation
  -- Why a COACH of the loop was asked (#738: below-the-bar | verify-failed | build-failed): a name of the engine,
  -- kept in the ledger of the run and in the committed record, where the limit of a job is measured from. "" for
  -- every other request.
  , why :: String
  -- Where the execution belongs in a run of a workspace of the new layout (checkpoint 4):
  -- the stage it is an attempt of, and the number of that attempt once it is taken.
  , stage :: String
  , attempt :: Int
  , findings :: String
  , remaining :: String
  , proposal :: String
    -- The deadline of its job (0: none, or not a job): kept in the ledger on its reservation, so that the
    -- record of a run says which deadline each job had (SPEC-886).
  , deadlineMs :: Int
  }

data Decision
  = Allow Int Int Int (Array String)
  -- calls, time and tokens reserved; the allowances at 80 per cent and over
  -- Refused: nothing is launched. The rule and the reason say what to give.
  | Deny String String
  -- Stopped at a limit or for an approval: a checkpoint is written, nothing is launched.
  | Hold String String

decisionName :: Decision -> String
decisionName (Allow _ _ _ _) = "allow"
decisionName (Deny _ _) = "deny"
decisionName (Hold _ _) = "hold"

-- A question as its words, in their order, one space between them.
normalize :: String -> String
normalize text = joinWith " " (filter (\w -> w /= "") (map trim (split (Pattern " ") text)))

decide :: Task -> Request -> Decision
decide t r = case shapeOf r of
  Deny rule reason -> Deny rule reason
  _ ->
    if r.kind == "tool" && r.newTool && not (elem { request: r.id, gap: r.checked } t.approved) then
      Hold "tooling-approval"
        ( "a new tool is proposed without the approval of the coordinator on record: the gap is `"
            <> r.checked <> "`; ask for it (task approve --request " <> r.id <> " --gap <that gap> --by <who>) and ask again" )
    else if not (followsASearch t r) then
      Deny "broad-read-follows-a-search"
        ( "a broad read follows a targeted search of this task that ended: name it (--after <request id>). "
            <> "What was searched and found is the reason the read is broad (--why-broad)" )
    else if isJust t.held then Hold "at-the-limit" (holdText t r)
    else if duplicateDelegation t r then
      Deny "duplicate-assignment" ("the question was assigned already: `" <> normalize r.question <> "`")
    else budgetOf t r

-- What a request must say before anything else is looked at.
kinds :: Array String
kinds = [ "search", "read", "delegate", "tool", "check" ]

names :: String
names = "search, read, delegate, tool, check"

shapeOf :: Request -> Decision
shapeOf r
  | r.id == "" = Deny "no-request-id" "a request names itself (--request <id>): it is what a retry or a resume is known by"
  | not (elem r.kind kinds) = Deny "unknown-kind" ("`" <> r.kind <> "` is not one of " <> names)
  | r.kind == "search" && (r.question == "" || r.target == "") =
      Deny "search-needs-a-target" "a search names its question (--question) and where it looks (--target)"
  | r.kind == "read" && (r.question == "" || r.target == "") =
      Deny "search-needs-a-target" "a read names its question (--question) and what it reads (--target)"
  | r.kind == "read" && r.whyBroad == "" =
      Deny "broad-read-needs-a-reason"
        "a broad read says why it is broad (--why-broad): the question the targeted search did not answer, the result of that search, and the scope it adds"
  | r.kind == "delegate" && (r.question == "" || r.reason == "" || r.scope == "" || r.expect == "" || r.stop == "") =
      Deny "delegation-needs-a-justification"
        "a delegation names five things: the question (--question), why the worker cannot answer it efficiently (--reason), the bounded scope (--scope), the expected result (--expect) and the stop condition (--stop)"
  | r.kind == "tool" && r.checked == "" =
      Deny "tooling-needs-a-check"
        "before new tooling, name the existing option tried (--checked): the requirement, the simplest option there is, and the gap that remains"
  | r.estimateMs <= 0 = Deny "estimate-needed" "a request estimates its time (--estimate-ms, more than 0): the estimate is what it reserves"
  | otherwise = Allow 1 r.estimateMs r.estimateTokens []

-- A broad read is not a first action: it must name a search of this task that settled.
followsASearch :: Task -> Request -> Boolean
followsASearch t r =
  r.kind /= "read"
    || case findAttempt t r.after of
      Just a -> a.rkind == "search" && a.state == "settled"
      Nothing -> false

-- An assignment given before, open or settled: the same question in other words counts.
duplicateDelegation :: Task -> Request -> Boolean
duplicateDelegation t r =
  r.kind == "delegate"
    && any (\a -> a.rkind == "delegate" && a.state /= "denied" && a.question == normalize r.question) t.attempts

-- What is used: settled and reserved together.
used :: Task -> { calls :: Int, timeMs :: Int, tokens :: Int }
used t =
  let
    live = filter (\a -> a.state /= "denied") t.attempts

    known a =
      if a.tokens == unknownTokens then 0
      else a.tokens
  in
    { calls: length live
    , timeMs: foldl (+) 0 (map (\a -> a.timeMs) live)
    , tokens: foldl (+) 0 (map known live)
    }

budgetOf :: Task -> Request -> Decision
budgetOf t r =
  let
    u = used t

    remainingCalls = t.calls - u.calls

    remainingTime = t.timeMs - u.timeMs

    remainingTokens = t.tokens - u.tokens

    hasTokens = t.tokens /= unknownTokens

    warn resource limit after =
      if not (elem resource t.warned) && toNumber after * 5.0 >= toNumber limit * 4.0 then [ resource ]
      else []
  in
    if remainingCalls < 1 then Hold "limit-calls" (holdText t r)
    else if r.estimateMs > remainingTime then Hold "limit-time" (holdText t r)
    -- A task with a token allowance reserves tokens for every request: an estimate of
    -- none (0, or missing) is refused, never let through as a request without a charge.
    else if hasTokens && r.estimateTokens <= 0 then
      Deny "estimate-tokens-needed"
        "the task has a token allowance: a request estimates the tokens it will use (--estimate-tokens, more than 0); the usage reported at the end is what is charged"
    else if hasTokens && r.estimateTokens > remainingTokens then Hold "limit-tokens" (holdText t r)
    else
      Allow 1 r.estimateMs
        ( if hasTokens then r.estimateTokens
          else unknownTokens
        )
        ( warn "calls" t.calls (u.calls + 1)
            <> warn "time" t.timeMs (u.timeMs + r.estimateMs)
            <> ( if hasTokens then warn "tokens" t.tokens (u.tokens + r.estimateTokens)
                else []
              )
        )

-- The allowances at 80 per cent and over, as the task stands: each is warned once.
warningsAfter :: Task -> Array String
warningsAfter t = warn "calls" t.calls u.calls
  <> warn "time" t.timeMs u.timeMs
  <> (if t.tokens /= unknownTokens then warn "tokens" t.tokens u.tokens else [])
  where
  u = used t

  warn resource limit after =
    if not (elem resource t.warned) && toNumber after * 5.0 >= toNumber limit * 4.0 then [ resource ]
    else []

-- The checkpoint of a hold (RFC-056 §4.1.5): the spend, the findings, the remaining
-- question and the smallest proposed extension.
holdText :: Task -> Request -> String
holdText t r =
  let
    u = used t
  in
    "the allowance of the task is used: " <> show u.calls <> " of " <> show t.calls <> " calls and "
      <> show u.timeMs <> " of " <> show t.timeMs <> " ms are settled or reserved; the request `"
      <> r.id <> "` would reserve " <> show r.estimateMs <> " ms and is not launched. Spend: "
      <> show u.calls <> " calls, " <> show u.timeMs <> " ms. Findings: " <> said r.findings
      <> ". Remaining question: " <> said r.remaining
      <> ". The smallest proposed extension: " <> said r.proposal
      <> " (task extend --by <who> --calls <n> --time-ms <n> --reason <why>)"
  where
  said text =
    if trim text == "" then "(not given)" else text

-- Usage by role, provider and model: one line for the attempts that settled,
-- each attempt counted once. Tokens and credits the provider did not report are
-- counted as unknown, never estimated.
type Group =
  { role :: String
  , provider :: String
  , model :: String
  , attempts :: Int
  , calls :: Int
  , timeMs :: Int
  , tokensCharged :: Int -- the tokens charged: reported, or the reservation kept back
  , tokensReported :: Int -- the tokens the provider reported
  , tokensUnknown :: Int -- attempts whose tokens were not reported
  , creditsKnown :: Number
  , creditsUnknown :: Int
  }

usageOf :: Task -> Array Group
usageOf t = map groupOf (nub (map keyOf settled))
  where
  settled = filter (\a -> a.state == "settled") t.attempts

  keyOf a = [ a.role, a.provider, a.model ]

  groupOf key =
    let
      role = part 0 key

      provider = part 1 key

      model = part 2 key

      mine = filter (\a -> [ a.role, a.provider, a.model ] == key) settled

      reported = filter (\a -> a.reported) mine

      paid = filter (\a -> a.credits /= unknownCredits) mine
    in
      { role, provider, model, attempts: length mine, calls: length mine
      , timeMs: foldl (+) 0 (map (\a -> a.timeMs) mine)
      , tokensCharged: foldl (+) 0 (map (\a -> if a.tokens == unknownTokens then 0 else a.tokens) mine)
      , tokensReported: foldl (+) 0 (map (\a -> a.tokens) reported)
      , tokensUnknown: length mine - length reported
      , creditsKnown: foldl (+) 0.0 (map (\a -> a.credits) paid)
      , creditsUnknown: length mine - length paid
      }

  part n xs = fromMaybe "" (xs !! n)
