-- ADW.CLI — the entry point of the read-only replay (RFC-056 phase 1).
--   bun adws/engine/bundle/adw-replay.js <recording.json> [--json]
-- It reads one file, prints one report and writes nothing. Exit codes:
--   0 the recording replayed; 2 usage, an unreadable or a refused recording;
--   3 the replay stopped at an observation that cannot stand (a violation).
module ADW.CLI (main, usage) where

import Prelude

import Data.Argonaut.Parser (jsonParser)
import Data.Array (drop)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Effect (Effect)
import Effect.Class.Console (error, log)
import Effect.Exception (try)
import Node.Encoding (Encoding(UTF8))
import Node.FS.Sync (readTextFile)
import Node.Process (argv, setExitCode)

import ADW.Policy (policy)
import ADW.Recording (decodeRecording)
import ADW.Replay (replay)
import ADW.Report (reportJson, reportText)

usage :: String
usage =
  "usage: bun adws/engine/bundle/adw-replay.js <recording.json> [--json]\n"
    <> "  A read-only replay of a recorded run (RFC-056 phase 1): it starts no worker and writes nothing.\n"
    <> "  --json  print the report as JSON (schema 1) instead of text"

main :: Effect Unit
main = do
  args <- drop 2 <$> argv
  case args of
    [ path ] -> run path false
    [ path, "--json" ] -> run path true
    [ "--json", path ] -> run path true
    _ -> do
      error usage
      setExitCode 2

run :: String -> Boolean -> Effect Unit
run path asJson = do
  read <- try (readTextFile UTF8 path)
  case read of
    Left _ -> do
      error ("adw-replay: cannot read " <> path)
      setExitCode 2
    Right text -> case jsonParser text >>= decodeRecording of
      Left why -> do
        error ("adw-replay: the recording is refused: " <> why)
        error "  Nothing was replayed. A recording with a missing field, a value of another kind or an unknown name is refused whole."
        setExitCode 2
      Right rec -> do
        let
          result = replay policy rec.basis rec.entries

          report =
            if asJson then reportJson policy rec result
            else reportText policy rec result
        log report
        case result.violation of
          Just _ -> setExitCode 3
          Nothing -> pure unit
