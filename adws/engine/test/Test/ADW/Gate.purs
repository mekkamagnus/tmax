-- Test.ADW.Gate — the pure core of the gate stage (RFC-056 phase 2): the journal
-- and its fold, the plan, and the check of a workspace. Every journal here is
-- made in the test. The controller itself is exercised by the Bun tests
-- (test/unit/adw-gate-stage.test.ts) with harmless real processes.
module Test.ADW.Gate (cases) where

import Prelude

import Data.Array (length, uncons)
import Data.Either (Either(..))
import Data.Int (toNumber)
import Data.Maybe (Maybe(..))
import Data.String (contains)
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..))

import ADW.Gate.Check (check, codeOf, decodeLease, encodeLease, outcomeOf, projectState, statusFor)
import ADW.Gate.Journal (Event, Position, blank, decodeLine, decodeReceipt, emptyPosition, encodeEvent, encodeReceipt, nextCommand, readJournal)
import ADW.Gate.Plan (Facts, Plan(..), plan, planName, sayPlan)
import ADW.Policy (policy)
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- -- -- journals made in a test (the time of an event grows with its seq)

ev :: Int -> String -> (Event -> Event) -> Event
-- The events of a journal name the generation of their owner (the first), but the opening.
ev seq kind fill = fill (blank { seq = seq, at = toNumber seq, kind = kind, gen = if seq == 0 then 0 else 1 })

opened :: Event
opened = ev 0 "journal-opened" (_ { run = "w", stage = "gate", policy = policy.version })

taken :: Int -> Int -> Event
taken seq gen = ev seq "lease-taken" (_ { gen = gen, pid = 7 + gen, previousGen = gen - 1 })

reserved :: Int -> String -> Int -> Event
reserved seq command attempt = ev seq "command-reserved" (_ { command = command, attempt = attempt, cmd = [ "sh", "gate.sh" ] })

attached :: Int -> String -> Event
attached seq command = ev seq "child-attached" (_ { command = command, pid = 99 })

ended :: Int -> String -> Int -> Event
ended seq command exitCode = ev seq "child-ended" (_ { command = command, exitCode = exitCode })

finished :: Int -> String -> Int -> Event
finished seq command exitCode = ev seq "stage-finished" (_ { command = command, exitCode = exitCode, outcome = outcomeOf exitCode })

held :: Int -> String -> Event
held seq command = ev seq "held" (_ { command = command, reason = "the child is gone" })

reconciled :: Int -> String -> Event
reconciled seq command = ev seq "reconciled" (_ { command = command, verdict = "abandoned" })

released :: Int -> Event
released seq = ev seq "lease-released" identity

text :: Array Event -> String
text = joinWith "" <<< map encodeEvent

-- A journal that stands, folded; one that does not folds to the empty position.
standing :: Array Event -> Position
standing events = case readJournal (text events) of
  Left _ -> emptyPosition
  Right p -> p

isRefused :: forall a. Either String a -> Boolean
isRefused (Left _) = true
isRefused (Right _) = false

why :: forall a. Either String a -> String
why (Left w) = w
why (Right _) = "(folded, not refused)"

has :: String -> String -> Boolean
has needle hay = contains (Pattern needle) hay

noFacts :: Facts
noFacts = { receipt: false, childAlive: false, overDeadline: false, now: 1000.0 }

decides :: Boolean -> Position -> Facts -> String
decides reconcile p facts = planName (plan { reconcile } p facts)

type Lease = { gen :: Int, owner :: Int, at :: Number }
type Receipt = { pid :: Int, exitCode :: Int, startedAt :: Number, endedAt :: Number }
type StateText = String

stateOf :: String -> StateText
stateOf idText = "{ \"adw_id\": \"" <> idText <> "\", \"spec_path\": \"docs/specs/x.md\", \"status\": \"running\" }\n"

checked :: String -> Maybe Lease -> Either String { status :: Maybe String, position :: Position, lease :: Maybe Lease }
checked journalText lease = check { id: "w", state: Just (stateOf "w"), journal: Just journalText, lease: lease }

headOr :: String -> Array String -> String
headOr fallback xs = case uncons xs of
  Just { head } -> head
  Nothing -> fallback

cases :: Array Case
cases =
  describe "the journal of the gate stage"
    [ it "an event encodes to one line and decodes back" do
        expectEq "the event" (Right (taken 1 1)) (decodeLine 1 (encodeEvent (taken 1 1)))
        -- One event, one line: a single newline, and it is the last character.
        expectEq "one line" 2 (length (split (Pattern "\n") (encodeEvent (taken 1 1))))
    , it "a line of another version, or of an unknown kind, is refused" do
        expectTrue "version" (isRefused (decodeLine 1 (swapped "\"v\":1" "\"v\":2" (encodeEvent (taken 1 1)))))
        expectTrue "kind" (isRefused (decodeLine 1 (swapped "\"lease-taken\"" "\"nope\"" (encodeEvent (taken 1 1)))))
    , it "a journal that does not begin with journal-opened is refused" do
        expectTrue "not opened" (has "the journal is not opened" (why (readJournal (text [ taken 1 1 ]))))
    , it "a seq that skips is refused" do
        expectTrue "gap" (has "its seq is not 1" (why (readJournal (text [ opened, taken 2 1 ]))))
    , it "a lease of a generation that is not the next is refused" do
        expectTrue "lease" (has "a lease of generation 2 after generation 0" (why (readJournal (text [ opened, taken 1 2 ]))))
    , it "an event of another generation than the owner's is refused" do
        expectTrue "generation"
          (has "it names generation 0" (why (readJournal (text [ opened, taken 1 1, ev 2 "command-reserved" (_ { gen = 0 }) ]))))
    , it "a command is not reserved while one is open" do
        expectTrue "open"
          (has "a command is open already" (why (readJournal (text [ opened, taken 1 1, reserved 2 "c1" 1, reserved 3 "c2" 2 ]))))
    , it "a child attaches to an open command, and once" do
        expectTrue "no command"
          (has "no command is open for a child to attach to" (why (readJournal (text [ opened, taken 1 1, attached 2 "c1" ]))))
        expectTrue "twice"
          (has "or one is attached already"
            (why (readJournal (text [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1", attached 4 "c1" ]))))
    , it "a child ends once it is attached, and once" do
        expectTrue "not attached"
          (has "no attached command is open to end" (why (readJournal (text [ opened, taken 1 1, reserved 2 "c1" 1, ended 3 "c1" 0 ]))))
        expectTrue "twice"
          (has "it is ended already"
            (why (readJournal (text [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1", ended 4 "c1" 0, ended 5 "c1" 0 ]))))
    , it "a stage finishes once its command ended, and the outcome agrees with the exit code" do
        expectTrue "not ended"
          (has "no ended command is open to finish"
            (why (readJournal (text [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1", finished 4 "c1" 0 ]))))
        expectTrue "disagree"
          (has "the outcome and the exit code disagree"
            (why
              ( readJournal
                  ( text
                      [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1", ended 4 "c1" 0
                      , ev 5 "stage-finished" (_ { command = "c1", outcome = "failed", exitCode = 0 })
                      ]
                  )
              )))
    , it "a hold is written once, and reconciled once" do
        expectTrue "held twice" (has "it is held already" (why (readJournal (text [ opened, taken 1 1, reserved 2 "c1" 1, held 3 "c1", held 4 "c1" ]))))
        expectTrue "no hold" (has "no hold of that command" (why (readJournal (text [ opened, taken 1 1, reserved 2 "c1" 1, reconciled 3 "c1" ]))))
        expectTrue "reconciled twice"
          (has "it is reconciled already"
            (why (readJournal (text [ opened, taken 1 1, reserved 2 "c1" 1, held 3 "c1", reconciled 4 "c1", reconciled 5 "c1" ]))))
    , it "nothing follows the release of the lease but a new lease" do
        expectTrue "after the release"
          (has "the lease of the owner was released" (why (readJournal (text [ opened, taken 1 1, released 2, reserved 3 "c1" 1 ]))))
        expectTrue "released twice"
          (has "the lease of the owner was released" (why (readJournal (text [ opened, taken 1 1, released 2, released 3 ]))))
    , it "time does not go back" do
        expectTrue "back"
          (has "its time is before"
            (why (readJournal (text [ opened, ev 1 "lease-taken" (_ { gen = 1, pid = 7, previousGen = 0, at = -1.0 }) ]))))
    , it "a life stands whole: reserved, attached, ended, finished, released" do
        let
          p = standing [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1", ended 4 "c1" 3, finished 5 "c1" 3, released 6 ]
        expectEq "the run" "w" p.run
        expectEq "the generation" 1 p.gen
        expectEq "the attempts" 1 p.attempts
        expectEq "the commands" [ "c1" ] p.commands
        expectEq "released" true p.released
        expectEq "the outcome" (Just { command: "c1", outcome: "failed", exitCode: 3 }) p.lastOutcome
    , it "a reconciliation closes the command that was held; the next command is the next attempt" do
        let
          p = standing [ opened, taken 1 1, reserved 2 "c1" 1, held 3 "c1", reconciled 4 "c1" ]
        expectEq "no command is open" Nothing p.pending
        expectEq "reconciled" [ "c1" ] p.reconciled
        expectEq "the next command" "c2" (nextCommand p)
        expectEq "the command line stays on record" [ "sh", "gate.sh" ] p.cmd
    ]
  <> describe "the plan"
    [ it "a stage that was never started launches" do
        expectEq "plan" "launch" (decides false emptyPosition noFacts)
    , it "a command reserved and attached: wait while the child lives, read the receipt when it is there, hold when it is gone" do
        let
          p = standing [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1" ]
        expectEq "alive" "reattach" (decides false p noFacts { childAlive = true })
        expectEq "receipt" "recover-receipt" (decides false p noFacts { receipt = true })
        expectEq "gone" "hold" (decides false p noFacts)
        expectEq "a receipt beats a dead child" "recover-receipt" (decides false p noFacts { receipt = true, childAlive = false })
        expectEq "the deadline" "hold" (decides false p noFacts { childAlive = true, overDeadline = true })
    , it "a reservation with no child attached is a hold, whoever is alive: nobody knows whether a process was started" do
        let
          p = standing [ opened, taken 1 1, reserved 2 "c1" 1 ]
        expectEq "plan" "hold" (decides false p noFacts)
        expectEq "a child alive changes nothing" "hold" (decides false p noFacts { childAlive = true })
    , it "an ended command is concluded; a finished stage is over" do
        let
          base = [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1", ended 4 "c1" 0 ]
        expectEq "conclude" "conclude" (decides false (standing base) noFacts)
        expectEq "over" "finished" (decides false (standing (base <> [ finished 5 "c1" 0 ])) noFacts)
        expectEq "the exit code of a failed stage" 1 (codeOf "failed")
        expectEq "the exit code of a passed stage" 0 (codeOf "passed")
    , it "a hold stays until a reconciliation is asked for" do
        let
          p = standing [ opened, taken 1 1, reserved 2 "c1" 1, held 3 "c1" ]
        expectEq "plain" "hold" (decides false p noFacts)
        expectEq "reconcile" "reconcile-and-launch" (decides true p noFacts)
        expectEq "the command of the reconciliation" "c1"
          (case plan { reconcile: true } p noFacts of
            ReconcileAndLaunch command -> command
            _ -> "none")
        expectEq "a receipt that arrives later is read first" "recover-receipt" (decides false p noFacts { receipt = true })
    , it "the shadow says what would run" do
        let
          p = standing [ opened, taken 1 1, reserved 2 "c1" 1, held 3 "c1" ]
        expectEq "launch" "would reserve c1 (attempt 1) and start it: nothing is reserved or started now"
          (headOr "" (sayPlan emptyPosition Launch))
        expectEq "reconcile" "would record the reconciliation `abandoned` of c1 (by --reconcile), then reserve c2 (attempt 2) and start it"
          (headOr "" (sayPlan p (ReconcileAndLaunch "c1")))
        expectEq "nothing to run" "nothing to run: the stage is over (outcome passed)" (headOr "" (sayPlan p (Finished "passed")))
    ]
  <> describe "the check of a workspace"
    [ it "a workspace that is not there, of another run, or of an unknown status is refused" do
        expectTrue "no workspace" (isRefused (check { id: "w", state: Nothing, journal: Nothing, lease: Nothing }))
        expectTrue "another run" (isRefused (check { id: "w", state: Just (stateOf "other"), journal: Nothing, lease: Nothing }))
        expectTrue "an unknown status"
          (isRefused (check { id: "w", state: Just "{ \"adw_id\": \"w\", \"status\": \"paused\" }\n", journal: Nothing, lease: Nothing }))
        expectTrue "not JSON" (isRefused (check { id: "w", state: Just "no", journal: Nothing, lease: Nothing }))
    , it "a journal of another run, stage or policy is refused" do
        expectTrue "run"
          (isRefused (checked (text [ ev 0 "journal-opened" (_ { run = "other", stage = "gate", policy = policy.version }) ]) Nothing))
        expectTrue "stage"
          (isRefused (checked (text [ ev 0 "journal-opened" (_ { run = "w", stage = "build", policy = policy.version }) ]) Nothing))
        expectTrue "policy" (isRefused (checked (text [ ev 0 "journal-opened" (_ { run = "w", stage = "gate", policy = "other" }) ]) Nothing))
        expectEq "one that stands" (Right 1) (map (_.gen <<< _.position) (checked (text [ opened, taken 1 1 ]) Nothing))
    , it "a lease behind the journal is stale; one ahead is an owner that died before it wrote its line" do
        let
          j = text [ opened, taken 1 1, taken 2 2, taken 3 3 ]

          lease gen = { gen, owner: 7 + gen, at: 1.0 }
        expectTrue "stale" (isRefused (checked j (Just (lease 2))))
        expectEq "the same generation" (Right (Just (lease 3))) (map (_.lease) (checked j (Just (lease 3))))
        expectEq "ahead: an owner that died before it wrote its line" (Right (Just (lease 4)))
          (map (_.lease) (checked j (Just (lease 4))))
    , it "a lease encodes to one line and decodes back; one without a generation or an owner is refused" do
        let
          l = { gen: 3, owner: 42, at: 9.0 } :: Lease
        expectEq "the lease" (Right l) (decodeLease (encodeLease l))
        expectTrue "generation 0" (isRefused (decodeLease (encodeLease l { gen = 0 })))
        expectTrue "owner 0" (isRefused (decodeLease (encodeLease l { owner = 0 })))
        expectTrue "not a lease" (isRefused (decodeLease "{ \"gen\": 1 }\n"))
    , it "a receipt decodes; one without a pid does not" do
        let
          r = { pid: 5, exitCode: 3, startedAt: 1.0, endedAt: 2.0 } :: Receipt
        expectEq "the receipt" (Right r) (decodeReceipt (encodeReceipt r))
        expectTrue "no pid" (isRefused (decodeReceipt (encodeReceipt r { pid = 0 })))
    , it "the state file follows the journal and keeps the fields of the TypeScript runner" do
        let
          base = [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1", ended 4 "c1" 0 ]

          passed' = standing (base <> [ finished 5 "c1" 0 ])

          failed' = standing [ opened, taken 1 1, reserved 2 "c1" 1, attached 3 "c1", ended 4 "c1" 3, finished 5 "c1" 3 ]

          written p = case projectState (stateOf "w") p of
            Left whyNot -> "REFUSED: " <> whyNot
            Right t -> t
        expectEq "running" "running" (statusFor (standing [ opened, taken 1 1 ]))
        expectEq "completed" "completed" (statusFor passed')
        expectEq "failed" "failed" (statusFor failed')
        expectTrue "the old fields stay" (has "docs/specs/x.md" (written passed'))
        expectTrue "the projection" (has "\"p2_gate\"" (written passed'))
        expectTrue "a failed stage names itself" (has "\"failed_stage\": \"gate\"" (written failed'))
        expectTrue "a passed stage does not" (not (has "failed_stage" (written passed')))
    ]


-- Every `from` in a text becomes `to`.
swapped :: String -> String -> String -> String
swapped from to textLine = joinWith to (split (Pattern from) textLine)
