-- Test.ADW.JobReport — the report of a job of a model (RFC-056, the reporting of a run while
-- it goes), on observations written here: what one look keeps, what the last look says, what
-- a change is, what line is an event, and the file read back. The commands, with the
-- stand-ins of the providers, are test/unit/adw-live.test.ts.
module Test.ADW.JobReport (cases) where

import Prelude

import Data.Array (filter, length, range)
import Data.Either (fromRight, isLeft)
import Data.Maybe (Maybe(..), fromMaybe, isNothing)
import Data.String (contains) as Str
import Data.String.Pattern (Pattern(..))

import ADW.Host (Observation)
import ADW.Job.Report (Change(..), Events, Report, changes, decodeReport, encodeReport, eventOf, kindsKept)
import ADW.Job.Report as Report
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- An observation as the host gives one: the pid, whether it runs, the sizes of its two files.
look :: Number -> { pid :: Int, running :: Boolean, code :: Int, out :: Int, lines :: Array String } -> Observation
look at o =
  { at
  , pid: o.pid
  , running: o.running
  , exitCode: if o.running then -1 else o.code
  , signal: ""
  , byDeadline: false
  , tokens: 0
  , outputTokens: 0
  , cacheRead: 0
  , messages: 0
  , unmetered: 0
  , stoppedBy: ""
  , outBytes: o.out
  , errBytes: 0
  , lines: o.lines
  }

-- How the host says a provider ended.
end :: Number -> Int -> Int -> String -> Boolean -> Report.End
end at pid code signal byDeadline = { at, pid, exitCode: code, signal, byDeadline, stoppedBy: "" }

asked :: Report
asked = Report.blank { stage: "codex", role: "build", model: "m", worktree: "/w", stagePid: 7, startedAt: 1000.0, deadlineMs: 5000, events: true, limitTokens: -1 }

plain :: Report
plain = Report.blank { stage: "glm", role: "review", model: "m", worktree: "/w", stagePid: 7, startedAt: 1000.0, deadlineMs: 0, events: false, limitTokens: -1 }

noEvents :: Events
noEvents = { count: -1, byKind: [], firstAt: -1.0, lastAt: -1.0, lastKind: "?", rejected: -1 }

eventsOf :: Report -> Events
eventsOf r = fromMaybe noEvents r.events

cases :: Array Case
cases =
  describe "the report of a job of a model"
    [ it "before the first look: what was asked, no provider, the deadline as it was given" do
        expectEq "the deadline is the start plus what was asked" 6000.0 asked.deadlineAt
        expectTrue "no deadline: below zero" (plain.deadlineAt < 0.0)
        expectEq "no provider yet" { pid: 0, state: "running", code: -1 } { pid: asked.provider.pid, state: asked.provider.state, code: asked.provider.exitCode }
        expectTrue "the provider of GLM reports no events: none are kept" (isNothing plain.events)
        expectEq "an event stream starts empty" { count: 0, rejected: 0, kinds: 0 } (sumUp (eventsOf asked))
    , it "a look keeps the pid, the start of the provider, the sizes of its output and the time of the first byte; the last one says how it ended" do
        let
          r1 = Report.observe asked (look 1100.0 { pid: 42, running: true, code: 0, out: 0, lines: [] })

          r2 = Report.observe r1 (look 2100.0 { pid: 42, running: true, code: 0, out: 300, lines: [] })

          r3 = Report.over r2 (end 4100.0 42 124 "SIGTERM" true)
        expectEq "the provider began at the first look that saw it" 1100.0 r1.provider.startedAt
        expectEq "the sizes are those of the moment, never a sum" { bytes: 300, firstAt: 2100.0 } { bytes: r2.output.bytes, firstAt: r2.output.firstAt }
        expectEq "the end: the code as the host gives it, when, by what" { state: "over", code: 124, signal: "SIGTERM", at: 4100.0, byDeadline: true }
          { state: r3.state, code: r3.provider.exitCode, signal: r3.provider.signal, at: r3.provider.exitedAt, byDeadline: r3.endedByDeadline }
        expectEq "the end counts nothing again: the output is as it was" r2.output r3.output
        let
          never = Report.over r1 (end 1100.0 0 127 "" false)
        expectEq "a provider that never started: said so, with the code of the stage" { pid: 0, state: "never started", code: 127 }
          { pid: never.provider.pid, state: never.provider.state, code: never.provider.exitCode }
    , it "a line is an event by its TYPE alone, a plain name; an item adds its kind; nothing else of the line is read" do
        expectEq "an event" (Just "turn.started") (eventOf "{\"type\":\"turn.started\"}")
        expectEq "an item: its kind" (Just "item.completed:agent_message")
          (eventOf "{\"type\":\"item.completed\",\"item\":{\"id\":\"i1\",\"type\":\"agent_message\",\"text\":\"a text that is not read\"}}")
        expectEq "an item without a kind of its own" (Just "item.completed") (eventOf "{\"type\":\"item.completed\",\"item\":{}}")
        expectEq "not JSON" Nothing (eventOf "not json at all")
        expectEq "no type" Nothing (eventOf "{\"item\":{\"type\":\"x\"}}")
        expectEq "a type that is not a plain name" Nothing (eventOf "{\"type\":\"WEIRD TYPE with spaces\"}")
        expectEq "a type too long" Nothing (eventOf "{\"type\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"}")
        expectEq "an item of a kind that is not a name: the event alone" (Just "item.completed") (eventOf "{\"type\":\"item.completed\",\"item\":{\"type\":\"A B\"}}")
    , it "events are counted by kind; a line that is not an event is counted as rejected; sixteen kinds apart, then `other`" do
        let
          stream = [ "{\"type\":\"thread.started\"}", "{\"type\":\"turn.started\"}", "{\"type\":\"thread.started\"}", "garbage", "{\"type\":\"A B\"}" ]

          e = eventsOf (Report.observe asked (look 2000.0 { pid: 1, running: true, code: 0, out: 90, lines: stream }))
        expectEq "three events, two rejected" { count: 3, rejected: 2, lastKind: "thread.started", firstAt: 2000.0, lastAt: 2000.0, kinds: 2 }
          { count: e.count, rejected: e.rejected, lastKind: e.lastKind, firstAt: e.firstAt, lastAt: e.lastAt, kinds: length e.byKind }
        expectEq "by kind, in the order they first came" [ { kind: "thread.started", n: 2 }, { kind: "turn.started", n: 1 } ] e.byKind
        let
          kinds = map (\i -> "{\"type\":\"kind" <> show i <> "\"}") (range 0 19)

          m = eventsOf (Report.observe asked (look 3000.0 { pid: 1, running: true, code: 0, out: 90, lines: kinds }))
        expectEq "twenty kinds: sixteen apart and `other`, each counted once"
          { count: 20, kinds: kindsKept + 1, kind0: 1, kind15: 1, other: 4 }
          { count: m.count, kinds: length m.byKind, kind0: nOf "kind0" m, kind15: nOf "kind15" m, other: nOf "other" m }
        expectEq "the provider of GLM is given no stream: nothing is counted of its lines" true
          (isNothing ((Report.observe plain (look 2000.0 { pid: 1, running: true, code: 0, out: 9, lines: [ "{\"type\":\"turn.started\"}" ] })).events))
    , it "what changed between two looks: the first output, the first event of a kind, the end; nothing for what only grew" do
        let
          r1 = Report.observe asked (look 1100.0 { pid: 42, running: true, code: 0, out: 0, lines: [] })

          r2 = Report.observe r1 (look 1200.0 { pid: 42, running: true, code: 0, out: 10, lines: [ "{\"type\":\"turn.started\"}" ] })

          r3 = Report.observe r2 (look 1300.0 { pid: 42, running: true, code: 0, out: 20, lines: [ "{\"type\":\"turn.started\"}" ] })

          r4 = Report.observe r3 (look 1400.0 { pid: 42, running: true, code: 0, out: 30, lines: [ "{\"type\":\"item.completed\",\"item\":{\"type\":\"reasoning\"}}" ] })
        expectEq "the first output and the first kind" [ FirstOutput 1200.0, NewKind "turn.started" 1 ] (changes r1 r2)
        expectEq "a second event of a kind seen: no change" ([] :: Array Change) (changes r2 r3)
        expectEq "a new kind" [ NewKind "item.completed:reasoning" 3 ] (changes r3 r4)
        expectEq "the end" [ ProviderOver 0 false 1500.0 ] (changes r4 (Report.over r4 (end 1500.0 42 0 "" false)))
    , it "the file says what the report says; one that is not a report is refused" do
        let
          r = Report.over (Report.observe asked (look 1200.0 { pid: 42, running: true, code: 0, out: 10, lines: [ "{\"type\":\"turn.started\"}" ] })) (end 1500.0 42 0 "" false)

          text = encodeReport r
        back <- pure (fromRight noReport (decodeReport text))
        expectEq "the same report, read again" { stage: r.stage, role: r.role, model: r.model, worktree: r.worktree, pid: r.provider.pid, code: r.provider.exitCode, at: r.at, count: (eventsOf r).count }
          { stage: back.stage, role: back.role, model: back.model, worktree: back.worktree, pid: back.provider.pid, code: back.provider.exitCode, at: back.at, count: (eventsOf back).count }
        expectTrue "the privacy is said in the file" (Str.contains (Pattern "no prompt, no answer") text)
        expectTrue "no text of an event can be in it: none was ever read" (not (Str.contains (Pattern "not read") text))
        expectTrue "another version is refused" (isLeft (decodeReport "{\"v\":2}"))
        backPlain <- pure (fromRight noReport (decodeReport (encodeReport plain)))
        expectTrue "a report without events reads as none" (isNothing backPlain.events)
    ]
  where
  sumUp e = { count: e.count, rejected: e.rejected, kinds: length e.byKind }

  -- How many events of a kind a report counted: -1 when the kind is not in it.
  nOf kind e = case filter (\k -> k.kind == kind) e.byKind of
    [ k ] -> k.n
    _ -> -1

  noReport = plain { provider = plain.provider { exitCode = -99 } }
