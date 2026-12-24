-- ADW.Host — the typed side of the host primitives (ADW/Host.js). This is the
-- only foreign code of the project: the clock, the process table, the file
-- system and Bun's spawn. Nothing here decides anything (RFC-056 §2: no
-- prompts, routing, retries, policy or persistent state in foreign code).
module ADW.Host
  ( nowMs
  , thisPid
  , thisScript
  , thisExec
  , thisCwd
  , putEnv
  , getEnv
  , makePrivate
  , runObserved
  , Observation
  , askServer
  , readQuota
  , randomHex
  , makeDirs
  , makeDirExclusive
  , removeDirWithOnly
  , accountTempDir
  , makePrivateDir
  , removeDirIfEmpty
  , envNames
  , envValues
  , hashText
  , realPath
  , exitCodeIs
  , removeFile
  , copyFile
  , gitIn
  , gitWithIndex
  , gitCommitTree
  , listUntracked
  , listTracked
  , listDir
  , pidAlive
  , sleepMs
  , pathExists
  , readText
  , appendLine
  , writeAtomic
  , createExclusive
  , writePrivateExclusive
  , spawnDetached
  , runLogged
  , runStatus
  , runInherit
  ) where

import Prelude

import Data.Maybe (Maybe)
import Effect (Effect)

foreign import nowMs :: Effect Number
foreign import thisPid :: Effect Int
foreign import thisScript :: Effect String
foreign import thisExec :: Effect String
foreign import thisCwd :: Effect String
foreign import putEnv :: String -> String -> Effect Unit
foreign import getEnv :: String -> Effect (Maybe String)
foreign import makePrivate :: String -> Effect Unit
-- Runs a command to its end with its output PRIVATE FROM ITS CREATION: each file
-- is opened fresh and exclusive, for the owner alone (0600), before the command
-- starts (a folder this has to make is 0700; one that is there already is not
-- changed: the stage refuses that before calling this), so nothing of the raw
-- output is readable by another user while the command runs or after it ends.
-- ENV is the environment of the command, WHOLE and EXPLICIT (RFC-056 §3: a worker receives
-- only what its role needs; ADW.Private names what reaches the CLI of a model).
-- What the host sees of a running command at one tick of `runObserved`.
type Observation =
  { at :: Number
  , pid :: Int -- the pid of the command; 0 when it could not start
  , running :: Boolean
  , exitCode :: Int -- below 0 while it runs
  , signal :: String -- the signal that ended it, or ""
  , byDeadline :: Boolean -- its deadline came: the command was told to end
  , outBytes :: Int
  , errBytes :: Int
  , lines :: Array String -- what its standard output gained since the tick before (none when it is not an event stream)
  , tokens :: Int -- what the provider reported of its usage while it runs: a lower bound (0 when it is not metered)
  , outputTokens :: Int -- the output tokens among them
  , cacheRead :: Int -- the cached tokens among them (read from the cache)
  , messages :: Int -- the messages of the provider whose usage was counted
  , unmetered :: Int -- the messages of the provider whose usage could not be read
  , stoppedBy :: String -- "" while nothing ended the command; "token-limit" once its limit of tokens did
  }

-- Runs a command to its end without waiting on it blocked: its input is given, its
-- output and its error output go to two files private from their creation, a deadline
-- (in milliseconds; 0 for none) ends it, and the exit codes are 124 (the deadline), 127
-- (not found), 126 (could not start otherwise) and 129 (a signal). While it runs
-- `observe` is called at every tick with what the host sees, and `done` once with the exit
-- code. EVENTS says the standard output is a stream of events, one a line. LIMITTOKENS
-- (0: none) meters the provider while it runs and ends it at its limit with the exit code
-- 125: of each line of the type `assistant` the id of its message and the counts of its
-- usage are kept, nothing else (ADW.Host.js says how).
foreign import runObserved
  :: String -> String -> String -> String -> Array String -> String -> String -> Int -> Boolean -> Int -> Int
  -> (Observation -> Effect Unit) -> (Int -> Effect Unit) -> Effect Unit

-- Asks a server of JSON-RPC on its input and output: `hello` at once, `rest` after the
-- first reply; what the server wrote is given to the continuation when the replies of the
-- ids wanted are in (0), when the server ends first (1), at the deadline (2), or when it
-- cannot start (3). What is asked, and which replies are waited for, is decided by the caller.
foreign import askServer :: String -> Array String -> String -> String -> Array Int -> Int -> ({ text :: String, code :: Int } -> Effect Unit) -> Effect Unit

-- The quota of the GLM plan (docs/glm-usage.md, section 10.2): one request that calls no model. OK: it
-- was read; WHY: when it was not (a reason, never the body of the answer); PERCENT: the part of the
-- window of five hours that is used (0 to 100); RESETAT: when it resets, in milliseconds (below 0
-- when the answer does not say). The key is read from the settings of the CLI and is sent to the
-- address alone.
foreign import readQuota :: String -> String -> Int -> ({ ok :: Boolean, why :: String, percent :: Int, resetAt :: Number } -> Effect Unit) -> Effect Unit

-- `n` random bytes as lowercase hex, from the cryptographic source of the runtime.
foreign import randomHex :: Int -> Effect String

-- Makes a folder and the folders above it that are not there yet.
foreign import makeDirs :: String -> Effect Unit

-- The temp folder of the ACCOUNT, without its last slash (where the system puts it, whatever HOME and
-- TMPDIR this process was given); "" when the system does not answer.
foreign import accountTempDir :: Effect String

-- Makes a folder that is not there, for its owner alone from its creation (0700). False when the name is taken.
foreign import makePrivateDir :: String -> Effect Boolean

-- Removes a folder only when it holds nothing: "removed", "absent", "in-use" or "not-removed". Nothing is forced.
foreign import removeDirIfEmpty :: String -> Effect String

-- The names of the variables of the environment of this process, sorted.
foreign import envNames :: Effect (Array String)

-- The variables named, with their values, as one object in JSON (only those that are set).
foreign import envValues :: Array String -> Effect String

-- Makes a folder that is not there: false when its name is taken. The exclusive create of
-- a workspace, a run or an attempt.
foreign import makeDirExclusive :: String -> Effect Boolean

-- Removes a folder only when it holds exactly the files named (one this worker made and
-- did not use). False when anything else is in it.
foreign import removeDirWithOnly :: String -> Array String -> Effect Boolean

-- The id Git gives to a TEXT (forty hexadecimal signs, of the content alone; nothing is written): the
-- exit code and the id. A run alone is named by it (#881).
foreign import hashText :: String -> Effect { code :: Int, out :: String }

-- The path with every link and `..` resolved.
foreign import realPath :: String -> Effect String

-- The files a git repository does not track yet under one folder of it, one a line; the
-- exit code is git's own (anything but 0: not a repository git can read).
foreign import listUntracked :: String -> String -> Effect { code :: Int, out :: String }

-- Removes one file, if it is there (a lock a writer held).
foreign import removeFile :: String -> Effect Unit

-- Copies one file, bytes as they are.
foreign import copyFile :: String -> String -> Effect Unit

-- The exit code the process will end with: what a command set, or 0.
foreign import exitCodeIs :: Effect Int

-- One command of git in a repository, with the arguments the caller gives; the output and
-- git's own exit code.
foreign import gitIn :: String -> Array String -> Effect { code :: Int, out :: String }

-- One command of git with the index the caller names (a private, temporary file): the tree
-- of a checkout is read through it, and the index of the checkout is not touched.
foreign import gitWithIndex :: String -> String -> Array String -> Effect { code :: Int, out :: String }

-- Makes one commit of a tree, with another commit for its parent, in a repository: the commit a
-- frozen checkout of a round stands on. The identity of the commit is the runner's own.
foreign import gitCommitTree :: String -> String -> String -> Effect { code :: Int, out :: String }

-- The files a git repository knows under one folder of it (in its index), one a line.
foreign import listTracked :: String -> String -> Effect { code :: Int, out :: String }
foreign import listDir :: String -> Effect (Array String)
foreign import pidAlive :: Int -> Effect Boolean
foreign import sleepMs :: Int -> Effect Unit
foreign import pathExists :: String -> Effect Boolean
foreign import readText :: String -> Effect String
foreign import appendLine :: String -> String -> Effect Unit
foreign import writeAtomic :: String -> String -> Effect Unit
foreign import createExclusive :: String -> String -> Effect Boolean

-- Writes a file that is not there yet, for the owner alone from its creation (0600).
-- False when the name is taken.
foreign import writePrivateExclusive :: String -> String -> Effect Boolean
foreign import spawnDetached :: String -> Array String -> String -> Effect Int
foreign import runLogged :: String -> String -> Array String -> Effect Int

-- A command run for its exit code alone: nothing shown, nothing kept. -1 when it could not be started.
foreign import runStatus :: String -> Array String -> Effect Int

-- A command run in the place of this one: the caller sees its output, and gives it the exit code. -1 when it
-- could not be started.
foreign import runInherit :: String -> Array String -> Effect Int
