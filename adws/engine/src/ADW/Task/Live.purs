-- ADW.Task.Live — what is said of a job of a model WHILE its provider runs (RFC-056, the
-- reporting of a run while it goes).
--
-- A controller that launched a request of a model takes a look at each poll of its wait
-- (`watch`): it reads the report the stage keeps of its provider (ADW.Job.Report), and at
-- each CHANGE says one line on the error output of the controller — never on its standard
-- output, which is what other commands read — and appends one record to the journal of
-- the run (`live.jsonl`). The changes of one job are few and bounded: its start, its
-- first output, the first event of each kind (16 kinds at the most), its end; and once,
-- when nothing confirms the start.
--
-- A job that runs long and says nothing is not left in silence: while its provider runs
-- and nothing changes, one line a minute (stillEveryMs) says that it is still running,
-- how long, and how much it has written — a state, never a proof of progress. The real
-- run ebd9055c/229880c5 had a job of twenty minutes that wrote nothing before its
-- deadline ended it: between its start and its end one line was said (2026-12-14).
--
-- What is said is what was seen. A living pid is not called progress; no cost is read
-- into anything; a line holds a pid, a time, a size or the KIND of an event, never a
-- prompt, an answer or a text of the output.
module ADW.Task.Live
  ( Target
  , Seen
  , unseen
  , watch
  , confirmMs
  , stillEveryMs
  , clock
  , howLong
  , privacyNote
  ) where

import Prelude

import Data.Array (uncons)
import Data.Either (Either(..))
import Data.Int (floor, fromString, toNumber)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.Argonaut.Core (Json)
import Data.String (drop, take) as Str
import Effect (Effect)
import Effect.Class.Console (error)

import ADW.Host (appendLine, getEnv, nowMs, pathExists, pidAlive, readText)
import ADW.Job.Report (Change(..), Report)
import ADW.Job.Report as Report
import ADW.Json (compact, enc, jBool, jInt, jNum, jStr)
import ADW.Route (utcStamp)

-- What is watched: the request, the wrapper the controller launched (its pid), the
-- report of the stage in the folder of the attempt, and the journal of the run.
type Target =
  { request :: String
  , wrapper :: Int
  , report :: String
  , journal :: String
  }

-- What was said already: the report as it was last read, whether the lack of a start was
-- said, and when the last line was said.
type Seen =
  { report :: Maybe Report
  , unconfirmed :: Boolean
  , lastSaidAt :: Number -- below 0: nothing yet
  }

unseen :: Seen
unseen = { report: Nothing, unconfirmed: false, lastSaidAt: -1.0 }

-- How long a controller waits for the stage to confirm the start before it says that
-- nothing does (ten seconds). A test may make it short: ADW_TEST_HOOKS=1 and
-- ADW_LIVE_CONFIRM_MS give the number.
confirmMs :: Effect Number
confirmMs = do
  hooked <- getEnv "ADW_TEST_HOOKS"
  given <- getEnv "ADW_LIVE_CONFIRM_MS"
  pure
    ( case hooked, fromString (fromMaybe "" given) of
        Just "1", Just n | n > 0 -> toNumber n
        _, _ -> 10000.0
    )

-- How long a provider runs with nothing new before its state is said again (one minute). A
-- test may make it short: ADW_TEST_HOOKS=1 and ADW_LIVE_STILL_MS give the number.
stillEveryMs :: Effect Number
stillEveryMs = do
  hooked <- getEnv "ADW_TEST_HOOKS"
  given <- getEnv "ADW_LIVE_STILL_MS"
  pure
    ( case hooked, fromString (fromMaybe "" given) of
        Just "1", Just n | n > 0 -> toNumber n
        _, _ -> 60000.0
    )

-- One look, taken while the controller waits. Gives what was seen for the next look.
watch :: Target -> Number -> Seen -> Effect Seen
watch t spawnedAt seen = do
  there <- pathExists t.report
  if there then do
    text <- readText t.report
    case Report.decodeReport text, seen.report of
      -- The first reading: the start as the report gives it. A job that ended before this
      -- look (a short one) is said by its end only.
      Right r, Nothing -> do
        sayStart t r
        sayChanges t r (Report.changes r r <> endOf r)
        pure seen { report = Just r, lastSaidAt = r.at }
      Right r, Just before -> do
        let
          changes = Report.changes before r
        sayChanges t r changes
        -- Nothing new and the provider still runs: its state is said again when a minute
        -- passed since the last line (sayStill says nothing before then).
        if changes /= [] then pure seen { report = Just r, lastSaidAt = r.at }
        else do
          now <- nowMs
          let
            since = if seen.lastSaidAt < 0.0 then now - r.provider.startedAt else now - seen.lastSaidAt
          every <- stillEveryMs
          if r.provider.state /= "running" || since < every then pure seen { report = Just r }
          else do
            sayStill t r now
            pure seen { report = Just r, lastSaidAt = now }
      Left _, _ -> pure seen
  else do
    now <- nowMs
    limit <- confirmMs
    if seen.unconfirmed || (now - spawnedAt) < limit then pure seen
    else do
      alive <- pidAlive t.wrapper
      say t now "unconfirmed"
        [ { k: "wrapper", v: jInt t.wrapper }, { k: "wrapperAlive", v: jBool alive } ]
        ( "live: `" <> t.request <> "` " <> clock now <> ": " <> howLong (now - spawnedAt)
            <> " after the start the stage has reported nothing: the wrapper (pid " <> show t.wrapper <> ") is "
            <> (if alive then "alive" else "gone") <> ", and that says nothing of the provider"
        )
      pure seen { unconfirmed = true }

-- The end of a job that is over in the very reading it is first seen by.
endOf :: Report -> Array Change
endOf r
  | r.state == "over" = [ ProviderOver r.provider.exitCode r.endedByDeadline r.provider.exitedAt ]
  | otherwise = []

-- The start of the provider, as the first report says it.
sayStart :: Target -> Report -> Effect Unit
sayStart t r
  | r.provider.state /= "running" = pure unit -- said with its end
  | otherwise =
      say t r.at "started"
        ( [ { k: "stage", v: jStr r.stage }, { k: "role", v: jStr r.role }, { k: "model", v: jStr r.model }
          , { k: "worktree", v: jStr r.worktree }, { k: "stagePid", v: jInt r.stagePid }
          , { k: "providerPid", v: jInt r.provider.pid }, { k: "providerStartedAt", v: jNum r.provider.startedAt }
          , { k: "deadlineAt", v: jNum r.deadlineAt }
          ]
            <> (case r.events of
                Just _ -> []
                Nothing -> [ { k: "events", v: jStr "none while it runs" } ])
        )
        ( "live: `" <> t.request <> "` " <> clock r.provider.startedAt <> ": the provider is pid " <> show r.provider.pid <> " (" <> r.stage <> ", " <> r.model
            <> "; role " <> r.role <> "), started " <> clock r.provider.startedAt <> " in " <> r.worktree <> "; its deadline is "
            <> clock r.deadlineAt <> " (" <> howLong (r.deadlineAt - r.startedAt) <> " after the stage began it)"
            <> " — a living pid says nothing of its progress"
            <> (case r.events of
                Just _ -> ""
                Nothing -> "; the provider reports no events while it runs (one answer at its end)")
        )

sayChanges :: Target -> Report -> Array Change -> Effect Unit
sayChanges t r = go
  where
  go cs = case uncons cs of
    Nothing -> pure unit
    Just { head, tail } -> do
      sayOne head
      go tail

  sayOne = case _ of
    FirstOutput at ->
      say t at "first-output" [ { k: "providerPid", v: jInt r.provider.pid } ]
        ("live: `" <> t.request <> "` " <> clock at <> ": the provider wrote its first output, " <> howLong (at - r.provider.startedAt) <> " after its start")
    NewKind kind n ->
      say t r.at "event" [ { k: "kind", v: jStr kind }, { k: "soFar", v: jInt n } ]
        ("live: `" <> t.request <> "` " <> clock r.at <> ": the provider's first event of the kind `" <> kind <> "` (" <> show n <> " so far)")
    ProviderOver code _byDeadline at
      | r.provider.pid <= 0 ->
          say t at "never-started" [ { k: "exitCode", v: jInt code } ]
            ("live: `" <> t.request <> "` " <> clock at <> ": the provider never started: the stage answers with exit code " <> show code)
    ProviderOver code byDeadline at ->
      say t at "over"
        ( [ { k: "exitCode", v: jInt code }, { k: "byDeadline", v: jBool byDeadline }, { k: "signal", v: jStr r.provider.signal }
          , { k: "bytes", v: jInt r.output.bytes }, { k: "firstOutputAt", v: jNum r.output.firstAt }
          ]
        )
        ( "live: `" <> t.request <> "` " <> clock at <> ": the provider ended with exit code " <> show code <> " after "
            <> howLong (at - r.provider.startedAt)
            <> (if byDeadline then " — its deadline ended it" else "")
            <> (if r.provider.signal == "" then "" else " (" <> r.provider.signal <> ")")
        )

-- The provider runs on and nothing changed: said again, as a state.
sayStill :: Target -> Report -> Number -> Effect Unit
sayStill t r now =
  say t now "still"
    ( [ { k: "providerPid", v: jInt r.provider.pid }, { k: "bytes", v: jInt r.output.bytes }
      , { k: "runningMs", v: jNum (now - r.provider.startedAt) }
      ]
        <> (case r.events of
            Just e -> [ { k: "events", v: jInt e.count } ]
            Nothing -> [])
    )
    ( "live: `" <> t.request <> "` " <> clock now <> ": the provider is still running, " <> howLong (now - r.provider.startedAt)
        <> " after its start; it has written " <> show r.output.bytes <> " bytes so far"
        <> (case r.events of
            Just e -> " and " <> show e.count <> " event(s)"
            Nothing -> " and no event (the provider reports none while it runs)")
        <> " — a living pid says nothing of its progress"
        <> (if r.deadlineAt > 0.0 then "; its deadline is " <> clock r.deadlineAt <> " (in " <> howLong (r.deadlineAt - now) <> ")" else "")
    )

-- -- -- how it is said

-- The clock of a time, as the records give it: the time of day in UTC.
clock :: Number -> String
clock at = Str.take 8 (Str.drop 11 (utcStamp at))

-- How long: `0 s`, `6 s`, `2 min`, `2 min 5 s`, `3 h`, `3 h 4 min`.
howLong :: Number -> String
howLong ms = said (floor (ms / 1000.0))
  where
  restOf s n = s - (s / n) * n

  said s
    | s < 1 = "under 1 s"
    | s < 60 = show s <> " s"
    | s < 3600 = show (s / 60) <> " min" <> (if restOf s 60 == 0 then "" else " " <> show (restOf s 60) <> " s")
    | otherwise = show (s / 3600) <> " h" <> (if restOf s 3600 / 60 == 0 then "" else " " <> show (restOf s 3600 / 60) <> " min")

-- One change: a line on the error output of the controller, and a record in the journal
-- of the run.
say :: Target -> Number -> String -> Array { k :: String, v :: Json } -> String -> Effect Unit
say t at kind fields line = do
  error line
  appendLine t.journal (compact (enc ([ { k: "at", v: jNum at }, { k: "request", v: jStr t.request }, { k: "event", v: jStr kind } ] <> fields)) <> "\n")

-- What the report and the journal hold.
privacyNote :: String
privacyNote = "pids, times, sizes and the KINDS of the events of a provider: no prompt, no answer, no text of an output"
