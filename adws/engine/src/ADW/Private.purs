-- ADW.Private — the private pair of a request, and what a worker sees (RFC-056 §3: "Workers
-- receive separate scratch directories and only the tools for their roles"). Step 9 of the order
-- of the engine, 2026-12-23 (the word of the user of 2026-12-17, "Safety ones first").
--
-- A PRIVATE PAIR is a temp folder and a home folder that the wrapper of a request makes for the
-- command it runs — a check, a build, a proof, a row alone, a command asked of the task controls —
-- and hands to it as TMPDIR, TMAX_SOCKET (a path inside the temp folder) and HOME. The rest of the
-- environment of whoever started the engine is kept: only the three are put over it (a suite given
-- a few settings alone loses rows, #634). A job of a model keeps the HOME of the account: the key
-- of the model is in the settings file there (`--home account` to the wrapper).
--
-- The pair is made in the temp folder of the ACCOUNT, directly under it, with a name of eight
-- bytes: the rows of the unit suite refuse a socket path over 100 bytes, and the wrapper of the
-- suite adds 38 to TMPDIR. It is made by an exclusive create (a name that is taken is never used),
-- and recorded beside the receipt of the request (`<receipt>.private`: the two paths and the pid of
-- the wrapper), before the command starts.
--
-- CLEANUP. A half is removed when it holds nothing — never from under what a command left (a
-- daemon of a test may live there). The wrapper releases its own pair when its command has ended;
-- a wrapper that was killed leaves its pair, and the next request of the task removes it: a record
-- whose wrapper is alive is not touched. A record that names a folder which is not a half of the
-- engine (another parent, another name) is never followed.
--
-- WHAT A WORKER SEES. The CLI of a model (`claude`, `codex`) gets the HOME of the account, a PATH,
-- the locale, the user, a shell, a terminal and the route to the network (the variables of a proxy),
-- with its private TMPDIR and TMAX_SOCKET — and nothing else. Before 2026-12-23 it got the whole
-- environment of the starter: in a tab of an agent that is the token of the account, the route and
-- the model defaults of the tab, the session it belongs to and the pane it runs in. The names of
-- the stand-ins of the engine's own tests (`FAKE_*`) pass: that prefix is reserved to them.
module ADW.Private
  ( Pair
  , PairRecord
  , socketOf
  , recordPath
  , encodeRecord
  , decodeRecord
  , make
  , record
  , handTo
  , Released
  , release
  , sweep
  , isHalfOf
  , workerNames
  , isWorkerName
  , workerEnvironment
  ) where

import Prelude

import Data.Array (concat, elem, filter)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Data.String (drop, endsWith, length, startsWith, take) as Str
import Data.String.Common (trim)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Effect (Effect)

import ADW.Host (accountTempDir, envNames, envValues, listDir, makePrivateDir, pathExists, pidAlive, putEnv, readText, removeDirIfEmpty, removeFile, randomHex, writePrivateExclusive)
import ADW.Json (compact, decInt, decObj, decStr, enc, jInt, jStr, parse)
import ADW.Workspace (isHexOf)

-- The pair of a request: the temp folder (the socket of the batch is a path inside it) and the home
-- folder. The home is "" when none was made (a job of a model keeps the HOME of the account).
type Pair =
  { tmp :: String
  , home :: String
  }

-- What is recorded beside the receipt of the request.
type PairRecord =
  { v :: Int
  , tmp :: String
  , home :: String
  , pid :: Int -- the wrapper that made the pair and runs the command
  }

socketOf :: String -> String
socketOf tmp = tmp <> "/tmax.sock"

-- The record of a request, beside its receipt: `x.json` gives `x.private`.
recordPath :: String -> String
recordPath receipt =
  if Str.endsWith (Pattern ".json") receipt then Str.take (Str.length receipt - 5) receipt <> ".private"
  else receipt <> ".private"

encodeRecord :: Pair -> Int -> String
encodeRecord p pid = compact
  ( enc
      [ { k: "v", v: jInt 1 }
      , { k: "tmp", v: jStr p.tmp }
      , { k: "home", v: jStr p.home }
      , { k: "pid", v: jInt pid }
      ]
  )

decodeRecord :: String -> Either String PairRecord
decodeRecord text = do
  o <- parse text >>= decObj "the record of a private pair"
  v <- decInt "v" o
  _ <- if v == 1 then Right unit else Left ("the record of the private pair is of version " <> show v <> ": this runner reads version 1")
  tmp <- decStr "tmp" o
  home <- decStr "home" o
  pid <- decInt "pid" o
  _ <- if Str.startsWith (Pattern "/") tmp then Right unit else Left "field `tmp`: not an absolute path"
  _ <- if home == "" || home == tmp <> ".h" then Right unit else Left "field `home`: not the twin of the temp folder"
  pure { v, tmp, home, pid }

-- Makes the pair of a request: two folders that are not there, under the temp folder of the
-- account, for the owner alone (0700). A name that is taken is never used: another is tried (four
-- times; three random bytes name sixteen millions of pairs). Nothing is made when the folder of the
-- account cannot be read.
make :: Effect (Either String Pair)
make = go 4
  where
  go tries
    | tries <= 0 = pure (Left "no free name was found for a private pair under the temp folder of the account")
    | otherwise = do
        base <- accountTempDir
        if base == "" then
          pure (Left "the temp folder of the account cannot be read: no private pair is made, and nothing runs")
        else do
          hex <- randomHex 3
          let
            tmp = base <> "/a-" <> hex

            home = tmp <> ".h"
          madeTmp <- makePrivateDir tmp
          if not madeTmp then go (tries - 1)
          else do
            madeHome <- makePrivateDir home
            if madeHome then pure (Right { tmp, home })
            else do
              _ <- removeDirIfEmpty tmp
              go (tries - 1)

-- Writes the record of a request before its command starts: exclusively, for the owner alone. A
-- record that is there is that of a wrapper of the same request that died: its pair is released
-- first (a half in use stays, and is said).
record :: String -> Pair -> Int -> Effect (Either String Unit)
record receipt pair pid = do
  let
    path = recordPath receipt
  made <- writePrivateExclusive path (encodeRecord pair pid)
  if made then pure (Right unit)
  else do
    _ <- release path
    again <- writePrivateExclusive path (encodeRecord pair pid)
    pure (if again then Right unit else Left ("the record of the private pair is taken: " <> path))

-- Hands the pair to the command of the wrapper through the environment: the temp folder and the
-- socket always; the home unless the command keeps the HOME of the account.
handTo :: Boolean -> Pair -> Effect Unit
handTo accountHome pair = do
  putEnv "TMPDIR" pair.tmp
  putEnv "TMAX_SOCKET" (socketOf pair.tmp)
  if accountHome then pure unit else putEnv "HOME" pair.home

-- Whether a path is the temp folder of a private pair of the engine: directly under the folder of
-- the account, named `a-` and six hexadecimal characters (eight bytes; its home is the twin `.h`,
-- which decodeRecord demands of any record it reads).
isHalfOf :: String -> String -> Boolean
isHalfOf base path =
  Str.startsWith (Pattern (base <> "/a-")) path
    && Str.length path == Str.length base + 9
    && isHexOf 6 (Str.drop (Str.length base + 3) path)

-- What the release of one record came to. `said` is what a reader must be told: a half that stayed,
-- a record that names a folder the engine does not remove, a record that cannot be read — and, for
-- the sweep, a pair that was removed.
type Released =
  { gone :: Boolean -- neither half is there any more, and the record is removed
  , said :: Array String
  }

-- Releases the pair a record names: each half is removed when it holds nothing; the record goes
-- when both halves are gone. A folder that is not a half of the engine is never touched, and a
-- record that cannot be read is left as it is.
release :: String -> Effect Released
release path = do
  there <- pathExists path
  if not there then pure { gone: true, said: [] }
  else do
    text <- readText path
    case decodeRecord (trim text) of
      Left why ->
        pure { gone: false, said: [ path <> ": a record that cannot be read (" <> why <> "): it is left as it is, and nothing is removed" ] }
      Right r -> do
        base <- accountTempDir
        -- The home is the twin of the temp folder or empty: decodeRecord has said so. The temp
        -- folder is the half whose shape decides here.
        let
          ours = isHalfOf base r.tmp
        if not ours then
          pure
            { gone: false
            , said: [ path <> " names a folder that is not a half of a private pair of the engine (" <> r.tmp <> "): nothing is removed" ]
            }
        else do
          tmp <- removeDirIfEmpty r.tmp
          home <- if r.home == "" then pure "absent" else removeDirIfEmpty r.home
          let
            gone = isGone tmp && isGone home

            stayedOf answer at =
              case answer of
                "in-use" -> [ at <> ": kept — it holds what the command left (something may live under it); nothing is removed from under it" ]
                "not-removed" -> [ at <> ": not removed — the system did not let it be" ]
                _ -> []
          if gone then do
            removeFile path
            -- quiet on a full success: the record is gone, and that is its own record. What a reader
            -- must know (a half that stayed, a record that names another's folder) is said.
            pure { gone: true, said: [] }
          else
            pure
              { gone: false
              , said: stayedOf tmp r.tmp <> (if r.home == "" then [] else stayedOf home r.home)
              }
  where
  isGone answer = answer == "removed" || answer == "absent"

-- Removes the pairs whose wrapper is gone: every record of the folder of the receipts whose pid is
-- not alive any more. A record whose wrapper lives is not touched (its command may still run), and
-- one that names no pid. The lines are what was done, one pair by line.
sweep :: String -> Effect (Array String)
sweep dir = do
  names <- listDir dir
  said <- traverse one (filter (\n -> Str.endsWith (Pattern ".private") n) names)
  pure (concat said)
  where
  one name = do
    let
      path = dir <> "/" <> name
    text <- readText path
    case decodeRecord (trim text) of
      Left why -> pure [ path <> ": a record that cannot be read (" <> why <> "): it is left as it is" ]
      Right r
        | r.pid <= 0 -> pure []
        | otherwise -> do
            alive <- pidAlive r.pid
            if alive then pure []
            else do
              out <- release path
              pure (if out.gone then [ path <> ": the pair of a wrapper that is gone was released" ] <> out.said else out.said)

-- -- -- what a worker sees

-- The names a worker of the model may see: the HOME of the account (its configuration: the key of
-- the model is in the settings file there), a PATH, the locale, the name of the user, a shell, a
-- terminal and the route to the network (a proxy is the route of the account, not the identity of a
-- tab), and the TMPDIR and TMAX_SOCKET of its private pair.
workerNames :: Array String
workerNames =
  [ "HOME", "PATH", "USER", "LOGNAME", "SHELL", "LANG", "LC_ALL", "LC_CTYPE", "TZ", "TERM"
  , "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "all_proxy", "no_proxy"
  , "TMPDIR", "TMAX_SOCKET"
  ]

-- Whether a worker may see a variable: one of the names above, or one of the stand-ins of the
-- engine's own tests — a name that begins with `FAKE_`. That prefix is the one the fixtures of the
-- engine reserve for what a test tells its stand-in (measured 2026-12-24: no account has such a
-- variable, and nothing in the engine's sources reads one): a real CLI is handed nothing by it, and a
-- stand-in is handed its scenario without eight test files having to remember a hook.
isWorkerName :: String -> Boolean
isWorkerName name = elem name workerNames || Str.startsWith (Pattern "FAKE_") name

-- The environment of a worker, WHOLE and EXPLICIT, as one object in JSON: the variables of the
-- environment of this process whose name a worker may see (its private TMPDIR and TMAX_SOCKET are
-- among them: the wrapper set them before the stage began). Nothing else is read.
workerEnvironment :: Effect String
workerEnvironment = do
  names <- envNames
  envValues (filter isWorkerName names)
