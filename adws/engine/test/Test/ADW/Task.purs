-- Test.ADW.Task — the pure core of the controls of exploration: the ledger and
-- its fold, and the decision (RFC-056 §4.1). Every ledger here is made in the
-- test. The dispatch boundary itself is exercised by the Bun tests
-- (test/unit/adw-task-controls.test.ts) with harmless real processes.
module Test.ADW.Task (cases) where

import Prelude

import Data.Array (length)
import Data.Either (Either(..))
import Data.Int (toNumber)
import Data.Maybe (Maybe(..))
import Data.String (contains)
import Data.String.Pattern (Pattern(..))
import Effect (Effect)

import ADW.Task.Decide (Decision(..), Request, decide, normalize, usageOf, used, warningsAfter)
import ADW.Task.Ledger (Line, Task, blank, emptyTask, findAttempt, foldLines, unknownCredits, unknownTokens)
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- -- -- records of a ledger made in a test (the time of a record grows with its number)

rec :: Int -> String -> (Line -> Line) -> Line
rec seq kind fill = fill (blank { seq = seq, at = toNumber seq, kind = kind })

opened :: Int -> Int -> Int -> Line
opened calls timeMs tokens = rec 0 "task-opened" (_ { calls = calls, timeMs = timeMs, tokens = tokens })

-- A reservation: `tokens` is what it reserves; a tool keeps its gap and says it is new.
reservedIn :: Int -> String -> String -> Int -> Int -> Line
reservedIn seq request kind timeMs tokens =
  rec seq "reserved" (_ { request = request, rkind = kind, question = "where is the lease taken", calls = 1, timeMs = timeMs, tokens = tokens })

searchIn :: Int -> String -> Int -> Line
searchIn seq request timeMs = reservedIn seq request "search" timeMs unknownTokens

toolIn :: Int -> String -> String -> Line
toolIn seq request gap = rec seq "reserved" (_ { request = request, rkind = "tool", question = gap, calls = 1, timeMs = 1000, tokens = unknownTokens, note = "new-tool" })

settledIn :: Int -> String -> Int -> Int -> Line
settledIn seq request timeMs tokens = rec seq "settled" (_ { request = request, timeMs = timeMs, exitCode = 0, tokens = tokens, credits = unknownCredits })

settledHow :: Int -> String -> Int -> String -> Line
settledHow seq request timeMs how = rec seq "settled" (_ { request = request, timeMs = timeMs, exitCode = -1, tokens = unknownTokens, how = how })

approvedIn :: Int -> String -> String -> Line
approvedIn seq request gap = rec seq "approved" (_ { request = request, note = gap, by = "coordinator" })

heldIn :: Int -> String -> String -> Line
heldIn seq request rule = rec seq "held" (_ { request = request, rule = rule, reason = "the allowance is used" })

extendedIn :: Int -> Int -> Int -> Line
extendedIn seq calls timeMs = rec seq "extended" (_ { by = "user", reason = "one more call", calls = calls, timeMs = timeMs })

reportedIn :: Int -> String -> Int -> Line
reportedIn seq request tokens = rec seq "reported" (_ { request = request, tokens = tokens, counted = true, how = "reported" })

fold :: Array Line -> Either String Task
fold = foldLines

-- A ledger that stands, folded; one that does not is a task that is not opened
-- (and the assertions on it fail).
standing :: Array Line -> Task
standing records = case fold records of
  Right t -> t
  Left _ -> emptyTask

-- -- -- a request

base :: Request
base =
  { id: "a"
  , kind: "search"
  , question: "where is the lease taken"
  , target: "adws/"
  , whyBroad: ""
  , after: ""
  , reason: ""
  , scope: ""
  , expect: ""
  , stop: ""
  , checked: ""
  , newTool: false
  , estimateMs: 1000
  , estimateTokens: unknownTokens
  , role: "explore"
  , provider: "unknown"
  , model: "unknown"
  , findings: ""
  , remaining: ""
  , proposal: ""
  }

decides :: Task -> Request -> String
decides t r = case decide t r of
  Allow _ _ _ _ -> "allow"
  Deny rule _ -> "deny: " <> rule
  Hold rule _ -> "hold: " <> rule

refusedWith :: String -> Array Line -> String -> Effect Unit
refusedWith name records expected = case fold records of
  Left why -> expectTrue (name <> ": the refusal says `" <> why <> "`") (contains (Pattern expected) why)
  Right _ -> expectTrue (name <> ": it was folded") false

cases :: Array Case
cases =
  describe "the ledger of a task"
    [ it "an opening with a negative allowance is refused, and a task is opened once" do
        refusedWith "negative" [ opened (-1) 0 0 ] "an allowance is missing or negative"
        refusedWith "twice" [ opened 2 1000 unknownTokens, opened 2 1000 unknownTokens ] "opened twice"
    , it "a record before the opening, or a number that skips, is refused" do
        refusedWith "not opened" [ searchIn 0 "a" 1000 ] "the task is not opened"
        refusedWith "skips" [ opened 2 1000 unknownTokens, searchIn 2 "a" 1000 ] "its number is not 1"
    , it "a request is reserved once and settled once" do
        refusedWith "twice" [ opened 2 1000 unknownTokens, searchIn 1 "a" 1000, searchIn 2 "a" 1000 ] "is reserved already"
        refusedWith "settled twice" [ opened 2 1000 unknownTokens, searchIn 1 "a" 1000, settledIn 2 "a" 5 unknownTokens, settledIn 3 "a" 5 unknownTokens ] "not open"
        refusedWith "nobody's" [ opened 2 1000 unknownTokens, settledIn 1 "a" 5 unknownTokens ] "no reservation of that request"
    , it "tokens the provider did not report keep the reserved tokens charged, and are not reported" do
        let
          t = standing [ opened 2 60000 1000, reservedIn 1 "a" "check" 5000 600, settledIn 2 "a" 5 unknownTokens ]
        expectEq "charged" (Just 600) (map (_.tokens) (findAttempt t "a"))
        expectEq "reported" (Just false) (map (_.reported) (findAttempt t "a"))
        expectEq "used" 600 (used t).tokens
    , it "a report is counted once over a charge kept back, and never over a usage counted already" do
        let
          before = [ opened 4 60000 1000, reservedIn 1 "a" "check" 5000 600, settledIn 2 "a" 5 unknownTokens ]

          once = standing (before <> [ reportedIn 3 "a" 200 ])

          twice = standing (before <> [ reportedIn 3 "a" 200, reportedIn 4 "a" 999 ])
        expectEq "counted once" (Just 200) (map (_.tokens) (findAttempt once "a"))
        expectEq "reported then" (Just true) (map (_.reported) (findAttempt once "a"))
        expectEq "the second changes nothing" (Just 200) (map (_.tokens) (findAttempt twice "a"))
        expectEq "and is said not counted" 1 twice.reportsNotCounted
    , it "a new tool is reserved only under an approval of ITS gap" do
        refusedWith "another gap" [ opened 4 60000 unknownTokens, approvedIn 1 "x" "gap A", toolIn 2 "x" "gap B" ] "without the approval"
        refusedWith "no approval" [ opened 4 60000 unknownTokens, toolIn 1 "x" "gap A" ] "without the approval"
        expectEq "its gap" 2 (standing [ opened 4 60000 unknownTokens, approvedIn 1 "x" "gap A", toolIn 2 "x" "gap A" ]).seqOf
        refusedWith "approved twice" [ opened 4 60000 unknownTokens, approvedIn 1 "x" "gap A", approvedIn 2 "x" "gap A" ] "approved already"
        expectEq "a tool that is not new needs no approval" 1
          (standing [ opened 4 60000 unknownTokens, rec 1 "reserved" (_ { request = "y", rkind = "tool", question = "works", calls = 1, timeMs = 1000 }) ]).seqOf
    , it "an extension names who gave it and why, and is bounded by twice the opening allowance" do
        refusedWith "no reason" [ opened 2 10000 unknownTokens, rec 1 "extended" (_ { by = "user", calls = 1, timeMs = 0 }) ] "names who gave it and why"
        refusedWith "adds nothing" [ opened 2 10000 unknownTokens, rec 1 "extended" (_ { by = "user", reason = "why", calls = 0, timeMs = 0 }) ] "adds calls or time"
        refusedWith "past twice" [ opened 2 10000 unknownTokens, extendedIn 1 2 10000, extendedIn 2 1 0 ] "goes past twice"
        expectEq "inside the bound" 4 (standing [ opened 2 10000 unknownTokens, extendedIn 1 2 10000 ]).calls
    , it "a hold keeps its rule, and is written once" do
        refusedWith "twice" [ opened 2 10000 unknownTokens, heldIn 1 "a" "limit-calls", heldIn 2 "b" "limit-time" ] "held already"
        expectEq "the rule" (Just "limit-calls")
          (case (standing [ opened 2 10000 unknownTokens, heldIn 1 "a" "limit-calls" ]).held of
            Just h -> Just h.rule
            Nothing -> Nothing)
    , it "a usage reported over a charge kept back ends a hold on the tokens, and no other hold" do
        let
          base' = [ opened 2 60000 1000, reservedIn 1 "a" "check" 5000 900, settledIn 2 "a" 5 unknownTokens ]

          onTokens = standing (base' <> [ heldIn 3 "a" "limit-tokens", reportedIn 4 "a" 100 ])

          onCalls = standing (base' <> [ heldIn 3 "a" "limit-calls", reportedIn 4 "a" 100 ])
        expectEq "the hold on the tokens ends" Nothing onTokens.held
        expectEq "a hold on the calls stays" true (case onCalls.held of
          Just _ -> true
          Nothing -> false)
    , it "a settlement as abandoned charges the reservation and ends the hold that waited for it" do
        let
          t = standing [ opened 2 60000 unknownTokens, searchIn 1 "a" 9000, heldIn 2 "a" "unknown-outcome", settledHow 3 "a" 9000 "abandoned" ]
        expectEq "no hold" Nothing t.held
        expectEq "charged" { calls: 1, timeMs: 9000, tokens: 0 } (used t)
    ]
  <> describe "the decision"
    [ it "a request names itself, its kind, and what its kind needs" do
        expectEq "no id" "deny: no-request-id" (decides (standing [ opened 2 10000 unknownTokens ]) base { id = "" })
        expectEq "no kind" "deny: unknown-kind" (decides (standing [ opened 2 10000 unknownTokens ]) base { kind = "nope" })
        expectEq "no target" "deny: search-needs-a-target" (decides (standing [ opened 2 10000 unknownTokens ]) base { target = "" })
        expectEq "no estimate" "deny: estimate-needed" (decides (standing [ opened 2 10000 unknownTokens ]) base { estimateMs = 0 })
    , it "a broad read needs a reason and a search of the task that ended, and is never a first action" do
        let
          fresh = standing [ opened 6 60000 unknownTokens ]

          asked = standing [ opened 6 60000 unknownTokens, searchIn 1 "s1" 1000 ]

          done = standing [ opened 6 60000 unknownTokens, searchIn 1 "s1" 1000, settledIn 2 "s1" 5 unknownTokens ]

          readOf after why = base { id = "r", kind = "read", whyBroad = why, after = after }
        expectEq "a first action" "deny: broad-read-follows-a-search" (decides fresh (readOf "" "because"))
        expectEq "a search still open" "deny: broad-read-follows-a-search" (decides asked (readOf "s1" "because"))
        expectEq "no search named" "deny: broad-read-follows-a-search" (decides done (readOf "" "because"))
        expectEq "no reason" "deny: broad-read-needs-a-reason" (decides done (readOf "s1" ""))
        expectEq "after the search" "allow" (decides done (readOf "s1" "the search found the file; the callers are elsewhere"))
    , it "a delegation needs five things, and an assignment given before is refused" do
        let
          t = standing [ opened 6 60000 unknownTokens ]

          full q = base { id = "d", kind = "delegate", question = q, reason = "the callers are in 40 files", scope = "adws/", expect = "a list of callers", stop = "after the list" }
        expectEq "four things" "deny: delegation-needs-a-justification" (decides t (full "who calls acquire") { stop = "" })
        expectEq "five things" "allow" (decides t (full "who calls acquire"))
        let
          given = standing [ opened 6 60000 unknownTokens, rec 1 "reserved" (_ { request = "d1", rkind = "delegate", question = normalize "who calls  acquire", calls = 1, timeMs = 1000 }) ]
        expectEq "the same question in other words" "deny: duplicate-assignment" (decides given (full "who calls acquire") { id = "d2" })
    , it "a tool names the existing option tried; a new one waits for an approval of its gap" do
        let
          t = standing [ opened 6 60000 unknownTokens ]

          newTool gap = base { id = "x", kind = "tool", checked = gap, newTool = true }

          approved gap = standing [ opened 6 60000 unknownTokens, approvedIn 1 "x" gap ]
        expectEq "no check" "deny: tooling-needs-a-check" (decides t (newTool ""))
        expectEq "existing tool" "allow" (decides t (base { id = "x", kind = "tool", checked = "bun build on the entry: works" }))
        expectEq "new, not approved" "hold: tooling-approval" (decides t (newTool "gap A"))
        expectEq "approved for another gap" "hold: tooling-approval" (decides (approved "gap B") (newTool "gap A"))
        expectEq "approved for its gap" "allow" (decides (approved "gap A") (newTool "gap A"))
    , it "the allowance: one call, the time reserved, and the tokens where there is a token allowance" do
        let
          t = standing [ opened 2 5000 unknownTokens ]

          oneGone = standing [ opened 2 5000 unknownTokens, searchIn 1 "a" 3000 ]

          lastCall = standing [ opened 1 50000 unknownTokens, searchIn 1 "a" 1000 ]

          tokens = standing [ opened 5 50000 1000 ]

          withTokens estimate = base { estimateTokens = estimate }
        expectEq "room" "allow" (decides t base { estimateMs = 3000 })
        expectEq "the time does not fit" "hold: limit-time" (decides oneGone base { estimateMs = 3000 })
        expectEq "the time fits" "allow" (decides oneGone base { estimateMs = 2000 })
        expectEq "the last call is gone" "hold: limit-calls" (decides lastCall base { id = "b" })
        expectEq "no estimate of the tokens" "hold: limit-tokens" (decides tokens (withTokens unknownTokens))
        expectEq "more tokens than remain" "hold: limit-tokens" (decides tokens (withTokens 1001))
        expectEq "inside" "allow" (decides tokens (withTokens 1000))
    , it "a held task holds every request until a recorded extension" do
        let
          heldTask = standing [ opened 2 50000 unknownTokens, heldIn 1 "a" "limit-calls" ]

          extended' = standing [ opened 2 50000 unknownTokens, heldIn 1 "a" "limit-calls", extendedIn 2 1 0 ]
        expectEq "held" "hold: at-the-limit" (decides heldTask base { id = "b" })
        expectEq "after the extension" "allow" (decides extended' base { id = "b" })
    , it "a reservation says what it reserves" do
        let
          r = base { estimateMs = 2500 }
        expectEq "time and no tokens" (Just { time: 2500, tokens: unknownTokens })
          (case decide (standing [ opened 2 5000 unknownTokens ]) r of
            Allow _ time tokens _ -> Just { time, tokens }
            _ -> Nothing)
        , it "80 per cent warns once for each allowance, and never for tokens without a token allowance" do
        -- Three requests settled at 1000 ms each: 3 of 5 calls, 3000 of 10000 ms.
        let
          three =
            standing
              [ opened 5 10000 unknownTokens
              , searchIn 1 "a1" 1000, settledIn 2 "a1" 1000 unknownTokens
              , searchIn 3 "a2" 1000, settledIn 4 "a2" 1000 unknownTokens
              , searchIn 5 "a3" 1000, settledIn 6 "a3" 1000 unknownTokens
              ]

          four = standing
            [ opened 5 10000 unknownTokens
            , searchIn 1 "a1" 1000, settledIn 2 "a1" 1000 unknownTokens
            , searchIn 3 "a2" 1000, settledIn 4 "a2" 1000 unknownTokens
            , searchIn 5 "a3" 1000, settledIn 6 "a3" 1000 unknownTokens
            , searchIn 7 "a4" 1000
            ]
        expectEq "sixty per cent" [] (warningsAfter three)
        expectEq "eighty per cent of the calls" [ "calls" ] (warningsAfter four)
        expectEq "the time, by what is used" [ "time" ]
          (warningsAfter (standing [ opened 5 10000 unknownTokens, searchIn 1 "a" 9000 ]))
, it "usage by role, provider and model: unknown is counted as unknown, never estimated" do
        let
          rec' seq request role provider = rec seq "reserved" (_ { request = request, rkind = "check", question = "", role = role, provider = provider, calls = 1, timeMs = 500, tokens = 500 })

          t =
            standing
              [ opened 4 60000 1000
              , rec' 1 "a" "build" "local", settledIn 2 "a" 400 unknownTokens
              , rec' 3 "b" "explore" "remote", rec 4 "settled" (_ { request = "b", timeMs = 200, exitCode = 0, tokens = 150, credits = 0.25 })
              ]
        expectEq "two groups" 2 (length (usageOf t))
        expectEq "charged and reported"
          [ { role: "build", charged: 500, reported: 0, unknown: 1, creditsUnknown: 1 }
          , { role: "explore", charged: 150, reported: 150, unknown: 0, creditsUnknown: 0 }
          ]
          (map (\g -> { role: g.role, charged: g.tokensCharged, reported: g.tokensReported, unknown: g.tokensUnknown, creditsUnknown: g.creditsUnknown }) (usageOf t))
    , it "a question is its words" do
        expectEq "the same" (normalize "who calls  acquire") (normalize "who calls acquire")
        expectEq "not the same" true (normalize "who calls acquire" /= normalize "who calls release")
    ]
