-- Test.ADW.Ledger — the rules of the records of the committed ledger, on records written
-- here (RFC-056, checkpoint 5): what is copied and what is not, the end of a run, the
-- fingerprint of links, and which files are these ledgers. The commands, with the canonical
-- validator on their lines, are test/unit/adw-ledger.test.ts.
module Test.ADW.Ledger (cases) where

import Prelude

import Data.Array (index)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String (contains, drop, indexOf, length, singleton, take, takeWhile) as Str
import Data.String.Common (joinWith)
import Data.String.Pattern (Pattern(..))

import ADW.Ledger (Entry, Links, endedRecord, eventsFor, isLedgerFile, linksEntry, linksKey)
import ADW.Task.Ledger (Line, blank, unknownCredits)
import ADW.Workspace (Run, Workspace)
import Test.Support (Case, describe, expectEq, expectTrue, failWith, it)

ws :: Workspace
ws =
  { id: "0f0e0d0c"
  , createdAt: "2026-12-12T09:00:00.000Z"
  , createdAtMs: 1797094800000.0
  , description: "a description that must never be copied"
  , repository: "tmax"
  , issues: [ "412", "#413", "not a number", "" ]
  }

run :: Run
run =
  { id: "aaaaaaaa", workspace: "0f0e0d0c", createdAt: "2026-12-12T09:00:01.000Z", createdAtMs: 1797094801000.0, sequence: 2, description: "private" }

links :: Links
links =
  { parents: [ "01JZX8DRT2" ], children: [ "11111111" ], related: [], issues: [ "412", "#413" ]
  , documents: [ { path: "docs/specs/SPEC-777-quota.md", origin: true } ]
  }

at :: Number -> Int -> String -> Line
at moment seq kind = blank { seq = seq, at = moment, kind = kind }

-- A reservation of `j1`: a build by Codex, by the first route, with the sentence of the route.
reserved :: Line
reserved =
  (at 1797094802000.0 1 "reserved")
    { request = "j1", rkind = "delegate", question = "a private question", role = "build", provider = "codex", model = "gpt-fake"
    , calls = 1, timeMs = 60000, tokens = 5000, stage = "build", attempt = 1
    , note = "route codex-first: Codex/gpt-fake; quota read at 2026-12-12T09:00:02.000Z: primary 89 % used"
    }

settled :: Line
settled =
  (at 1797094803000.0 2 "settled")
    { request = "j1", timeMs = 117, tokens = 1200, cached = 400, credits = unknownCredits, exitCode = 0, how = "receipt", model = "gpt-fake" }

records :: Array Line
records = [ at 1797094801000.0 0 "task-opened", reserved, settled ]

-- The value of a key in a line, as the records are written: what follows `"key":` up to the
-- next comma, without the quotes of a string.
valueOf :: String -> String -> String
valueOf key line = case Str.indexOf (Pattern ("\"" <> key <> "\":")) line of
  Nothing -> "(not there)"
  Just i ->
    let
      raw = Str.takeWhile (\c -> Str.singleton c /= ",") (Str.drop (i + Str.length key + 3) line)

      unquoted = if Str.take 1 raw == "\"" then Str.take (Str.length raw - 2) (Str.drop 1 raw) else raw
    in
      unquoted

has :: String -> String -> Boolean
has part line = Str.contains (Pattern part) line

isLeft :: forall a. Either String a -> Boolean
isLeft (Left _) = true
isLeft (Right _) = false

cases :: Array Case
cases =
  describe "the committed ledger: the records of a run"
    [ it "three records of the run, three events in the convention, keyed by the record they mirror" do
        case eventsFor ws run links records of
          Right es -> do
            expectEq "the keys" [ "record-0", "record-1", "record-2" ] (map (_.key) es)
            expectEq "the events" [ "run-start", "unit-start", "telemetry" ] (map (\e -> valueOf "event" e.line) es)
            expectEq "the label is the stem of the file" "adw-0f0e0d0c-aaaaaaaa" (valueOf "label" (rec0 es).line)
            expectEq "no model is guessed" "not known yet" (Str.take 13 (valueOf "model" (rec0 es).line))
            expectEq "the goal is said by the ids, up to its first comma" "workspace 0f0e0d0" (valueOf "goal" (rec0 es).line)
            expectTrue "the whole goal, with the run and its number" (has "workspace 0f0e0d0c, run aaaaaaaa (number 2), of the PureScript ADW" (rec0 es).line)
            expectEq "the unit is made of ids" ("adw-0f0e0d0c-aaaaaaaa/build/attempt-001") (valueOf "unit" (rec1 es).line)
          Left why -> failWith ("refused: " <> why)
    , it "nothing private is copied: not the description, not the question, not the sentence of the route" do
        case eventsFor ws run links records of
          Right es -> do
            let
              allLines = joinWith "\n" (map (_.line) es)
            expectTrue "no description" (not (has "must never be copied" allLines))
            expectTrue "no question" (not (has "private question" allLines))
            expectTrue "no sentence of the route" (not (has "quota read at" allLines))
            expectTrue "the route, by name" (has "\"route\":\"codex-first\"" allLines)
            expectTrue "the outcome of the route, by name" (has "\"route-outcome\":\"codex\"" allLines)
            expectTrue "issue numbers only" (has "\"issues\":[\"412\",\"#413\"]" allLines)
            expectTrue "the children of the workspace" (has "\"children\":[\"11111111\"]" allLines)
            expectTrue "the path of a document" (has "docs/specs/SPEC-777-quota.md" allLines)
          Left why -> failWith ("refused: " <> why)
    , it "a settlement says of its request what the reservation said, and its usage as it was reported" do
        case eventsFor ws run links records of
          Right es -> do
            let usage = rec2 es
            expectEq "the request is the reservation's record" "record-1" (valueOf "request" usage.line)
            expectEq "the role" "build" (valueOf "role" usage.line)
            expectEq "the tokens" "1200" (valueOf "tokens" usage.line)
            expectEq "the credits: unknown" "null" (valueOf "credits" usage.line)
            expectEq "how it ended: an exit code is not an acceptance" "exit-0" (valueOf "result" usage.line)
          Left why -> failWith ("refused: " <> why)
    , it "a hold is an escalation by its rule; the reason, which can hold a path, is not copied" do
        let
          hold = (at 1797094804000.0 3 "held") { request = "j1", rule = "unknown-outcome", reason = "the receipt is in /private/var/folders/x.json" }
        case eventsFor ws run links (records <> [ hold ]) of
          Right es -> do
            let escalation = rec3 es
            expectEq "the event" "escalation" (valueOf "event" escalation.line)
            expectEq "the action, by the rule" "held by the task controls: unknown-outcome" (valueOf "action" escalation.line)
            expectTrue "no path" (not (has "/private/var" escalation.line))
          Left why -> failWith ("refused: " <> why)
    ]
  <> describe "the committed ledger: the end of a run"
    [ it "a run does not end with a reservation still open; nor a second time" do
        expectTrue "open" (isLeft (endedRecord run 1797094810000.0 "coordinator" [ at 1797094801000.0 0 "task-opened", reserved ]))
        expectTrue "ended already" (isLeft (endedRecord run 1797094810000.0 "coordinator" (records <> [ blank { kind = "run-ended", note = "{}" } ])))
    , it "the exit code of 0 is not an acceptance: only an outcome recorded as used is; the totals are what the run used" do
        let
          used = records <> [ (at 1797094804000.0 3 "delegation") { request = "j1", used = "used" } ]
        case endedRecord run 1797094810000.0 "coordinator" used of
          Right line -> do
            expectEq "the kind" "run-ended" line.kind
            expectEq "accepted 1, blocked 0, unclassified 0, calls 1, tokens 1200 (every reservation's usage), credits unknown (-1)"
              "{\"accepted\":1,\"blocked\":0,\"unclassified\":0,\"calls\":1,\"wallMinutes\":0.15,\"tokens\":1200,\"credits\":-1}" line.note
          Left why -> failWith ("refused: " <> why)
        case endedRecord run 1797094810000.0 "coordinator" records of
          Right line -> expectEq "no outcome recorded: nothing is accepted, and nothing is blocked: the reservation is unclassified" "{\"accepted\":0,\"blocked\":0,\"unclassified\":1" (Str.take 42 line.note)
          Left why -> failWith ("refused: " <> why)
    , it "a reservation the task controls held or denied is blocked; one that ended well, or whose outcome nobody recorded, is unclassified — never blocked (2026-12-13)" do
        let
          heldLine = (at 1797094804000.0 3 "held") { request = "j1", rule = "limit-tokens", reason = "the allowance of tokens is used" }

          checkLine = (at 1797094804000.0 3 "reserved") { request = "c1" }

          settledCheck = (at 1797094805000.0 4 "settled") { request = "c1", exitCode = 0 }
        case endedRecord run 1797094810000.0 "coordinator" (records <> [ heldLine ]) of
          Right line -> expectEq "held: blocked 1, nothing unclassified" "{\"accepted\":0,\"blocked\":1,\"unclassified\":0" (Str.take 42 line.note)
          Left why -> failWith ("refused: " <> why)
        case endedRecord run 1797094810000.0 "coordinator" (records <> [ checkLine, settledCheck ]) of
          Right line -> expectEq "a check that ended well is not blocked and not accepted: unclassified" "{\"accepted\":0,\"blocked\":0,\"unclassified\":2" (Str.take 42 line.note)
          Left why -> failWith ("refused: " <> why)
    ]
  <> describe "the committed ledger: links and files"
    [ it "the record of links is keyed by the fingerprint of the links: changed links, another key" do
        expectEq "the same links, the same key" (linksKey links) (linksKey links)
        expectTrue "a child more, another key" (linksKey links /= linksKey (links { children = [ "11111111", "22222222" ] }))
        expectTrue "a document more, another key"
          (linksKey links /= linksKey (links { documents = links.documents <> [ { path: "docs/x.md", origin: false } ] }))
        let entry = linksEntry "0f0e0d0c" links 0.0
        expectEq "the event" "workspace-links" (valueOf "event" entry.line)
        expectEq "its key is the fingerprint" (linksKey links) entry.key
    , it "only the files of these ledgers are these ledgers" do
        expectTrue "a run, a workspace" (isLedgerFile "adw-0f0e0d0c-aaaaaaaa.jsonl" && isLedgerFile "adw-0f0e0d0c.jsonl")
        expectTrue "a tab of the convention, too short, not jsonl: not these"
          (not (isLedgerFile "old-tab-2026-11-20.jsonl") && not (isLedgerFile "adw-.jsonl") && not (isLedgerFile "adw-0f0e0d0c.jsonl.lock"))
    ]
  where
  -- The n-th record's line (the records are three or four: never fewer).
  at' :: Int -> Array Entry -> Entry
  at' n es = fromMaybe { key: "", line: "" } (index es n)

  rec0 es = at' 0 es

  rec1 es = at' 1 es

  rec2 es = at' 2 es

  rec3 es = at' 3 es
