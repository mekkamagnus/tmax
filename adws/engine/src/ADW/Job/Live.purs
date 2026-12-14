-- ADW.Job.Live — the report of a job of a model, kept while its provider runs (RFC-056,
-- the reporting of a run while it goes).
--
-- A stage that starts a provider gives its looks to `look` (ADW.Host.runObserved calls
-- one at every tick): each writes the report again (ADW.Job.Report), private to its
-- owner, in the folder of the job. `over` writes the last one from the last look and the
-- exit code as the host gives it. One small file, written again: nothing grows with the
-- length of a job.
module ADW.Job.Live
  ( Eyes
  , open
  , reportEveryMs
  ) where

import Prelude

import Effect (Effect)
import Data.Maybe (Maybe(..))
import Data.Int (toNumber)
import Effect.Ref (new, read, write)

import ADW.Host (Observation, getEnv, makePrivate, nowMs, writeAtomic)
import ADW.Job.Report as Report

-- How often the report is looked at and written again while a provider runs.
reportEveryMs :: Int
reportEveryMs = 1000

-- What a stage keeps of one job: where its report is, and the last look of the provider.
type Eyes =
  { look :: Observation -> Effect Unit
  , over :: Int -> Effect Number -- writes the end with the exit code as the host gives it; the moment it was written
  }

-- A look before the first: nothing was seen.
nothing :: Number -> Observation
nothing at =
  { at
  , pid: 0
  , running: false
  , exitCode: -1
  , signal: ""
  , byDeadline: false
  , outBytes: 0
  , errBytes: 0
  , lines: []
  , tokens: 0
  , outputTokens: 0
  , cacheRead: 0
  , messages: 0
  , unmetered: 0
  , stoppedBy: ""
  }

-- Opens the eyes on a job: OUT is the folder of the job (its report is `report.json`
-- there), the rest says what was asked, for the header of the report.
-- ADW_TEST_HOOKS=1 and ADW_TEST_NO_REPORT: a test asks the stages how many looks to keep
-- of a job: 1, none (nothing is written: what a controller says then is seen); 2, the first
-- only (what a status says of a report that stopped is seen). Off unless a test turns it on;
-- any other value: every look, as it always is.
looksKept :: Effect Int
looksKept = do
  hooked <- getEnv "ADW_TEST_HOOKS"
  asked <- getEnv "ADW_TEST_NO_REPORT"
  pure
    ( if hooked /= Just "1" then -1
      else case asked of
        Just "1" -> 0
        Just "2" -> 1
        _ -> -1
    )

-- OUT is the folder of the job (its report is `report.json` there); the rest says what was
-- asked, for the header of the report.
open :: String -> { stage :: String, role :: String, model :: String, worktree :: String, stagePid :: Int, startedAt :: Number, deadlineMs :: Int, events :: Boolean, limitTokens :: Int } -> Effect Eyes
open out a = do
  kept <- looksKept
  seen <- new { report: Report.blank a, last: nothing a.startedAt }
  looks <- new 0
  writtenAt <- new a.startedAt
  let
    file = out <> "/report.json"

    -- The report is written again at a look; the end is written once.
    keep again text = do
      n <- read looks
      if again then write (n + 1) looks else pure unit
      if kept < 0 || n < kept then do
        writeAtomic file text
        makePrivate file
      else pure unit
  pure
    { look: \o -> do
        s <- read seen
        let
          r = Report.observe s.report o
        write { report: r, last: o } seen
        -- The host looks ten times a second when a limit of tokens is held: the file is written
        -- again when what it says changed, and at least once a second (the moment of its look
        -- must not grow old: a report that stops is read as a stage that stopped reporting).
        wrote <- read writtenAt
        if Report.sameSeeing s.report r && o.at - wrote < toNumber reportEveryMs then pure unit
          else do
            keep true (Report.encodeReport r)
            write o.at writtenAt
      , over: \code -> do
        s <- read seen
        keep false (Report.encodeReport (Report.over s.report (endOf s code)))
        nowMs
    }

-- How the provider ended, as the host gives it: the exit code of the run (124: its
-- deadline ended it), the moment and the signal of the last look.
endOf :: { report :: Report.Report, last :: Observation } -> Int -> Report.End
endOf s code =
  { at: s.last.at
  , pid: s.report.provider.pid
  , exitCode: code
  , signal: s.last.signal
  , byDeadline: code == 124
  , stoppedBy: s.last.stoppedBy
  }
