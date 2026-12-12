-- Test.ADW.Recording — the boundary: a recording is read whole or refused, and a
-- refusal names the entry and the field.
module Test.ADW.Recording (cases) where

import Prelude

import Effect (Effect)

import Data.Array (length)

import Data.Argonaut.Parser (jsonParser)
import Data.Either (Either(..))
import Data.String (contains)
import Data.String.Pattern (Pattern(..))
import Data.String.Common (joinWith)

import ADW.Replay (Basis(..))
import ADW.Recording (Recording, decodeRecording)
import Node.Encoding (Encoding(UTF8))
import Node.FS.Sync (readTextFile)
import Test.ADW.Fixture (fixture, issue452)
import Test.Support (Case, describe, expectEq, expectTrue, failWith, it)

-- A recording with `entries` as its entries.
recording :: String -> String -> String
recording basis entries =
  "{ \"basis\": \"" <> basis <> "\", \"run\": \"r\", \"note\": \"\", \"unknowns\": [], \"entries\": [" <> entries <> "] }"

runStarted :: String -> String
runStarted source = "{ \"source\": \"" <> source <> "\", \"at\": \"\", \"kind\": \"run-started\", \"run\": \"r\", \"variant\": \"full-graded\" }"

read :: String -> Either String Recording
read text = jsonParser text >>= decodeRecording

has :: String -> String -> Boolean
has needle hay = contains (Pattern needle) hay

recordingRun :: String -> String -> String -> String
recordingRun basis runId entries =
  "{ \"basis\": \"" <> basis <> "\", \"run\": \"" <> runId <> "\", \"note\": \"\", \"unknowns\": [], \"entries\": ["
    <> entries
    <> "] }"

-- A refusal is expected, and its text must hold `expected`.
refusedWith :: String -> Array String -> Effect Unit
refusedWith expected entries = do
  let
    text = recording "synthetic" (joinWith ", " ([ runStarted "" ] <> entries))
  case read text of
    Left why ->
      expectTrue ("the refusal should hold \"" <> expected <> "\"; it says: " <> why) (has expected why)
    Right r ->
      failWith ("accepted a recording it should refuse (" <> expected <> "); " <> show (length r.entries) <> " entries")

entry :: String -> String -> String
entry kind fields =
  "{ \"source\": \"\", \"at\": \"\", \"kind\": \"" <> kind <> "\"" <> fields <> " }"

requested :: String
requested = entry "check-requested" ", \"request\": \"u\", \"check\": \"unit-suite\", \"sha\": \"a\""

startedE :: String
startedE = entry "check-started" ", \"request\": \"u\", \"loads\": []"

finishedE :: String
finishedE = entry "check-finished" ", \"request\": \"u\", \"outcome\": \"failed\", \"seconds\": 1, \"passed\": 1, \"failed\": 0"

refusedE :: String
refusedE = entry "check-refused" ", \"request\": \"u\", \"by\": \"the wrapper\""

cases :: Array Case
cases =
  describe "a recording at the boundary"
    [ it "a value of another kind is refused, and the refusal names the entry and the field" do
        case read (recording "synthetic" (runStarted "" <> ", { \"source\": \"\", \"at\": \"\", \"kind\": \"check-requested\", \"request\": \"u\", \"check\": \"sweep\", \"sha\": \"a\" }")) of
          Left why -> do
            expectTrue "the entry" (has "entry 2" why)
            expectTrue "the field" (has "field `check`" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "a field that is missing is refused" do
        case read (recording "synthetic" (runStarted "" <> ", { \"source\": \"\", \"at\": \"\", \"kind\": \"check-started\", \"request\": \"u\" }")) of
          Left why -> expectTrue "the field" (has "field `loads`" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "a kind that is not known is refused" do
        case read (recording "synthetic" (runStarted "" <> ", { \"source\": \"\", \"at\": \"\", \"kind\": \"stage-done\" }")) of
          Left why -> expectTrue "the kind" (has "unknown kind `stage-done`" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "an entry of an observed recording that names no source is refused" do
        case read (recording "observed" (runStarted "" <> ", { \"source\": \"\", \"at\": \"\", \"kind\": \"policy-changed\", \"text\": \"t\" }")) of
          Left why -> expectTrue "the source" (has "names no source" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "the run-started entry of an observed recording names no source too: refused" do
        case read (recording "observed" (runStarted "")) of
          Left why -> expectTrue "the source" (has "names no source" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "a synthetic recording may leave the source empty, and its basis is synthetic" do
        case read (recording "synthetic" (runStarted "")) of
          Left why -> expectEq "read" "a recording" why
          Right r -> do
            expectEq "basis" Synthetic r.basis
            expectEq "entries" 1 (length r.entries)
    , it "a recording that does not begin with run-started is refused" do
        case read (recording "synthetic" "{ \"source\": \"\", \"at\": \"\", \"kind\": \"policy-changed\", \"text\": \"t\" }") of
          Left why -> expectTrue "the first entry" (has "begins with run-started" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "a recording with no entry is refused" do
        case read (recording "synthetic" "") of
          Left why -> expectTrue "the first entry" (has "begins with run-started" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "a basis that is not observed or synthetic is refused" do
        case read (recording "remembered" (runStarted "")) of
          Left why -> expectTrue "the basis" (has "field `basis`" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "a whole number asked and a fraction given is refused" do
        case read (recording "synthetic" (runStarted "" <> ", { \"source\": \"\", \"at\": \"\", \"kind\": \"check-finished\", \"request\": \"u\", \"outcome\": \"failed\", \"seconds\": 1.5, \"passed\": 1.5, \"failed\": 0 }")) of
          Left why -> expectTrue "the field" (has "field `passed`" why)
          Right r -> expectEq "refused" 0 (length r.entries)
    , it "a start of a request that was never asked for is refused (an orphan)"
        (refusedWith "which was never asked for" [ startedE ])
    , it "an end of a request that was never asked for is refused (an orphan)"
        (refusedWith "which was never asked for" [ finishedE ])
    , it "an end without a start is refused"
        (refusedWith "ends without a start" [ requested, finishedE ])
    , it "a start twice is refused"
        (refusedWith "is started twice" [ requested, startedE, startedE ])
    , it "an end twice is refused"
        (refusedWith "is ended twice" [ requested, startedE, finishedE, finishedE ])
    , it "a request asked for twice is refused"
        (refusedWith "is asked for twice" [ requested, requested ])
    , it "a refusal after a start is refused"
        (refusedWith "is refused after a start" [ requested, startedE, refusedE ])
    , it "a reconciliation of a request that was never asked for is refused"
        (refusedWith "which was never asked for"
            [ entry "reconciled" ", \"about\": \"u\", \"text\": \"t\"" ])
    , it "a run-started entry that names another run than the header is refused"
        (let
          text = recordingRun "observed" "issue-452" (runStarted "GRADE/x.log")
         in
          case read text of
            Left why ->
              expectTrue ("the run: " <> why) (has "names another run than the header" why)
            Right _ -> failWith "accepted a recording whose run is not the run of the header")
    , it "a run started twice is refused"
        (refusedWith "a run is started twice" [ runStarted "" ])
    , it "the record of #452 as committed stands: its history is refused nothing" do
        text <- readTextFile UTF8 fixture
        case issue452 text of
          Left why -> failWith ("the fixture is refused: " <> why)
          Right r -> expectEq "entries" 61 (length r.entries)
    , it "text that is not JSON is refused by the parser" do
        case read "not json" of
          Left _ -> expectTrue "refused" true
          Right r -> expectEq "refused" 0 (length r.entries)
    ]
